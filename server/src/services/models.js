// Which Gemini model does which job, and how much of each the key may use. Shared by the backend
// (llm.js) and the hosted site's function (api/ai.mjs). No imports: this file must load anywhere.

// Google's free-tier limits, from AI Studio's rate limit page in December 2026. They count per Google
// project, so every deployment that uses the same key shares them. Update them if the plan changes;
// a model that is not listed here is not counted, only rested when Google says it is used up.
export const MODEL_LIMITS = {
  'gemini-3.8-flash': { perMinute: 5, perDay: 20 },
  'gemini-3.5-flash-lite': { perMinute: 15, perDay: 500 },
  'gemini-3.1-flash-lite': { perMinute: 15, perDay: 500 },
};

const LITE = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

// Models are tried in order. thinkingLevel, not the older thinkingBudget: 3.5 Flash Lite refuses a
// budget of 0. "minimal" is the closest to no hidden reasoning.
// 3.8 Flash is left out on purpose: on the free tier it ran out of time on every report we tried.
export const TASKS = {
  chat: { models: LITE, thinkingLevel: 'minimal' }, // spoken replies: speed matters most
  review: { models: LITE, thinkingLevel: 'medium' }, // must tell an amortised linear loop from a quadratic one
  report: { models: LITE, thinkingLevel: 'medium' },
};

/** A comma-separated setting (AI_CHAT_MODELS, AI_REPORT_MODELS) replaces the default list. */
export function modelsFor(task, settings = {}) {
  const custom = String((task === 'report' ? settings.AI_REPORT_MODELS : settings.AI_CHAT_MODELS) || '')
    .split(',').map((m) => m.trim()).filter((m) => /^[a-z0-9.-]+$/.test(m));
  return [...new Set(custom.length ? custom : TASKS[task].models)];
}

const pacific = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Google resets daily quotas at midnight Pacific time: the current quota day and the seconds left in it. */
export function quotaDay(now = Date.now()) {
  const p = Object.fromEntries(pacific.formatToParts(now).map(({ type, value }) => [type, value]));
  return { day: `${p.year}-${p.month}-${p.day}`, secondsLeft: 86_400 - (Number(p.hour) * 3600 + Number(p.minute) * 60 + Number(p.second)) };
}

/** Read a 429 from Google: is the model used up for the day, or only for a moment? */
export function quotaError(body) {
  const text = typeof body === 'string' ? body : JSON.stringify(body ?? '');
  if (/PerDay|quota_exceeded|daily quota|per day/i.test(text)) return { daily: true, seconds: quotaDay().secondsLeft };
  const wait = Number(text.match(/retryDelay\W+(\d+)/)?.[1]);
  return { daily: false, seconds: wait ? Math.max(5, Math.min(wait, 120)) : 60 };
}
