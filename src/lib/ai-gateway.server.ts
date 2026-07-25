import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { APICallError, wrapLanguageModel, type LanguageModelMiddleware } from "ai";

export const FREE_FALLBACK_MODEL = "google/gemma-4-26b-a4b-it:free";

export function createAiProvider(apiKey: string) {
  const provider = createOpenAICompatible({
    name: "openrouter",
    baseURL: "https://openrouter.ai/api/v1",
    apiKey,
    headers: {
      "X-Title": "StudyAI",
    },
    supportsStructuredOutputs: true,
  });

  return (modelId: string) => {
    const primaryModel = provider(modelId);
    if (modelId === FREE_FALLBACK_MODEL) return primaryModel;

    const fallbackModel = provider(FREE_FALLBACK_MODEL);
    const middleware: LanguageModelMiddleware = {
      specificationVersion: "v3",
      wrapGenerate: async ({ doGenerate, params }) => {
        try {
          return await doGenerate();
        } catch (error) {
          if (!APICallError.isInstance(error) || error.statusCode !== 402) throw error;

          console.warn(
            `[OpenRouter] ${modelId} requires credits; retrying with ${FREE_FALLBACK_MODEL}.`,
          );
          return fallbackModel.doGenerate({
            ...params,
            providerOptions: {
              ...params.providerOptions,
              openrouter: {
                ...params.providerOptions?.openrouter,
                reasoning: { enabled: false },
                provider: { require_parameters: true },
              },
            },
          });
        }
      },
      wrapStream: async ({ doStream, params }) => {
        try {
          return await doStream();
        } catch (error) {
          if (!APICallError.isInstance(error) || error.statusCode !== 402) throw error;

          console.warn(
            `[OpenRouter] ${modelId} requires credits; retrying with ${FREE_FALLBACK_MODEL}.`,
          );
          return fallbackModel.doStream({
            ...params,
            providerOptions: {
              ...params.providerOptions,
              openrouter: {
                ...params.providerOptions?.openrouter,
                reasoning: { enabled: false },
                provider: { require_parameters: true },
              },
            },
          });
        }
      },
    };

    return wrapLanguageModel({ model: primaryModel, middleware });
  };
}

export const DEFAULT_MODEL = "google/gemini-2.5-flash";
