// Vercel serverless function: compiles and runs C++ for the hosted site when the main backend (with
// its Docker sandbox) is offline. The code is built with the same test harness the sandbox uses and
// compiled by a public compiler service: Wandbox first, Compiler Explorer if Wandbox fails.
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

export const config = { maxDuration: 30 };

const MAX_CODE_CHARS = 64_000;
const MAX_TESTS_CHARS = 2_000_000;
const SERVICE_TIMEOUT_MS = 20_000;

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

/** Only this site may use the function from a browser. */
function sameSite(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers['x-forwarded-host'] || new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

async function post(url, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SERVICE_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// Each service returns { compiled, compileOutput, stdout, stderr, exitCode, timedOut }.
async function wandbox(source, stdin) {
  const data = await post('https://wandbox.org/api/compile.json', {
    compiler: 'gcc-13.2.0',
    code: source,
    stdin,
    options: '',
    'compiler-option-raw': '-std=c++17\n-O2\n-w',
    save: false,
  });
  // Warnings are off (-w), so any compiler diagnostics mean the build failed.
  const failedToBuild = /error/i.test(data.compiler_error || '') && !data.program_message;
  return {
    compiled: !failedToBuild,
    compileOutput: data.compiler_error || '',
    stdout: data.program_output || '',
    stderr: data.program_error || '',
    exitCode: data.status === undefined ? null : Number(data.status),
    signal: data.signal || '',
    timedOut: /killed|timeout/i.test(String(data.signal || '')),
  };
}

async function compilerExplorer(source, stdin) {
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
  });
  const text = (lines) => (lines || []).map((l) => l.text).join('\n');
  const build = data.buildResult || {};
  return {
    compiled: build.code === 0,
    compileOutput: text(build.stderr),
    stdout: text(data.stdout),
    stderr: text(data.stderr),
    exitCode: typeof data.code === 'number' ? data.code : null,
    signal: '',
    timedOut: Boolean(data.timedOut),
  };
}

const SERVICES = [['wandbox', wandbox], ['compiler-explorer', compilerExplorer]];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ ok: true, services: SERVICES.map(([name]) => name) });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  if (!sameSite(req)) return res.status(403).json({ error: 'forbidden' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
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
    source = scratch ? code : cppSingleFile(loadHarness(), code, body.functionName, body.signature);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const started = Date.now();
  let result = null;
  let service = null;
  const failures = [];
  for (const [name, run] of SERVICES) {
    try {
      // The harness reads the sentinel from argv; services don't pass arguments, so it goes into the source.
      const program = scratch ? source : source.replace('const string sentinel = argc > 1 ? argv[1] : "";', `const string sentinel = "${sentinel}";`);
      result = await run(program, scratch ? '' : stdinTests);
      service = name;
      break;
    } catch (err) {
      failures.push(`${name}: ${err.message}`);
    }
  }
  if (!result) return res.status(503).json({ error: 'The C++ compiler service is busy. Try again in a moment.', details: failures });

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
