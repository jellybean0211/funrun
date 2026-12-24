/** Static checks on a level. Returns human-readable problems; an empty list means it is well-formed. */
import type { Level } from '../core/types';

interface Rect { x0: number; y0: number; x1: number; y1: number; name: string }

const top = (pts: [number, number][], x: number): number | null => {
  if (x < pts[0][0] - 1e-6 || x > pts[pts.length - 1][0] + 1e-6) return null;
  let i = 1; while (i < pts.length - 1 && pts[i][0] < x) i++;
  const [a, b] = [pts[i - 1], pts[i]];
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
};

export function validate(l: Level): string[] {
  const bad: string[] = [], say = (s: string) => bad.push(`${l.id}: ${s}`), f = (n: number) => n.toFixed(1);

  // Ground
  const ts = [...l.terrain].sort((a, b) => a.points[0][0] - b.points[0][0]);
  ts.forEach((t, i) => {
    const p = t.points;
    if (p.length < 2) say(`terrain ${i} has fewer than 2 points`);
    for (let k = 1; k < p.length; k++) {
      const dx = p[k][0] - p[k - 1][0], s = (p[k][1] - p[k - 1][1]) / dx;
      if (!(dx > 0)) say(`points not increasing at x=${f(p[k][0])}`);
      if (Math.abs(s) > 0.95) say(`slope ${s.toFixed(2)} at x=${f(p[k][0])}`);
      if (dx > 1.001 && Math.abs(s) > 1e-6) say(`coarse curve at x=${f(p[k][0])}`);
      const q = p[k + 1];
      if (q && Math.abs((q[1] - p[k][1]) / (q[0] - p[k][0]) - s) > 0.3) say(`kink at x=${f(p[k][0])}`);
    }
    if (Math.min(...p.map(q => q[1])) - t.bottom < 8) say(`terrain ${i} is too thin`);
    if (Math.min(...p.map(q => q[1])) < l.killY + 4) say(`ground too close to killY at x=${f(p[0][0])}`);
    for (const q of p) if (q[1] < -6.5 || q[1] > 18.5) { say(`ground outside -6..18 at x=${f(q[0])}: ${f(q[1])}`); break; }
    if (i && p[0][0] < ts[i - 1].points[ts[i - 1].points.length - 1][0] - 1e-6) say(`terrains overlap at x=${f(p[0][0])}`);
  });
  const ground = (x: number) => { let b: number | null = null; for (const t of ts) { const y = top(t.points, x); if (y !== null && (b === null || y > b)) b = y; } return b; };

  // Start and finish
  for (let x = l.startX - 10; x <= l.startX + 40; x++) if (ground(x) !== 0) { say(`start is not flat at x=${x}`); break; }
  for (let x = l.finishX; x <= l.finishX + 25; x++) if (ground(x) !== ground(l.finishX)) { say(`run-out is not flat at x=${f(x)}`); break; }
  if (!l.boxes.some(b => b.x >= l.startX + 33 && b.x <= l.startX + 46)) say('no item boxes near the start');

  // Solids: nothing buried in the ground or in each other
  const rects: Rect[] = [
    ...l.blocks.map((b, i) => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h, name: `block ${i} at ${f(b.x)}`, m: b.motion })),
    ...l.platforms.map((b, i) => ({ x0: b.x, y0: b.y - 0.4, x1: b.x + b.w, y1: b.y, name: `platform ${i} at ${f(b.x)}`, m: b.motion })),
  ].map(({ m, ...r }) => m ? { ...r, x0: r.x0 + Math.min(0, m.dx), x1: r.x1 + Math.max(0, m.dx), y0: r.y0 + Math.min(0, m.dy), y1: r.y1 + Math.max(0, m.dy) } : r);
  for (const r of rects) for (let x = r.x0 + 0.05; x <= r.x1 - 0.05; x += 0.25) { const g = ground(x); if (g !== null && g > r.y0 + 0.12) { say(`${r.name} is buried in the ground at x=${f(x)}`); break; } }
  for (let i = 0; i < rects.length; i++) for (let j = 0; j < i; j++) {
    const a = rects[i], b = rects[j], e = 0.02;
    if (a.x0 < b.x1 - e && b.x0 < a.x1 - e && a.y0 < b.y1 - e && b.y0 < a.y1 - e) say(`${a.name} overlaps ${b.name}`);
  }

  // Things that lie on a surface
  const surfaces = (x: number) => {
    const s = rects.filter(r => x >= r.x0 - 1e-6 && x <= r.x1 + 1e-6).map(r => r.y1);
    for (const t of ts) { const y = top(t.points, x); if (y !== null) s.push(y); }
    return s;
  };
  const rests = (x: number, y: number, tol: number) => surfaces(x).some(s => Math.abs(s - y) <= tol);
  l.pads.forEach(p => { if (!rests(p.x, p.y, 0.05) || !rests(p.x + p.w, p.y, 1.2)) say(`pad floats at x=${f(p.x)}`); });
  l.springs.forEach(p => { if (!rests(p.x - 0.7, p.y, 0.05) || !rests(p.x + 0.7, p.y, 0.05)) say(`spring floats at x=${f(p.x)}`); });
  l.boxes.forEach(p => { if (!rests(p.x, p.y - 1.2, 0.05)) say(`item box floats at x=${f(p.x)}`); });
  for (const h of l.hazards) if (h.kind === 'spikes') {
    if (h.dir === 'up' ? !rests(h.x, h.y, 0.05) || !rests(h.x + h.w, h.y, 0.05) : !rects.some(r => Math.abs(r.y0 - h.y) < 0.05 && r.x0 <= h.x + 0.01 && r.x1 >= h.x + h.w - 0.01)) say(`spikes float at x=${f(h.x)}`);
  }
  // Things that hang in the air: not inside solids
  const inside = (x: number, y: number, r: number) => { const g = ground(x); return (g !== null && y < g + r) || rects.some(q => x > q.x0 - r && x < q.x1 + r && y > q.y0 - r && y < q.y1 + r); };
  l.coins.forEach(c => { if (inside(c.x, c.y, 0.25)) say(`fish inside a solid at x=${f(c.x)}, y=${f(c.y)}`); });
  l.boxes.forEach(c => { if (inside(c.x, c.y, 0.5)) say(`item box inside a solid at x=${f(c.x)}`); });

  // Fairness: boxes and pads clear of hazards, no hazard before x = 40, boxes often enough
  for (const h of l.hazards) { const x = h.x - ('w' in h ? 0 : h.r); if (x < l.startX + 45) say(`hazard too close to the start at x=${f(x)}`); }
  const xs = [...new Set(l.boxes.map(b => b.x))].sort((p, q) => p - q);
  for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > 150) say(`no item boxes between x=${f(xs[i - 1])} and ${f(xs[i])}`);
  const len = l.finishX - l.startX;
  if (len < 650 || len > 850) say(`length ${f(len)}`);
  if (l.coins.length < 60 || l.coins.length > 110) say(`${l.coins.length} fish`);
  return bad;
}
