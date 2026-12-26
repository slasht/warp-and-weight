import { REGIONS, MAX_THREADS, weave, read, addDays, monday } from './weave.js';
import { session } from './load.js';
import { layout, hit, drawRug, poster } from './rug.js';
import { sampleWorkouts, sampleTemplates } from './sample.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmt = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const fmtY = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const plural = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
const today = new Date();
const state = { mode: 'sample', workouts: sampleWorkouts(today), templates: sampleTemplates, range: 'last', focus: null, selected: null, span: null, user: '', load: null };
let rug, l, pinned = false;

function bounds(range) {
  if (range === 'last') return [addDays(monday(today), -52 * 7), today];
  const y = Number(range);
  // Whole weeks: a rug of 2026 starts on the Monday of the week with 1 January.
  const end = addDays(monday(new Date(y, 11, 31)), 7);
  return [monday(new Date(y, 0, 1)), end > today ? today : new Date(end - 1)];
}
const canvas = $('rug'), ctx = canvas.getContext('2d');
function paint() {
  const W = Math.min(canvas.parentElement.clientWidth, 860), dpr = Math.min(window.devicePixelRatio || 1, 2);
  l = layout(rug, W);
  canvas.width = W * dpr; canvas.height = l.H * dpr; canvas.style.width = `${W}px`; canvas.style.height = `${l.H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawRug(ctx, rug, l, state);
  document.querySelectorAll('.scale i').forEach((e) => { e.style.height = `${Math.max(1, (e.dataset.n * l.weekH) / rug.slots)}px`; });
}
function build() {
  const [from, to] = bounds(state.range);
  rug = weave(state.workouts, state.templates, from, to);
  pinned = false; state.selected = null; state.span = null;
  $('period').textContent = `${fmtY(from)} to ${fmtY(to)}`;
  $('sum-workouts').textContent = rug.totals.workouts.toLocaleString('en-US');
  $('sum-sets').textContent = rug.totals.sets.toLocaleString('en-US');
  $('sum-knots').textContent = rug.totals.knots.toLocaleString('en-US');
  $('unplaced').textContent = rug.totals.unplaced ? `${plural(rug.totals.unplaced, 'set')} of cardio, full body or unknown exercises are in the total, but they have no column.` : '';
  $('layered').hidden = !rug.layered;
  $('sample-tag').hidden = state.mode !== 'sample';
  canvas.setAttribute('aria-label', `Woven chart of ${plural(rug.totals.workouts, 'workout')}, one row for each week. The same numbers are in the table below. Use the arrow keys to move between weeks.`);
  legend(); findings(); table(); detail(null); paint();
}
function legend() {
  const box = $('legend'); box.replaceChildren();
  for (const r of REGIONS) {
    const b = el('button', 'key'); b.type = 'button'; b.setAttribute('aria-pressed', String(state.focus === r.id));
    const s = el('span', `swatch sw-${r.id}`); s.setAttribute('aria-hidden', 'true');
    b.append(s, el('span', null, r.name), el('span', 'key-n', rug.totals.regions[r.id].toLocaleString('en-US')));
    b.onclick = () => { state.focus = state.focus === r.id ? null : r.id; legend(); paint(); };
    box.append(b);
  }
}
function findings() {
  const list = read(rug, fmt), box = $('findings'); box.replaceChildren();
  $('findings-empty').hidden = list.length > 0;
  for (const f of list) {
    const b = el('button', 'finding'); b.type = 'button';
    b.append(el('strong', null, f.title), el('span', null, f.text));
    b.onclick = () => { state.span = { start: f.start, end: f.end }; state.focus = f.region || null; state.selected = null; pinned = false; legend(); detail(null); paint(); scrollToWeek(f.start); };
    const li = el('li'); li.append(b); box.append(li);
  }
}
function scrollToWeek(i) {
  const y = canvas.getBoundingClientRect().top + scrollY + l.y0 + i * l.weekH;
  scrollTo({ top: Math.max(0, y - innerHeight * 0.3), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
const load = (kg) => (state.unit === 'lb' ? `${Math.round(kg * 2.20462 * 2) / 2} lb` : `${Math.round(kg * 100) / 100} kg`);
function detail(i) {
  const d = $('detail'); d.replaceChildren();
  d.setAttribute('aria-live', pinned ? 'polite' : 'off'); // moving the mouse stays silent
  d.classList.toggle('open', i != null);
  if (i == null) { d.append(el('p', 'hint', 'Point at a week, or tap it, to see what is in it.')); return; }
  const w = rug.weeks[i];
  const close = el('button', 'close', 'Close'); close.type = 'button'; close.onclick = () => { pinned = false; select(null); };
  d.append(close, el('h3', null, `${fmt(w.start)} to ${fmtY(addDays(w.start, 6))}`));
  if (!w.workouts.length) { d.append(el('p', null, 'No workouts. The cloth is bare.')); return; }
  d.append(el('p', null, `${plural(w.workouts.length, 'workout')}, ${plural(w.total, 'set')}`));
  const ul = el('ul', 'cells');
  for (const r of REGIONS) {
    const c = w.cells[r.id]; if (!c.sets) continue;
    const li = el('li'), top = Object.entries(c.exercises).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, n]) => `${t}: ${n}`).join(', ');
    const s = el('span', `swatch sw-${r.id}`); s.setAttribute('aria-hidden', 'true');
    li.append(s, el('strong', null, `${r.name}: ${plural(c.sets, 'set')}`), el('small', null, top));
    for (const b of c.bests) li.append(el('small', 'best', `Best so far: ${b.title}, ${load(b.kg)} x ${b.reps}`));
    ul.append(li);
  }
  d.append(ul);
}
function select(i) { state.selected = i; if (i != null) state.span = null; detail(i); paint(); }
const at = (e) => { const b = canvas.getBoundingClientRect(); return hit(l, rug, e.clientX - b.left, e.clientY - b.top); };
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || pinned) return;
  const h = at(e), i = h ? h.week : null;
  if (i !== state.selected) select(i);
});
canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !pinned && state.selected != null) select(null); });
canvas.addEventListener('click', (e) => { const h = at(e); if (!h) return; pinned = !(pinned && state.selected === h.week); select(pinned ? h.week : null); });
canvas.addEventListener('keydown', (e) => {
  const n = rug.weeks.length, cur = state.selected ?? -1;
  if (e.key === 'Escape') { pinned = false; select(null); return; }
  const next = { ArrowDown: Math.min(n - 1, cur + 1), ArrowUp: Math.max(0, cur - 1), Home: 0, End: n - 1 }[e.key];
  if (next == null) return;
  e.preventDefault(); pinned = true; select(next); scrollToWeek(next);
});
function table() {
  const t = $('table'); t.replaceChildren();
  const head = el('tr'), thead = el('thead'), body = el('tbody');
  for (const h of ['Week from', ...REGIONS.map((r) => r.name), 'All sets', 'Workouts']) { const th = el('th', null, h); th.scope = 'col'; head.append(th); }
  thead.append(head);
  for (const w of rug.weeks) {
    const tr = el('tr'), th = el('th', null, fmtY(w.start)); th.scope = 'row'; tr.append(th);
    for (const r of REGIONS) tr.append(el('td', null, String(w.cells[r.id].sets)));
    tr.append(el('td', null, String(w.total)), el('td', null, String(w.workouts.length))); body.append(tr);
  }
  t.append(thead, body);
}

const status = (text, bad) => { $('status').textContent = text; $('status').classList.toggle('bad', !!bad); };
const progress = (n) => status(`Weaving. ${plural(n, 'workout')} so far.`);
// Thirteen weeks more than the rug shows, so that the first diamonds are compared with something.
const needed = (range) => addDays(bounds(range)[0], -91);
function backToSample() { state.load?.stop(); Object.assign(state, { mode: 'sample', workouts: sampleWorkouts(today), templates: sampleTemplates, load: null, focus: null }); build(); }
function connected(yes) { $('connect').hidden = yes; $('promise').hidden = yes; $('disconnect').hidden = !yes; }
function failed(e) {
  if (e.message === 'signed_out') connected(false);
  status({ signed_out: 'The connection has ended. Connect Hevy again to weave your rug.', busy: 'Hevy is busy now. Wait five minutes and try again.' }[e.message] || 'Hevy did not answer. Reload the page to try again.', true);
}
async function busy(work) {
  document.body.classList.add('loading'); $('range').disabled = true;
  try { await work(); } finally { document.body.classList.remove('loading'); $('range').disabled = false; }
}
const weaveMine = () => busy(async () => {
  const s = state.load = session();
  try {
    await s.loadTemplates();
    await s.loadBack(needed(state.range), progress);
    if (!s.workouts.length) { backToSample(); status('There are no workouts in this Hevy account yet, so this is still the sample.', true); return; }
    Object.assign(state, { mode: 'mine', workouts: s.workouts, templates: s.templates, focus: null });
    build(); status(`Your rug is ready${state.user ? `, ${state.user}` : ''}.`);
  } catch (e) { if (!s.stopped) { backToSample(); failed(e); } }
});
$('range').addEventListener('change', async (e) => {
  const next = e.target.value, s = state.load;
  if (state.mode !== 'mine') { state.range = next; build(); return; }
  await busy(async () => {
    try { await s.loadBack(needed(next), progress); state.range = next; build(); status('Your rug is ready.'); }
    catch (err) { if (!s.stopped) { e.target.value = state.range; failed(err); } } // the old rug stays: never draw a year with pages missing
  });
});
$('disconnect').onclick = async () => {
  await fetch('/oauth/logout', { method: 'POST' });
  connected(false); state.user = ''; backToSample();
  status('Disconnected. Your workouts are gone from this page. To remove the app from Hevy too, open your Hevy settings, then Apps and AI plugins.');
};
state.unit = (() => { try { return localStorage.getItem('unit'); } catch { return null; } })() || (/^en-US/.test(navigator.language) ? 'lb' : 'kg');
$('unit').value = state.unit;
$('unit').addEventListener('change', (e) => { state.unit = e.target.value; try { localStorage.setItem('unit', state.unit); } catch { /* not kept */ } detail(state.selected); });
$('save').onclick = () => {
  const [from, to] = bounds(state.range), mine = state.mode === 'mine';
  const c = poster(rug, {
    title: mine ? 'My training year, woven' : 'A sample training year, woven',
    sub: `${fmtY(from)} to ${fmtY(to)}. ${plural(rug.totals.workouts, 'workout')}, ${plural(rug.totals.sets, 'set')}, ${plural(rug.totals.knots, 'diamond')}.`,
    foot: `One row is one week. One thread is one set. A diamond is the best of that exercise so far in this period.${mine ? '' : ' Sample data.'}  warp-and-weight.pages.dev`,
  });
  c.toBlob((b) => {
    const a = el('a'); a.href = URL.createObjectURL(b); a.download = mine ? 'my-training-rug.png' : 'sample-rug.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/png');
};
const Y = today.getFullYear();
for (const [id, y] of [['range-this', Y], ['range-prev', Y - 1]]) { $(id).textContent = String(y); $(id).value = String(y); }
let raf; addEventListener('resize', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); });

build();
const q = new URLSearchParams(location.search).get('connect');
if (q) history.replaceState(null, '', '/');
if (q === 'declined') status('You did not connect Hevy. Nothing was read.');
if (q === 'failed') status('The connection did not work. Try to connect again.', true);
fetch('/api/me').then((r) => (r.ok ? r.json() : { connected: false })).then((me) => {
  connected(me.connected);
  if (me.connected) { state.user = me.username; weaveMine(); }
}).catch(() => connected(false));
