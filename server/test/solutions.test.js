// Quick checks of the newer test suites, without the sandbox. solutions.check.mjs runs them for real.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { RUNNABLE } from '../src/seed/catalog/runnable.js';
import { buildProblems } from '../src/seed/problems.js';
import { SOLUTIONS } from './solutions/index.js';

const problems = new Map(buildProblems().problems.map((p) => [p.title, p]));

for (const [title, solution] of Object.entries(SOLUTIONS)) {
  test(`${title}: complete, with clear rules, and a visible test catches a common mistake`, () => {
    const spec = RUNNABLE.find((r) => r.title === title);
    const { testCases, description } = problems.get(title);
    assert.ok(description.includes(spec.rules), 'the rules are part of the statement');
    assert.equal(testCases.filter((t) => !t.hidden).length, 3);
    assert.ok(testCases.length >= 7);
    assert.ok(solution.python && solution.cpp && solution.wrong);
    if (!solution.noSlow) assert.deepEqual(Object.keys(solution.slow).sort(), ['cpp', 'javascript', 'python']);

    // eslint-disable-next-line no-new-func
    const mistake = new Function(`${solution.wrong}\nreturn ${spec.fn};`)();
    const small = testCases.slice(0, -1);
    // Where order does not matter, a wrong solution must be wrong in any order.
    const plain = (v) => (spec.compare === 'sorted' && Array.isArray(v) ? [...v].sort() : v);
    const caught = small.filter((t) => !isDeepStrictEqual(plain(mistake(...structuredClone(t.input))), plain(t.expected)));
    assert.ok(caught.some((t) => !t.hidden), `no visible test catches a solution that ${solution.wrongIs}`);
  });
}

// If an input had two right answers, a correct solution could return the other one and be marked wrong.
test('every input has exactly one right answer', () => {
  const several = Object.entries(SOLUTIONS).filter(([, s]) => s.answers);
  assert.deepEqual(several.map(([title]) => title), ['Gas Station', 'Minimum Window Substring', 'Longest Palindromic Substring']);
  for (const [title, { answers }] of several) {
    for (const { input, expected } of problems.get(title).testCases) {
      assert.deepEqual(answers(input, expected), [expected], `${title}: ${JSON.stringify(input).slice(0, 80)}`);
    }
  }
});

test('the check above notices inputs with several right answers', () => {
  assert.deepEqual(SOLUTIONS['Longest Palindromic Substring'].answers(['babad'], 'bab'), ['bab', 'aba']);
  assert.deepEqual(SOLUTIONS['Minimum Window Substring'].answers(['abcba', 'ab'], 'ab'), ['ab', 'ba']);
  assert.deepEqual(SOLUTIONS['Gas Station'].answers([[1, 1], [1, 1]]), [0, 1]);
});
