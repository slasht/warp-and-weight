import { session, json } from '../_lib.js';
export async function onRequestGet({ request, env }) {
  const s = await session(request, env);
  return json(s ? { connected: true, username: s.u } : { connected: false });
}
