import { REGIONS, addDays } from './weave.js';
export const WARP = '#EFE4CC', INK = '#2A211B', BORDER = '#33261F', KNOT = '#FFF8E6';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
/** All positions in one place, so drawing and pointing can never disagree. */
export function layout(rug, W) {
  const narrow = W < 520, left = narrow ? 34 : 46, border = narrow ? 22 : 34, fringe = narrow ? 20 : 30, head = 26;
  const weekH = Math.max(narrow ? 18 : 22, rug.slots * 1.25);
  const x0 = left + border, x1 = W - border, gap = 4, colW = (x1 - x0 - gap * (REGIONS.length - 1)) / REGIONS.length;
  const y0 = head + fringe + 10, y1 = y0 + weekH * rug.weeks.length;
  return { W, H: y1 + 10 + fringe + 4, left, border, fringe, head, weekH, x0, x1, y0, y1, gap, colW, col: (i) => x0 + i * (colW + gap), narrow };
}
export function hit(l, rug, x, y) {
  const week = Math.floor((y - l.y0) / l.weekH);
  if (week < 0 || week >= rug.weeks.length || x < 0 || x > l.W) return null;
  const c = Math.floor((x - l.x0) / (l.colW + l.gap));
  return { week, region: x >= l.x0 && c >= 0 && c < REGIONS.length ? REGIONS[c].id : null };
}

