// Turning a review verdict into an interruption (services/interviewerScript.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { complexityRank } from '../src/services/complexityAnalyzer.js';
import { toInterruption, writtenComplexity } from '../src/services/interviewerScript.js';

const problem = { expectedTime: 'O(n)' };
const code = 'def two_sum(nums, target):\n    for a in nums:\n        for b in nums:\n            pass';
const verdict = (time) => ({ should_interrupt: true, start_line: 2, end_line: 9, time_complexity: time, space_complexity: 'O of 1', message: ' Can we do better? ' });
const interrupt = (time) => toInterruption(problem, code, verdict(time), complexityRank(problem.expectedTime), 'auto', 'id');

test('complexity written the way people say it is understood', () => {
  const cases = {
    'O of n squared': 'O(n^2)', 'O of n cubed': 'O(n^3)', 'O of n log n': 'O(n log n)', 'o of n.': 'O(n)', 'O of one': 'O(1)',
    'O of two to the n': 'O(2^n)', 'O of n factorial': 'O(n!)', 'O of n times m': 'O(n * m)', 'O of V plus E': 'O(V + E)',
    'O(n^2)': 'O(n^2)', '': '',
  };
  for (const [said, written] of Object.entries(cases)) assert.equal(writtenComplexity(said), written);
  assert.equal(writtenComplexity(undefined), '');
});

test('a slow solution interrupts however the model words it; one on target does not', () => {
  for (const time of ['O(n^2)', 'O of n squared', 'O of n times m']) assert.ok(interrupt(time), time);
  for (const time of ['O(n)', 'O of n', 'O of one']) assert.equal(interrupt(time), null, time);
  const shown = interrupt('O of n squared');
  assert.deepEqual([shown.timeComplexity, shown.spaceComplexity, shown.startLine, shown.endLine, shown.message], ['O(n^2)', 'O(1)', 2, 4, 'Can we do better?']);
});
