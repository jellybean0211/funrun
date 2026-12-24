/** Level geometry for the simulation: a lazily built, per-level acceleration structure (never part of the World). */
import type { Hazard, Level, Motion } from '../core/types';
import { BOX_H, BOX_W, MAX_SLOPE } from '../core/constants';

const TAU = Math.PI * 2;
export const SPIKE_H = 0.6;
/** A ledge up to this high between two static pieces is walked over, not run into. */
export const STEP_UP = 0.3;

export function motionOffset(m: Motion | undefined, time: number): { x: number; y: number } {
  if (!m) return { x: 0, y: 0 };
  const k = 0.5 - 0.5 * Math.cos(TAU * (time / m.period + (m.phase ?? 0)));
  return { x: m.dx * k, y: m.dy * k };
}
const motionK = (m: Motion, t: number) => 0.5 - 0.5 * Math.cos(TAU * (t / m.period + (m.phase ?? 0)));

// Crusher cycle, u = 0..1 of the period: rest (rattles during the last CRUSH_WARN s) → slam → hold → rise.
const CRUSH_SLAM_AT = 0.5, CRUSH_RISE_AT = 0.72, CRUSH_WARN = 0.4;
const crushSlam = (period: number) => Math.min(0.18 / period, 0.15);
function crusherDrop(u: number, period: number): number {
  const s = crushSlam(period);
  if (u < CRUSH_SLAM_AT) return 0;
  if (u < CRUSH_SLAM_AT + s) { const k = (u - CRUSH_SLAM_AT) / s; return k * k; }
  if (u < CRUSH_RISE_AT) return 1;
  const k = (u - CRUSH_RISE_AT) / (1 - CRUSH_RISE_AT);
  return 1 - k * k * (3 - 2 * k);
}

/**
 * Where a hazard is at `time`; the renderer and the sim share it.
 * saw: centre. spikes: left end of the base line. swinger: BALL centre, angle = rod angle from straight down.
 * crusher: lower-left corner of the box; `angle` is a small warning rattle (radians) just before the slam, visual only.
 * active: lethal right now (always, except crushers, which are lethal only while slamming down).
 */
export function hazardPose(h: Hazard, time: number): { x: number; y: number; angle: number; active: boolean } {
  switch (h.kind) {
    case 'saw': { const o = motionOffset(h.motion, time); return { x: h.x + o.x, y: h.y + o.y, angle: -time * 9, active: true }; }
    case 'spikes': return { x: h.x, y: h.y, angle: 0, active: true };
    case 'swinger': {
      const a = h.arc * Math.sin(TAU * (time / h.period + (h.phase ?? 0)));
      return { x: h.x + Math.sin(a) * h.len, y: h.y - Math.cos(a) * h.len, angle: a, active: true };
    }
    case 'crusher': {
      const c = time / h.period + (h.phase ?? 0), u = c - Math.floor(c);
      const toSlam = (CRUSH_SLAM_AT - u) * h.period;
      const angle = toSlam > 0 && toSlam < CRUSH_WARN ? Math.sin(time * 70) * 0.03 * (1 - toSlam / CRUSH_WARN) : 0;
      return { x: h.x, y: h.y - h.drop * crusherDrop(u, h.period), angle, active: u >= CRUSH_SLAM_AT && u < CRUSH_SLAM_AT + crushSlam(h.period) };
    }
  }
}

/** Every walkable or solid thing, as a height line px/py over [x0, x1], filled down to `bottom`. */
export interface Solid {
  i: number; x0: number; x1: number; px: number[]; py: number[]; bottom: number;
  oneWay: boolean; joinL: boolean; joinR: boolean;
  motion: Motion | null; crusher: Extract<Hazard, { kind: 'crusher' }> | null;
  /** x intervals [a0, b0, a1, b1, …] where a racer may be put back after dying (static solids only). */
  safe: number[];
}
export interface Cell { solids: Solid[]; hazards: Hazard[]; pads: number[]; springs: number[]; boxes: number[]; coins: number[] }
export interface Geom { level: Level; solids: Solid[]; x0: number; cells: Cell[]; empty: Cell }

const CELL = 4, REACH = 3; // things are registered REACH beyond their extent, so one cell answers any query around x
const cache = new WeakMap<Level, Geom>();

export function topAt(s: Solid, x: number): number {
  const { px, py } = s, n = px.length;
  if (x <= px[0]) return py[0];
  if (x >= px[n - 1]) return py[n - 1];
  let a = 0, b = n - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (px[m] <= x) a = m; else b = m; }
  return py[a] + ((py[b] - py[a]) * (x - px[a])) / (px[b] - px[a]);
}
export function slopeAt(s: Solid, x: number): number {
  const { px, py } = s, n = px.length;
  if (n === 2 && py[0] === py[1]) return 0;
  if (x < px[0] || x > px[n - 1]) return 0;
  let a = 0, b = n - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (px[m] <= x) a = m; else b = m; }
  return (py[b] - py[a]) / (px[b] - px[a]);
}

