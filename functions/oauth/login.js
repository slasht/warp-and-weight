import { CLIENT_ID, REDIRECT, setCookie } from '../_lib.js';
export function onRequestGet() {
  const state = crypto.randomUUID();
  const u = new URL('https://hevy.com/oauth/authorize');
  u.search = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: REDIRECT, state });
  return new Response(null, { status: 302, headers: { Location: u.toString(), 'Set-Cookie': setCookie('ww_state', state, 600), 'Cache-Control': 'no-store' } });
}
