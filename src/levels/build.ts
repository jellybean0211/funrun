/** Composable helpers for laying out a track left to right. The cursor (x, y) is always the end of the ground laid so far. */
import type { Block, Hazard, Level, Motion, ThemeId } from '../core/types';

type Pt = [number, number];
const r3 = (v: number) => Math.round(v * 1000) / 1000;

export interface TrackMeta { id: string; name: string; theme: ThemeId; blurb: string; difficulty: 1 | 2 | 3; killY: number }

export class Track {
  x = -32; y = 0;
  private cur: Pt[] = [];
  readonly level: Level;
  /** Named sections, for the map tool and the death report. */
  readonly sections: { x: number; name: string }[] = [];

  constructor(meta: TrackMeta) {
    this.level = { ...meta, startX: 0, finishX: 0, terrain: [], blocks: [], platforms: [], hazards: [], pads: [], springs: [], boxes: [], coins: [] };
    this.cur = [[this.x, this.y]];
  }

  section(name: string): number { this.sections.push({ x: this.x, name }); return this.x; }

  // ── ground ──
  private put(x: number, y: number) {
    x = r3(x); y = r3(y);
    const p = this.cur;
    const a = p[p.length - 2], b = p[p.length - 1];
    if (a && b && Math.abs(a[1] - b[1]) < 1e-9 && Math.abs(b[1] - y) < 1e-9) b[0] = x; else p.push([x, y]);
    this.x = x; this.y = y;
  }
  private sample(len: number, f: (k: number) => number) {
    const x0 = this.x, y0 = this.y, n = Math.max(1, Math.ceil(len));
    for (let i = 1; i <= n; i++) this.put(x0 + (len * i) / n, y0 + f(i / n));
    return this;
  }
  flat(len: number) { this.put(this.x + len, this.y); return this; }
  /** Straight ramp. */
  ramp(len: number, dy: number) { return this.sample(len, k => dy * k); }
  /** S-curve with level ends. Steepest slope = 1.57 * dy / len. */
  ease(len: number, dy: number) { return this.sample(len, k => dy * 0.5 * (1 - Math.cos(Math.PI * k))); }
  /** n round hills of height amp (negative = dips) on top of a drift of dy; level at both ends when dy = 0. */
  hills(len: number, amp: number, n = 1, dy = 0) { return this.sample(len, k => amp * 0.5 * (1 - Math.cos(2 * Math.PI * n * k)) + dy * 0.5 * (1 - Math.cos(Math.PI * k))); }
  /** Curls upward from level: ends with the slope 2 * dy / len. A ski jump. */
  kicker(len: number, dy: number) { return this.sample(len, k => dy * k * k); }
  /** Vertical face: up = wall, down = drop. */
  step(dy: number) { return this.gap(0, dy); }
  /** Hole of width w; the ground goes on dy higher. */
  gap(w: number, dy = 0) {
    this.close();
    this.x = r3(this.x + w); this.y = r3(this.y + dy);
    this.cur = [[this.x, this.y]];
    return this;
  }
  private close() {
    if (this.cur.length > 1) this.level.terrain.push({ points: this.cur, bottom: this.level.killY - 3 });
    this.cur = [];
  }

  /** Height of the ground at x (the higher one on a wall). */
  at(x: number): number {
    let best = -Infinity;
    for (const pts of [...this.level.terrain.map(t => t.points), this.cur]) {
      if (!pts.length || x < pts[0][0] - 1e-6 || x > pts[pts.length - 1][0] + 1e-6) continue;
      let i = 1; while (i < pts.length - 1 && pts[i][0] < x) i++;
      const a = pts[i - 1], b = pts[i] ?? a;
      const k = b[0] === a[0] ? 0 : Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
      best = Math.max(best, a[1] + (b[1] - a[1]) * k);
    }
    if (best === -Infinity) throw new Error(`${this.level.id}: no ground at ${x}`);
    return best;
  }

