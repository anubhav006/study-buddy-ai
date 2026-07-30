import 'dotenv/config';
import { createOpenAI } from '@ai-sdk/openai';
import { generateObject } from 'ai';

const key = process.env.OPENAI_API_KEY;
const modelId = process.env.OPENAI_MODEL || 'gpt-4o-mini';
if (!key) {
  throw new Error('Missing OPENAI_API_KEY');
}
const provider = createOpenAI({ apiKey: key });
const model = provider(modelId);

const schema = {
  questions: [{
    question: 'string',
    options: ['string'],
    correctIndex: 0,
    explanation: 'string',
    topic: 'string',
    difficulty: 'string',
  }],
};

(async () => {
  try {
    console.log('Using model', modelId);
    const result = await generateObject({
      model,
      schema,
      prompt: 'Generate one simple mcq question from a short paragraph: The Earth orbits the Sun.',
      maxRetries: 0,
    });
    console.log('RESULT', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('ERROR', error);
    if (error?.response) {
      console.error('RESPONSE', error.response.status, error.response.statusText, error.response.data || '');
    }
    process.exit(1);
  }
})();
