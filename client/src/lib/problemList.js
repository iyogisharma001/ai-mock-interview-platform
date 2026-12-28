// What the site says about which problems have automatic tests. No imports: the catalogue export
// script and the server's tests load this file too.

export const DISCUSSION_ONLY = 'Discussion only';

/** What a problem without tests means for the visitor. */
export const discussionNote = (type) => (type === 'system-design'
  ? 'No automatic tests. Talk your design through with the interviewer.'
  : 'No automatic tests. Talk it through, or run it with your own inputs.');

/** Problems with tests first. Within each half the order stays as it was. */
export const testsFirst = (problems) => [...problems].sort((a, b) => Number(b.hasTests) - Number(a.hasTests));

/** A random problem, from those with tests if there are any. Undefined for an empty list. */
export function pickRandom(problems, random = Math.random) {
  const tested = problems.filter((p) => p.hasTests);
  const pool = tested.length ? tested : problems;
  return pool[Math.floor(random() * pool.length)];
}

const LARGE_INPUT_CHARS = 10_000;

/** The numbers on the landing page, counted from the catalogue. */
export function statsOf(problems) {
  const tested = (p) => (p.testCases || []).length > 0;
  const topics = {};
  for (const p of problems) {
    topics[p.topic] ??= { total: 0, withTests: 0 };
    topics[p.topic].total += 1;
    if (tested(p)) topics[p.topic].withTests += 1;
  }
  return {
    total: problems.length,
    withTests: problems.filter(tested).length,
    withoutTests: problems.filter((p) => !tested(p)).length,
    withLargeInput: problems.filter((p) => (p.testCases || []).some((t) => JSON.stringify(t.input).length > LARGE_INPUT_CHARS)).length,
    striverSde: problems.filter((p) => (p.sheets || []).includes('striver-sde')).length,
    topics,
  };
}

/** "82 problems, 11 with tests" */
export const topicNote = ({ total, withTests }) => `${total} problems, ${withTests ? `${withTests} with tests` : DISCUSSION_ONLY.toLowerCase()}`;
