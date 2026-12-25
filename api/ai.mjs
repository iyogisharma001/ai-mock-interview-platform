// Vercel serverless function: the hosted site's AI interviewer when the main backend is offline.
// Keeps the Gemini key on the server. Uses Gemini's REST API directly so it needs no dependencies.
//
//   GET  /api/ai                    -> { configured: boolean }
//   POST /api/ai { action: 'chat', slug, language, candidateName, history, turn, editor } -> streamed plain text
//   POST /api/ai { action: 'review', slug, language, code }                               -> { result }
//   POST /api/ai { action: 'report', slug, interview }                                    -> { result }
//
// The browser sends facts about the interview, never prompts: every instruction and schema is built
// here from server/src/services/interviewerScript.js, and the problem is looked up by its slug.
//
// Needs, in Vercel -> Project -> Settings -> Environment Variables: GEMINI_API_KEY, and the Upstash
// Redis settings described in _guard.mjs. Optional: AI_DAILY_CAP, and
// AI_CHAT_MODELS and AI_REPORT_MODELS (comma-separated). Redeploy after changing any of them.
import {
  editorSnapshot, interruptionCandidate, metricsOf, REPORT_SCHEMA, REPORT_SYSTEM, reportPrompt, REVIEW_SCHEMA, REVIEW_SYSTEM,
  reviewPrompt, systemFor, turnEvent,
} from '../server/src/services/interviewerScript.js';
import { modelsFor, quotaError, TASKS } from '../server/src/services/models.js';
import { readBody, restModel, sameSite, storeConfigured, takeModel, takeQuota, visitorOf } from './_guard.mjs';
import { BadRequest, chatRequest, LIMITS, reportRequest, reviewRequest } from './_requests.mjs';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const KEY = (process.env.GEMINI_API_KEY || '').trim();

const FIRST_WORD_TIMEOUT_MS = 8000;
// All the models tried for one answer share a time budget. Only part of it goes to the first model:
// 3.8 Flash can take over a minute on the free tier, and the others need time to step in.
const TIME = {
  review: { firstMs: 10_000, totalMs: 18_000 },
  report: { firstMs: 32_000, totalMs: 55_000 },
};

export const config = { maxDuration: 60 };

const DAY = 86_400;
// Google allows about 1000 lite calls a day for the whole project. Production and Preview together
// stay below that, which leaves room for retries on the second model.
const dailyCap = Number(process.env.AI_DAILY_CAP) || (process.env.VERCEL_ENV === 'production' ? 800 : 100);
const FAST = 'You are talking to the AI interviewer very quickly.';
const RULES = [
  { name: 'ai:minute', per: 'browser', limit: 12, windowSec: 60, message: FAST },
  { name: 'ai:day', per: 'browser', limit: 150, windowSec: DAY, message: 'You have used today\'s AI interviewer allowance.' },
  { name: 'ai:ip:minute', per: 'address', limit: 30, windowSec: 60, message: 'The AI interviewer is getting too many requests from your network.' },
  { name: 'ai:ip:day', per: 'address', limit: 500, windowSec: DAY, message: 'Your network has used today\'s AI interviewer allowance.' },
  { name: 'ai:all', per: 'everyone', limit: dailyCap, message: 'The AI interviewer has reached its limit for today.' },
];
const REPORT_RULE = { name: 'ai:report', per: 'browser', limit: 10, windowSec: DAY, message: 'You have used today\'s AI report allowance.' };

/** No model can answer because of a usage limit, ours or Google's. */
class NoQuota extends Error {
  constructor({ daily, retryAfter }) {
    super(daily ? 'The AI interviewer has reached its limit for today.' : 'The AI interviewer is busy right now.');
    this.retryAfter = retryAfter;
  }
}

/**
 * Try models in order until `attempt(model)` returns something other than undefined. Models without
 * quota are never called. A Response from `attempt` is an error from Google.
 */
