import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateText, generateObject } from "ai";
import { z } from "zod";
import { createAiProvider, DEFAULT_MODEL } from "@/lib/ai-gateway.server";

function model() {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key) {
    throw new Error("Missing OPENROUTER_API_KEY. Add an OpenRouter API key to your .env file.");
  }
  return createAiProvider(key)(process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnySupabase = any;

/** Loads a note plus its linked document (when any) as AI grounding context. */
async function loadNote(supabase: AnySupabase, noteId: string) {
  const { data, error } = await supabase
    .from("notes")
    .select("id, title, subject, content_text, document_id")
    .eq("id", noteId)
    .maybeSingle();
  if (error || !data) throw new Error("Note not found");

  let docExcerpt = "";
  let docTitle = "";
  if (data.document_id) {
    const { data: doc } = await supabase
      .from("documents")
      .select("title, extracted_text")
      .eq("id", data.document_id)
      .maybeSingle();
    if (doc) {
      docTitle = doc.title;
      docExcerpt = (doc.extracted_text ?? "").slice(0, 20_000);
    }
  }
  return {
    ...data,
    excerpt: (data.content_text ?? "").slice(0, 60_000),
    docTitle,
    docExcerpt,
  };
}

function grounding(note: Awaited<ReturnType<typeof loadNote>>) {
  const doc = note.docExcerpt
    ? `\n\nLinked source document "${note.docTitle}" (excerpt, for grounding):\n${note.docExcerpt}`
    : "";
  return `Note titled "${note.title}"${note.subject ? ` (subject: ${note.subject})` : ""}:\n\n${note.excerpt}${doc}`;
}

async function logAiAction(
  supabase: AnySupabase,
  userId: string,
  noteId: string,
  action: string,
  meta: Record<string, unknown> = {},
) {
  // History is best-effort; never fail the main action over it.
  await supabase.from("note_ai_history").insert({ user_id: userId, note_id: noteId, action, meta });
}

const MD_STYLE =
  "Respond in clean Markdown. Use headings, bullet lists, bold key terms, and $...$ / $$...$$ for math where appropriate. Do not wrap the whole response in a code fence.";

/* ── Generate a full note draft from an uploaded document ─────────────── */

export const generateNoteContentFromDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ documentId: z.string().uuid(), focus: z.string().max(500).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as AnySupabase;
    const { data: doc, error } = await supabase
      .from("documents")
      .select("id, title, extracted_text")
      .eq("id", data.documentId)
      .maybeSingle();
    if (error || !doc) throw new Error("Document not found");
    const excerpt = (doc.extracted_text ?? "").slice(0, 60_000);

    const { text } = await generateText({
      model: model(),
      prompt: `Write comprehensive, well-structured study notes from the document titled "${doc.title}".${
        data.focus ? ` Focus especially on: ${data.focus}.` : ""
      }\nOrganize with clear headings, bullet points, definitions of key terms in bold, and short examples. ${MD_STYLE}\n\nDocument:\n${excerpt}`,
    });
    return { title: doc.title, markdown: text };
  });

/* ── One endpoint, eight writing actions ──────────────────────────────── */

const NOTE_ACTIONS = [
  "summarize",
  "expand",
  "simplify",
  "improve",
  "rewrite",
  "translate",
  "keypoints",
  "continue",
] as const;

const ACTION_PROMPTS: Record<(typeof NOTE_ACTIONS)[number], string> = {
  summarize: "Summarize the following content into a concise overview that keeps every essential idea.",
  expand: "Expand the following content with more depth: add explanations, context, and concrete examples.",
  simplify: "Rewrite the following content in simpler language a beginner can follow, without losing accuracy.",
  improve: "Improve the writing of the following content: fix grammar, tighten sentences, improve flow and clarity. Preserve the meaning and structure.",
  rewrite: "Rewrite the following content in a fresh way while preserving all information.",
  translate: "Translate the following content, preserving Markdown formatting.",
  keypoints: "Extract the key points from the following content as a concise bullet list.",
  continue: "Continue writing where the following content leaves off. Match its tone, style, and depth. Output only the continuation.",
};

