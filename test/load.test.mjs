import test from 'node:test';
import assert from 'node:assert/strict';
import { session, RETRY } from '../public/js/load.js';
RETRY.wait = 1;
// A small stand-in for our two API routes, with the same field names as Hevy.
function hevy({ days, trouble = {} }) {
  const calls = [], list = days.map((d, i) => ({ id: `w${i}`, title: 'x', start_time: new Date(Date.UTC(2026, 11, 26) - d * 864e5).toISOString(), end_time: '', exercises: [] }));
  const f = async (path) => {
    const u = new URL(path, 'https://x'), page = Number(u.searchParams.get('page')); calls.push(path);
    const bad = trouble[path]?.shift(); if (bad === 'net') throw new TypeError('network'); if (bad) return { ok: false, status: bad };
    if (page === 3) await new Promise((r) => setTimeout(r, 15));
    const body = u.pathname.endsWith('templates')
      ? { page, page_count: 2, exercise_templates: [{ id: `t${page}`, type: 'weight_reps', primary_muscle_group: 'chest' }] }
      : { page, page_count: Math.ceil(list.length / 10) || 1, workouts: list.slice((page - 1) * 10, page * 10) };
    return { ok: true, status: 200, json: async () => body };
  };
  return { f, calls };
}
const ago = (d) => new Date(Date.UTC(2026, 11, 26) - d * 864e5);
const every = (n, step = 2) => Array.from({ length: n }, (_, i) => i * step);
test('loads the whole period, then stops', async () => {
  const m = hevy({ days: every(600) }), s = session(m.f);
  await s.loadTemplates(); await s.loadBack(ago(456));
  assert.equal(Object.keys(s.templates).length, 2);
  assert.equal(new Set(s.workouts.map((w) => w.id)).size, s.workouts.length);
  assert.ok(s.workouts.filter((w) => new Date(w.start_time) >= ago(456)).length === 229);
  assert.ok(m.calls.length < 40);
});
test('one backdated workout does not end the loading', async () => {
  const d = every(200); d[4] = 3000;
  const s = session(hevy({ days: d }).f); await s.loadBack(ago(390));
  assert.equal(s.workouts.length, 200);
});
test('a busy answer and a lost connection are tried again', async () => {
  const s = session(hevy({ days: every(30), trouble: { '/api/workouts?page=2': [429, 'net'] } }).f);
  await s.loadBack(ago(390)); assert.equal(s.workouts.length, 30);
});
test('a page that never comes is an error, not a short year', async () => {
  const s = session(hevy({ days: every(30), trouble: { '/api/workouts?page=2': [500, 500, 500, 500, 500] } }).f);
  await assert.rejects(s.loadBack(ago(390)), /hevy/);
});
test('signed out ends at once', async () => {
  const s = session(hevy({ days: every(30), trouble: { '/api/workouts?page=1': [401] } }).f);
  await assert.rejects(s.loadBack(ago(390)), /signed_out/);
});
test('after stop nothing more is used', async () => {
  const s = session(hevy({ days: every(100) }).f), p = s.loadBack(ago(390));
  setTimeout(s.stop, 5); await assert.rejects(p, /stopped/); assert.ok(s.workouts.length < 100);
});
test('an empty account is not an error', async () => { const s = session(hevy({ days: [] }).f); await s.loadBack(ago(390)); assert.equal(s.workouts.length, 0); assert.equal(s.done, true); });