async function firstModel(task, attempt) {
  let left = modelsFor(task, process.env);
  let refusals = 0; // calls that Google turned down for lack of quota
  let calls = 0;
  let soonest = null;
  while (left.length) {
    const pick = await takeModel(left);
    if (!pick.model) {
      if (calls === refusals) throw new NoQuota(soonest && soonest.retryAfter < pick.retryAfter ? soonest : pick);
      break;
    }
    left = left.slice(left.indexOf(pick.model) + 1);
    calls += 1;
    const answer = await attempt(pick.model, { last: !left.length });
    if (!(answer instanceof Response)) {
      if (answer !== undefined) return answer;
      continue;
    }
    const detail = await answer.text().catch(() => '');
    console.error(`[ai] ${task}: ${pick.model} answered ${answer.status}`);
    if (answer.status === 429) {
      const limit = quotaError(detail);
      refusals += 1;
      if (!soonest || limit.seconds < soonest.retryAfter) soonest = { daily: limit.daily, retryAfter: limit.seconds };
      await restModel(pick.model, limit).catch((err) => console.error(`[ai] ${err.message}`));
    }
  }
  if (calls && calls === refusals) throw new NoQuota(soonest);
  return undefined;
}

function toContents(messages) {
  const contents = [];
  for (const { role, content } of messages) {
    const mapped = role === 'assistant' ? 'model' : 'user';
    const last = contents[contents.length - 1];
    if (last?.role === mapped) last.parts[0].text += `\n\n${content}`;
    else contents.push({ role: mapped, parts: [{ text: content }] });
  }
  while (contents.length && contents[0].role !== 'user') contents.shift();
  return contents;
}

const geminiRequest = (payload, signal) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
  body: JSON.stringify(payload),
  signal,
});

/** Stream the reply as plain text, from the first model that starts answering. */
async function chat({ problem, language, candidateName, history, turn, editor }, res) {
  const ctx = { problem, language, candidateName };
  const messages = [
    ...history.map((h) => (h.role === 'assistant' ? h : { role: 'user', content: turnEvent(ctx, h.turn) })),
    { role: 'user', content: turnEvent(ctx, turn) + editorSnapshot(editor && { ...editor, language }) },
  ];
  const payload = {
    systemInstruction: { parts: [{ text: systemFor(ctx) }] },
    contents: toContents(messages),
    generationConfig: { maxOutputTokens: 1024, thinkingConfig: { thinkingLevel: TASKS.chat.thinkingLevel } },
  };
  const done = await firstModel('chat', async (model) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FIRST_WORD_TIMEOUT_MS);
    let started = false;
    try {
      const upstream = await fetch(`${API}/${model}:streamGenerateContent?alt=sse`, geminiRequest(payload, controller.signal));
      if (!upstream.ok) return upstream;
      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done: finished } = await reader.read();
        if (finished) break;
        buffer += decoder.decode(value, { stream: true });
        let cut;
        while ((cut = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, cut).trim();
          buffer = buffer.slice(cut + 1);
          if (!line.startsWith('data:')) continue;
          let event;
          try {
            event = JSON.parse(line.slice(5));
          } catch {
            continue;
          }
          const text = (event.candidates?.[0]?.content?.parts || []).map((p) => (p.thought ? '' : p.text || '')).join('');
          if (!text) continue;
          if (!started) {
            started = true;
            clearTimeout(timer); // the reply has begun: let it finish
            res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Model': model });
          }
          res.write(text);
        }
      }
    } catch (err) {
      console.error(`[ai] chat: ${model} ${err.name}`);
    } finally {
      clearTimeout(timer);
    }
    // If it broke off halfway, the candidate already heard part of it: stop, do not restart.
    return started || undefined;
  });
  return done ? res.end() : res.status(503).json({ error: 'no model available' });
}

