// The hosted site's C++ runner (api/run-cpp.mjs) with stand-in compiler services and a fake clock.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { call } from './helpers/vercel.mjs';

process.env.KV_REST_API_URL = 'https://store.example';
process.env.KV_REST_API_TOKEN = 'test-store-token';
const { default: handler } = await import('../../api/run-cpp.mjs');

const EXPLORER = 'godbolt.org';
const WANDBOX = 'wandbox.org';
const explorerSays = (out, extra = {}) => ({ code: 0, stdout: [{ text: out }], stderr: [], buildResult: { code: 0, stderr: [] }, ...extra });
const wandboxSays = (out, extra = {}) => ({ status: '0', signal: '', program_output: out, program_error: '', compiler_error: '', ...extra });

let quota;
let services; // host -> { afterMs, status, body }
let asked;
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  quota = [0, 0];
  asked = [];
  services = { [EXPLORER]: { afterMs: 1000, body: explorerSays('hi') }, [WANDBOX]: { afterMs: 1000, body: wandboxSays('hi') } };
  globalThis.fetch = (url, { signal, body }) => {
    const { host } = new URL(url);
    if (host === 'store.example') return quota instanceof Error ? Promise.reject(quota) : Promise.resolve(Response.json({ result: quota }));
    asked.push({ host, at: Date.now(), body: JSON.parse(body) });
    const { afterMs, status = 200, body: reply } = services[host];
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(Response.json(reply, { status })), afterMs);
      signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); });
    });
  };
});
afterEach(() => mock.timers.reset());

/** Run the handler while moving the clock forward; resolves to the response and how long it took. */
async function run(body = { code: 'int main(){}' }, headers) {
  const started = Date.now();
  let res = null;
  const pending = call(handler, 'POST', body, headers).then((r) => { res = r; });
  while (!res && Date.now() - started < 60_000) {
    for (let i = 0; i < 20; i += 1) await new Promise((r) => setImmediate(r));
    if (!res) mock.timers.tick(500);
  }
  await pending;
  return { res, ms: Date.now() - started };
}

test('a quick answer from the first service never contacts the backup', async () => {
  const { res } = await run();
  assert.equal(res.data().service, 'compiler-explorer');
  assert.equal(res.data().stdout, 'hi');
  assert.deepEqual(asked.map((a) => a.host), [EXPLORER]);
});

test('the backup starts at once when the first service fails', async () => {
  services[EXPLORER].status = 500;
  const { res, ms } = await run();
  assert.equal(res.data().service, 'wandbox');
  assert.ok(ms <= 3000, `${ms} ms`);
});

test('an answer without a result counts as a failure', async () => {
  services[EXPLORER].body = { code: -1 };
  assert.equal((await run()).res.data().service, 'wandbox');
});

test('the backup joins in when the first service is slow, and the first to finish wins', async () => {
  services[EXPLORER].afterMs = 60_000;
  const { res, ms } = await run();
  assert.equal(res.data().service, 'wandbox');
  assert.ok(ms >= 8000 && ms <= 9000, `${ms} ms`);
  services = { [EXPLORER]: { afterMs: 10_000, body: explorerSays('late') }, [WANDBOX]: { afterMs: 60_000, body: wandboxSays('hi') } };
  assert.equal((await run()).res.data().service, 'compiler-explorer');
});

test('when both are too slow, the visitor gets a clear message before the 30 second limit', async () => {
  services[EXPLORER].afterMs = 90_000;
  services[WANDBOX].afterMs = 90_000;
  const { res, ms } = await run();
  assert.equal(res.statusCode, 503);
  assert.match(res.data().error, /was not run: both compiler services are too slow or unavailable/);
  assert.ok(ms <= 26_000, `${ms} ms`);
});

test('programs carry their own 5 second limit, which is reported as a timeout', async () => {
  services[EXPLORER].body = explorerSays('start', { code: 142 });
  const { res } = await run();
  assert.equal(res.data().status, 'timeout');
  assert.equal(res.data().stdout, 'start');
  assert.match(asked[0].body.source, /alarm\(5\)/);
  services[EXPLORER].status = 500;
  services[WANDBOX].body = wandboxSays('start', { status: '142' });
  assert.equal((await run()).res.data().status, 'timeout');
});

test('compile errors are reported, not retried', async () => {
  services[EXPLORER].body = explorerSays('', { code: -1, buildResult: { code: 1, stderr: [{ text: 'solution.cpp:1:1: error: oops' }] } });
  const { res } = await run();
  assert.equal(res.data().status, 'compile_error');
  assert.match(res.data().compileError, /oops/);
  assert.deepEqual(asked.map((a) => a.host), [EXPLORER]);
});

test('Origin, body and rate limits are checked first', async () => {
  assert.equal((await run(undefined, { origin: undefined })).res.statusCode, 403);
  assert.equal((await run(undefined, { origin: 'https://evil.example' })).res.statusCode, 403);
  assert.equal((await run('{broken')).res.statusCode, 400);
  assert.equal((await run({ code: ' ' })).res.statusCode, 400);
  quota = [1, 30];
  const { res } = await run();
  assert.equal(res.statusCode, 429);
  assert.match(res.data().error, /Wait 30 seconds/);
  assert.equal(asked.length, 0);
});

test('C++ keeps working when the rate-limit store is down', async () => {
  quota = new Error('offline');
  assert.equal((await run()).res.data().status, 'completed');
});
