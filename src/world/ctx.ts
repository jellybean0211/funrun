/** Shared build context: chunked static geometry, terrain queries, seeded randomness. */
import * as THREE from 'three';
import type { Level, Quality, Terrain, ThemeId } from '../core/types';
import { rng } from '../render/kit';
import { Geo, type Grid, type Sty, type Tint } from './geo';

export const CHUNK = 20;
export interface Pal { sisal: string; sisalTrim: string; help: string; help2: string; warn: string; steel: string; dark: string; cream: string; wood: string; woodDark: string; rope: string }
export const PAL: Record<ThemeId, Pal> = {
  meadow: { sisal: '#f0cf94', sisalTrim: '#ff6250', help: '#ffcf2e', help2: '#22c3ee', warn: '#ff3b2e', steel: '#c9d3e0', dark: '#54364a', cream: '#fff1d8', wood: '#d99a5b', woodDark: '#a9683e', rope: '#ead0a0' },
  harbor: { sisal: '#efca8e', sisalTrim: '#ff7258', help: '#ffc931', help2: '#1fc7cf', warn: '#ff3f2c', steel: '#c6ccd6', dark: '#4b3140', cream: '#fff0d6', wood: '#dba163', woodDark: '#9a5f3c', rope: '#f1dcb2' },
  neon: { sisal: '#c9a6e8', sisalTrim: '#ff4fc0', help: '#ffd23a', help2: '#2ee6ff', warn: '#ff2f4e', steel: '#aab4dc', dark: '#251a4a', cream: '#efe6ff', wood: '#a47bc0', woodDark: '#5a4390', rope: '#b8a6e0' },
};

export class Ctx {
  readonly geos: Geo[] = []; readonly signs: Geo[] = []; readonly softs: Geo[] = []; readonly x0: number; readonly rnd: () => number; readonly lo: boolean; readonly hi: boolean; readonly pal: Pal; readonly theme: ThemeId;
  /** Intervals of x that props must leave free (hazards, gates, blocks ...). */
  readonly busy: [number, number][] = [];
  constructor(readonly level: Level, readonly q: Quality) {
    this.theme = level.theme; this.pal = PAL[level.theme]; this.lo = q === 'low'; this.hi = q === 'high'; let a = Infinity; for (const t of level.terrain) a = Math.min(a, t.points[0][0]); for (const b of level.blocks) a = Math.min(a, b.x); this.x0 = a - 2;
    let s = 7; for (const ch of level.id) s = (s * 31 + ch.charCodeAt(0)) >>> 0; this.rnd = rng(s);
  }
  ci(x: number): number { return Math.max(0, Math.floor((x - this.x0) / CHUNK)); }
  /** While set, everything goes into this one geometry (moving solids). */
  into: Geo | null = null;
  /** Static geometry chunk that x belongs to. */
  g(x: number): Geo { if (this.into) return this.into; const i = this.ci(x); return this.geos[i] ??= new Geo(); }
  /** Same, for grass and flowers: receives shadows but casts none. */
  soft(x: number): Geo { if (this.into) return this.into; const i = this.ci(x); return this.softs[i] ??= new Geo(); }
  /** Same, for faces that use the banner texture. */
  sign(x: number): Geo { const i = this.ci(x); return this.signs[i] ??= new Geo(); }
  rr(a: number, b: number): number { return a + (b - a) * this.rnd(); }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.rnd() * a.length) % a.length]; }
  free(x: number, pad = 0): boolean { for (const [a, b] of this.busy) if (x > a - pad && x < b + pad) return false; return true; }

  /** Splits a grid whose columns run along x into the chunks. */
  spread(gr: Grid, s: Sty, uv?: (i: number, j: number) => [number, number], tint?: (i: number, j: number, o: Tint) => void): void {
    if (this.into) { this.into.addGrid(gr, null, s, uv, tint); return; }
    let a = 0; const cx = (i: number) => this.ci(gr.p[(i * gr.nv) * 3]);
    for (let i = 1; i < gr.nu; i++) if (cx(i) !== cx(a) || i === gr.nu - 1) { this.g(gr.p[a * gr.nv * 3]).addGrid(gr, null, s, uv, tint, a, i); a = i; }
  }
  /** Highest static ground at x, at or below `from`. */
  ground(x: number, from = Infinity): number | null {
    let b: number | null = null;
    for (const t of this.level.terrain) { const y = height(t, x); if (y !== null && y <= from + .01 && (b === null || y > b)) b = y; }
    return b;
  }
}
export function height(t: Terrain, x: number): number | null {
  const p = t.points; if (x < p[0][0] - 1e-6 || x > p[p.length - 1][0] + 1e-6) return null;
  let i = 1; while (i < p.length - 1 && p[i][0] < x) i++;
  const a = p[i - 1], b = p[i], k = b[0] === a[0] ? 0 : Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * k;
}
/** Fast clamped height function for one terrain (columns are visited in any order). */
export function heightFn(t: Terrain): (x: number) => number {
  const p = t.points; let i = 1;
  return x => {
    if (x <= p[0][0]) return p[0][1]; if (x >= p[p.length - 1][0]) return p[p.length - 1][1];
    while (i > 1 && p[i - 1][0] > x) i--; while (i < p.length - 1 && p[i][0] < x) i++;
    const a = p[i - 1], b = p[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
  };
}
/** Cheap smooth 1-D noise, about -1..1. */
export const wob = (x: number, s = 0) => (Math.sin(x * 1.13 + s * 2.1) + Math.sin(x * 2.37 + s * 4.7) * .6 + Math.sin(x * .41 + s * 1.3) * .8) / 2.4;
export const hash = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const V = (o: THREE.Object3D, v: boolean) => { o.visible = v; };
