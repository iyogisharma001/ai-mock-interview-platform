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
// Redis settings described in _guard.mjs. Optional: AI_MODEL, AI_MODEL_FALLBACKS (comma-separated)
// and AI_DAILY_CAP. Redeploy after changing any of them.
import {
  editorSnapshot, interruptionCandidate, metricsOf, REPORT_SCHEMA, REPORT_SYSTEM, reportPrompt, REVIEW_SCHEMA, REVIEW_SYSTEM,
  reviewPrompt, systemFor, turnEvent,
} from '../server/src/services/interviewerScript.js';
import { readBody, sameSite, storeConfigured, takeQuota } from './_guard.mjs';
import { BadRequest, chatRequest, LIMITS, reportRequest, reviewRequest } from './_requests.mjs';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
// GEMINI_API_KEY is the documented name; any variable whose name mentions both "gemini" and "key"
// (for example Vercel_Gemini_API_Key) is accepted too, so a differently named setting still works.
const looseKeyName = Object.keys(process.env).find((name) => /gemini/i.test(name) && /key/i.test(name) && process.env[name]?.trim());
const KEY = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || (looseKeyName && process.env[looseKeyName]) || '').trim();
const MODELS = [...new Set([process.env.AI_MODEL || 'gemini-3.8-flash', ...(process.env.AI_MODEL_FALLBACKS || 'gemini-3.5-flash,gemini-3.1-flash-lite').split(',')]
  .map((m) => m.trim()).filter((m) => /^[a-z0-9.-]+$/.test(m)))];

const FIRST_WORD_TIMEOUT_MS = 8000;
const REVIEW_BUDGET_MS = 18_000;
const REPORT_BUDGET_MS = 55_000;

export const config = { maxDuration: 60 };

const DAY = 86_400;
const dailyCap = Number(process.env.AI_DAILY_CAP);
const RULES = [
  { name: 'ai:minute', limit: 20, windowSec: 60, message: 'You are talking to the AI interviewer very quickly.' },
  { name: 'ai:day', limit: 400, windowSec: DAY, message: 'You have used today\'s AI interviewer allowance.' },
  { name: 'ai:all', limit: dailyCap > 0 ? dailyCap : 1000, windowSec: DAY, shared: true, message: 'The AI interviewer has reached its limit for today.' },
];
const REPORT_RULE = { name: 'ai:report', limit: 20, windowSec: DAY, message: 'You have used today\'s AI report allowance.' };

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

const retryable = (status) => status === 404 || status === 400 || status === 429 || status >= 500;

/** Stream the reply as plain text. Falls through the model list until one starts answering. */
async function chat({ problem, language, candidateName, history, turn, editor }, res) {
  const ctx = { problem, language, candidateName };
  const messages = [
    ...history.map((h) => (h.role === 'assistant' ? h : { role: 'user', content: turnEvent(ctx, h.turn) })),
    { role: 'user', content: turnEvent(ctx, turn) + editorSnapshot(editor && { ...editor, language }) },
  ];
  const payload = {
    systemInstruction: { parts: [{ text: systemFor(ctx) }] },
    contents: toContents(messages),
    generationConfig: { maxOutputTokens: 1024, temperature: 0.7, thinkingConfig: { thinkingBudget: 0 } },
  };
  for (const model of MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FIRST_WORD_TIMEOUT_MS);
    let started = false;
    try {
      const upstream = await fetch(`${API}/${model}:streamGenerateContent?alt=sse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (!upstream.ok) {
        clearTimeout(timer);
        if (retryable(upstream.status)) continue;
        return res.status(502).json({ error: `model error ${upstream.status}` });
      }
      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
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
      clearTimeout(timer);
      if (started) return res.end();
    } catch {
      clearTimeout(timer);
      if (started) return res.end(); // the candidate already heard part of it: stop, do not restart
    }
  }
  return res.status(503).json({ error: 'no model available' });
}

/** Structured output that matches `schema`. All the models tried share `budgetMs`. */
async function json(res, { system, prompt, schema, thinkingBudget, maxOutputTokens, budgetMs }) {
  const deadline = Date.now() + budgetMs;
  const payload = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens, temperature: 0.2, thinkingConfig: { thinkingBudget }, responseMimeType: 'application/json', responseJsonSchema: schema },
  };
  for (const model of MODELS) {
    const left = deadline - Date.now();
    if (left < 1000) break;
    try {
      const upstream = await fetch(`${API}/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(left),
      });
      if (!upstream.ok) {
        if (retryable(upstream.status)) continue;
        return res.status(502).json({ error: `model error ${upstream.status}` });
      }
      const data = await upstream.json();
      const text = (data.candidates?.[0]?.content?.parts || []).map((p) => (p.thought ? '' : p.text || '')).join('');
      return res.status(200).json({ result: JSON.parse(text), model });
    } catch {
      /* timeout, network or unusable answer: try the next model */
    }
  }
  return res.status(503).json({ error: 'no model available' });
}

function review({ problem, language, code, analysis }, res) {
  return json(res, {
    system: REVIEW_SYSTEM,
    prompt: reviewPrompt(problem, { code, language }, analysis),
    schema: REVIEW_SCHEMA,
    thinkingBudget: 1024,
    maxOutputTokens: 4096,
    budgetMs: REVIEW_BUDGET_MS,
  });
}

function report({ problem, interview }, res) {
  return json(res, {
    system: REPORT_SYSTEM,
    prompt: reportPrompt(interview, problem, metricsOf(interview, problem)),
    schema: REPORT_SCHEMA,
    thinkingBudget: -1,
    maxOutputTokens: 16384,
    budgetMs: REPORT_BUDGET_MS,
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

  let quota;
  try {
    quota = await takeQuota(req, action.rules);
  } catch (err) {
    // No counting, no model: otherwise an outage of the store would remove every limit.
    console.error(`[ai] ${err.message}`);
    quota = { ok: false, retryAfter: 60, rule: { message: 'The AI interviewer is unavailable right now.' } };
  }
  if (!quota.ok) {
    res.setHeader('Retry-After', String(quota.retryAfter));
    return res.status(429).json({ error: `${quota.rule.message} ${action.instead}`, limited: true, retryAfter: quota.retryAfter });
  }
  return action.run(request, res);
}
