import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

export function resolveApiKey() {
  return (
    process.env.OPENROUTER_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim()
  );
}

export function resolveModelId() {
  return (
    process.env.OPENROUTER_MODEL?.trim() ||
    process.env.GEMINI_MODEL?.trim() ||
    process.env.GOOGLE_MODEL?.trim() ||
    process.env.OPENAI_MODEL?.trim() ||
    DEFAULT_MODEL
  );
}

export function createAiProvider(apiKey: string) {
  const hasOpenRouterKey = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const hasOpenAIKey = Boolean(process.env.OPENAI_API_KEY?.trim());

  if (hasOpenRouterKey || (hasOpenAIKey && !process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY)) {
    const provider = createOpenAI({
      apiKey,
      baseURL: process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1",
    });
    return (modelId: string): LanguageModel => provider(modelId) as unknown as LanguageModel;
  }

  const provider = createGoogleGenerativeAI({ apiKey });
  return (modelId: string): LanguageModel =>
    provider.languageModel(modelId) as unknown as LanguageModel;
}

export const DEFAULT_MODEL = "gemini-2.5-flash";
