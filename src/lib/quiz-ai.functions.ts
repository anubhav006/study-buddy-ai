import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateObject, generateText } from "ai";
import { z } from "zod";
import { createAiProvider, resolveApiKey, resolveModelId } from "@/lib/ai-gateway.server";
import type { QuizQuestion, QuestionType, Difficulty } from "@/lib/quiz-types";

function model() {
  const key = resolveApiKey();
  if (!key) {
    throw new Error("Missing AI API key. Add OPENROUTER_API_KEY, OPENAI_API_KEY, or GEMINI_API_KEY to your .env file.");
  }
  return createAiProvider(key)(resolveModelId());
}

// Loose Supabase shape — the middleware provides a fully-typed client at
// runtime; we narrow just enough for the calls we make here. The query builder
// is intentionally permissive (chainable, thenable) so we can express selects,
// filters, and inserts without pulling in the generated Database types.
type QueryResult<T> = Promise<{ data: T; error: unknown }>;
type QueryBuilder = {
  select: (columns?: string, opts?: unknown) => QueryBuilder;
  insert: (row: unknown) => QueryBuilder;
  eq: (col: string, val: unknown) => QueryBuilder;
  in: (col: string, vals: unknown[]) => QueryBuilder;
  order: (col: string, opts?: unknown) => QueryBuilder;
  single: () => QueryResult<Record<string, unknown>>;
  maybeSingle: () => QueryResult<Record<string, unknown> | null>;
} & QueryResult<unknown>;
type Db = {
  from: (table: string) => QueryBuilder;
  rpc?: (fn: string, args?: unknown) => QueryResult<unknown>;
};

const MAX_SOURCE_CHARS = 60_000;

// Gathers source text from documents, a flashcard deck, or a saved summary.
async function gatherSource(
  supabase: Db,
  input: { documentIds?: string[]; deckId?: string; summaryId?: string },
): Promise<{ title: string; subject: string | null; text: string }> {
  const chunks: string[] = [];
  let title = "Study material";
  let subject: string | null = null;

  if (input.documentIds?.length) {
    const { data, error } = await supabase
      .from("documents")
      .select("title, extracted_text")
      .in("id", input.documentIds);
    if (error) throw new Error("Could not load documents");
    const docs = (data ?? []) as { title: string; extracted_text: string | null }[];
    if (docs.length) title = docs.length === 1 ? docs[0].title : `${docs.length} documents`;
    for (const d of docs) chunks.push(`# ${d.title}\n${d.extracted_text ?? ""}`);
  }

  if (input.deckId) {
    const { data: deck } = await supabase
      .from("flashcard_decks")
      .select("title, subject")
      .eq("id", input.deckId)
      .maybeSingle();
    if (deck) {
      title = (deck as { title: string }).title;
      subject = (deck as { subject: string | null }).subject ?? null;
    }
    const { data: cards } = await supabase
      .from("flashcards")
      .select("front, back")
      .eq("deck_id", input.deckId);
    for (const c of (cards ?? []) as { front: string; back: string }[]) {
      chunks.push(`Q: ${c.front}\nA: ${c.back}`);
    }
  }

  if (input.summaryId) {
    const { data } = await supabase
      .from("summaries")
      .select("content, documents(title)")
      .eq("id", input.summaryId)
      .maybeSingle();
    if (data) {
      const row = data as { content: string; documents?: { title?: string } | null };
      title = row.documents?.title ?? title;
      chunks.push(row.content);
    }
  }

  const text = chunks.join("\n\n").slice(0, MAX_SOURCE_CHARS).trim();
  if (!text) throw new Error("No study material found for the selected source.");
  return { title, subject, text };
}

// Each question type declares only the fields it actually needs. Using a
// discriminated union keeps the provider schema precise and avoids loose
// optional-object validation that can trigger strict JSON-schema errors.
const baseQuestion = {
  question: z.string(),
  topic: z.string(),
  difficulty: z.enum(["easy", "medium", "hard"]),
  explanation: z.string().optional(),
  reference: z.string().optional(),
};

