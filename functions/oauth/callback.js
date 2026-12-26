import { CLIENT_ID, REDIRECT, cookie, seal, setCookie } from '../_lib.js';
const home = (q, ...cookies) => {
  const h = new Headers({ Location: `/${q}`, 'Cache-Control': 'no-store' });
  h.append('Set-Cookie', setCookie('ww_state', '', 0));
  cookies.forEach((c) => h.append('Set-Cookie', c));
  return new Response(null, { status: 302, headers: h });
};
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams;
  if (q.get('error')) return home('?connect=declined');
  const state = cookie(request, 'ww_state');
  if (!state || state !== q.get('state') || !q.get('code')) return home('?connect=failed');
  let t = null;
  try {
  const r = await fetch('https://hevy.com/api/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code', code: q.get('code'),
      client_id: CLIENT_ID, client_secret: env.HEVY_CLIENT_SECRET.trim(), redirect_uri: REDIRECT,
    }),
  });
    if (r.ok) t = await r.json();
  } catch { /* handled below */ }
  if (!t?.access_token) return home('?connect=failed');
  // The refresh token is dropped on purpose: when the hour is over, access is over.
  const life = Math.min(t.expires_in || 3600, 3600);
  const s = await seal(env, { t: t.access_token, u: t.username || '', exp: Date.now() + life * 1000 });
  return home('?connect=ok', setCookie('ww_session', s, life));
}
