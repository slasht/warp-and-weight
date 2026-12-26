// Shared helpers. The access token lives only in an encrypted, HttpOnly cookie. There is no database.
const enc = new TextEncoder(), dec = new TextDecoder();
export const CLIENT_ID = 'd1600c3c87074d5258ba8ae45eb56d3a';
export const REDIRECT = 'https://warp-and-weight.pages.dev/oauth/callback';
export const API = 'https://api.hevyapp.com';

const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function key(env) {
  const hash = await crypto.subtle.digest('SHA-256', enc.encode(env.SESSION_KEY.trim()));
  return crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function seal(env, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(env), enc.encode(JSON.stringify(obj)));
  return `${b64(iv)}.${b64(new Uint8Array(ct))}`;
}
export async function unseal(env, text) {
  try {
    const [iv, ct] = text.split('.');
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await key(env), unb64(ct));
    const obj = JSON.parse(dec.decode(pt));
    return obj.exp > Date.now() ? obj : null;
  } catch { return null; }
}
export function cookie(request, name) {
  const m = (request.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? m[1] : null;
}
export const setCookie = (name, value, maxAge) =>
  `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
export const session = async (request, env) => {
  const c = cookie(request, 'ww_session');
  return c ? unseal(env, c) : null;
};
export const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});
export const pageParam = (url) => {
  const n = Number(new URL(url).searchParams.get('page') || 1);
  return Number.isInteger(n) && n >= 1 && n <= 500 ? n : null;
};
export async function hevy(token, path) {
  const r = await fetch(API + path, { headers: { Authorization: `Bearer ${token}` } });
  if (r.status === 401 || r.status === 403) return { error: json({ error: 'signed_out' }, 401) };
  if (r.status === 429) return { error: json({ error: 'busy' }, 429) };
  if (!r.ok) return { error: json({ error: 'hevy', status: r.status }, 502) };
  return { data: await r.json() };
}