const GenQuestion = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("mcq"),
    ...baseQuestion,
    options: z.array(z.string()).length(4),
    correctIndex: z.number().int().min(0).max(3),
    answer: z.string().optional(),
  }),
  z.object({
    type: z.literal("true_false"),
    ...baseQuestion,
    correctIndex: z.number().int().min(0).max(1).optional(),
    answer: z.string().optional(),
  }),
  z.object({
    type: z.literal("fill_blank"),
    ...baseQuestion,
    answer: z.string(),
  }),
  z.object({
    type: z.literal("short_answer"),
    ...baseQuestion,
    answer: z.string(),
  }),
  z.object({
    type: z.literal("long_answer"),
    ...baseQuestion,
    answer: z.string(),
  }),
  z.object({
    type: z.literal("match"),
    ...baseQuestion,
    pairs: z.array(z.object({ left: z.string(), right: z.string() })).min(1),
  }),
  z.object({
    type: z.literal("case_study"),
    ...baseQuestion,
    caseContext: z.string(),
    answer: z.string(),
  }),
  z.object({
    type: z.literal("numerical"),
    ...baseQuestion,
    answer: z.string(),
  }),
  z.object({
    type: z.literal("coding"),
    ...baseQuestion,
    answer: z.string(),
    code: z.string().optional(),
    language: z.string().optional(),
  }),
]);

const QuizGenSchema = z.object({ questions: z.array(GenQuestion).min(1).max(40) });

const POINTS: Record<Difficulty, number> = { easy: 5, medium: 10, hard: 15 };

function rid(i: number): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  return g.crypto?.randomUUID?.() ?? `q_${i}_${Date.now().toString(36)}`;
}

// Turns a loose generated question into a validated QuizQuestion.
function normalize(q: z.infer<typeof GenQuestion>, i: number): QuizQuestion {
  const difficulty = q.difficulty as Difficulty;
  const richQuestion = q as z.infer<typeof GenQuestion> & {
    code?: string;
    language?: string;
    caseContext?: string;
  };

  const base: QuizQuestion = {
    id: rid(i),
    type: q.type as QuestionType,
    question: q.question,
    topic: q.topic || "General",
    difficulty,
    points: POINTS[difficulty] ?? 10,
    explanation: q.explanation,
    reference: q.reference,
    code: richQuestion.code,
    language: richQuestion.language,
    caseContext: richQuestion.caseContext,
  };
  if (q.type === "mcq") {
    const options = q.options?.length ? q.options : ["", "", "", ""];
    const correctIndex = Math.min(Math.max(q.correctIndex ?? 0, 0), options.length - 1);
    return { ...base, options, correctIndex, answer: options[correctIndex] };
  }
  if (q.type === "true_false") {
    const options = ["True", "False"];
    const correctIndex = q.correctIndex ?? (/(^|\b)true\b/i.test(q.answer ?? "") ? 0 : 1);
    return { ...base, options, correctIndex, answer: options[correctIndex] };
  }
  if (q.type === "match") {
    return { ...base, pairs: q.pairs ?? [] };
  }
  return { ...base, answer: q.answer ?? "" };
}

