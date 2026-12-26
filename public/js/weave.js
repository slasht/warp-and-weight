// Turns workouts into rug rows. Pure functions, no DOM, tested in test/weave.test.mjs.
export const REGIONS = [
  { id: 'legs', name: 'Legs', color: '#B5362C', muscles: ['quadriceps', 'hamstrings', 'calves', 'glutes', 'abductors', 'adductors'] },
  { id: 'back', name: 'Back', color: '#2B6CB0', muscles: ['lats', 'upper_back', 'lower_back', 'traps'] },
  { id: 'chest', name: 'Chest', color: '#C58A00', muscles: ['chest'] },
  { id: 'shoulders', name: 'Shoulders', color: '#1F7F45', muscles: ['shoulders', 'neck'] },
  { id: 'arms', name: 'Arms', color: '#8A4FB0', muscles: ['biceps', 'triceps', 'forearms'] },
  { id: 'core', name: 'Core', color: '#D0673F', muscles: ['abdominals'] },
];
const REGION_OF = Object.fromEntries(REGIONS.flatMap((r) => r.muscles.map((m) => [m, r.id])));
export const regionOf = (muscle) => REGION_OF[muscle] || null; // cardio, full body and other have no column

export function monday(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const weekIndex = (first, d) => Math.round((monday(d) - first) / 6048e5);
export const e1rm = (kg, reps) => (reps === 1 ? kg : kg * (1 + reps / 30));

/** One row for each week from `from` to `to`. One thread is one set that is not a warm-up. */
export function weave(workouts, muscleOf, from, to) {
  const first = monday(from), n = weekIndex(first, to) + 1;
  const weeks = Array.from({ length: n }, (_, i) => ({
    index: i, start: addDays(first, i * 7), days: Array(7).fill(false), workouts: [], total: 0, unplaced: 0,
    cells: Object.fromEntries(REGIONS.map((r) => [r.id, { sets: 0, exercises: {}, bests: [] }])),
  }));
  const best = {}, seen = {};
  const sorted = [...workouts].sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
  for (const w of sorted) {
    const at = new Date(w.start_time);
    const i = weekIndex(first, at);
    const week = at >= from && at <= to ? weeks[i] : null;
    if (week) {
      week.days[(at.getDay() + 6) % 7] = true;
      week.workouts.push({ title: w.title, at, minutes: Math.max(0, Math.round((new Date(w.end_time) - at) / 6e4)) });
    }
    const top = {};
    for (const e of w.exercises) {
      const work = e.sets.filter((s) => s.type !== 'warmup');
      const id = e.exercise_template_id, region = regionOf(muscleOf[id]);
      if (week && work.length) {
        week.total += work.length;
        if (region) {
          const c = week.cells[region];
          c.sets += work.length;
          c.exercises[e.title] = (c.exercises[e.title] || 0) + work.length;
        } else week.unplaced += work.length;
      }
      for (const s of work) {
        if (!(s.weight_kg > 0) || !(s.reps >= 1 && s.reps <= 12)) continue;
        const v = e1rm(s.weight_kg, s.reps);
        if (!top[id] || v > top[id].v) top[id] = { v, title: e.title, kg: s.weight_kg, reps: s.reps, region };
      }
    }
    for (const [id, t] of Object.entries(top)) {
      // A new best needs three earlier sessions, or every first month would be full of knots.
      if (seen[id] >= 3 && t.v > best[id] * 1.001 && week && t.region) week.cells[t.region].bests.push({ title: t.title, kg: t.kg, reps: t.reps, at });
      best[id] = Math.max(best[id] || 0, t.v);
      seen[id] = (seen[id] || 0) + 1;
    }
  }
  const max = Math.max(1, ...weeks.flatMap((w) => REGIONS.map((r) => w.cells[r.id].sets)));
  return { weeks, slots: Math.min(24, Math.max(12, max)), totals: totals(weeks), from, to };
}

function totals(weeks) {
  const t = { workouts: 0, sets: 0, unplaced: 0, knots: 0, regions: {} };
  for (const r of REGIONS) t.regions[r.id] = 0;
  for (const w of weeks) {
    t.workouts += w.workouts.length; t.sets += w.total; t.unplaced += w.unplaced;
    for (const r of REGIONS) { t.regions[r.id] += w.cells[r.id].sets; t.knots += w.cells[r.id].bests.length; }
  }
  return t;
}

const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
const longestRun = (n, test) => {
  let bestRun = null, start = -1;
  for (let i = 0; i <= n; i++) {
    if (i < n && test(i)) { if (start < 0) start = i; continue; }
    if (start >= 0 && (!bestRun || i - start > bestRun.len)) bestRun = { start, end: i - 1, len: i - start };
    start = -1;
  }
  return bestRun;
};

/** What the rug shows, in plain words. Each finding points to rows, so the reader can check it. */
export function read(rug, fmt) {
  const { weeks, totals: t } = rug, out = [];
  const trained = weeks.filter((w) => w.workouts.length);
  if (trained.length < 6) return out;
  const a = trained[0].index, z = trained.at(-1).index;
  const name = (id) => REGIONS.find((r) => r.id === id).name;
  const span = (r) => `${fmt(weeks[r.start].start)} to ${fmt(addDays(weeks[r.end].start, 6))}`;

  // 1. A muscle that disappeared while training went on.
  const gaps = REGIONS.filter((r) => t.regions[r.id] >= 20).map((r) => {
    const run = longestRun(z + 1, (i) => i >= a && weeks[i].cells[r.id].sets === 0);
    if (!run) return null;
    const sessions = weeks.slice(run.start, run.end + 1).reduce((s, w) => s + w.workouts.length, 0);
    return { ...run, region: r.id, sessions };
  }).filter((g) => g && g.len >= 3 && g.sessions >= g.len).sort((x, y) => y.len - x.len);
  if (gaps[0]) out.push({ kind: 'gap', region: gaps[0].region, start: gaps[0].start, end: gaps[0].end,
    title: `${name(gaps[0].region)} went bare for ${gaps[0].len} weeks`,
    text: `${span(gaps[0])}. You did ${gaps[0].sessions} workouts in that time, but no sets for ${name(gaps[0].region).toLowerCase()}.` });

  // 2. How long it took to come back after the longest break.
  const usual = median(trained.map((w) => w.total));
  const rest = longestRun(z + 1, (i) => i >= a && !weeks[i].workouts.length);
  if (rest) {
    let back = -1;
    for (let i = rest.end + 1; i <= z; i++) if (weeks[i].total >= usual * 0.9) { back = i; break; }
    const took = back - rest.end;
    out.push({ kind: 'rest', start: rest.start, end: back < 0 ? rest.end : back,
      title: `Longest break: ${rest.len} ${rest.len === 1 ? 'week' : 'weeks'}`,
      text: `${span(rest)}. ${back < 0 ? 'You have not been back at your usual week since then.' : `You were back at your usual week (about ${Math.round(usual)} sets) in week ${took} after it.`}` });
  }

  // 3. The muscle whose share changed most between the two halves.
  const mid = Math.floor((a + z + 1) / 2);
  const share = (lo, hi) => {
    const s = Object.fromEntries(REGIONS.map((r) => [r.id, 0])); let sum = 0;
    for (let i = lo; i < hi; i++) for (const r of REGIONS) { s[r.id] += weeks[i].cells[r.id].sets; sum += weeks[i].cells[r.id].sets; }
    return { s, sum };
  };
  const A = share(a, mid), B = share(mid, z + 1);
  if (A.sum >= 100 && B.sum >= 100) {
    const d = REGIONS.map((r) => ({ id: r.id, p: (100 * A.s[r.id]) / A.sum, q: (100 * B.s[r.id]) / B.sum })).sort((x, y) => Math.abs(y.q - y.p) - Math.abs(x.q - x.p))[0];
    if (Math.abs(d.q - d.p) >= 4) out.push({ kind: 'drift', region: d.id, start: mid, end: z,
      title: `${name(d.id)} ${d.q > d.p ? 'grew' : 'shrank'} in the second half`,
      text: `${Math.round(d.p)}% of your sets before ${fmt(weeks[mid].start)}, ${Math.round(d.q)}% after.` });
  }

  // 4. Longest unbroken cloth.
  const streak = longestRun(weeks.length, (i) => weeks[i].workouts.length > 0);
  if (streak && streak.len >= 4) out.push({ kind: 'streak', start: streak.start, end: streak.end,
    title: `${streak.len} weeks without a break`, text: `${span(streak)}. This is the longest unbroken part of the rug.` });
  return out;
}
