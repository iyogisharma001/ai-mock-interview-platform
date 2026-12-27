// What the report page says while the report is being written.

const ABANDONED_MS = 90_000; // after this a new attempt starts (see standalone/index.js), so time that instead

/** Milliseconds this report has been in progress. Survives a reload of the page. */
export function waitedMs({ now, openedAt, endedAt }) {
  const ended = endedAt ? new Date(endedAt).getTime() : NaN;
  const start = Number.isFinite(ended) && openedAt - ended < ABANDONED_MS ? Math.min(ended, openedAt) : openedAt;
  return Math.max(0, now - start);
}

/** The message for a wait of `ms`. Says only what is true: there are no made-up steps or percentages. */
export function progressMessage(ms) {
  if (ms < 15_000) return 'The interviewer is reading your code, your test runs and the conversation.';
  if (ms < 40_000) return 'Still writing. The AI is slower than usual right now.';
  return 'This is taking unusually long. If the AI does not answer, the built-in checks will write your report instead.';
}