export const generateQuizAdvanced = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        documentIds: z.array(z.string().uuid()).optional(),
        deckId: z.string().uuid().optional(),
        summaryId: z.string().uuid().optional(),
        questionTypes: z
          .array(
            z.enum([
              "mcq",
              "true_false",
              "fill_blank",
              "short_answer",
              "long_answer",
              "match",
              "case_study",
              "numerical",
              "coding",
            ]),
          )
          .min(1)
          .default(["mcq"]),
        difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("mixed"),
        count: z.number().int().min(3).max(40).default(10),
        timeLimitSeconds: z.number().int().min(0).max(14_400).default(0),
        title: z.string().max(160).optional(),
        options: z
          .object({
            examMode: z.boolean().default(false),
            practiceMode: z.boolean().default(true),
            adaptiveAI: z.boolean().default(false),
            shuffleQuestions: z.boolean().default(true),
            shuffleOptions: z.boolean().default(true),
            explanations: z.boolean().default(true),
            negativeMarking: z.boolean().default(false),
          })
          .default({}),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as unknown as Db;
    const src = await gatherSource(supabase, data);

    const typeList = data.questionTypes.map((t) => t.replace(/_/g, " ")).join(", ");
    const diffHint =
      data.difficulty === "mixed"
        ? "Mix easy, medium, and hard questions."
        : `All questions should be ${data.difficulty} difficulty.`;

    const { object } = await generateObject({
      model: model(),
      schema: QuizGenSchema,
      prompt: `You are an expert exam author. Create exactly ${data.count} high-quality quiz questions from the study material below.

Allowed question types (use ONLY these, distributing them sensibly): ${typeList}.
${diffHint}

Rules per type:
- mcq: provide exactly 4 "options" and a 0-based "correctIndex".
- true_false: set "answer" to "True" or "False".
- fill_blank: put a blank as "____" in the question; "answer" is the missing text.
- short_answer / long_answer / case_study: give an ideal "answer" the response is graded against. For case_study also provide "caseContext" (the scenario).
- numerical: "answer" is the final numeric value (with units if relevant).
- coding: describe the task; "answer" is a correct reference solution; set "language"; put any starter/snippet in "code".
- match: provide 3-5 "pairs" of {left, right}.

For every question also set: "topic" (a short subject tag), "difficulty", ${
        data.options.explanations ? '"explanation" (why the answer is correct), ' : ""
      }and a short "reference" quoting the source.

Study material titled "${src.title}":

${src.text}`,
    });

    const questions = object.questions.slice(0, data.count).map(normalize);

    const title = data.title?.trim() || `${src.title} — ${questions.length} Question Quiz`;

    const { data: quiz, error } = await supabase
      .from("quizzes")
      .insert({
        user_id: context.userId,
        document_id: data.documentIds?.[0] ?? null,
        title,
        subject: src.subject,
        source_type: data.deckId ? "flashcards" : data.summaryId ? "notes" : "document",
        difficulty: data.difficulty,
        time_limit_seconds: data.timeLimitSeconds || null,
        config: data.options,
        questions,
      })
      .select("id")
      .single();
    if (error) throw error;
    return { quizId: (quiz as { id: string }).id, count: questions.length };
  });

// ---- Open-answer grading -------------------------------------------------

const GradeSchema = z.object({
  grades: z.array(
    z.object({
      index: z.number().int(),
      score: z.number().min(0).max(1),
      feedback: z.string(),
    }),
  ),
});

export const gradeOpenAnswers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        items: z
          .array(
            z.object({
              index: z.number().int(),
              type: z.string(),
              question: z.string(),
              expected: z.string(),
              answer: z.string(),
            }),
          )
          .min(1)
          .max(40),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const list = data.items
      .map(
        (it) =>
          `#${it.index} [${it.type}]\nQuestion: ${it.question}\nExpected answer: ${it.expected}\nStudent answer: ${it.answer || "(blank)"}`,
      )
      .join("\n\n");
    const { object } = await generateObject({
      model: model(),
      schema: GradeSchema,
      prompt: `Grade each student answer against the expected answer. Award a "score" from 0 (wrong/blank) to 1 (fully correct); use partial values (e.g. 0.5) for partially correct answers. Judge meaning, not exact wording. For numerical questions require the value to match. Give one sentence of "feedback" per answer. Return a grade for every item by its index.

${list}`,
    });
    return object;
  });

// ---- Per-question AI helpers --------------------------------------------

async function loadQuestion(supabase: Db, quizId: string, questionId: string) {
  const { data } = await supabase
    .from("quizzes")
    .select("questions, document_id, documents(extracted_text)")
    .eq("id", quizId)
    .maybeSingle();
  if (!data) throw new Error("Quiz not found");
  const row = data as {
    questions: QuizQuestion[];
    documents?: { extracted_text?: string | null } | null;
  };
  const q = (row.questions ?? []).find((x) => x.id === questionId);
  if (!q) throw new Error("Question not found");
  const excerpt = (row.documents?.extracted_text ?? "").slice(0, 16_000);
  return { q, excerpt };
}

