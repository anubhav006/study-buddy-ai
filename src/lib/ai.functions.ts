import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateText, Output } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider, DEFAULT_MODEL } from "@/lib/ai-gateway.server";

function model() {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("Missing LOVABLE_API_KEY");
  return createLovableAiGatewayProvider(key)(DEFAULT_MODEL);
}

type SupabaseLike = {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (col: string, val: string) => { maybeSingle: () => Promise<{ data: { id: string; title: string; extracted_text: string | null; user_id: string } | null; error: unknown }> };
    };
    insert: (row: unknown) => { select: () => { single: () => Promise<{ data: { id: string }; error: unknown }> } };
  };
};

async function loadDocText(supabase: SupabaseLike, documentId: string) {
  const { data, error } = await supabase
    .from("documents")
    .select("id, title, extracted_text, user_id")
    .eq("id", documentId)
    .maybeSingle();
  if (error || !data) throw new Error("Document not found");
  return { ...data, excerpt: (data.extracted_text ?? "").slice(0, 60_000) };
}

export const generateSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ documentId: z.string().uuid(), style: z.enum(["concise", "detailed", "bullets"]).default("concise") }).parse(d))
  .handler(async ({ data, context }) => {
    const supabase = context.supabase;
    const doc = await loadDocText(supabase as never, data.documentId);
    const styleHint = data.style === "bullets"
      ? "Output a bulleted summary of the key ideas."
      : data.style === "detailed"
      ? "Write a thorough, structured summary with headings."
      : "Write a concise 3-5 paragraph summary.";
    const { text } = await generateText({
      model: model(),
      prompt: `${styleHint}\n\nDocument titled "${doc.title}":\n\n${doc.excerpt}`,
    });
    const { data: row, error } = await supabase
      .from("summaries")
      .insert({ user_id: context.userId, document_id: doc.id, content: text, style: data.style })
      .select()
      .single();
    if (error) throw error;
    return row;
  });

const FlashcardsSchema = z.object({
  cards: z.array(z.object({ front: z.string(), back: z.string() })).min(3).max(40),
});

export const generateFlashcards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ documentId: z.string().uuid(), count: z.number().int().min(5).max(30).default(12) }).parse(d))
  .handler(async ({ data, context }) => {
    const supabase = context.supabase;
    const doc = await loadDocText(supabase as never, data.documentId);
    const { experimental_output } = await generateText({
      model: model(),
      experimental_output: Output.object({ schema: FlashcardsSchema }),
      prompt: `Create ${data.count} high-quality study flashcards from the document titled "${doc.title}". Each card has a short question or term on the front and a clear answer on the back. Avoid duplicates.\n\n${doc.excerpt}`,
    });
    const { data: deck, error: dErr } = await supabase
      .from("flashcard_decks")
      .insert({ user_id: context.userId, document_id: doc.id, title: doc.title })
      .select()
      .single();
    if (dErr) throw dErr;
    const rows = experimental_output.cards.map((c) => ({
      user_id: context.userId,
      deck_id: deck.id,
      front: c.front,
      back: c.back,
    }));
    const { error: cErr } = await supabase.from("flashcards").insert(rows);
    if (cErr) throw cErr;
    return { deckId: deck.id, count: rows.length };
  });

const QuizSchema = z.object({
  questions: z.array(z.object({
    question: z.string(),
    options: z.array(z.string()).length(4),
    correctIndex: z.number().int().min(0).max(3),
    explanation: z.string().optional(),
  })).min(3).max(20),
});

export const generateQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ documentId: z.string().uuid(), count: z.number().int().min(3).max(15).default(8) }).parse(d))
  .handler(async ({ data, context }) => {
    const supabase = context.supabase;
    const doc = await loadDocText(supabase as never, data.documentId);
    const { experimental_output } = await generateText({
      model: model(),
      experimental_output: Output.object({ schema: QuizSchema }),
      prompt: `Create a ${data.count}-question multiple-choice quiz from the document titled "${doc.title}". Each question has exactly 4 options and one correct answer. Include a brief explanation for the correct answer. Cover the most important concepts.\n\n${doc.excerpt}`,
    });
    const { data: quiz, error } = await supabase
      .from("quizzes")
      .insert({
        user_id: context.userId,
        document_id: doc.id,
        title: `${doc.title} — Quiz`,
        questions: experimental_output.questions,
      })
      .select()
      .single();
    if (error) throw error;
    return { quizId: quiz.id };
  });