  // ── solids ──
  block(x: number, y: number, w: number, h: number, look: Block['look'] = 'default', motion?: Motion) { this.level.blocks.push({ x: r3(x), y: r3(y), w, h, look, ...(motion && { motion }) }); return this; }
  /** Crates on the ground: a pile per entry of `rows` (its height in crates), side by side. */
  crates(x: number, ...rows: number[]) {
    const s = 1.4, y = Math.min(this.at(x), this.at(x + s * rows.length)) - 0.03; // sits snugly on a gentle hill
    rows.forEach((n, i) => { for (let j = 0; j < n; j++) this.block(x + i * s, y + j * s, s, s, 'crate'); });
    return this;
  }
  /** Low ceiling that has to be slid under (or, when its top is low enough, jumped onto). */
  tunnel(x: number, w: number, h = 1.5) { return this.block(x, this.at(x) + 1.05, w, h, 'ceiling'); }
  /** One-way platform `up` above the reference height y (default: the ground at its left end). */
  plat(x: number, y: number, w: number, motion?: Motion) { this.level.platforms.push({ x: r3(x), y: r3(y), w, ...(motion && { motion }) }); return this; }

  // ── things ──
  hazard(h: Hazard) { this.level.hazards.push(h); return this; }
  spikes(x: number, w: number, y = this.at(x)) { return this.hazard({ kind: 'spikes', x, y: r3(y), w, dir: 'up' }); }
  icicles(x: number, w: number, y: number) { return this.hazard({ kind: 'spikes', x, y: r3(y), w, dir: 'down' }); }
  saw(x: number, y: number, r: number, motion?: Motion) { return this.hazard({ kind: 'saw', x, y: r3(y), r, ...(motion && { motion }) }); }
  /** A press hanging `clear` above the ground that slams all the way down. */
  crusher(x: number, w: number, period: number, phase = 0, clear = 4, h = 2.2) { return this.hazard({ kind: 'crusher', x, y: r3(this.at(x + w / 2) + clear), w, h, drop: clear, period, phase }); }
  /** Swinging ball whose lowest point passes `low` above y. */
  swinger(x: number, y: number, low: number, len: number, arc: number, period: number, phase = 0, r = 0.8) { return this.hazard({ kind: 'swinger', x, y: r3(y + low + r + len), len, r, arc, period, phase }); }
  pad(x: number, y = this.at(x), w = 2.5) { this.level.pads.push({ x: r3(x), y: r3(y), w }); return this; }
  spring(x: number, vy = 26, y = this.at(x)) { this.level.springs.push({ x: r3(x), y: r3(y), vy }); return this; }
  /** A row of item boxes along the ground, or on the height y. */
  boxes(x: number, n = 4, y?: number, dx = 1.9) { for (let i = 0; i < n; i++) this.level.boxes.push({ x: r3(x + i * dx), y: r3((y ?? this.at(x + i * dx)) + 1.2) }); return this; }

  // ── fish ──
  /** Along the ground, or level at height y. */
  fish(x: number, n: number, dx = 1.5, y?: number, up = 0.85) { for (let i = 0; i < n; i++) this.level.coins.push({ x: r3(x + i * dx), y: r3((y ?? this.at(x + i * dx)) + up) }); return this; }
  /** Along a jump from (x0, y0) to (x1, y1) that rises h over the chord. */
  arc(x0: number, y0: number, x1: number, y1: number, h = 2.6, n = 5) {
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; this.level.coins.push({ x: r3(x0 + (x1 - x0) * k), y: r3(y0 + (y1 - y0) * k + 0.8 + 4 * h * k * (1 - k)) }); }
    return this;
  }
  /** Straight up a wall. */
  column(x: number, y: number, n: number, dy = 1.5) { for (let i = 0; i < n; i++) this.level.coins.push({ x: r3(x), y: r3(y + i * dy) }); return this; }

  finish(runout = 40): Level {
    this.level.finishX = this.x;
    this.sections.push({ x: this.x, name: 'Finish' });
    this.flat(runout); this.close();
    return this.level;
  }
}

/** Section names per level id: used by the map tool and the tests. */
export const SECTIONS: Record<string, { x: number; name: string }[]> = {};
export function finished(t: Track, runout?: number): Level { const l = t.finish(runout); SECTIONS[l.id] = t.sections; return l; }
