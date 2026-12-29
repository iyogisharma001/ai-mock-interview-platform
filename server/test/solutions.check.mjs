// Proves the newer test suites in the real sandbox:
//   npm run test:solutions             correct solutions pass in all three languages, a common mistake fails
//   npm run test:solutions -- --slow   too-slow solutions run out of time (depends on the machine, so not in CI)
// SHARD=1/2 checks only the first of two equal parts, so the parts can run side by side.
// Correct Python and C++ solutions must also agree with the reference on 150 small random inputs.
import assert from 'node:assert/strict';
import { RUNNABLE, buildRunnable } from '../src/seed/catalog/runnable.js';
import { runInSandbox } from '../src/services/sandboxEngine.js';
import { SOLUTIONS } from './solutions/index.js';

const SLOW = process.argv.includes('--slow');
const shard = process.env.SHARD || '1/1';
const [part, parts] = shard.split('/').map(Number);
if (!/^\d+\/\d+$/.test(shard) || part < 1 || part > parts) throw new Error(`SHARD must look like 1/2, got "${shard}"`);
const RANDOM_INPUTS = 150;
// Half the time limit, so that a correct answer does not pass only on a good day. Counts the time spent
// in the solution, not starting the container, which depends on how busy the machine is.
const ROOM_MS = 2500;
const AT_ONCE = 3; // each sandbox may use half a CPU

function randomFrom(seed) {
  let s = seed;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
}

function jobsFor(title) {
  const spec = RUNNABLE.find((r) => r.title === title);
  assert.ok(spec, `no test suite for "${title}"`);
  const solution = SOLUTIONS[title];
  const problem = buildRunnable(spec);
  const run = (language, code, tests) => runInSandbox({
    code: language === 'cpp' ? `#include <bits/stdc++.h>\nusing namespace std;\n${code}` : code,
    language, functionName: problem.functionName[language], signature: problem.cppSignature, tests, compare: problem.compare,
  });
  const detail = (r) => `${r.status} ${r.passed}/${r.total} in ${r.durationMs} ms${r.stderr ? ` ${r.stderr.slice(-300)}` : ''}`;

  if (SLOW) {
    if (solution.noSlow) {
      console.log(`- ${title}: no slow solution to catch, because ${solution.noSlow}`);
      return [];
    }
    return Object.entries(solution.slow).map(([language, code]) => async () => {
      const r = await run(language, code, problem.testCases);
      const small = r.results.slice(0, -1).every((t) => t.passed); // it is correct, only slow
      const allowed = solution.slowPasses?.includes(language) && r.status === 'accepted'; // a known gap, explained there
      return { title, name: `slow ${language}`, ok: small && (r.status === 'timeout' || allowed), detail: `${allowed ? 'KNOWN GAP, still fast enough: ' : ''}` + `${small ? '' : 'WRONG on a small test: '}${detail(r)}` };
    });
  }

  const next = randomFrom(title.length * 7919);
  const extra = Array.from({ length: RANDOM_INPUTS }, () => {
    for (;;) {
      const input = solution.random(next);
      const expected = spec.ref(...structuredClone(input));
      // Skip inputs with several right answers: there, correct solutions may differ.
      if (!solution.answers || solution.answers(input, expected).length === 1) return { input, expected, hidden: false };
    }
  });
  const correct = (language, code) => async () => {
    const r = await run(language, code, [...problem.testCases, ...extra]);
    const bad = r.results.find((t) => !t.passed);
    const spent = Math.round(r.results.reduce((sum, t) => sum + (t.ms || 0), 0));
    return { title, name: `correct ${language}`, ok: r.status === 'accepted' && spent < ROOM_MS, detail: `${detail(r)}, ${spent} ms in the solution${bad ? ` first failure: ${JSON.stringify(bad).slice(0, 300)}` : ''}` };
  };
  return [
    correct('javascript', `const ${spec.fn} = ${spec.ref.toString()};`),
    correct('python', solution.python),
    correct('cpp', solution.cpp),
    async () => {
      // Without the large input: a mistaken solution may be slow as well, and must fail for being wrong.
      const r = await run('javascript', solution.wrong, problem.testCases.slice(0, -1));
      const shown = r.results.some((t, i) => !t.passed && !problem.testCases[i].hidden);
      return { title, name: 'mistake rejected', ok: r.status === 'wrong_answer', detail: `${detail(r)}, ${shown ? 'seen in a visible test' : 'only hidden tests catch it'} (${solution.wrongIs})` };
    },
  ];
}

const jobs = Object.keys(SOLUTIONS).filter((_, i) => i % parts === part - 1).flatMap(jobsFor);
const results = [];
let started = 0;
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  while (started < jobs.length) {
    const at = started;
    started += 1;
    results[at] = await jobs[at]();
  }
}));
for (const r of results) console.log(`${r.ok ? '✔' : '✖'} ${r.title.slice(0, 40).padEnd(40)} ${r.name.padEnd(18)} ${r.detail}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} of ${results.length} checks failed` : `\nAll ${results.length} checks pass`);
process.exit(failed ? 1 : 0);