/** Structured output that matches `schema`. */
async function json(res, task, { system, prompt, schema, maxOutputTokens }) {
  const deadline = Date.now() + TIME[task].totalMs;
  const payload = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens, thinkingConfig: { thinkingLevel: TASKS[task].thinkingLevel }, responseMimeType: 'application/json', responseJsonSchema: schema },
  };
  const answer = await firstModel(task, async (model, { last }) => {
    const left = deadline - Date.now();
    const timeout = last ? left : Math.min(left, TIME[task].firstMs);
    if (timeout < 1000) return undefined;
    try {
      const upstream = await fetch(`${API}/${model}:generateContent`, geminiRequest(payload, AbortSignal.timeout(timeout)));
      if (!upstream.ok) return upstream;
      const data = await upstream.json();
      const text = (data.candidates?.[0]?.content?.parts || []).map((p) => (p.thought ? '' : p.text || '')).join('');
      return { result: JSON.parse(text), model };
    } catch (err) {
      console.error(`[ai] ${task}: ${model} ${err.name}`); // timeout, network or unusable answer
      return undefined;
    }
  });
  return answer ? res.status(200).json(answer) : res.status(503).json({ error: 'no model available' });
}

function review({ problem, language, code, analysis }, res) {
  return json(res, 'review', {
    system: REVIEW_SYSTEM,
    prompt: reviewPrompt(problem, { code, language }, analysis),
    schema: REVIEW_SCHEMA,
    maxOutputTokens: 4096,
  });
}

function report({ problem, interview }, res) {
  return json(res, 'report', {
    system: REPORT_SYSTEM,
    prompt: reportPrompt(interview, problem, metricsOf(interview, problem)),
    schema: REPORT_SCHEMA,
    maxOutputTokens: 16384,
  });
}

// Each action checks its input first (`parse`), so a bad request never uses up a limit.
const CONTINUES = 'The built-in interviewer will continue your interview.';
const ACTIONS = {
  chat: { parse: chatRequest, run: chat, rules: RULES, instead: CONTINUES },
  report: { parse: reportRequest, run: report, rules: [REPORT_RULE, ...RULES], instead: 'This report uses the built-in checks.' },
  review: {
    parse(body) {
      const request = reviewRequest(body);
      // The same cheap check the browser made: without a finding there is nothing to ask the model.
      const candidate = interruptionCandidate(request.problem, request.code, request.language);
      return candidate && { ...request, analysis: candidate.analysis };
    },
    run: review,
    rules: RULES,
    instead: CONTINUES,
  },
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  // Without a store to count in there are no limits, so the model stays off.
  const configured = Boolean(KEY) && storeConfigured();
  const visitor = visitorOf(req, res);
  if (req.method === 'GET') return res.status(200).json({ configured });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  if (!sameSite(req)) return res.status(403).json({ error: 'forbidden' });

  const { body, error, status } = readBody(req, LIMITS.bodyChars);
  if (error) return res.status(status).json({ error });
  if (!Object.hasOwn(ACTIONS, body.action)) return res.status(400).json({ error: 'unknown action' });
  if (!configured) return res.status(503).json({ error: 'not configured' });

  const action = ACTIONS[body.action];
  let request;
  try {
    request = action.parse(body);
  } catch (err) {
    if (err instanceof BadRequest) return res.status(400).json({ error: err.message });
    console.error(`[ai] ${err.message}`);
    return res.status(500).json({ error: 'internal error' });
  }
  if (!request) return res.status(200).json({ result: null });

  const refuse = (reason, retryAfter) => {
    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({ error: `${reason} ${action.instead}`, limited: true, retryAfter });
  };
  try {
    const quota = await takeQuota(req, visitor, action.rules);
    if (!quota.ok) return refuse(quota.rule.message, quota.retryAfter);
    return await action.run(request, res);
  } catch (err) {
    if (err instanceof NoQuota) return refuse(err.message, err.retryAfter);
    // No counting, no model: otherwise an outage of the store would remove every limit.
    console.error(`[ai] ${err.message}`);
    return refuse('The AI interviewer is unavailable right now.', 60);
  }
}