export const noteAiAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        noteId: z.string().uuid(),
        action: z.enum(NOTE_ACTIONS),
        text: z.string().max(20_000).optional(),
        language: z.string().max(40).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as AnySupabase;
    const note = await loadNote(supabase, data.noteId);

    let instruction = ACTION_PROMPTS[data.action];
    if (data.action === "translate") {
      instruction = `Translate the following content into ${data.language ?? "English"}, preserving Markdown formatting.`;
    }

    // Selection acts on its own text; whole-note actions use the note body.
    // "Continue" only needs the trailing context.
    const subject =
      data.action === "continue"
        ? note.excerpt.slice(-4_000)
        : (data.text?.trim() || note.excerpt);

    const context_ = note.docExcerpt
      ? `\n\nBackground from the linked document "${note.docTitle}" (use only if helpful):\n${note.docExcerpt.slice(0, 8_000)}`
      : "";

    const { text } = await generateText({
      model: model(),
      prompt: `${instruction} ${MD_STYLE}\n\nContent (from the note "${note.title}"):\n${subject}${context_}`,
    });

    await logAiAction(supabase, context.userId, note.id, data.action, {
      scope: data.text ? "selection" : "note",
      inputChars: subject.length,
      outputChars: text.length,
      ...(data.language ? { language: data.language } : {}),
    });
    return { markdown: text };
  });

/* ── Ask AI about the note / a selection ──────────────────────────────── */

export const askAboutNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        noteId: z.string().uuid(),
        question: z.string().min(1).max(2_000),
        selection: z.string().max(10_000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as AnySupabase;
    const note = await loadNote(supabase, data.noteId);
    const focus = data.selection?.trim()
      ? `\n\nThe student highlighted this passage — focus your answer on it:\n"""${data.selection.trim()}"""`
      : "";
    const { text } = await generateText({
      model: model(),
      prompt: `You are DocTutor, a focused study tutor. Answer the student's question using the note below (and the linked document if provided). Be clear and concise. ${MD_STYLE}\n\n${grounding(note)}${focus}\n\nQuestion: ${data.question}`,
    });
    await logAiAction(supabase, context.userId, note.id, "ask", {
      question: data.question.slice(0, 200),
      outputChars: text.length,
    });
    return { markdown: text };
  });

/* ── Study tools ──────────────────────────────────────────────────────── */

const FlashcardsSchema = z.object({
  cards: z.array(z.object({ front: z.string(), back: z.string() })).min(3).max(40),
});

export const generateFlashcardsFromNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ noteId: z.string().uuid(), count: z.number().int().min(5).max(30).default(12) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as AnySupabase;
    const note = await loadNote(supabase, data.noteId);
    if (!note.excerpt.trim()) throw new Error("The note is empty — write something first.");
    const { object } = await generateObject({
      model: model(),
      schema: FlashcardsSchema,
      prompt: `Create ${data.count} high-quality study flashcards from these notes. Each card has a short question or term on the front and a clear answer on the back. Avoid duplicates.\n\n${grounding(note)}`,
    });
    const { data: deck, error: dErr } = await supabase
      .from("flashcard_decks")
      .insert({
        user_id: context.userId,
        document_id: note.document_id,
        title: note.title,
        subject: note.subject,
      })
      .select()
      .single();
    if (dErr) throw dErr;
    const rows = object.cards.map((c) => ({
      user_id: context.userId,
      deck_id: deck.id,
      front: c.front,
      back: c.back,
    }));
    const { error: cErr } = await supabase.from("flashcards").insert(rows);
    if (cErr) throw cErr;
    await logAiAction(supabase, context.userId, note.id, "flashcards", { count: rows.length });
    return { deckId: deck.id as string, count: rows.length };
  });

const QuizSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string(),
        options: z.array(z.string()).length(4),
        correctIndex: z.number().int().min(0).max(3),
        explanation: z.string().optional(),
      }),
    )
    .min(3)
    .max(20),
});

