// Shared protection for the serverless functions: who may call them and how often.
// Files whose names start with an underscore are helpers: Vercel does not turn them into endpoints.
//
// Counters live in Upstash Redis (its REST API needs no dependencies), because every serverless
// instance has its own memory and is thrown away at any time. Vercel's Upstash integration sets
// KV_REST_API_URL and KV_REST_API_TOKEN; a database created on upstash.com uses UPSTASH_REDIS_REST_*.
import { createHmac } from 'node:crypto';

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

/**
 * Count one request against `rules` ([{ name, limit, windowSec, shared? }]). Rules are per visitor
 * unless `shared`. Resolves to { ok: true } or { ok: false, rule, retryAfter }. Rejects when the
 * store is missing or does not answer: the caller decides whether that means yes or no.
 */
export async function takeQuota(req, rules) {
  const { url, token } = store();
  if (!url || !token) throw new Error('rate limit store is not configured');
  // Addresses are stored only as keyed hashes.
  const visitor = createHmac('sha256', token).update(visitorAddress(req)).digest('hex').slice(0, 24);
  const prefix = `wb:${process.env.VERCEL_ENV || 'local'}`;
  const keys = rules.map((r) => `${prefix}:${r.name}${r.shared ? '' : `:${visitor}`}`);
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(['EVAL', LIMIT_SCRIPT, keys.length, ...keys, ...rules.flatMap((r) => [r.limit, r.windowSec])]),
    signal: AbortSignal.timeout(STORE_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`rate limit store answered ${res.status}`);
  const { result } = await res.json();
  if (!Array.isArray(result)) throw new Error('unexpected answer from the rate limit store');
  const [full, ttl] = result.map(Number);
  return full ? { ok: false, rule: rules[full - 1], retryAfter: Math.max(1, ttl) } : { ok: true };
}
