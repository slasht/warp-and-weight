import { REGIONS, weave, read, addDays, monday } from './weave.js';
import { layout, hit, drawRug, poster } from './rug.js';
import { sampleWorkouts, sampleMuscles } from './sample.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmt = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const fmtY = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const plural = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
const today = new Date();
const state = { mode: 'sample', workouts: sampleWorkouts(today), muscles: sampleMuscles, range: 'last', focus: null, selected: null, span: null, oldest: null, done: true, user: '' };
let rug, l;

function bounds(range) {
  if (range === 'last') return [addDays(monday(today), -52 * 7), today];
  const y = Number(range);
  return [new Date(y, 0, 1), y === today.getFullYear() ? today : new Date(y, 11, 31, 23, 59, 59)];
}
const canvas = $('rug'), ctx = canvas.getContext('2d');
function paint() {
  const W = Math.min(canvas.parentElement.clientWidth, 860), dpr = Math.min(window.devicePixelRatio || 1, 2);
  l = layout(rug, W);
  canvas.width = W * dpr; canvas.height = l.H * dpr; canvas.style.width = `${W}px`; canvas.style.height = `${l.H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawRug(ctx, rug, l, state);
}
function build() {
  const [from, to] = bounds(state.range);
  rug = weave(state.workouts, state.muscles, from, to);
  state.selected = null; state.span = null;
  $('period').textContent = `${fmtY(from)} to ${fmtY(to)}`;
  $('sum-workouts').textContent = rug.totals.workouts.toLocaleString('en-US');
  $('sum-sets').textContent = rug.totals.sets.toLocaleString('en-US');
  $('sum-knots').textContent = rug.totals.knots.toLocaleString('en-US');
  $('unplaced').textContent = rug.totals.unplaced ? `${plural(rug.totals.unplaced, 'set')} of cardio, full body or unknown exercises are in the total, but they have no column.` : '';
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
function detail(i) {
  const d = $('detail'); d.replaceChildren();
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
    for (const b of c.bests) li.append(el('small', 'best', `New best: ${b.title}, ${b.kg} kg x ${b.reps}`));
    ul.append(li);
  }
  d.append(ul);
}
function select(i) { state.selected = i; if (i != null) state.span = null; detail(i); paint(); }
let pinned = false;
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

// Loading from Hevy. Loading stops when the chosen year is covered.
const status = (text, bad) => { $('status').textContent = text; $('status').classList.toggle('bad', !!bad); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  for (let k = 0; ; k++) {
    const r = await fetch(path);
    if (r.ok) return r.json();
    if (r.status === 401) throw new Error('signed_out');
    if (k >= 3) throw new Error(r.status === 429 ? 'busy' : 'hevy');
    await sleep(1500 * 2 ** k);
  }
}
async function loadBack(until) {
  while (!state.done && (!state.oldest || state.oldest > until)) {
    status(`Weaving. ${plural(state.workouts.length, 'workout')} so far.`);
    const page = state.nextPage;
    const pages = page === 1 ? [1] : Array.from({ length: Math.min(4, state.pageCount - page + 1) }, (_, i) => page + i);
    for (const g of await Promise.all(pages.map((p) => get(`/api/workouts?page=${p}`)))) {
      for (const w of g.workouts) {
        if (state.ids.has(w.id)) continue;
        state.ids.add(w.id); state.workouts.push(w);
        const d = new Date(w.start_time); if (!state.oldest || d < state.oldest) state.oldest = d;
      }
      state.pageCount = g.page_count || 0;
    }
    state.nextPage = page + pages.length;
    if (state.nextPage > state.pageCount) state.done = true;
  }
}
// Thirteen weeks more than the rug shows, so that a new best is compared with earlier sessions.
const needed = () => addDays(bounds(state.range)[0], -91);
function backToSample() { Object.assign(state, { mode: 'sample', workouts: sampleWorkouts(today), muscles: sampleMuscles, done: true, focus: null }); build(); }
function connected(yes) { $('connect').hidden = yes; $('promise').hidden = yes; $('disconnect').hidden = !yes; }
function failed(e) {
  if (e.message === 'signed_out') connected(false);
  status({ signed_out: 'The connection has ended. Connect Hevy again to weave your rug.', busy: 'Hevy is busy now. Wait five minutes and try again.' }[e.message] || 'Hevy did not answer. Reload the page to try again.', true);
}
async function weaveMine() {
  document.body.classList.add('loading');
  try {
    const first = await get('/api/templates?page=1'), muscles = {};
    const rest = await Promise.all(Array.from({ length: Math.max(0, (first.page_count || 1) - 1) }, (_, i) => get(`/api/templates?page=${i + 2}`)));
    for (const g of [first, ...rest]) for (const t of g.exercise_templates) muscles[t.id] = t.primary_muscle_group;
    Object.assign(state, { mode: 'mine', muscles, workouts: [], ids: new Set(), oldest: null, done: false, nextPage: 1, pageCount: 0, focus: null });
    await loadBack(needed());
    if (state.workouts.length) { build(); status(`Your rug is ready${state.user ? `, ${state.user}` : ''}.`); }
    else { backToSample(); status('There are no workouts in this Hevy account yet, so this is still the sample.', true); }
  } catch (e) { backToSample(); failed(e); } finally { document.body.classList.remove('loading'); }
}

$('range').addEventListener('change', async (e) => {
  state.range = e.target.value;
  if (state.mode === 'mine') {
    document.body.classList.add('loading');
    try { await loadBack(needed()); status('Your rug is ready.'); } catch (err) { failed(err); }
    document.body.classList.remove('loading');
  }
  build();
});
$('disconnect').onclick = async () => {
  await fetch('/oauth/logout', { method: 'POST' });
  connected(false); state.user = ''; backToSample();
  status('Disconnected. Your workouts are gone from this page. To remove the app from Hevy too, open your Hevy settings, then Apps and AI plugins.');
};
$('save').onclick = () => {
  const [from, to] = bounds(state.range), mine = state.mode === 'mine';
  const c = poster(rug, {
    title: mine ? 'My training year, woven' : 'A sample training year, woven',
    sub: `${fmtY(from)} to ${fmtY(to)}. ${plural(rug.totals.workouts, 'workout')}, ${plural(rug.totals.sets, 'set')}, ${plural(rug.totals.knots, 'new best')}.`,
    foot: `One row is one week. One thread is one set. A diamond is a new best.${mine ? '' : ' Sample data.'}  warp-and-weight.pages.dev`,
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
