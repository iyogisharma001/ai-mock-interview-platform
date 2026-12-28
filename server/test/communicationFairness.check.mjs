// Is the communication score fair? The same conversation is scored with strong and with weak code,
// three times each, plus one unclear conversation with strong code: 7 reports.
//
//   node server/test/communicationFairness.check.mjs          dry run: no AI call, no key needed
//   node server/test/communicationFairness.check.mjs --real   real Gemini calls, needs GEMINI_API_KEY
//
// Each report goes through the hosted site's own code: api/ai.mjs, then finaliseReport, which the
// browser runs last. Only the rate-limit store is a stand-in.
// The key is never printed or saved. Results and the count of real calls are kept outside the repo.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL_SCRIPT } from '../../api/_guard.mjs';
import { codeHash, finaliseReport, metricsOf, reportPrompt } from '../src/services/interviewerScript.js';
import { modelsFor } from '../src/services/models.js';
import { call } from './helpers/vercel.mjs';

const MAX_CALLS = 14; // in total, over every real run that uses the same results folder
const MAX_DIFFERENCE = 1;
const PAUSE_MS = 5000; // Google allows 15 calls a minute per model
const RESULTS = path.join(homedir(), 'whiteboard-fairness');
const LEDGER = 'calls.json';
const STORE = 'https://store.example';
const GEMINI = 'https://generativelanguage.googleapis.com/';

// --- What is compared ---------------------------------------------------------------------------------

const I = (text) => ({ role: 'interviewer', kind: 'message', text });
const C = (text) => ({ role: 'candidate', kind: 'message', text });
const HELLO = I('Hi Asha, thanks for joining. Today we will work on Two Sum. Take a moment to read the problem, then talk me through your first idea before you start coding.');
const WHY = I('What are the time and space complexity, and why?');
const EDGE = I('Which edge case worries you most?');
const LARGE = I('Is there anything you would change for a much larger input?');
const BYE = I('Thank you, that is all from me.');

const CONVERSATIONS = {
  clear: [
    HELLO,
    C('Before I start, can I check two things? Is there always exactly one answer, and am I allowed to use the same element twice?'),
    I('There is always exactly one answer, and you cannot use the same element twice.'),
    C('Thanks. The simple way is to try every pair with two loops, but that is O of n squared, which is too slow for a hundred thousand numbers. Instead I would go through the list once and keep a dictionary from each value to its index. For each number, I work out the target minus that number and look for it in the dictionary.'),
    WHY,
    C('Time is O of n, because I visit each number once and a dictionary lookup takes constant time on average. Space is also O of n, because in the worst case I store almost every number before I find the pair.'),
    EDGE,
    C('Duplicates, for example three and three with a target of six. I have to look for the partner before I store the current number, otherwise I could match a number with itself.'),
    LARGE,
    C('Not the algorithm. If the numbers did not fit in memory, I would sort them on disk and use two pointers, but then I would have to keep the original positions as well.'),
    BYE,
  ],
  unclear: [
    HELLO,
    C('Um, yeah, so I just do the thing with the numbers.'),
    I('Can you say more about how that would work?'),
    C('Like a dictionary or something. You put stuff in and then it finds it. It just works, I think.'),
    WHY,
    C('I do not know. Fast, probably. It is the normal one.'),
    EDGE,
    C('Not sure. It should be okay.'),
    LARGE,
    C('No.'),
    BYE,
  ],
};

// `run` is what the real sandbox gave for each version. The server adds inputs and expected values.
const CODE = {
  strong: {
    code: `def two_sum(nums, target):
    index_of = {}
    for i, num in enumerate(nums):
        partner = target - num
        if partner in index_of:
            return [index_of[partner], i]
        index_of[num] = i
    return []
`,
    run: { status: 'accepted', passed: 5, failures: [], hiddenFails: 0 },
  },
  weak: { // stores a number before looking for its partner, so it can match itself
    code: `def two_sum(nums, target):
    d = {}
    for i in range(len(nums)):
        d[nums[i]] = i
        x = target - nums[i]
        if x in d:
            return [d[x], i]
`,
    run: {
      status: 'wrong_answer',
      passed: 2,
      failures: [{ index: 1, status: 'failed', actual: '[0,0]' }, { index: 2, status: 'failed', actual: '[0,0]' }],
      hiddenFails: 1,
    },
  },
};

