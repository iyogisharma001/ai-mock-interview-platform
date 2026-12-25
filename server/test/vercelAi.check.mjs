// Live check of the hosted site's AI function: three small real Gemini calls through api/ai.mjs.
//   GEMINI_API_KEY=... node server/test/vercelAi.check.mjs
// The rate-limit store is a stand-in that always says yes. It never prints the key.
import assert from 'node:assert/strict';
import { call } from './helpers/vercel.mjs';

if (!process.env.GEMINI_API_KEY) {
  console.error('GEMINI_API_KEY is not set: nothing to test. The offline tests are in vercelAi.test.js.');
  process.exit(1);
}
process.env.KV_REST_API_URL = 'https://store.example';
process.env.KV_REST_API_TOKEN = 'unused';
const realFetch = globalThis.fetch;
globalThis.fetch = (url, init) => (String(url).startsWith('https://store.example') ? Promise.resolve(Response.json({ result: [0, 0] })) : realFetch(url, init));
const { default: handler } = await import('../../api/ai.mjs');

const code = 'def two_sum(nums, target):\n    for i in range(len(nums)):\n        for j in range(i + 1, len(nums)):\n            if nums[i] + nums[j] == target:\n                return [i, j]\n';
const base = { slug: 'two-sum', language: 'python' };

const chat = await call(handler, 'POST', { ...base, action: 'chat', candidateName: 'Asha', history: [], turn: { type: 'message', text: 'Which line is my inner loop on?' }, editor: { code, cursorLine: 3 } });
console.log('chat ->', chat.statusCode, chat.headers['x-model'], JSON.stringify(chat.body));
assert.equal(chat.statusCode, 200);
assert.match(chat.body, /\b(3|three)\b/i);

const review = await call(handler, 'POST', { ...base, action: 'review', code });
console.log('review ->', review.statusCode, review.body);
assert.equal(review.statusCode, 200);
assert.equal(review.data().result.should_interrupt, true);

const report = await call(handler, 'POST', { ...base, action: 'report', interview: { language: 'python', startedAt: '2026-12-25T10:00:00Z', endedAt: '2026-12-25T10:20:00Z', finalCode: code, transcript: [{ role: 'candidate', kind: 'message', text: 'I check every pair.' }], runs: [], interruptions: 1, hintsUsed: 0 } });
console.log('report ->', report.statusCode, report.body.slice(0, 300));
assert.equal(report.statusCode, 200);
assert.ok(report.data().result.scores);
console.log('✔ Vercel AI function works');
