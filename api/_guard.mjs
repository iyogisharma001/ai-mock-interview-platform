// Shared protection for the serverless functions: who may call them and how often.
// Files whose names start with an underscore are helpers: Vercel does not turn them into endpoints.
//
// Counters live in Upstash Redis (its REST API needs no dependencies), because every serverless
// instance has its own memory and is thrown away at any time. Vercel's Upstash integration sets
// KV_REST_API_URL and KV_REST_API_TOKEN; a database created on upstash.com uses UPSTASH_REDIS_REST_*.
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { MODEL_LIMITS, quotaDay } from '../server/src/services/models.js';

const STORE_TIMEOUT_MS = 2000;

const store = () => ({
  url: (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, ''),
  token: (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim(),
});

export function storeConfigured() {
  const { url, token } = store();
  return Boolean(url && token);
}

/**
 * Browsers send an Origin header with every POST, so a missing or foreign one is refused.
 * This only stops other websites: a script can send any Origin it likes. The limits below are what
 * protect the quota.
 */
export function sameSite(req) {
  try {
    const { host } = new URL(req.headers.origin);
    return Boolean(host) && (host === req.headers['x-forwarded-host'] || host === req.headers.host);
  } catch {
    return false;
  }
}

/** Resolves the JSON body to { body }, or { error, status } when it is missing, malformed or too large. */
export function readBody(req, maxChars) {
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; // reading req.body can throw on bad JSON
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'bad request', status: 400 };
    if (JSON.stringify(body).length > maxChars) return { error: 'request too large', status: 413 };
    return { body };
  } catch {
    return { error: 'bad request', status: 400 };
  }
}

