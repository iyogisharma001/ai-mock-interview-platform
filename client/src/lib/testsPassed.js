/** The label and value of the "Tests passed" box on the report page. */
export function testsPassed(metrics) {
  if (!metrics?.totalTests) return ['Tests passed', 'n/a'];
  const { lastPassed, bestPassed, totalTests, codeChanged } = metrics;
  // Reports saved before the last run was recorded only know the best one.
  if (lastPassed === undefined) return ['Tests passed (best run)', `${bestPassed ?? 0}/${totalTests}`];
  if (lastPassed === null) return ['Tests passed', 'not run'];
  return [codeChanged ? 'Tests passed (before your last edit)' : 'Tests passed (last run)', `${lastPassed}/${totalTests}`];
}
