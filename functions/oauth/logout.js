import { setCookie, json } from '../_lib.js';
export function onRequestPost() {
  const r = json({ ok: true });
  r.headers.append('Set-Cookie', setCookie('ww_session', '', 0));
  return r;
}
