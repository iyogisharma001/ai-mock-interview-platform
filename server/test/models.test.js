// Model choice and quota rules (services/models.js), and the backend's Gemini client that uses them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';
import { MODEL_LIMITS, modelsFor, quotaDay, quotaError, TASKS } from '../src/services/models.js';

test('every default model has a known limit, and settings can replace the lists', () => {
  for (const { models } of Object.values(TASKS)) for (const m of models) assert.ok(MODEL_LIMITS[m], m);
  assert.deepEqual(modelsFor('chat'), TASKS.chat.models);
  assert.deepEqual(modelsFor('report'), ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
  assert.deepEqual(modelsFor('review', { AI_CHAT_MODELS: ' a-1 , b-2,a-1, ../x' }), ['a-1', 'b-2']);
  assert.deepEqual(modelsFor('report', { AI_CHAT_MODELS: 'a-1' }), TASKS.report.models);
});

test('the quota day follows midnight Pacific time, in winter and summer', () => {
  assert.deepEqual(quotaDay(Date.UTC(2026, 11, 25, 7, 59, 0)), { day: '2026-12-24', secondsLeft: 60 });
  assert.deepEqual(quotaDay(Date.UTC(2026, 11, 25, 8, 0, 0)), { day: '2026-12-25', secondsLeft: 86_400 });
  assert.deepEqual(quotaDay(Date.UTC(2026, 6, 1, 6, 59, 30)), { day: '2026-06-30', secondsLeft: 30 });
});

test('daily and short refusals from Google are told apart', () => {
  assert.equal(quotaError({ error: { details: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] } }).daily, true);
  assert.equal(quotaError({ error: { code: 'quota_exceeded', message: 'You have exceeded your daily quota.' } }).daily, true);
  assert.deepEqual(quotaError({ error: { code: 'rate_limit_exceeded' } }), { daily: false, seconds: 60 });
  assert.deepEqual(quotaError('{"retryDelay": "17s", "quotaId": "GenerateRequestsPerMinutePerProjectPerModel"}'), { daily: false, seconds: 17 });
  assert.equal(quotaError(null).daily, false);
});

test('backend: tasks use their own models, and a model without daily quota is not called again', async () => {
  Object.assign(process.env, { GEMINI_API_KEY: 'test-gemini-key', AI_MODE: 'auto', AI_CHAT_MODELS: '', AI_REPORT_MODELS: 'gemini-3.8-flash,gemini-3.5-flash-lite' });
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const model = String(url.url || url).match(/models\/([^:]+):/)[1];
    calls.push([model, JSON.parse(init.body).generationConfig.thinkingConfig]);
    if (model === 'gemini-3.8-flash') return Response.json({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded: GenerateRequestsPerDayPerProjectPerModel-FreeTier' } }, { status: 429 });
    return Response.json({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] });
  };
  const { generateJson } = await import('../src/services/llm.js');
  const ask = (task) => generateJson({ task, system: 's', prompt: 'p', schema: z.object({ ok: z.boolean() }) });
  assert.deepEqual(await ask('report'), { ok: true });
  assert.deepEqual(calls.map(([m]) => m), ['gemini-3.8-flash', 'gemini-3.5-flash-lite']);
  calls.length = 0;
  await ask('report');
  await ask('review');
  assert.deepEqual(calls, [['gemini-3.5-flash-lite', { thinkingLevel: 'medium' }], ['gemini-3.5-flash-lite', { thinkingLevel: 'medium' }]]);
});
