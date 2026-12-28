// Quick checks of the newer test suites, without the sandbox. solutions.check.mjs runs them for real.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { RUNNABLE } from '../src/seed/catalog/runnable.js';
import { buildProblems } from '../src/seed/problems.js';
import { SOLUTIONS } from './solutions/batch1.js';

const problems = new Map(buildProblems().problems.map((p) => [p.title, p]));

for (const [title, solution] of Object.entries(SOLUTIONS)) {
  test(`${title}: complete, with clear rules, and a visible test catches a common mistake`, () => {
    const spec = RUNNABLE.find((r) => r.title === title);
    const { testCases, description } = problems.get(title);
    assert.ok(description.includes(spec.rules), 'the rules are part of the statement');
    assert.equal(testCases.filter((t) => !t.hidden).length, 3);
    assert.ok(testCases.length >= 7);
    assert.ok(solution.python && solution.cpp && solution.wrong);
    assert.deepEqual(Object.keys(solution.slow).sort(), ['cpp', 'javascript', 'python']);

    // eslint-disable-next-line no-new-func
    const mistake = new Function(`${solution.wrong}\nreturn ${spec.fn};`)();
    const small = testCases.slice(0, -1);
    const caught = small.filter((t) => !isDeepStrictEqual(mistake(...structuredClone(t.input)), t.expected));
    assert.ok(caught.some((t) => !t.hidden), `no visible test catches a solution that ${solution.wrongIs}`);
  });
}