/** Current offset of a solid; writes into `out`. */
export function solidOffset(s: Solid, t: number, out: { ox: number; oy: number }): void {
  if (s.motion) { const k = motionK(s.motion, t); out.ox = s.motion.dx * k; out.oy = s.motion.dy * k; }
  else if (s.crusher) { const h = s.crusher, c = t / h.period + (h.phase ?? 0); out.ox = 0; out.oy = -h.drop * crusherDrop(c - Math.floor(c), h.period); }
  else { out.ox = 0; out.oy = 0; }
}

export function cellAt(g: Geom, x: number): Cell { return g.cells[Math.floor((x - g.x0) / CELL)] ?? g.empty; }

export function geom(level: Level): Geom {
  let g = cache.get(level);
  if (!g) cache.set(level, (g = build(level)));
  return g;
}

function build(level: Level): Geom {
  const solids: Solid[] = [];
  const add = (px: number[], py: number[], bottom: number, o: Partial<Solid> = {}) => solids.push({
    i: solids.length, x0: px[0], x1: px[px.length - 1], px, py, bottom, oneWay: false, joinL: false, joinR: false, motion: null, crusher: null, safe: [], ...o,
  });
  for (const t of level.terrain) {
    // Segments steeper than walkable become vertical walls: split the line there.
    let px: number[] = [t.points[0][0]], py: number[] = [t.points[0][1]];
    const flush = () => { if (px.length > 1) add(px, py, t.bottom); };
    for (let i = 1; i < t.points.length; i++) {
      const [xa, ya] = t.points[i - 1], [xb, yb] = t.points[i], s = (yb - ya) / (xb - xa);
      if (Math.abs(s) <= MAX_SLOPE * 1.1) { px.push(xb); py.push(yb); }
      else if (s > 0) { px.push(xb); py.push(ya); flush(); px = [xb]; py = [yb]; }
      else { flush(); px = [xa, xb]; py = [yb, yb]; }
    }
    flush();
  }
  for (const b of level.blocks) add([b.x, b.x + b.w], [b.y + b.h, b.y + b.h], b.y, { motion: b.motion ?? null });
  for (const p of level.platforms) add([p.x, p.x + p.w], [p.y, p.y], p.y - 0.4, { oneWay: true, motion: p.motion ?? null });
  for (const h of level.hazards) if (h.kind === 'crusher') add([h.x, h.x + h.w], [h.y + h.h, h.y + h.h], h.y, { crusher: h });

  const fixed = solids.filter((s) => !s.motion && !s.crusher);
  // Ends that meet another surface within a step: walked across instead of being an edge or a wall.
  const meets = (s: Solid, x: number, T: number) => fixed.some((o) =>
    o !== s && (s.oneWay || !o.oneWay) && o.x0 <= x + 0.01 && o.x1 >= x - 0.01 && Math.abs(topAt(o, x) - T) <= STEP_UP + 1e-6);
  for (const s of fixed) { s.joinL = meets(s, s.x0 - 0.02, s.py[0]); s.joinR = meets(s, s.x1 + 0.02, s.py[s.py.length - 1]); }

  const ext = (s: Solid): [number, number] => { const d = s.motion?.dx ?? 0; return [s.x0 + Math.min(0, d), s.x1 + Math.max(0, d)]; };
  let lo = Math.min(level.startX - 20, ...solids.map((s) => ext(s)[0])) - 8, hi = Math.max(level.finishX + 40, ...solids.map((s) => ext(s)[1])) + 8;
  const mk = (): Cell => ({ solids: [], hazards: [], pads: [], springs: [], boxes: [], coins: [] });
  const cells: Cell[] = [];
  for (let x = lo; x < hi; x += CELL) cells.push(mk());
  const g: Geom = { level, solids, x0: lo, cells, empty: mk() };
  const put = (a: number, b: number, f: (c: Cell) => void) => {
    const i0 = Math.max(0, Math.floor((a - REACH - lo) / CELL)), i1 = Math.min(cells.length - 1, Math.floor((b + REACH - lo) / CELL));
    for (let i = i0; i <= i1; i++) f(cells[i]);
  };
  for (const s of solids) put(...ext(s), (c) => c.solids.push(s));
  for (const h of level.hazards) if (h.kind !== 'crusher') { const b = hazardBounds(h); put(b[0], b[2], (c) => c.hazards.push(h)); }
  level.pads.forEach((p, i) => put(p.x, p.x + p.w, (c) => c.pads.push(i)));
  level.springs.forEach((p, i) => put(p.x, p.x, (c) => c.springs.push(i)));
  level.boxes.forEach((p, i) => put(p.x, p.x, (c) => c.boxes.push(i)));
  level.coins.forEach((p, i) => put(p.x, p.x, (c) => c.coins.push(i)));
  buildSafe(g, fixed);
  return g;
}

