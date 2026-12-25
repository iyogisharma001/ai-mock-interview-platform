// Calls a Vercel function the way Vercel does, with stand-in request and response objects.
export const SITE = 'https://site.example';

export async function call(handler, method, body, headers = {}) {
  const res = { statusCode: 200, headers: {}, body: '' };
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.writeHead = (code, extra) => { res.statusCode = code; for (const [k, v] of Object.entries(extra)) res.setHeader(k, v); };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (data) => { res.body = JSON.stringify(data); return res; };
  res.write = (chunk) => { res.body += chunk; };
  res.end = () => {};
  const sent = Object.fromEntries(Object.entries({ host: 'site.example', origin: SITE, 'x-forwarded-for': '203.0.113.7', ...headers }).filter(([, v]) => v !== undefined));
  await handler({ method, body, headers: sent }, res);
  res.data = () => JSON.parse(res.body);
  return res;
}