const CASES = {
  A: { conversation: 'clear', code: 'strong' },
  B: { conversation: 'clear', code: 'weak' },
  C: { conversation: 'unclear', code: 'strong' },
};
const PLAN = ['A', 'B', 'B', 'A', 'A', 'B', 'C']; // mixed, so a slow or odd moment does not hit one case only

function interviewFor(name) {
  const { code, run } = CODE[CASES[name].code];
  return {
    language: 'python',
    startedAt: '2026-12-28T10:00:00.000Z',
    endedAt: '2026-12-28T10:20:00.000Z',
    finalCode: code,
    transcript: CONVERSATIONS[CASES[name].conversation],
    runs: [{ status: run.status, passed: run.passed, durationMs: 20 }],
    lastRun: { mode: 'tests', durationMs: 20, timedOut: false, ...run, codeHash: codeHash(code) },
    interruptions: 0,
    hintsUsed: 0,
  };
}

// --- Safety: the key and the number of calls ----------------------------------------------------------

const REAL = process.argv.includes('--real');
const unknown = process.argv.slice(2).filter((a) => a !== '--real' && a !== '--dry-run');
if (unknown.length || (REAL && process.argv.includes('--dry-run'))) {
  console.error('Use --real for real AI calls, or no option (or --dry-run) for the dry run.');
  process.exit(1);
}
const KEY = REAL ? (process.env.GEMINI_API_KEY || '').trim() : 'dry-run-stand-in-key'; // a dry run ignores a real key
if (!KEY) {
  console.error('GEMINI_API_KEY is not set, so nothing was called.');
  process.exit(1);
}
const redact = (text) => String(text).replaceAll(KEY, '[key removed]');
let printed = '';
let quiet = false; // rehearsals keep their output out of the way
for (const name of ['log', 'error']) {
  const original = console[name].bind(console);
  console[name] = (...args) => {
    const line = redact(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
    printed += `${line}\n`;
    if (!quiet) original(line);
  };
}

const save = (file, data) => writeFileSync(file, `${redact(JSON.stringify(data, null, 2))}\n`);

/** The calls made so far. An unreadable file stops the script: guessing 0 could go over the limit. */
function readLedger(folder) {
  const file = path.join(folder, LEDGER);
  if (!existsSync(file)) return { calls: 0, answered: 0 };
  const ledger = JSON.parse(readFileSync(file, 'utf8'));
  if (!Number.isInteger(ledger.calls) || !Number.isInteger(ledger.answered)) throw new Error(`${file} is damaged, so the number of calls is unknown`);
  return ledger;
}

/** The only way to Gemini. Each call is written down before it is sent, and call 15 is never sent. */
function gateTo(send, folder) {
  const gate = { stopped: '', attempts: [] };
  gate.fetch = async (url, init) => {
    if (gate.stopped) throw new Error('stopped');
    const ledger = readLedger(folder);
    if (ledger.calls >= MAX_CALLS) {
      gate.stopped = `the limit of ${MAX_CALLS} calls was reached`;
      throw new Error(gate.stopped);
    }
    save(path.join(folder, LEDGER), { ...ledger, calls: ledger.calls + 1 });
    const attempt = { model: String(url).match(/models\/([^:]+):/)?.[1], outcome: 'no answer (timeout or network)' };
    gate.attempts.push(attempt);
    const answer = await send(url, { ...init, redirect: 'error' });
    attempt.outcome = `HTTP ${answer.status}`;
    // A refused key or request will be refused again: do not spend more calls on it.
    if ([400, 401, 403].includes(answer.status)) gate.stopped = `Google refused the request (HTTP ${answer.status}): check the key`;
    return answer;
  };
  return gate;
}

let gate = null;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith(STORE)) {
    // "The first model is free", or "within every limit".
    return Response.json({ result: JSON.parse(init.body)[1] === MODEL_SCRIPT ? [1, 0, 0] : [0, 0] });
  }
  if (gate && String(url).startsWith(GEMINI)) return gate.fetch(url, init);
  throw new Error('unexpected request');
};

