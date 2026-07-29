import { createOpenAI } from "@ai-sdk/openai";

export function createAiProvider(apiKey: string) {
  const provider = createOpenAI({ apiKey });
  return (modelId: string) => provider(modelId);
}

export const DEFAULT_MODEL = "gpt-4o-mini";