export const explainAnswer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        quizId: z.string().uuid(),
        questionId: z.string(),
        mode: z.enum(["explain", "why_wrong", "deeper"]).default("explain"),
        yourAnswer: z.string().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as unknown as Db;
    const { q, excerpt } = await loadQuestion(supabase, data.quizId, data.questionId);
    const instruction =
      data.mode === "why_wrong"
        ? `Explain why the student's answer "${data.yourAnswer ?? ""}" is incorrect and how to reach the right one.`
        : data.mode === "deeper"
          ? "Give a deeper, richer explanation with an example and a memory tip."
          : "Explain clearly why the correct answer is right.";
    const { text } = await generateText({
      model: model(),
      prompt: `${instruction}\n\nQuestion: ${q.question}\nCorrect answer: ${q.answer ?? q.options?.[q.correctIndex ?? 0] ?? ""}\nTopic: ${q.topic}${excerpt ? `\n\nSource excerpt:\n${excerpt}` : ""}`,
    });
    return { text };
  });

export const askAiAboutQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        quizId: z.string().uuid(),
        questionId: z.string(),
        prompt: z.string().min(2).max(1000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as unknown as Db;
    const { q, excerpt } = await loadQuestion(supabase, data.quizId, data.questionId);
    const { text } = await generateText({
      model: model(),
      prompt: `You are a patient AI tutor. Answer the student's question about this quiz item.\n\nQuestion: ${q.question}\nCorrect answer: ${q.answer ?? q.options?.[q.correctIndex ?? 0] ?? ""}\nTopic: ${q.topic}${excerpt ? `\n\nSource excerpt:\n${excerpt}` : ""}\n\nStudent asks: ${data.prompt}`,
    });
    return { text };
  });

// ---- Turn questions into flashcards -------------------------------------

export const flashcardsFromQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        quizId: z.string().uuid(),
        questionIds: z.array(z.string()).min(1).max(40),
        title: z.string().max(160).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as unknown as Db;
    const { data: quiz } = await supabase
      .from("quizzes")
      .select("title, subject, document_id, questions")
      .eq("id", data.quizId)
      .maybeSingle();
    if (!quiz) throw new Error("Quiz not found");
    const row = quiz as {
      title: string;
      subject: string | null;
      document_id: string | null;
      questions: QuizQuestion[];
    };
    const picked = (row.questions ?? []).filter((q) => data.questionIds.includes(q.id));
    if (!picked.length) throw new Error("No questions selected");

    const { data: deck, error: dErr } = await supabase
      .from("flashcard_decks")
      .insert({
        user_id: context.userId,
        document_id: row.document_id,
        title: data.title?.trim() || `${row.title} — Review Cards`,
        subject: row.subject,
      })
      .select("id")
      .single();
    if (dErr) throw dErr;

    const rows = picked.map((q) => ({
      user_id: context.userId,
      deck_id: (deck as { id: string }).id,
      front: q.question,
      back: [q.answer ?? q.options?.[q.correctIndex ?? 0] ?? "", q.explanation]
        .filter(Boolean)
        .join("\n\n"),
    }));
    const { error: cErr } = await supabase.from("flashcards").insert(rows);
    if (cErr) throw cErr;
    return { deckId: (deck as { id: string }).id, count: rows.length };
  });

// ---- Study notes for weak topics ----------------------------------------

export const notesFromWeakTopics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        quizId: z.string().uuid(),
        topics: z.array(z.string()).min(1).max(12),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as unknown as Db;
    const { data: quiz } = await supabase
      .from("quizzes")
      .select("title, documents(extracted_text)")
      .eq("id", data.quizId)
      .maybeSingle();
    const excerpt = (
      (quiz as { documents?: { extracted_text?: string | null } | null } | null)?.documents
        ?.extracted_text ?? ""
    ).slice(0, 20_000);
    const { text } = await generateText({
      model: model(),
      prompt: `Write focused, well-structured study notes (Markdown, with headings and bullet points) covering these weak topics so the student can improve: ${data.topics.join(", ")}.${excerpt ? `\n\nGround the notes in this source material:\n${excerpt}` : ""}`,
    });
    return { text };
  });