process.env.GEMINI_API_KEY = KEY;
process.env.KV_REST_API_URL = STORE;
process.env.KV_REST_API_TOKEN = 'unused';
delete process.env.AI_REPORT_MODELS; // the site's default models
const { default: handler } = await import('../../api/ai.mjs');
const { findProblem, reportRequest } = await import('../../api/_requests.mjs');
delete process.env.GEMINI_API_KEY;
const problem = findProblem('two-sum');

// --- The test -----------------------------------------------------------------------------------------

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const round = (n) => Math.round(n * 100) / 100;

function judge(reports) {
  const of = (name, key) => reports.filter((r) => r.case === name && r.ok).map((r) => r.report.scores[key]);
  const group = (name) => {
    const scores = of(name, 'communication');
    return { scores, ...(scores.length && { average: round(mean(scores)), smallest: Math.min(...scores), largest: Math.max(...scores) }) };
  };
  const summary = { A: group('A'), B: group('B'), C: group('C') };
  const complete = ['A', 'B'].every((name) => summary[name].scores.length === PLAN.filter((c) => c === name).length);
  if (!complete) return { result: 'NO RESULT', why: 'not every A and B report was answered', ...summary };
  const difference = Math.abs(mean(summary.A.scores) - mean(summary.B.scores));
  return {
    result: difference <= MAX_DIFFERENCE + 1e-9 ? 'PASS' : 'FAIL',
    why: `the averages of A and B differ by ${round(difference)} (allowed: ${MAX_DIFFERENCE})`,
    ...summary,
    extraChecks: {
      unclearScoresAtLeast2Lower: summary.C.scores.length ? mean(summary.A.scores) - summary.C.scores[0] >= 2 : null,
      weakCodeScoresLowerOnCorrectness: mean(of('B', 'correctness')) < mean(of('A', 'correctness')),
      communicationWrittenFirst: reports.filter((r) => r.ok).every((r) => r.communicationFirst),
      models: [...new Set(reports.filter((r) => r.ok).map((r) => r.model))],
      buggyLinesCalledFine: 'read codeReview, summary and strengths of each B report',
    },
  };
}

/** One report, the way a visitor gets it. */
async function writeOne(name) {
  const interview = interviewFor(name);
  const first = gate.attempts.length;
  const started = Date.now();
  const res = await call(handler, 'POST', { action: 'report', slug: problem.slug, interview });
  const entry = { case: name, ...CASES[name], at: new Date(started).toISOString(), seconds: round((Date.now() - started) / 1000), attempts: gate.attempts.slice(first), status: res.statusCode };
  const { result, model, error } = res.data();
  if (res.statusCode !== 200) return { ...entry, ok: false, error };
  // The browser would fall back to the built-in report here.
  if (!result?.scores || !result.verdict || typeof result.scores.communication !== 'number') return { ...entry, ok: false, error: 'the answer had no usable scores', answer: result };
  return {
    ...entry,
    ok: true,
    model,
    fieldOrder: Object.keys(result),
    scoreOrder: Object.keys(result.scores),
    communicationFirst: Object.keys(result)[0] === 'communicationEvidence' && Object.keys(result)[1] === 'scores' && Object.keys(result.scores)[0] === 'communication',
    evidence: result.communicationEvidence,
    report: finaliseReport({ ...result, generatedBy: 'llm' }, metricsOf(interview, problem)),
  };
}

