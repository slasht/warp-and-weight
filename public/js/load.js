// Loads workouts page by page. No DOM here, so test/load.test.mjs can replay slow, busy and odd answers.
export const RETRY = { wait: 1500, tries: 3 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function get(path, fetcher = fetch) {
  for (let k = 0; ; k++) {
    let r = null;
    try { r = await fetcher(path); } catch { /* no network: try again below */ }
    if (r?.ok) return r.json();
    if (r?.status === 401) throw new Error('signed_out');
    if (k >= RETRY.tries) throw new Error(r?.status === 429 ? 'busy' : 'hevy');
    await sleep(RETRY.wait * 2 ** k);
  }
}
/** One connection. `stop()` ends it, and nothing that arrives later is used. */
export function session(fetcher = fetch) {
  const s = { workouts: [], templates: {}, stopped: false, done: false };
  const ids = new Set(); let next = 1, pageCount = 1, covered = Infinity;
  const ask = async (path) => { const j = await get(path, fetcher); if (s.stopped) throw new Error('stopped'); return j; };
  s.stop = () => { s.stopped = true; };
  s.loadTemplates = async () => {
    const first = await ask('/api/templates?page=1');
    const rest = await Promise.all(Array.from({ length: Math.max(0, (first.page_count || 1) - 1) }, (_, i) => ask(`/api/templates?page=${i + 2}`)));
    for (const g of [first, ...rest]) for (const t of g.exercise_templates) s.templates[t.id] = { muscle: t.primary_muscle_group, type: t.type };
  };
  /** Stops only when a whole page is older than `until`, so one backdated workout can not end the loading. */
  s.loadBack = async (until, progress = () => {}) => {
    while (!s.done && covered > +until) {
      progress(s.workouts.length);
      const pages = next === 1 ? [1] : Array.from({ length: Math.min(4, pageCount - next + 1) }, (_, i) => next + i);
      const got = await Promise.all(pages.map((p) => ask(`/api/workouts?page=${p}`)));
      for (const g of got) {
        for (const w of g.workouts) if (!ids.has(w.id)) { ids.add(w.id); s.workouts.push(w); }
        if (g.workouts.length) covered = Math.min(covered, Math.max(...g.workouts.map((w) => +new Date(w.start_time))));
        pageCount = g.page_count || 0;
      }
      next += pages.length;
      if (next > pageCount) s.done = true;
    }
  };
  return s;
}
