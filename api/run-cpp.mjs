// Vercel serverless function: compiles and runs C++ for the hosted site when the main backend (with
// its Docker sandbox) is offline. The code is built with the same test harness the sandbox uses and
// compiled by a public compiler service: Compiler Explorer first, with Wandbox as the backup.
//
//   POST /api/run-cpp { code, functionName?, signature?, tests?: [inputs...] }
//     -> { status, compileError, records: [{index, ok, actual|error, ms}], stdout, stderr, durationMs, service }
//
// Without functionName/signature/tests the program is run as-is (scratch mode, its own main()).
// Expected answers are never sent here: the browser grades the returned values itself.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cppSingleFile } from '../server/src/services/sandbox/cppProgram.js';
import { readBody, sameSite, takeQuota, visitorOf } from './_guard.mjs';

export const config = { maxDuration: 30 };

const MAX_CODE_CHARS = 64_000;
const MAX_TESTS_CHARS = 2_000_000;
const MAX_BODY_CHARS = MAX_TESTS_CHARS + 2 * MAX_CODE_CHARS;

// Both services share one budget that ends before the function's own limit, so the visitor always
// gets an answer. Measured in December 2026 with the real harness: Compiler Explorer 0.5-2.5 s,
// Wandbox 3.5 s to over 50 s. So the backup joins in when the first has not answered in a few
// seconds, instead of waiting for it to fail, and whichever finishes first wins.
const TOTAL_BUDGET_MS = 25_000;
const BACKUP_AFTER_MS = 7000;

// The program stops itself after 5 seconds, like in the Docker sandbox. Without this an infinite
// loop would run until the service's own limit (about 20 s) and use up the whole budget.
const RUN_LIMIT = 'namespace sbx_limit { extern "C" unsigned alarm(unsigned) noexcept; static const unsigned armed = alarm(5); }\n';
const ALARM_EXIT_CODE = 142; // 128 + SIGALRM

const RULES = [
  { name: 'cpp:minute', per: 'browser', limit: 10, windowSec: 60 },
  { name: 'cpp:day', per: 'browser', limit: 200, windowSec: 86_400 },
  { name: 'cpp:ip:minute', per: 'address', limit: 40, windowSec: 60 },
  { name: 'cpp:ip:day', per: 'address', limit: 1000, windowSec: 86_400 },
];

let harness = null;
function loadHarness() {
  if (harness) return harness;
  const candidates = [
    path.join(process.cwd(), 'server', 'src', 'services', 'sandbox', 'harness.h'),
    new URL('../server/src/services/sandbox/harness.h', import.meta.url),
  ];
  for (const file of candidates) {
    try {
      harness = readFileSync(file, 'utf8');
      return harness;
    } catch {
      /* try the next location */
    }
  }
  throw new Error('C++ test harness is missing from the deployment');
}

async function post(url, body, signal) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res.json();
}

// Each service returns { compiled, compileOutput, stdout, stderr, exitCode, timedOut }.
async function wandbox(source, stdin, signal) {
  const data = await post('https://wandbox.org/api/compile.json', {
    compiler: 'gcc-13.2.0',
    code: source,
    stdin,
    options: '',
    'compiler-option-raw': '-std=c++17\n-O2\n-w',
    save: false,
  }, signal);
  if (data.status === undefined && !data.signal && !data.compiler_error) throw new Error('wandbox returned no result');
  // Warnings are off (-w), so any compiler diagnostics mean the build failed.
  const failedToBuild = /error/i.test(data.compiler_error || '') && !data.program_message;
  return {
    compiled: !failedToBuild,
    compileOutput: data.compiler_error || '',
    stdout: data.program_output || '',
    stderr: data.program_error || '',
    exitCode: data.status === undefined ? null : Number(data.status),
    signal: data.signal || '',
    timedOut: Number(data.status) === ALARM_EXIT_CODE || /killed|timeout|alarm/i.test(String(data.signal || '')),
  };
}

async function compilerExplorer(source, stdin, signal) {
  const data = await post('https://godbolt.org/api/compiler/g132/compile', {
    source,
    lang: 'c++',
    allowStoreCodeDebug: false,
    options: {
      userArguments: '-std=c++17 -O2 -w -fdiagnostics-color=never',
      executeParameters: { args: [], stdin },
      compilerOptions: { executorRequest: true },
      filters: { execute: true },
      tools: [],
      libraries: [],
    },
  }, signal);
  if (typeof data.buildResult?.code !== 'number') throw new Error('compiler-explorer returned no result');
  const text = (lines) => (lines || []).map((l) => l.text).join('\n');
  const build = data.buildResult;
  return {
    compiled: build.code === 0,
    compileOutput: text(build.stderr),
    stdout: text(data.stdout),
    stderr: text(data.stderr),
    exitCode: typeof data.code === 'number' ? data.code : null,
    signal: '',
    timedOut: Boolean(data.timedOut) || data.code === ALARM_EXIT_CODE,
  };
}

