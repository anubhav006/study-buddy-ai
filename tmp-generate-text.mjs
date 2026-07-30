import 'dotenv/config';
import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';

const key = process.env.OPENAI_API_KEY;
const modelId = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const provider = createOpenAI({ apiKey: key });
const model = provider(modelId);
console.log('model metadata', {
  provider: model.provider,
  modelId: model.modelId,
  spec: model.specificationVersion,
});

(async () => {
  try {
    const result = await generateText({
      model,
      prompt: 'Say hello in one sentence.',
    });
    console.log('TEXT RESULT', result.text);
  } catch (err) {
    console.error('ERROR', err);
    if (err?.response) {
      console.error('RESPONSE', err.response.status, err.response.statusText);
    }
  }
})();
