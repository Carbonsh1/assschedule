// functions/api/data/[key].js

const MAX_VALUE_BYTES = 512 * 1024;
const ALLOWED_KEY_PATTERNS = [
  /^(prefs|tools|wheel|group):[A-Za-z0-9_-]{1,32}$/,
  /^schedules:(all|v2)$/,
  /^stats:all$/,
  /^activities:all$/,
  /^chengdu:(expenses|config)$/
];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });

function decodeKey(raw) {
  try {
    return decodeURIComponent(raw || '');
  } catch {
    return '';
  }
}

function isAllowedKey(key) {
  return typeof key === 'string' && ALLOWED_KEY_PATTERNS.some((re) => re.test(key));
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isAuthorized(request, env) {
  if (!env.API_KEY) return true;
  return safeEqual(request.headers.get('X-API-Key'), env.API_KEY);
}

export async function onRequestGet({ params, env }) {
  const key = decodeKey(params.key);
  if (!isAllowedKey(key)) return json({ error: 'invalid key' }, 400);

  const value = await env.SCHEDULE_KV.get(key, { type: 'json' });
  return json({ key, value: value ?? null });
}

export async function onRequestPut({ params, request, env }) {
  if (!isAuthorized(request, env)) return json({ error: 'unauthorized' }, 401);

  const key = decodeKey(params.key);
  if (!isAllowedKey(key)) return json({ error: 'invalid key' }, 400);

  const body = await request.json().catch(() => null);
  if (!body || !('value' in body)) return json({ error: 'missing value' }, 400);

  const serialized = JSON.stringify(body.value);
  if (serialized === undefined) return json({ error: 'invalid value' }, 400);
  if (new TextEncoder().encode(serialized).length > MAX_VALUE_BYTES) {
    return json({ error: 'payload too large' }, 413);
  }

  await env.SCHEDULE_KV.put(key, serialized);
  return json({ ok: true, key });
}

export async function onRequestDelete({ params, request, env }) {
  if (!isAuthorized(request, env)) return json({ error: 'unauthorized' }, 401);

  const key = decodeKey(params.key);
  if (!isAllowedKey(key)) return json({ error: 'invalid key' }, 400);

  await env.SCHEDULE_KV.delete(key);
  return json({ ok: true, key });
}
