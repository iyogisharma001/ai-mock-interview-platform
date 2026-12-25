// The serverless functions' rate limiting (api/_guard.mjs), including the script that runs inside Redis.
// The Redis part needs one: set TEST_REDIS_URL (CI does), for example redis://127.0.0.1:6379.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import Redis from 'ioredis';
import { LIMIT_SCRIPT, MODEL_SCRIPT, visitorAddress } from '../../api/_guard.mjs';

const from = (ip) => visitorAddress({ headers: { 'x-forwarded-for': ip } });

test('visitor addresses: an IPv6 /64 counts as one visitor', () => {
  assert.equal(from('203.0.113.7'), '203.0.113.7');
  assert.equal(from('203.0.113.7, 10.0.0.1'), '203.0.113.7');
  assert.equal(from('::ffff:203.0.113.7'), '203.0.113.7');
  assert.equal(from('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), from('2001:DB8:1:2::1'));
  assert.equal(from('2001:0db8:0001:0002::5'), from('2001:db8:1:2::9'));
  assert.equal(from('2001:db8::1'), from('2001:db8:0:0:5::1'));
  assert.notEqual(from('2001:db8:1:2::1'), from('2001:db8:1:3::1'));
});

const noRedis = () => {
  if (process.env.TEST_REDIS_URL) return false;
  assert.notEqual(process.env.CI, 'true', 'CI must provide TEST_REDIS_URL');
  return true;
};

test('limit script: counts, refuses, resets, and a refusal uses up nothing', async (t) => {
  if (noRedis()) return t.skip('TEST_REDIS_URL is not set');
  const redis = new Redis(process.env.TEST_REDIS_URL);
  const id = randomUUID();
  const [mine, yours, all] = ['mine', 'yours', 'all'].map((k) => `test:${id}:${k}`);
  const take = (visitor) => redis.eval(LIMIT_SCRIPT, 2, visitor, all, 2, 1, 3, 60);
  try {
    assert.deepEqual(await take(mine), [0, 0]);
    assert.deepEqual(await take(mine), [0, 0]);
    const [full, ttl] = await take(mine);
    assert.equal(full, 1, 'this visitor is over their own limit');
    assert.ok(ttl >= 0 && ttl <= 1);
    assert.equal(await redis.get(all), '2', 'the refused request did not count towards the total');
    assert.deepEqual(await take(yours), [0, 0]);
    const [shared, resets] = await take(yours);
    assert.equal(shared, 2, 'the total is full');
    assert.ok(resets > 50 && resets <= 60);
    assert.equal(await redis.get(yours), '1');
    await new Promise((r) => setTimeout(r, 1200));
    assert.equal(await redis.get(mine), null, 'the window expires');
  } finally {
    await redis.del(mine, yours, all);
    redis.disconnect();
  }
});

test('model script: skips models that are used up and says when one is free again', async (t) => {
  if (noRedis()) return t.skip('TEST_REDIS_URL is not set');
  const redis = new Redis(process.env.TEST_REDIS_URL);
  const id = randomUUID();
  const keysOf = (m) => ['spent', 'day', 'minute'].map((k) => `test:${id}:${m}:${k}`);
  const keys = [...keysOf('a'), ...keysOf('b')];
  const [aSpent, , aMinute, bSpent, bDay] = keys;
  // Model a: 100 a day, 2 a minute. Model b: 2 a day, 15 a minute. The day ends in 5000 seconds.
  const take = () => redis.eval(MODEL_SCRIPT, 6, ...keys, 100, 2, 2, 15, 5000);
  try {
    assert.deepEqual([await take(), await take()], [[1, 0, 0], [1, 0, 0]]);
    assert.deepEqual(await take(), [2, 0, 0], 'a is at its limit for this minute');
    await take();
    let [index, wait, daily] = await take();
    assert.equal(index, 0);
    assert.ok(wait > 0 && wait <= 60, 'a is free again within the minute');
    assert.equal(daily, 0);
    assert.equal(await redis.get(bDay), '2', 'refused calls are not counted');
    await redis.set(aSpent, 'day', 'EX', 5000);
    [index, wait, daily] = await take();
    assert.deepEqual([index, daily], [0, 1], 'both are out for the day');
    assert.ok(wait > 4900);
    await redis.set(aSpent, 'minute', 'EX', 20);
    [index, wait, daily] = await take();
    assert.deepEqual([index, daily], [0, 0]);
    assert.ok(wait <= 20);
    await redis.del(aSpent, aMinute);
    assert.deepEqual(await take(), [1, 0, 0]);
    assert.ok((await redis.ttl(bDay)) > 4900, 'the daily count lasts until the reset');
  } finally {
    await redis.del(...keys, bSpent);
    redis.disconnect();
  }
});
