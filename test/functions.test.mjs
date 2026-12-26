import test from 'node:test';
import assert from 'node:assert/strict';
import { seal } from '../functions/_lib.js';
import { onRequestGet as workouts } from '../functions/api/workouts.js';
import { onRequestGet as callback } from '../functions/oauth/callback.js';
const env = { SESSION_KEY: 'k', HEVY_CLIENT_SECRET: 's' };
const withFetch = async (f, run) => { const old = globalThis.fetch; globalThis.fetch = f; try { return await run(); } finally { globalThis.fetch = old; } };
test('notes, photos and descriptions do not leave the function', async () => {
  const c = `ww_session=${await seal(env, { t: 'tok', u: 'x', exp: Date.now() + 1e5 })}`;
  const body = { page: 1, page_count: 1, workouts: [{ id: '1', title: 'Push', description: 'SECRET', media: [{ url: 'SECRET' }], start_time: 'a', end_time: 'b', exercises: [{ title: 'Bench', notes: 'SECRET', pinned_notes: [{ text: 'SECRET' }], exercise_template_id: 't', sets: [{ index: 0, type: 'normal', weight_kg: 50, reps: 5, rpe: 8 }] }] }] };
  const r = await withFetch(async (u, o) => { assert.equal(o.headers.Authorization, 'Bearer tok'); return Response.json(body); }, () => workouts({ request: new Request('https://x/api/workouts?page=1', { headers: { Cookie: c } }), env }));
  const text = await r.text();
  assert.equal(r.status, 200); assert.doesNotMatch(text, /SECRET|tok/); assert.match(text, /"weight_kg":50/);
});
test('without a session nothing is asked from Hevy', async () => {
  const r = await withFetch(() => assert.fail('no call'), () => workouts({ request: new Request('https://x/api/workouts?page=1'), env }));
  assert.equal(r.status, 401);
});
const back = (q, cookie) => callback({ request: new Request(`https://x/oauth/callback?${q}`, { headers: { Cookie: cookie } }), env });
test('login: wrong state, network error and empty answer all end politely', async () => {
  assert.match((await back('code=c&state=a', 'ww_state=b')).headers.get('Location'), /failed/);
  assert.match((await withFetch(async () => { throw new Error('net'); }, () => back('code=c&state=a', 'ww_state=a'))).headers.get('Location'), /failed/);
  assert.match((await withFetch(async () => Response.json({}), () => back('code=c&state=a', 'ww_state=a'))).headers.get('Location'), /failed/);
  const ok = await withFetch(async () => Response.json({ access_token: 'TOKEN1', refresh_token: 'REFRESH1', username: 'u', expires_in: 3600 }), () => back('code=c&state=a', 'ww_state=a'));
  assert.match(ok.headers.get('Location'), /connect=ok/); assert.doesNotMatch(JSON.stringify([...ok.headers]), /TOKEN1|REFRESH1/);
});
