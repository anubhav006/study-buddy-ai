import { createGoogleGenerativeAI } from "@ai-sdk/google";

export function createAiProvider(apiKey: string) {
  return createGoogleGenerativeAI({ apiKey });
}

export const DEFAULT_MODEL = "gemini-2.5-flash";