export function drawRug(ctx, rug, l, { focus = null, selected = null, span = null, ink = '#F3EBDD' } = {}) {
  const { W, H, x0, x1, y0, y1, weekH, colW } = l;
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';

  // Column names: position tells the muscle, colour only repeats it.
  ctx.textAlign = 'center'; ctx.font = `600 ${l.narrow ? 10 : 13}px ${FONT}`; ctx.fillStyle = ink;
  REGIONS.forEach((r, i) => {
    ctx.globalAlpha = focus && focus !== r.id ? 0.45 : 1;
    ctx.fillText(l.narrow && r.id === 'shoulders' ? 'Should.' : r.name, l.col(i) + colW / 2, 11);
  });
  ctx.globalAlpha = 1;

  // Cloth: fringe, border, bare warp.
  const bx = l.left, bw = W - l.left, top = y0 - 10, bot = y1 + 10;
  ctx.strokeStyle = '#D9CBAE'; ctx.lineWidth = 1.4;
  for (let x = bx + 4, k = 0; x < W - 2; x += 7, k++) {
    const sway = ((k * 37) % 5) - 2;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + sway, top - l.fringe + ((k * 13) % 6)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, bot); ctx.lineTo(x - sway, bot + l.fringe - ((k * 17) % 6)); ctx.stroke();
  }
  ctx.fillStyle = BORDER; ctx.fillRect(bx, top, bw, bot - top);
  ctx.fillStyle = WARP; ctx.fillRect(x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 6);
  ctx.strokeStyle = 'rgba(90,70,45,.17)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = x0 + 2.5; x < x1; x += 5) { ctx.moveTo(x, y0 - 3); ctx.lineTo(x, y1 + 3); }
  ctx.stroke();

  const pick = weekH / rug.slots, stitch = l.narrow ? 5 : 7;
  rug.weeks.forEach((w, wi) => {
    const y = y0 + wi * weekH;
    REGIONS.forEach((r, ci) => {
      const sets = w.cells[r.id].sets; if (!sets) return;
      const x = l.col(ci), n = Math.min(sets, rug.slots), start = y + (weekH - n * pick) / 2;
      ctx.globalAlpha = focus && focus !== r.id ? 0.16 : 1;
      for (let p = 0; p < n; p++) {
        // One pick is one set. A small change of shade between picks, as in hand-dyed wool.
        const jitter = 0.94 + (((wi * 31 + p * 17 + ci * 7) % 11) / 11) * 0.13;
        const over = sets > rug.slots && p < sets - rug.slots;
        ctx.fillStyle = shade(r.color, over ? jitter * 0.72 : jitter);
        // Stepped ends, as in a kilim. Only the thickness of a stripe carries the number of sets.
        const step = Math.floor(Math.abs(p - (n - 1) / 2) / 1.5), inset = Math.min(step * (l.narrow ? 2 : 4), colW * 0.16);
        const py = start + p * pick, px = x + inset, pw = colW - inset * 2;
        ctx.fillRect(px, py, pw, pick + 0.15);
        ctx.fillStyle = 'rgba(20,8,0,.26)'; ctx.fillRect(px, py + pick * 0.76, pw, pick * 0.24);
        for (let s = x + (p % 2 ? stitch / 2 : 0) + stitch - 1; s < px + pw; s += stitch) if (s > px) ctx.fillRect(s, py, 0.9, pick * 0.76);
      }
      if (w.cells[r.id].bests.length) {
        const s = Math.min(weekH * 0.32, 7), cx = x + colW / 2, cy = y + weekH / 2;
        ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s, cy); ctx.lineTo(cx, cy + s); ctx.lineTo(cx - s, cy); ctx.closePath();
        ctx.fillStyle = KNOT; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;
    // Border stitches: seven for each week, Monday on top. A gold stitch is a day with a workout.
    const dh = weekH / 7, bwid = l.border - (l.narrow ? 12 : 18), off = (l.border - 3 - bwid) / 2;
    w.days.forEach((on, d) => {
      ctx.fillStyle = on ? '#E8B75A' : 'rgba(255,240,215,.10)';
      ctx.fillRect(bx + off, y + d * dh + dh * 0.15, bwid, dh * 0.7);
      ctx.fillRect(x1 + 3 + off, y + d * dh + dh * 0.15, bwid, dh * 0.7);
    });
    // Month names beside the first full week of each month.
    if (w.start.getDate() <= 7) {
      const m = w.start.getMonth();
      ctx.textAlign = 'right'; ctx.fillStyle = ink; ctx.font = `600 ${l.narrow ? 11 : 13}px ${FONT}`;
      ctx.fillText(MONTHS[m], l.left - 7, y + weekH / 2);
      if (m === 0) { ctx.font = `400 ${l.narrow ? 9 : 11}px ${FONT}`; ctx.fillText(String(w.start.getFullYear()), l.left - 7, y + weekH / 2 + 14); }
    }
    if (addDays(w.start, 7).getMonth() !== w.start.getMonth() && wi < rug.weeks.length - 1) {
      ctx.fillStyle = 'rgba(243,235,221,.4)'; ctx.fillRect(l.left - 5, y + weekH - 0.5, 5, 1);
    }
  });
  const box = (a, b, lw) => { ctx.strokeStyle = '#FFF8E6'; ctx.lineWidth = lw; ctx.strokeRect(bx + 1, y0 + a * weekH, bw - 2, (b - a + 1) * weekH); };
  if (span) box(span.start, span.end, 3);
  if (selected != null) box(selected, selected, 2.5);
}

/** A finished picture to keep or print. The page gives the words; no name is added. */
export function poster(rug, { title, sub, foot, bg = '#1E3A34' }) {
  const l = layout(rug, 760), pad = 80, head = 150, tail = 90, W = l.W + pad * 2, H = l.H + head + tail, k = 3;
  const c = document.createElement('canvas'); c.width = W * k; c.height = Math.round(H * k);
  const ctx = c.getContext('2d'); ctx.scale(k, k);
  ctx.save(); ctx.translate(pad, head); drawRug(ctx, rug, l); ctx.restore();
  ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#F3EBDD'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = `700 40px ${FONT}`; ctx.fillText(title, pad, 72);
  ctx.font = `400 18px ${FONT}`; ctx.fillText(sub, pad, 104);
  ctx.font = `400 14px ${FONT}`; ctx.fillText(foot, pad, H - 40);
  return c;
}
