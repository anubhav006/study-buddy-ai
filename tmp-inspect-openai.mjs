import * as openai from '@ai-sdk/openai';
import * as ai from 'ai';
console.log('openai exports', Object.keys(openai).sort());
console.log('ai exports', Object.keys(ai).sort());
console.log('createOpenAI type', typeof openai.createOpenAI);
console.log('createOpenAI', openai.createOpenAI?.toString?.().slice(0, 500));
