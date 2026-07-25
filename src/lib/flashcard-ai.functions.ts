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

type SupabaseLike = {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (
        col: string,
        val: string,
      ) => {
        maybeSingle: () => Promise<{
          data: {
            id: string;
            front: string;
            back: string;
            deck_id: string;
            flashcard_decks: {
              document_id: string | null;
              documents: { extracted_text: string | null } | null;
            } | null;
          } | null;
          error: unknown;
        }>;
      };
    };
    insert: (rows: unknown) => Promise<{ error: unknown }>;
  };
};

// Loads a card with the parent deck's document excerpt (when the deck was
// generated from an uploaded document) for richer, grounded AI responses.
async function loadCard(supabase: SupabaseLike, cardId: string) {
  const { data, error } = await supabase
    .from("flashcards")
    .select("id, front, back, deck_id, flashcard_decks(document_id, documents(extracted_text))")
    .eq("id", cardId)
    .maybeSingle();
  if (error || !data) throw new Error("Card not found");
  const excerpt = (data.flashcard_decks?.documents?.extracted_text ?? "").slice(0, 20_000);
  return { ...data, excerpt };
}

function contextBlock(excerpt: string) {
  return excerpt
    ? `\n\nUse this source material for accuracy when helpful:\n"""\n${excerpt}\n"""`
    : "";
}

const cardInput = (d: unknown) => z.object({ cardId: z.string().uuid() }).parse(d);

// Explain / simplify / give-example — one endpoint, three modes.
export const explainCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        cardId: z.string().uuid(),
        mode: z.enum(["explain", "simplify", "example"]).default("explain"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const card = await loadCard(context.supabase as never, data.cardId);
    const instruction =
      data.mode === "simplify"
        ? "Explain the answer to this flashcard as simply as possible, as if to a curious 12-year-old. Use plain language and a short analogy."
        : data.mode === "example"
          ? "Give one or two concrete, memorable examples that illustrate the answer to this flashcard."
          : "Explain the concept behind this flashcard clearly and thoroughly, adding the context a student needs to truly understand it.";
    const { text } = await generateText({
      model: model(),
      prompt: `${instruction}\n\nFront: ${card.front}\nBack: ${card.back}${contextBlock(card.excerpt)}`,
    });
    return { text };
  });

// A memory aid for the card's fact.
export const generateMnemonic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(cardInput)
  .handler(async ({ data, context }) => {
    const card = await loadCard(context.supabase as never, data.cardId);
    const { text } = await generateText({
      model: model(),
      prompt: `Create a vivid, easy-to-remember mnemonic (acronym, rhyme, or short mental image) that helps a student recall this flashcard. Keep it under 60 words and explain briefly why it works.\n\nFront: ${card.front}\nBack: ${card.back}`,
    });
    return { text };
  });

const TranslateSchema = z.object({ front: z.string(), back: z.string() });

// Translate both sides of the card into the requested language.
export const translateCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ cardId: z.string().uuid(), language: z.string().min(2).max(40) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const card = await loadCard(context.supabase as never, data.cardId);
    const { object } = await generateObject({
      model: model(),
      schema: TranslateSchema,
      prompt: `Translate this flashcard's front and back into ${data.language}. Preserve any formatting, code, or math. Return only the translations.\n\nFront: ${card.front}\nBack: ${card.back}`,
    });
    return object;
  });

const RelatedSchema = z.object({
  cards: z
    .array(z.object({ front: z.string(), back: z.string() }))
    .min(1)
    .max(10),
});

// Generate new, related flashcards and add them to the same deck.
export const generateRelatedCards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ cardId: z.string().uuid(), count: z.number().int().min(1).max(8).default(4) })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase;
    const card = await loadCard(supabase as never, data.cardId);
    const { object } = await generateObject({
      model: model(),
      schema: RelatedSchema,
      prompt: `A student is studying this flashcard:\nFront: ${card.front}\nBack: ${card.back}\n\nCreate ${data.count} NEW flashcards on closely related sub-topics that deepen understanding. Do not duplicate the original. Each card has a concise question/term on the front and a clear answer on the back.${contextBlock(card.excerpt)}`,
    });
    const rows = object.cards.map((c) => ({
      user_id: context.userId,
      deck_id: card.deck_id,
      front: c.front,
      back: c.back,
    }));
    const { error } = await (supabase as never as SupabaseLike).from("flashcards").insert(rows);
    if (error) throw error;
    return { added: rows.length, deckId: card.deck_id };
  });
