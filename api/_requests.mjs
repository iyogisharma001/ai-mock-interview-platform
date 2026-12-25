// Turns the browser's requests to /api/ai into clean, size-limited values. Everything that arrives
// is untrusted: unknown fields are dropped, wrong types are refused, long text is cut, and anything
// the catalogue already knows (tests, hints, targets) is looked up here instead of being believed.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const LANGUAGES = ['python', 'javascript', 'cpp', 'markdown'];
const RUN_STATUSES = ['accepted', 'completed', 'wrong_answer', 'runtime_error', 'compile_error', 'timeout', 'memory_limit', 'unavailable'];

export const LIMITS = {
  bodyChars: 250_000,
  codeChars: 64_000,
  messageChars: 4000,
  historyTurns: 40,
  historyChars: 40_000,
  transcriptEntries: 400,
  transcriptChars: 80_000,
  runs: 100,
  outputChars: 1200,
};

export class BadRequest extends Error {}

let problems = null;
/** The catalogue entry for a slug, from the same file the site itself uses. */
export function findProblem(slug) {
  if (!problems) {
    const files = [path.join(process.cwd(), 'client', 'public', 'catalogue.json'), new URL('../client/public/catalogue.json', import.meta.url)];
    for (const file of files) {
      try {
        problems = new Map(JSON.parse(readFileSync(file, 'utf8')).problems.map((p) => [p.slug, p]));
        break;
      } catch {
        /* try the next location */
      }
    }
    if (!problems) throw new Error('The problem catalogue is missing from the deployment');
  }
  const problem = typeof slug === 'string' ? problems.get(slug) : null;
  if (!problem) throw new BadRequest('unknown problem');
  return problem;
}

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
function text(value, max, name) {
  if (typeof value !== 'string') throw new BadRequest(`${name} must be text`);
  return value.slice(0, max);
}
const optionalText = (value, max, name) => (value === undefined || value === null ? '' : text(value, max, name));
const count = (value, max) => (Number.isFinite(value) ? Math.max(0, Math.min(Math.round(value), max)) : 0);
function oneOf(value, allowed, name) {
  if (!allowed.includes(value)) throw new BadRequest(`unknown ${name}`);
  return value;
}
function list(value, max, name) {
  if (!Array.isArray(value)) throw new BadRequest(`${name} must be a list`);
  return value.slice(-max);
}
function code(value) {
  if (typeof value !== 'string') throw new BadRequest('code must be text');
  if (value.length > LIMITS.codeChars) throw new BadRequest('code is too long');
  return value;
}

/** Keep the newest items whose text fits in `maxChars`. */
function newest(items, maxChars, size) {
  let left = maxChars;
  let from = items.length;
  while (from > 0 && size(items[from - 1]) <= left) {
    from -= 1;
    left -= size(items[from]);
  }
  return items.slice(from);
}

const preview = (value) => {
  const json = JSON.stringify(value) ?? 'undefined';
  return json.length > 300 ? `${json.slice(0, 300)}…` : json;
};

/** Rebuild a run result. Test inputs and expected values come from the catalogue, never the request. */
function runResult(raw, problem) {
  if (!isObject(raw)) throw new BadRequest('result is missing');
  const tests = problem.testCases || [];
  const scratch = raw.mode === 'scratch';
  const failures = (Array.isArray(raw.failures) ? raw.failures.slice(0, 2) : []).filter((f) => isObject(f) && tests[f.index] && !tests[f.index].hidden);
  return {
    mode: scratch ? 'scratch' : 'tests',
    status: oneOf(raw.status, RUN_STATUSES, 'run status'),
    passed: count(raw.passed, tests.length),
    total: tests.length,
    durationMs: count(raw.durationMs, 600_000),
    timedOut: raw.timedOut === true,
    error: optionalText(raw.error, 600, 'error'),
    stderr: optionalText(raw.stderr, LIMITS.outputChars, 'stderr'),
    stdoutTail: optionalText(raw.stdoutTail, LIMITS.outputChars, 'stdoutTail'),
    limits: { timeoutMs: 5000 },
    results: [
      ...failures.map((f) => ({
        index: f.index, passed: false, hidden: false, input: preview(tests[f.index].input), expected: preview(tests[f.index].expected),
        actual: f.actual === undefined || f.actual === null ? undefined : text(f.actual, 301, 'actual'),
        status: optionalText(f.status, 20, 'status'), error: optionalText(f.error, 600, 'error'),
      })),
      ...Array.from({ length: count(raw.hiddenFails, tests.filter((t) => t.hidden).length) }, () => ({ passed: false, hidden: true })),
    ],
  };
}