/** One IPv6 customer usually holds a whole /64, so its addresses count as one visitor. */
export function visitorAddress(req) {
  // Vercel overwrites X-Forwarded-For, so visitors cannot choose this value.
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim().toLowerCase();
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

// Checks every counter first and only then adds to them, in one atomic step: a refused request
// never uses up another limit. Returns [index of the full counter or 0, seconds until it resets].
export const LIMIT_SCRIPT = `
for i = 1, #KEYS do
  if tonumber(redis.call('GET', KEYS[i]) or '0') >= tonumber(ARGV[2 * i - 1]) then
    return {i, redis.call('TTL', KEYS[i])}
  end
end
for i = 1, #KEYS do
  if redis.call('INCR', KEYS[i]) == 1 then redis.call('EXPIRE', KEYS[i], ARGV[2 * i]) end
end
return {0, 0}`;

async function command(...args) {
  const { url, token } = store();
  if (!url || !token) throw new Error('rate limit store is not configured');
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(STORE_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`rate limit store answered ${res.status}`);
  return (await res.json()).result;
}

const keyed = (label, value) => createHmac('sha256', store().token).update(`${label}:${value}`).digest('hex');

// --- Visitors ---------------------------------------------------------------------------------------
// A college or office can put hundreds of people behind one address, so limits are counted per
// browser. The cookie holds a random ID signed by us: a made-up one is ignored. Someone who throws
// the cookie away gets a new ID each time, which is why every request also counts for its address.

const COOKIE = '__Host-wb_visitor'; // the prefix makes browsers insist on Secure, Path=/ and this exact host
const COOKIE_DAYS = 180;

/** The browser's ID from a valid cookie, or null. Sends a cookie when there is none. */
export function visitorOf(req, res) {
  if (!storeConfigured()) return null; // nothing to sign with, and nothing to count
  const value = String(req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) || '';
  const [, id, signature] = value.match(/^([0-9a-f-]{36})\.([0-9a-f]{64})$/) || [];
  if (id && timingSafeEqual(Buffer.from(signature), Buffer.from(keyed('cookie', id)))) return id;
  const fresh = randomUUID();
  res.setHeader('Set-Cookie', `${COOKIE}=${fresh}.${keyed('cookie', fresh)}; Path=/; Max-Age=${COOKIE_DAYS * 86_400}; HttpOnly; Secure; SameSite=Strict`);
  return null;
}

/**
 * Count one request against `rules`: [{ name, per: 'browser' | 'address' | 'everyone', limit, windowSec }].
 * Without a valid cookie (`visitor` is null) the per-browser rules are skipped and the address ones
 * still apply. A rule for everyone runs until Google's daily reset. Resolves to { ok: true } or
 * { ok: false, rule, retryAfter }. Rejects when the store is missing or does not answer: the caller
 * decides whether that means yes or no.
 */
export async function takeQuota(req, visitor, rules) {
  const active = rules.filter((r) => r.per !== 'browser' || visitor);
  const prefix = `wb:${process.env.VERCEL_ENV || 'local'}`;
  const { day, secondsLeft } = quotaDay();
  const keys = active.map((r) => {
    if (r.per === 'everyone') return `${prefix}:${r.name}:${day}`;
    // Addresses and IDs are stored only as keyed hashes.
    return `${prefix}:${r.name}:${keyed(r.per, r.per === 'browser' ? visitor : visitorAddress(req)).slice(0, 24)}`;
  });
  const result = await command('EVAL', LIMIT_SCRIPT, keys.length, ...keys, ...active.flatMap((r) => [r.limit, r.per === 'everyone' ? secondsLeft : r.windowSec]));
  if (!Array.isArray(result)) throw new Error('unexpected answer from the rate limit store');
  const [full, ttl] = result.map(Number);
  return full ? { ok: false, rule: active[full - 1], retryAfter: Math.max(1, ttl) } : { ok: true };
}

// --- Models -----------------------------------------------------------------------------------------
// Google counts per project, and Production and Preview share one key. So these counters have no
// environment in their name: together they stay within Google's per-minute and per-day limits.

// Picks the first model with quota left and counts one call for it, in one atomic step.
// Per model: KEYS = used up?, calls today, calls this minute; ARGV = per day, per minute (0 = not
// counted). The last ARGV is the seconds until the daily reset.
// Returns [index of the model or 0, seconds until one is free again, 1 if none is free today].
export const MODEL_SCRIPT = `
local reset = tonumber(ARGV[#ARGV])
local wait, daily = reset, 1
for i = 1, #KEYS / 3 do
  local spent, day, minute = KEYS[3 * i - 2], KEYS[3 * i - 1], KEYS[3 * i]
  local perDay, perMinute = tonumber(ARGV[2 * i - 1]), tonumber(ARGV[2 * i])
  local mark = redis.call('GET', spent)
  if mark then
    if mark ~= 'day' then daily = 0 end
    wait = math.min(wait, redis.call('TTL', spent))
  elseif perDay > 0 and tonumber(redis.call('GET', day) or '0') >= perDay then
    -- used up by our own count: nothing to add
  elseif perMinute > 0 and tonumber(redis.call('GET', minute) or '0') >= perMinute then
    daily = 0
    wait = math.min(wait, redis.call('TTL', minute))
  else
    if redis.call('INCR', day) == 1 then redis.call('EXPIRE', day, reset) end
    if redis.call('INCR', minute) == 1 then redis.call('EXPIRE', minute, 60) end
    return {i, 0, 0}
  end
end
return {0, wait, daily}`;

/** Resolves to { model } to call next, or { model: null, retryAfter, daily } when all are used up. */
export async function takeModel(models) {
  const { day, secondsLeft } = quotaDay();
  const keys = models.flatMap((m) => [`wb:model:${m}:spent`, `wb:model:${m}:day:${day}`, `wb:model:${m}:minute`]);
  const limits = models.flatMap((m) => [MODEL_LIMITS[m]?.perDay || 0, MODEL_LIMITS[m]?.perMinute || 0]);
  const result = await command('EVAL', MODEL_SCRIPT, keys.length, ...keys, ...limits, secondsLeft);
  if (!Array.isArray(result)) throw new Error('unexpected answer from the rate limit store');
  const [index, wait, daily] = result.map(Number);
  return index ? { model: models[index - 1] } : { model: null, retryAfter: Math.max(1, wait), daily: daily === 1 };
}

/** Google said this model is used up: nobody calls it again until then. */
export const restModel = (model, { daily, seconds }) => command('SET', `wb:model:${model}:spent`, daily ? 'day' : 'minute', 'EX', seconds);
