// Talks to the site's own /api/ai function (Vercel), which holds the Gemini key. If it is not
// configured, unreachable or out of quota, callers fall back to the rule-based interviewer.
let status = null;

/** Resolves to true when the hosted AI function is configured. Never rejects. */
export function aiAvailable() {
  status ??= fetch('/api/ai', { cache: 'no-store', signal: AbortSignal.timeout(5000) })
    .then((res) => (res.ok ? res.json() : { configured: false }))
    .then((data) => Boolean(data.configured))
    .catch(() => false);
  return status;
}

/** The function answered, but not with what was asked for. `limited` means a usage limit was hit. */
export class AiError extends Error {
  constructor(status, data) {
    super(data?.error || `ai ${status}`);
    this.limited = Boolean(data?.limited);
    this.retryAfter = Number(data?.retryAfter) || 60;
  }
}

async function post(body, signal) {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new AiError(res.status, await res.json().catch(() => null));
  return res;
}

/** Stream a spoken reply. Resolves when finished; rejects if no text could be produced. */
export async function chatStream({ onDelta, signal, ...request }) {
  const res = await post({ action: 'chat', ...request }, signal);
  if (!res.body) throw new Error('empty reply');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let received = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const text = decoder.decode(value, { stream: true });
    if (text) {
      received = true;
      onDelta(text);
    }
  }
  if (!received) throw new Error('empty reply');
}

const result = async (res) => (await res.json()).result ?? null;

/** Should the interviewer interrupt? Resolves to the model's verdict, or null when it has none. */
export const reviewCode = (request) => post({ action: 'review', ...request }, AbortSignal.timeout(20_000)).then(result);

/** The written report for a finished interview. */
export const writeReport = (request) => post({ action: 'report', ...request }, AbortSignal.timeout(58_000)).then(result);