export const generateQuizFromNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ noteId: z.string().uuid(), count: z.number().int().min(3).max(15).default(8) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as AnySupabase;
    const note = await loadNote(supabase, data.noteId);
    if (!note.excerpt.trim()) throw new Error("The note is empty — write something first.");
    const { object } = await generateObject({
      model: model(),
      schema: QuizSchema,
      prompt: `Create a ${data.count}-question multiple-choice quiz from these notes. Each question has exactly 4 options and one correct answer. Include a brief explanation for the correct answer. Cover the most important concepts.\n\n${grounding(note)}`,
    });
    const { data: quiz, error } = await supabase
      .from("quizzes")
      .insert({
        user_id: context.userId,
        document_id: note.document_id,
        title: `${note.title} — Quiz`,
        subject: note.subject,
        source_type: "notes",
        questions: object.questions,
      })
      .select()
      .single();
    if (error) throw error;
    await logAiAction(supabase, context.userId, note.id, "quiz", { count: object.questions.length });
    return { quizId: quiz.id as string };
  });

export const generateMindMap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ noteId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as AnySupabase;
    const note = await loadNote(supabase, data.noteId);
    if (!note.excerpt.trim()) throw new Error("The note is empty — write something first.");
    const { text } = await generateText({
      model: model(),
      prompt: `Create a Mermaid mind map of the concepts in these notes.\nRules:\n- Output ONLY Mermaid code, no prose and no code fences.\n- First line must be exactly: mindmap\n- Root node: root((${note.title.replace(/[()]/g, "")}))\n- Use 2-space indentation per level, max 3 levels deep, max ~25 nodes.\n- Node labels must be short (1-4 words) and must not contain parentheses, colons, or quotes.\n\nNotes:\n${note.excerpt.slice(0, 30_000)}`,
    });
    // Strip accidental fences and leading prose before "mindmap".
    const cleaned = text.replace(/```(?:mermaid)?/g, "").trim();
    const start = cleaned.indexOf("mindmap");
    const mermaid = start >= 0 ? cleaned.slice(start) : cleaned;
    await logAiAction(supabase, context.userId, note.id, "mindmap", {});
    return { mermaid };
  });

export const generateRevisionNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ noteId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as AnySupabase;
    const note = await loadNote(supabase, data.noteId);
    if (!note.excerpt.trim()) throw new Error("The note is empty — write something first.");
    const { text } = await generateText({
      model: model(),
      prompt: `Create a condensed exam-revision sheet from these notes: the essentials someone would review the night before a test. Use short sections with headings, tight bullet points, bold key terms, and formulas in math notation. Keep it under a third of the original length. ${MD_STYLE}\n\n${grounding(note)}`,
    });
    await logAiAction(supabase, context.userId, note.id, "revision", { outputChars: text.length });
    return { markdown: text };
  });

export const extractTopics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ noteId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as AnySupabase;
    const note = await loadNote(supabase, data.noteId);
    if (!note.excerpt.trim()) throw new Error("The note is empty — write something first.");
    const { object } = await generateObject({
      model: model(),
      schema: z.object({ topics: z.array(z.string().max(40)).min(2).max(12) }),
      prompt: `List the most important topics covered in these notes as short labels (1-3 words each), ordered by importance.\n\n${note.excerpt.slice(0, 30_000)}`,
    });
    await logAiAction(supabase, context.userId, note.id, "topics", { count: object.topics.length });
    return { topics: object.topics };
  });

export const extractFormulas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ noteId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as AnySupabase;
    const note = await loadNote(supabase, data.noteId);
    if (!note.excerpt.trim()) throw new Error("The note is empty — write something first.");
    const { text } = await generateText({
      model: model(),
      prompt: `Extract every formula, equation, and mathematical relationship from these notes. For each: a short bold name, the formula in LaTeX ($$...$$), and a one-line explanation of the variables. If there are no formulas, say so briefly and list any key quantitative facts instead. ${MD_STYLE}\n\n${grounding(note)}`,
    });
    await logAiAction(supabase, context.userId, note.id, "formulas", { outputChars: text.length });
    return { markdown: text };
  });