const SERVICES = [['compiler-explorer', compilerExplorer], ['wandbox', wandbox]];

/** Resolves to { service, result } from whichever service answers first, or { failures }. */
async function compileAndRun(program, stdin) {
  const controller = new AbortController();
  const budget = setTimeout(() => controller.abort(new Error('ran out of time')), TOTAL_BUDGET_MS);
  const failures = [];
  const ask = async ([service, run]) => {
    try {
      return { service, result: await run(program, stdin, controller.signal) };
    } catch (err) {
      failures.push(`${service}: ${err.message}`);
      throw err;
    }
  };
  let wait;
  try {
    const first = ask(SERVICES[0]);
    const slow = new Promise((resolve) => { wait = setTimeout(resolve, BACKUP_AFTER_MS); });
    // The backup starts when the first service fails or is slow, and not at all once it has answered.
    const backup = Promise.race([first.catch(() => null), slow]).then((answer) => answer || ask(SERVICES[1]));
    return await Promise.any([first, backup]);
  } catch {
    return { failures };
  } finally {
    clearTimeout(wait);
    clearTimeout(budget);
    controller.abort();
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ ok: true, services: SERVICES.map(([name]) => name) });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  if (!sameSite(req)) return res.status(403).json({ error: 'forbidden' });

  const { body, error, status: badStatus } = readBody(req, MAX_BODY_CHARS);
  if (error) return res.status(badStatus).json({ error });
  const code = String(body.code || '');
  if (!code.trim()) return res.status(400).json({ error: 'No code to run' });
  if (code.length > MAX_CODE_CHARS) return res.status(413).json({ error: 'Source file is too large' });
  const tests = Array.isArray(body.tests) ? body.tests : [];
  const stdinTests = JSON.stringify({ tests });
  if (stdinTests.length > MAX_TESTS_CHARS) return res.status(413).json({ error: 'Test input is too large' });

  const scratch = tests.length === 0;
  const sentinel = `__SBX_${randomBytes(12).toString('hex')}__`;
  let source;
  try {
    source = scratch ? `#line 1 "solution.cpp"\n${code}` : cppSingleFile(loadHarness(), code, body.functionName, body.signature);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  try {
    const quota = await takeQuota(req, visitorOf(req, res), RULES);
    if (!quota.ok) {
      res.setHeader('Retry-After', String(quota.retryAfter));
      const wait = quota.rule.windowSec > 60 ? 'Today\'s limit for running C++ here has been reached.' : `C++ is being run very often from here. Wait ${quota.retryAfter} seconds and run it again.`;
      return res.status(429).json({ error: wait, limited: true, retryAfter: quota.retryAfter });
    }
  } catch (err) {
    // Unlike the AI function this one spends no quota of ours, so it keeps working without the store.
    console.error(`[run-cpp] ${err.message}`);
  }

  const started = Date.now();
  // The harness reads the sentinel from argv; services don't pass arguments, so it goes into the source.
  const program = RUN_LIMIT + (scratch ? source : source.replace('const string sentinel = argc > 1 ? argv[1] : "";', `const string sentinel = "${sentinel}";`));
  const { result, service, failures } = await compileAndRun(program, scratch ? '' : stdinTests);
  if (!result) {
    console.error(`[run-cpp] ${failures.join('; ')}`);
    return res.status(503).json({ error: 'Your C++ code was not run: both compiler services are too slow or unavailable right now. Nothing is wrong with your code. Wait a minute and run it again.' });
  }

  if (!result.compiled) {
    return res.status(200).json({ status: 'compile_error', compileError: result.compileOutput.slice(0, 20_000), records: [], stdout: '', stderr: '', durationMs: Date.now() - started, service });
  }

  const records = [];
  let done = false;
  const stdoutLines = [];
  for (const line of result.stdout.split('\n')) {
    if (line.startsWith(sentinel)) {
      try {
        const msg = JSON.parse(line.slice(sentinel.length));
        if (msg.type === 'test') records[msg.index] = msg;
        else if (msg.type === 'done') done = true;
      } catch {
        /* malformed harness line */
      }
    } else stdoutLines.push(line);
  }
  while (stdoutLines.length && !stdoutLines[stdoutLines.length - 1]) stdoutLines.pop();

  let status = 'completed';
  if (result.timedOut) status = 'timeout';
  else if (!scratch && !done) status = 'runtime_error';
  else if (scratch && result.exitCode) status = 'runtime_error';

  return res.status(200).json({
    status,
    compileError: '',
    records,
    stdout: stdoutLines.join('\n').slice(-50_000),
    stderr: [result.stderr, result.signal].filter(Boolean).join('\n').slice(-20_000),
    exitCode: result.exitCode,
    durationMs: Date.now() - started,
    service,
  });
}