const TURNS = {
  greeting: () => ({}),
  review: () => ({}),
  message: (raw) => ({ text: text(raw.text, LIMITS.messageChars, 'text') }),
  run: (raw, problem) => ({ result: runResult(raw.result, problem) }),
  hint: (raw, problem) => ({ index: count(raw.index, Math.max(0, problem.hints.length - 1)) }),
  interruption: (raw) => ({ startLine: count(raw.startLine, 10_000), endLine: count(raw.endLine, 10_000), timeComplexity: text(raw.timeComplexity, 40, 'timeComplexity') }),
};

/** Something that happened in the interview: one of a fixed set of types with known fields. */
function turn(raw, problem) {
  if (!isObject(raw) || !Object.hasOwn(TURNS, raw.type)) throw new BadRequest('unknown turn');
  return { type: raw.type, ...TURNS[raw.type](raw, problem) };
}

export function chatRequest(body) {
  const problem = findProblem(body.slug);
  const history = list(body.history ?? [], LIMITS.historyTurns, 'history').map((h) => {
    if (!isObject(h)) throw new BadRequest('bad history entry');
    if (h.role === 'assistant') return { role: 'assistant', content: text(h.content, LIMITS.messageChars, 'content') };
    if (h.role !== 'user') throw new BadRequest('unknown role');
    // Interviews saved before turns were structured hold plain text: treat it as something said.
    return { role: 'user', turn: turn(typeof h.content === 'string' ? { type: 'message', text: h.content } : h.turn, problem) };
  });
  return {
    problem,
    language: oneOf(body.language, LANGUAGES, 'language'),
    candidateName: text(body.candidateName, 80, 'candidateName'),
    history: newest(history, LIMITS.historyChars, (h) => JSON.stringify(h).length),
    turn: turn(body.turn, problem),
    editor: isObject(body.editor) ? { code: code(body.editor.code), cursorLine: Math.max(1, count(body.editor.cursorLine, 100_000)) } : null,
  };
}

export function reviewRequest(body) {
  return { problem: findProblem(body.slug), language: oneOf(body.language, LANGUAGES, 'language'), code: code(body.code) };
}

export function reportRequest(body) {
  const problem = findProblem(body.slug);
  const raw = body.interview;
  if (!isObject(raw)) throw new BadRequest('interview is missing');
  const date = (value, name) => {
    const at = new Date(typeof value === 'string' ? value : NaN);
    if (Number.isNaN(at.getTime())) throw new BadRequest(`${name} must be a date`);
    return at.toISOString();
  };
  const transcript = list(raw.transcript, LIMITS.transcriptEntries, 'transcript').map((t) => {
    if (!isObject(t)) throw new BadRequest('bad transcript entry');
    return {
      role: oneOf(t.role, ['candidate', 'interviewer', 'system'], 'role'),
      kind: t.kind === 'interruption' ? 'interruption' : 'message',
      text: text(t.text, LIMITS.messageChars, 'text'),
    };
  });
  return {
    problem,
    interview: {
      language: oneOf(raw.language, LANGUAGES, 'language'),
      startedAt: date(raw.startedAt, 'startedAt'),
      endedAt: date(raw.endedAt, 'endedAt'),
      finalCode: code(raw.finalCode),
      transcript: newest(transcript, LIMITS.transcriptChars, (t) => t.text.length + 20),
      runs: list(raw.runs, LIMITS.runs, 'runs').map((r) => {
        if (!isObject(r)) throw new BadRequest('bad run entry');
        return { status: oneOf(r.status, RUN_STATUSES, 'run status'), passed: count(r.passed, problem.testCases.length), total: problem.testCases.length, durationMs: count(r.durationMs, 600_000) };
      }),
      interruptions: count(raw.interruptions, 1000),
      hintsUsed: count(raw.hintsUsed, problem.hints.length),
    },
  };
}