/** Everything a hazard ever sweeps: [x0, y0, x1, y1]. */
export function hazardBounds(h: Hazard): [number, number, number, number] {
  switch (h.kind) {
    case 'saw': { const dx = h.motion?.dx ?? 0, dy = h.motion?.dy ?? 0; return [h.x + Math.min(0, dx) - h.r, h.y + Math.min(0, dy) - h.r, h.x + Math.max(0, dx) + h.r, h.y + Math.max(0, dy) + h.r]; }
    case 'spikes': return h.dir === 'up' ? [h.x, h.y, h.x + h.w, h.y + SPIKE_H] : [h.x, h.y - SPIKE_H, h.x + h.w, h.y];
    case 'crusher': return [h.x, h.y - h.drop, h.x + h.w, h.y + h.h];
    case 'swinger': { const a = Math.min(Math.abs(h.arc), Math.PI), w = (a > Math.PI / 2 ? 1 : Math.sin(a)) * h.len; return [h.x - w - h.r, h.y - h.len - h.r, h.x + w + h.r, h.y - Math.cos(a) * h.len + h.r]; }
  }
}

const SAFE_GAP = 1.5, SAFE_RUNUP = 4;
function buildSafe(g: Geom, fixed: Solid[]): void {
  const danger = g.level.hazards.map(hazardBounds);
  for (const s of g.solids) if (s.motion) {
    const m = s.motion;
    danger.push([s.x0 + Math.min(0, m.dx) + 1, s.bottom + Math.min(0, m.dy), s.x1 + Math.max(0, m.dx) - 1, s.py[0] + Math.max(0, m.dy)]);
  }
  const hw = BOX_W / 2;
  const floorNear = (x: number, y: number) => { // static floor reachable by walking from height y
    let best = -Infinity;
    for (const o of fixed) if (x >= o.x0 - 0.03 && x <= o.x1 + 0.03) { const t = topAt(o, x); if (t <= y + 0.75 && t >= y - 0.75 && t > best) best = t; }
    return best;
  };
  const walledAt = (x: number, y: number) => fixed.some((o) => !o.oneWay && x >= o.x0 && x <= o.x1 && topAt(o, x) > y + 0.7 && o.bottom < y + BOX_H);
  const ok = (x: number, y: number): boolean => {
    if (x < g.level.startX - 10) return false;
    for (const o of fixed) if (!o.oneWay && x + hw > o.x0 && x - hw < o.x1 && o.bottom < y + BOX_H + 0.05 && topAt(o, Math.min(o.x1, Math.max(o.x0, x))) > y + 0.1) return false;
    for (const d of danger) if (d[2] > x - SAFE_GAP - hw && d[0] < x + SAFE_GAP + hw && d[3] > y - 0.5 && d[1] < y + BOX_H + 0.5) return false;
    for (const dir of [-1, 1]) {
      let h = y;
      for (let d = 0.5; d <= SAFE_GAP + 0.01; d += 0.5) {
        const f = floorNear(x + dir * d, h);
        if (f === -Infinity) { if (walledAt(x + dir * d, h)) break; return false; } // a wall is fine, a drop is not
        h = f;
      }
    }
    return true;
  };
  for (const s of fixed) {
    let a = NaN, b = NaN;
    const close = () => { if (a === a) s.safe.push(a - 0.13, Math.max(a + 0.13, b - (SAFE_RUNUP - SAFE_GAP))); a = NaN; };
    for (let x = s.x0; x <= s.x1; x += 0.25) if (ok(x, topAt(s, x))) { if (a !== a) a = x; b = x; } else close();
    close();
  }
}
export function isSafe(s: Solid, x: number): boolean {
  const v = s.safe;
  for (let i = 0; i < v.length; i += 2) if (x >= v[i] && x <= v[i + 1]) return true;
  return false;
}

/** Highest static ground (terrain, resting blocks and platforms) at x, at or below fromY; null over a pit. */
export function groundY(level: Level, x: number, fromY = Infinity): number | null {
  let best = -Infinity;
  const c = cellAt(geom(level), x).solids;
  for (let i = 0; i < c.length; i++) {
    const s = c[i];
    if (s.motion || s.crusher || x < s.x0 || x > s.x1) continue;
    const t = topAt(s, x);
    if (t > best && t <= fromY + 0.01) best = t;
  }
  return best === -Infinity ? null : best;
}
