import test from 'node:test';
import assert from 'node:assert/strict';
import { weave, read, monday, regionOf } from '../public/js/weave.js';
import { sampleWorkouts, sampleMuscles } from '../public/js/sample.js';
import { seal, unseal, pageParam } from '../functions/_lib.js';
const now = new Date(2026, 11, 26, 12), from = new Date(2025, 11, 22);
const fmt = (d) => `${d.getDate()}/${d.getMonth() + 1}`;
const wk = (day, kg, reps, id = 'b', type = 'normal', n = 1) => ({ title: 'x', start_time: new Date(2026, 0, day, 18).toISOString(), end_time: new Date(2026, 0, day, 19).toISOString(), exercises: [{ title: 'Bench', exercise_template_id: id, sets: Array.from({ length: n }, () => ({ type, weight_kg: kg, reps })) }] });

test('weeks start on Monday, also across the clock change', () => {
  assert.equal(monday(new Date(2026, 2, 29)).getDate(), 23);
  const r = weave([], {}, from, now);
  assert.equal(r.weeks.length, 53);
  for (const w of r.weeks) assert.equal(w.start.getDay(), 1);
});
test('one thread is one set; warm-ups do not count; every set is somewhere', () => {
  const r = weave([wk(6, 50, 5, 'b', 'normal', 4), wk(6, 20, 10, 'b', 'warmup', 2), wk(7, 0, 0, 'run', 'normal', 1)], { b: 'chest', run: 'cardio' }, from, now);
  assert.equal(r.totals.regions.chest, 4); assert.equal(r.totals.unplaced, 1); assert.equal(r.totals.sets, 5);
});
test('threads add up to an independent count of the sample', () => {
  const ws = sampleWorkouts(now), r = weave(ws, sampleMuscles, from, now);
  let n = 0; for (const w of ws) for (const e of w.exercises) n += e.sets.filter((s) => s.type !== 'warmup').length;
  assert.equal(r.totals.sets, n);
  assert.equal(Object.values(r.totals.regions).reduce((a, b) => a + b) + r.totals.unplaced, n);
  assert.equal(r.totals.workouts, ws.length);
});
test('a knot needs three earlier sessions and a real improvement', () => {
  const m = { b: 'chest' };
  assert.equal(weave([wk(5, 50, 5), wk(6, 60, 5)], m, from, now).totals.knots, 0);
  assert.equal(weave([wk(5, 50, 5), wk(6, 50, 5), wk(7, 50, 5), wk(8, 55, 5)], m, from, now).totals.knots, 1);
  assert.equal(weave([wk(5, 50, 5), wk(6, 50, 5), wk(7, 50, 5), wk(8, 50, 5)], m, from, now).totals.knots, 0);
});
test('the findings name the gap that is in the sample', () => {
  const r = weave(sampleWorkouts(now), sampleMuscles, from, now), f = read(r, fmt), gap = f.find((x) => x.kind === 'gap');
  assert.equal(gap.region, 'legs');
  for (let i = gap.start; i <= gap.end; i++) assert.equal(r.weeks[i].cells.legs.sets, 0);
  assert.ok(f.find((x) => x.kind === 'rest'));
});
test('few workouts give no findings, not wrong ones', () => assert.deepEqual(read(weave([wk(5, 50, 5)], { b: 'chest' }, from, now), fmt), []));
test('unknown muscles have no column', () => assert.equal(regionOf('full_body'), null));
test('session seal: round trip, tamper, expiry', async () => {
  const env = { SESSION_KEY: 'k\r\n' }, s = await seal(env, { t: 'a', exp: Date.now() + 1e4 });
  assert.equal((await unseal(env, s)).t, 'a');
  assert.equal(await unseal(env, s.slice(0, -2) + 'AA'), null);
  assert.equal(await unseal(env, await seal(env, { t: 'a', exp: 1 })), null);
  assert.equal(await unseal(env, 'junk'), null);
});
test('page parameter is checked', () => { assert.equal(pageParam('https://x/?page=2'), 2); assert.equal(pageParam('https://x/?page=2%26a'), null); assert.equal(pageParam('https://x/?page=-1'), null); });
