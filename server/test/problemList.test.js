// The problem list, and the numbers the site shows about it. No network, database or sandbox needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  DISCUSSION_ONLY, discussionNote, pickRandom, statsOf, testsFirst, topicNote,
} from '../../client/src/lib/problemList.js';
import { buildProblems } from '../src/seed/problems.js';

const read = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const EXPORT = 'run: npm --prefix server run catalogue:export';
const { problems } = JSON.parse(read('client/public/catalogue.json'));
const stats = JSON.parse(read('client/src/lib/catalogueStats.json'));

test('problems with tests come first, and each half keeps its order', () => {
  const list = [['a', false], ['b', true], ['c', false], ['d', true]].map(([slug, hasTests]) => ({ slug, hasTests }));
  assert.deepEqual(testsFirst(list).map((p) => p.slug), ['b', 'd', 'a', 'c']);
  assert.deepEqual(list.map((p) => p.slug), ['a', 'b', 'c', 'd'], 'the original list is not changed');
});

test('a random problem has tests whenever one does', () => {
  const list = [{ slug: 'a', hasTests: false }, { slug: 'b', hasTests: true }, { slug: 'c', hasTests: false }];
  for (const at of [0, 0.5, 0.999]) assert.equal(pickRandom(list, () => at).slug, 'b');
  assert.equal(pickRandom([list[0], list[2]], () => 0.999).slug, 'c', 'otherwise any problem will do');
  assert.equal(pickRandom([]), undefined);
});

test('the discussion label never promises tests', () => {
  assert.equal(DISCUSSION_ONLY, 'Discussion only');
  assert.match(discussionNote('coding'), /^No automatic tests\..*your own inputs/);
  assert.match(discussionNote('system-design'), /^No automatic tests\./);
  assert.doesNotMatch(discussionNote('system-design'), /run it/, 'a design cannot be run');
  assert.equal(topicNote({ total: 82, withTests: 11 }), '82 problems, 11 with tests');
  assert.equal(topicNote({ total: 92, withTests: 0 }), '92 problems, discussion only');
});

test('the published catalogue has the same problems and tests as its source', () => {
  const shape = (list) => list.map((p) => [p.slug, (p.testCases || []).map((t) => [t.input, t.expected, Boolean(t.hidden)])]).sort(([a], [b]) => (a < b ? -1 : 1));
  assert.ok(JSON.stringify(shape(problems)) === JSON.stringify(shape(buildProblems().problems)), `catalogue.json is out of date, ${EXPORT}`);
});

test('the landing page numbers are counted from the catalogue', () => {
  assert.deepEqual(stats, statsOf(problems), `catalogueStats.json is out of date, ${EXPORT}`);
  assert.equal(stats.withTests, problems.filter((p) => p.testCases.length).length);
  assert.equal(stats.withTests + stats.withoutTests, problems.length);
  assert.equal(Object.values(stats.topics).reduce((n, t) => n + t.withTests, 0), stats.withTests);
});

test('no page claims more tests than there are', () => {
  const n = (value) => value.toLocaleString('en-US');
  const claim = `${n(stats.withTests)} problems with automatic tests, and ${n(stats.withoutTests)} more to talk through`;
  const html = read('client/index.html');
  assert.equal(html.split(claim).length - 1, 2, `index.html should say "${claim}" in both descriptions`);
  assert.ok(read('README.md').includes(`${n(stats.total)} problems across ${Object.keys(stats.topics).length} topics: ${n(stats.withTests)} with automatic tests, and ${n(stats.withoutTests)} more to talk through`), 'README.md');
  assert.ok(read('README.md').includes(`${n(stats.withTests)} have a test suite`), 'README.md, graded problems');
  assert.doesNotMatch(html + read('client/src/pages/Landing.jsx'), /1,1\d\d\+? problems/);
});

test('the browser checks for a newer catalogue instead of trusting an old copy', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([url, options]);
    if (calls.length === 1) return new Response('', { status: 503 });
    return Response.json({ sheets: {}, problems: [{ slug: 'two-sum' }] });
  });
  const { getProblem, loadCatalogue } = await import('../../client/src/standalone/catalogue.js');
  await assert.rejects(loadCatalogue(), /503/);
  assert.equal((await getProblem('two-sum')).slug, 'two-sum', 'a failed load can be retried');
  await loadCatalogue();
  assert.equal(calls.length, 2, 'loaded once per visit');
  for (const [url, options] of calls) {
    assert.equal(url, '/catalogue.json');
    assert.equal(options.cache, 'no-cache');
  }
});