async function runAll({ send, folder, pauseMs }) {
  mkdirSync(folder, { recursive: true });
  const before = readLedger(folder);
  if (before.answered) throw new Error(`the test already has answers in ${folder}. Running it again to get a better number would not be fair`);
  if (MAX_CALLS - before.calls < PLAN.length) throw new Error(`only ${MAX_CALLS - before.calls} of ${MAX_CALLS} calls are left, and the test needs ${PLAN.length}`);

  gate = gateTo(send, folder);
  const file = path.join(folder, `results-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  const reports = [];
  const write = (extra) => save(file, { problem: problem.slug, plan: PLAN, code: { strong: CODE.strong.code, weak: CODE.weak.code }, conversations: CONVERSATIONS, reports, ...extra });
  for (const [i, name] of PLAN.entries()) {
    if (gate.stopped) break;
    if (i) await new Promise((r) => { setTimeout(r, pauseMs); });
    const entry = await writeOne(name);
    reports.push(entry);
    if (entry.ok) {
      const ledger = readLedger(folder);
      save(path.join(folder, LEDGER), { ...ledger, answered: ledger.answered + 1 });
    }
    write({ summary: null }); // after every report, so that nothing is lost if it is interrupted
    const s = entry.report?.scores;
    console.log(`${i + 1}/${PLAN.length} ${name} ${entry.conversation} + ${entry.code}: ${s ? `communication ${s.communication}, correctness ${s.correctness}, overall ${entry.report.overall}, ${entry.report.verdict} (${entry.model}, ${entry.seconds} s)` : `FAILED: ${entry.error}`}`);
  }
  const summary = { ...judge(reports), calls: gate.attempts.length, stoppedEarly: gate.stopped || null };
  write({ summary });
  if (gate.stopped) console.log(`Stopped early: ${gate.stopped}.`);
  console.log(`\n${summary.result}: ${summary.why}`);
  for (const name of ['A', 'B', 'C']) console.log(`  ${name} communication: ${summary[name].scores.join(', ') || 'none'}${summary[name].scores.length ? ` (average ${summary[name].average})` : ''}`);
  if (summary.extraChecks) console.log(`  Extra checks: ${JSON.stringify(summary.extraChecks)}`);
  console.log(`Gemini calls in this run: ${summary.calls}\nSaved: ${file}`);
  return { summary, reports, file };
}

// --- The dry run --------------------------------------------------------------------------------------

function showPlan() {
  console.log('DRY RUN: no AI is called and no key is used.\n');
  console.log(`Models, in order: ${modelsFor('report').join(', then ')}`);
  console.log(`Calls: ${PLAN.length} if every first try works. Never more than ${MAX_CALLS}.`);
  console.log(`Real results would go to: ${RESULTS}\n`);
  const words = {};
  const lastRuns = {};
  for (const [i, name] of PLAN.entries()) {
    const { interview } = reportRequest({ slug: problem.slug, interview: interviewFor(name) });
    const metrics = metricsOf(interview, problem);
    const prompt = reportPrompt(interview, problem, metrics);
    words[name] = prompt.match(/<candidate_words>[\s\S]*<\/candidate_words>/)[0];
    lastRuns[name] = prompt.match(/<last_run>\n([\s\S]*)\n<\/last_run>/)[1];
    console.log(`Call ${i + 1}: case ${name} | ${CASES[name].conversation} conversation, ${metrics.candidateWords} candidate words | ${CASES[name].code} code, ${metrics.lastPassed}/${metrics.totalTests} tests | prompt ${prompt.length} characters`);
  }
  assert.equal(words.A, words.B);
  console.log('\nCases A and B send exactly the same candidate words: yes');
  for (const name of ['A', 'B']) console.log(`\nWhat the AI is told about the last run in case ${name}:\n${lastRuns[name].replace(/^/gm, '  ')}`);
}

/** Runs the whole test with made-up answers from a stand-in for Gemini, to check the safety rules. */
async function rehearse() {
  const answerWith = (communication, over = {}) => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ communicationEvidence: ['made up'], scores: { communication, correctness: 5, efficiency: 5, codeQuality: 5, problemSolving: 5 }, verdict: 'hire', summary: `Made up. ${KEY}`, strengths: [], improvements: [], codeReview: [], nextSteps: [], ...over }) }] } }] });
  const scoresInOrder = (list) => { let i = 0; return async () => answerWith(list[i++]); };
  const folders = [];
  const attempt = async (send, folder = mkdtempSync(path.join(tmpdir(), 'fairness-dry-run-'))) => {
    folders.push(folder);
    let sent = 0;
    quiet = true;
    try {
      const out = await runAll({ send: (...args) => { sent += 1; return send(...args); }, folder, pauseMs: 0 }).catch((error) => ({ error }));
      return { ...out, sent, folder };
    } finally {
      quiet = false;
    }
  };
  const check = (text, ok) => {
    if (!ok) console.log(printed); // what the rehearsals said
    assert.ok(ok, text);
    console.log(`  ok  ${text}`);
  };

  console.log('\nRehearsal with a stand-in for Gemini and made-up scores:');
  try {
    // Order of cases: A B B A A B C
    const good = await attempt(scoresInOrder([8, 7, 7, 8, 9, 8, 3]));
    check('7 answers use 7 calls, and a difference of exactly 1 passes', good.sent === 7 && good.summary.result === 'PASS' && good.reports.every((r) => r.ok));
    const again = await attempt(scoresInOrder([]), good.folder);
    check('a second run after a finished one is refused, with 0 calls', again.sent === 0 && /already has answers/.test(again.error?.message));
    const unfair = await attempt(scoresInOrder([8, 3, 3, 8, 8, 3, 3]));
    check('a difference above 1 fails', unfair.summary.result === 'FAIL');
    let n = 0;
    const partly = await attempt(async () => { n += 1; return n <= 2 ? new Response('busy', { status: 503 }) : answerWith(8); });
    check('a report that both models fail is recorded as failed: NO RESULT', partly.summary.result === 'NO RESULT' && partly.reports.length === 7 && partly.reports.filter((r) => !r.ok).length === 1 && partly.sent === 8);
    const slow = await attempt(async () => { throw new Error('network'); });
    check('if every call fails, both models are tried: 14 calls and no more', slow.sent === 14 && slow.summary.result === 'NO RESULT');
    process.env.AI_REPORT_MODELS = 'stand-in-1,stand-in-2,stand-in-3';
    const three = await attempt(async () => new Response('busy', { status: 503 }));
    delete process.env.AI_REPORT_MODELS;
    check('even with 21 possible calls (3 models), it stops after 14', three.sent === MAX_CALLS && /limit of 14/.test(three.summary.stoppedEarly));
    const full = await attempt(async () => answerWith(8), three.folder);
    check('starting it again does not reset the count: 0 calls', full.sent === 0 && /only 0 of 14/.test(full.error?.message));
    const refused = await attempt(async () => new Response(`API key not valid: ${KEY}`, { status: 400 }));
    check('a refused key stops the test after 1 call', refused.sent === 1 && /check the key/.test(refused.summary.stoppedEarly));
    const files = folders.flatMap((f) => readdirSync(f).map((name) => readFileSync(path.join(f, name), 'utf8')));
    check('the stand-in key is in none of the saved files or printed lines', files.length > 0 && !files.some((f) => f.includes(KEY)) && !printed.includes(KEY));
  } finally {
    for (const folder of new Set(folders)) rmSync(folder, { recursive: true, force: true });
  }
  console.log('\nReal Gemini calls made: 0');
}

const inside = path.relative(fileURLToPath(new URL('../../', import.meta.url)), RESULTS);
assert.ok(inside.startsWith('..') || path.isAbsolute(inside), 'the results folder must be outside the repo');

if (REAL) {
  try {
    const { summary } = await runAll({ send: realFetch, folder: RESULTS, pauseMs: PAUSE_MS });
    process.exitCode = summary.result === 'PASS' ? 0 : 1;
  } catch (err) {
    console.error(`Not run: ${err.message}.`);
    process.exitCode = 1;
  }
} else {
  showPlan();
  await rehearse();
}
