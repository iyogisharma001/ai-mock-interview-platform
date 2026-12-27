// The wait shown on the report page (client/src/lib/reportProgress.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { progressMessage, waitedMs } from '../../client/src/lib/reportProgress.js';

const ended = Date.UTC(2026, 11, 25, 10, 0, 0);
const endedAt = new Date(ended).toISOString();

test('the wait counts from the end of the interview, also after a reload', () => {
  assert.equal(waitedMs({ now: ended + 5000, openedAt: ended + 1000, endedAt }), 5000);
  assert.equal(waitedMs({ now: ended + 31_000, openedAt: ended + 30_000, endedAt }), 31_000);
});

test('an old or unknown end time counts from when the page was opened', () => {
  const openedAt = ended + 3_600_000;
  assert.equal(waitedMs({ now: openedAt + 2000, openedAt, endedAt }), 2000);
  for (const value of [undefined, null, 'nonsense']) assert.equal(waitedMs({ now: openedAt + 2000, openedAt, endedAt: value }), 2000);
  assert.equal(waitedMs({ now: ended, openedAt: ended, endedAt: new Date(ended + 9000).toISOString() }), 0, 'a clock that is ahead');
});

test('the message changes as the wait gets longer', () => {
  assert.match(progressMessage(0), /reading your code/);
  assert.match(progressMessage(20_000), /slower than usual/);
  assert.match(progressMessage(60_000), /built-in checks/);
});
