/**
 * Procedural sprite atlas, computed per pixel from distance fields (no colour in it):
 *   R = light (mixes the particle's shadow colour → light colour), G = white-hot core, B = dissolve threshold map, A = coverage.
 */
import * as THREE from 'three';
import { rng } from '../render/kit';

export const GRID = 8;
export const CELL = {
  puff: 0, puff1: 1, puff2: 2, puff3: 3, glow: 4, ball: 5, ring: 6, glint: 7,
  star: 8, heart: 9, leaf: 10, blade: 11, streak: 12, flame: 13, burst: 14, burst2: 15,
  paw: 16, wave: 17, drop: 18, crown: 19, confetti: 20, curl: 21, shard: 22, shard2: 23,
  tuft: 24, chevron: 25, arc: 26, rays: 27, fish: 28, slice: 29, soft: 30, dashRing: 31,
  spring: 32, gear: 33, scratch: 34, note: 35, chip: 36, softRing: 37, dot: 38, shock: 39,
} as const;

type Pt = [number, number];
const hyp = Math.hypot, sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const circle = (x: number, y: number, cx: number, cy: number, r: number) => hyp(x - cx, y - cy) - r;
const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, t = sat(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  return hyp(x - ax - dx * t, y - ay - dy * t);
};
function poly(x: number, y: number, p: Pt[]): number {
  let d = 1e9, s = 1;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const ex = p[j][0] - p[i][0], ey = p[j][1] - p[i][1], wx = x - p[i][0], wy = y - p[i][1];
    const t = sat((wx * ex + wy * ey) / (ex * ex + ey * ey || 1)), bx = wx - ex * t, by = wy - ey * t;
    d = Math.min(d, bx * bx + by * by);
    const a = y >= p[i][1], b = y < p[j][1], c = ex * wy > ey * wx;
    if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * Math.sqrt(d);
}
const starPts = (n: number, ro: number, ri: number, a0 = Math.PI / 2, jit?: () => number): Pt[] => {
  const o: Pt[] = [];
  for (let i = 0; i < n * 2; i++) { const a = a0 + (i * Math.PI) / n + (jit ? (jit() - 0.5) * 0.12 : 0), r = (i % 2 ? ri : ro) * (jit ? 0.82 + 0.18 * jit() * (i % 2 ? 0.7 : 1) + (i % 2 ? 0.1 : 0) : 1); o.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return o;
};
/** Smooth value noise on a small lattice. */
function noiseTable(seed: number) {
  const r = rng(seed), t = new Float32Array(1024); for (let i = 0; i < 1024; i++) t[i] = r();
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const h = (a: number, b: number) => t[((a & 31) + (b & 31) * 32) & 1023];
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
  };
}

type Out = { r: number; g: number; b: number; a: number };
type Cell = (x: number, y: number, o: Out) => void;

function cells(px: number): Record<number, Cell> {
  const aa = 1.6 / px * 2 * 0.75, n = noiseTable(7), R = rng(42);
  const cov = (d: number, w = aa) => 1 - ss(-w, w, d);
  const fbm = (x: number, y: number) => n(x, y) * 0.6 + n(x * 2.1 + 9, y * 2.1 + 3) * 0.4;
  /** Solid shape with a soft bevel lit from the upper left. */
  const bevel = (f: (x: number, y: number) => number, w = 0.14, base = 0.72): Cell => (x, y, o) => {
    const d = f(x, y); o.a = cov(d); if (!o.a) return;
    const e = 0.02, gx = f(x + e, y) - f(x - e, y), gy = f(x, y + e) - f(x, y - e), l = hyp(gx, gy) || 1, k = 1 - sat(-d / w);
    const s = (-gx * 0.5 + gy * 0.85) / l;
    o.r = sat(base + s * k * 0.55); o.g = sat(s * k * 1.3 - 0.75); o.b = 0.15 + 0.85 * fbm(x * 3 + 5, y * 3 + 5);
  };
  const puff = (k: number): Cell => {
    const N = 6 + (k % 2), bs: [number, number, number][] = [[0, -0.05, 0.52]];
    for (let i = 0; i < N; i++) { const a = (i / N) * 6.283 + k * 1.3 + (R() - 0.5) * 0.5, r = 0.4 + R() * 0.14; bs.push([Math.cos(a) * r, Math.sin(a) * r * 0.86, 0.3 + R() * 0.12]); }
    return (x, y, o) => {
      let h = 0, d = 9, nx = 0, ny = 0, nz = 1, w = 0;
      for (const [cx, cy, r] of bs) {
        const dx = x - cx, dy = y - cy, q = r * r - dx * dx - dy * dy; d = Math.min(d, hyp(dx, dy) - r);
        if (q > 0) { const z = Math.sqrt(q) + (r > 0.5 ? 0.12 : 0), kk = Math.exp(z * 14); nx += (dx / r) * kk; ny += (dy / r) * kk; nz += (Math.sqrt(q) / r) * kk; w += kk; h = Math.max(h, z); }
      }
      o.a = cov(d, aa * 1.6); if (!o.a) return;
      if (w) { nx /= w; ny /= w; nz /= w; }
      const l = -nx * 0.38 + ny * 0.78 + nz * 0.42 + y * 0.18;
      o.r = sat(ss(-0.25, 0.42, l) * 0.72 + ss(0.45, 0.85, l) * 0.28); o.g = 0;
      o.b = 0.1 + 0.9 * sat(h * 0.75 + fbm(x * 4 + k * 7, y * 4) * 0.55 - 0.1);
    };
  };
  const ringF = (rad: number, w: number, soft: number): Cell => (x, y, o) => { const q = Math.abs(hyp(x, y) - rad); o.a = 1 - ss(w, w + soft, q); o.r = 1 - ss(0, w + soft, q) * 0.8; o.g = (1 - ss(0, w * 0.9, q)) * 0.65; o.b = 0.15 + 0.85 * n(Math.atan2(y, x) * 5 + 20, 3); };
  const st5 = starPts(5, 0.86, 0.45), gl = (x: number, y: number) => { const ax = Math.abs(x), ay = Math.abs(y); return Math.pow(ax, 0.52) + Math.pow(ay, 0.52); };
  const b1 = starPts(11, 0.95, 0.6, 0.3, R), b2 = starPts(8, 0.95, 0.5, 0.1, R);
  const inner = (p: Pt[], k: number): Pt[] => p.map(([a, b]) => [a * k, b * k]);
  const burst = (p: Pt[]): Cell => { const p2 = inner(p, 0.68), p3 = inner(p, 0.38); return (x, y, o) => { const d = poly(x, y, p); o.a = cov(d); o.r = cov(poly(x, y, p2)); o.g = cov(poly(x * 1.05, y * 1.05, p3), aa * 2); o.b = 0.12 + 0.88 * ss(0, 0.95, hyp(x, y) + (n(x * 5 + 9, y * 5) - 0.5) * 0.25); }; };
  const leafD = (x: number, y: number) => { const v = (y + 0.85) / 1.7, w = v <= 0 || v >= 1 ? 0 : 0.62 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.72)), 0.8); const sc = 0.06 * Math.abs(Math.sin(v * 22)); return Math.max((Math.abs(x) - w + sc) * 0.75, Math.abs(y) - 0.86); };
  const paw = (x: number, y: number) => { let d = Math.min(circle(x * 0.88, y, 0, -0.26, 0.36), circle(x, y, -0.22, -0.42, 0.2), circle(x, y, 0.22, -0.42, 0.2)); for (const [a, b, r] of [[-0.62, 0.04, 0.17], [-0.25, 0.42, 0.19], [0.25, 0.42, 0.19], [0.62, 0.04, 0.17]]) d = Math.min(d, circle(x, y * 0.86, a, b * 0.86, r)); return d; };
  const fish = (x: number, y: number) => Math.min(hyp((x + 0.14) / 0.66, y / 0.42) * 0.42 - 0.42, poly(x, y, [[0.3, 0], [0.86, 0.46], [0.74, 0], [0.86, -0.46]]) - 0.03);
  return {
    [CELL.puff]: puff(0), [CELL.puff1]: puff(1), [CELL.puff2]: puff(2), [CELL.puff3]: puff(3),
    [CELL.glow]: (x, y, o) => { const r = hyp(x, y); const f = sat(1 - r / 0.96); o.a = f * f; o.r = 1; o.g = f * f * f * f; o.b = 1; },
    [CELL.soft]: (x, y, o) => { const r = hyp(x, y); o.a = 1 - ss(0.1, 0.95, r); o.r = 1; o.g = 0; o.b = 1; },
    [CELL.ball]: (x, y, o) => { const r = hyp(x, y); o.a = cov(r - 0.8); o.r = sat(0.5 + (y * 0.6 - x * 0.35)); o.g = cov(circle(x, y, -0.28, 0.32, 0.16), aa * 2); o.b = 0.2 + 0.8 * (1 - r); },
    [CELL.dot]: (x, y, o) => { const r = hyp(x, y); o.a = cov(r - 0.7); o.r = cov(r - 0.5, 0.06); o.g = 0; o.b = 1; },
    [CELL.ring]: ringF(0.82, 0.026, 0.05), [CELL.softRing]: ringF(0.72, 0.02, 0.2),
    [CELL.shock]: (x, y, o) => { const r = hyp(x, y), a = Math.atan2(y, x), e = 0.8 + 0.07 * (n(a * 3 + 20, 1) - 0.5) * 2; const q = r - e; o.a = cov(q, 0.03) * ss(0.45, 0.95, r / e); o.r = ss(0.7, 0.97, r / e); o.g = ss(0.9, 0.99, r / e) * 0.7; o.b = 0.1 + 0.9 * n(a * 6 + 40, r * 5); },
    [CELL.dashRing]: (x, y, o) => { const r = hyp(x, y), a = Math.atan2(y, x), k = ((a / 6.2832) * 12 + 12) % 1; const d = Math.max(Math.abs(r - 0.76) - 0.07, (Math.abs(k - 0.5) - 0.3) * 0.4); o.a = cov(d); o.r = 1; o.g = 0.3; o.b = 1; },
    [CELL.glint]: (x, y, o) => { const d = gl(x, y), r = hyp(x, y); o.a = sat(1 - ss(0.86, 1.0, d) + sat(1 - r / 0.55) * 0.35); o.r = 1 - ss(0.7, 0.98, d) * 0.6; o.g = 1 - ss(0.45, 0.85, d); o.b = 1; },
    [CELL.star]: bevel((x, y) => poly(x, y, st5) - 0.08, 0.3, 0.68),
    [CELL.heart]: bevel((x, y) => { const X = Math.abs(x) / 0.86, Y = (y + 0.72) / 0.86; const q = X + Y > 1 ? hyp(X - 0.5, Y - 1) - 0.62 : 9, m = Math.max(X + Y, 0) * 0.5; const a = hyp(X - 0.48, Y - 1.0) - 0.56, b = Math.max((X - Y * 0.98) * 0.72, Y - 1.05 - 0.2 * (1 - X)); void q; void m; return Math.min(a, b) * 0.86; }, 0.3),
    [CELL.leaf]: (x, y, o) => { bevel(leafD, 0.2, 0.7)(x, y, o); const v = Math.abs(y * 7 - Math.abs(x) * 6) % 1.6; const vein = Math.min(Math.abs(x) - 0.02, (v - 0.12) * 0.12); o.r = sat(o.r + (1 - ss(0, 0.04, vein)) * 0.35); },
    [CELL.blade]: bevel((x, y) => { const v = (y + 0.9) / 1.8, c = 0.35 * (v - 0.3) * (v - 0.3), w = v < 0 || v > 1 ? 0 : 0.2 * Math.pow(1 - v, 0.6) + 0.02; return Math.max((Math.abs(x - c + 0.06) - w) * 0.9, Math.abs(y) - 0.9); }, 0.14, 0.7),
    [CELL.streak]: (x, y, o) => { const t = (x + 0.95) / 1.9, w = 0.3 * Math.pow(sat(t), 0.7) * Math.pow(sat((1 - t) * 6), 0.5) + 0.001, q = Math.abs(y) / w; o.a = (1 - ss(0.4, 1, q)) * ss(0, 0.5, t) * (t > 1 ? 0 : 1); o.r = 1 - ss(0.2, 1, q) * 0.7; o.g = (1 - ss(0, 0.45, q)) * ss(0.3, 0.9, t); o.b = 1; },
    [CELL.flame]: (x, y, o) => { const f = (X: number, Y: number, s: number) => { const v = (Y + 0.8 * s) / (1.7 * s); const w = 0.56 * s * Math.sqrt(sat(v)) * Math.pow(sat(1 - v), 0.85) * 2.1; return v < 0 || v > 1 ? 0.3 : Math.abs(X + Math.sin(v * 4.5) * 0.09 * s) - w + 0.012; }; const d = f(x, y, 1); o.a = Math.abs(y) > 0.92 ? 0 : cov(d * 0.8, aa * 1.5); o.r = cov(f(x, y + 0.14, 0.72), 0.06); o.g = cov(f(x, y + 0.28, 0.42), 0.08); o.b = 0.12 + 0.88 * sat(0.62 - y * 0.4 + (n(x * 5 + 5, y * 5 + 5) - 0.5) * 0.7); },
    [CELL.burst]: burst(b1), [CELL.burst2]: burst(b2),
    [CELL.paw]: (x, y, o) => { const d = paw(x, y); o.a = cov(d - 0.05); o.r = cov(d + 0.02); o.g = 0; o.b = 0.2 + 0.8 * fbm(x * 3 + 9, y * 3 + 9); },
    [CELL.wave]: (x, y, o) => { const r = hyp(x + 0.7, y), a = Math.abs(Math.atan2(y, x + 0.7)); let d = 9; for (const q of [0.6, 1.0, 1.4]) d = Math.min(d, Math.abs(r - q) - 0.075); d = Math.max(d, (a - 0.62) * r); o.a = cov(d); o.r = 1; o.g = 0.2; o.b = 1; },
    [CELL.drop]: (x, y, o) => { const f = (X: number, Y: number) => { const v = (Y + 0.75) / 1.6; const w = v < 0 || v > 1 ? 0 : 0.42 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.55)), 0.9) * (1 - v * 0.35); return Math.max((Math.abs(X) - w) * 0.8, Math.abs(Y) - 0.85); }; bevel(f, 0.24, 0.62)(x, y, o); o.g = Math.max(o.g, cov(circle(x, y, -0.13, -0.22, 0.09), aa * 2)); },
    [CELL.crown]: (x, y, o) => { let d = Math.max(hyp(x / 0.8, (y + 0.72) / 0.22) * 0.3 - 0.3, -9); for (const [a, h, w] of [[-0.62, 0.35, 0.16], [-0.3, 0.75, 0.17], [0.08, 0.95, 0.18], [0.4, 0.68, 0.16], [0.68, 0.3, 0.14]]) { const v = (y + 0.75) / (h * 1.55); const c = a * (0.75 + v * 0.5); d = Math.min(d, v < 0 || v > 1 ? 9 : (Math.abs(x - c) - w * Math.pow(1 - v, 0.55)) * 0.85, circle(x, y, a * 1.32, -0.75 + h * 1.62, 0.055)); } o.a = cov(d); o.r = sat(0.55 + y * 0.6 + sat(-d * 4) * 0.2); o.g = ss(0.02, 0.09, -d) * ss(-0.2, 0.5, y) * 0.5; o.b = 0.15 + 0.85 * sat(0.55 - y * 0.5 + n(x * 6 + 9, y * 6 + 9) * 0.3); },
    [CELL.confetti]: (x, y, o) => { const q = Math.max(Math.abs(x) - 0.42, Math.abs(y) - 0.74); const d = hyp(Math.max(0, Math.abs(x) - 0.34), Math.max(0, Math.abs(y) - 0.66)) - 0.08; o.a = cov(Math.max(d, q)); o.r = sat(0.75 + y * 0.35); o.g = 0; o.b = 1; },
    [CELL.curl]: (x, y, o) => { const c = 0.42 * Math.sin(y * 7), s = Math.cos(y * 7); const d = (Math.abs(x - c) - 0.17 * (0.6 + 0.4 * Math.abs(s))) * 0.42; o.a = Math.abs(y) > 0.88 ? 0 : cov(d); o.r = sat(0.6 + s * 0.45); o.g = sat(s - 0.8); o.b = 1; },
    [CELL.shard]: bevel((x, y) => poly(x, y, [[-0.62, -0.55], [0.7, -0.38], [0.12, 0.72]]) - 0.08, 0.3, 0.66),
    [CELL.shard2]: bevel((x, y) => poly(x, y, [[-0.7, -0.3], [0.1, -0.62], [0.72, 0.1], [0.1, 0.6], [-0.5, 0.42]]) - 0.06, 0.3, 0.66),
    [CELL.tuft]: (x, y, o) => { let d = 9, sh = 0; for (const [a0, L, w, c] of [[-0.3, 1.2, 0.27, -0.95], [-0.08, 1.55, 0.3, -0.7], [0.16, 1.4, 0.28, -0.3], [0.36, 1.0, 0.24, 0.25]]) { const X0 = x + 0.05, Y0 = y + 0.72, X = X0 * Math.cos(a0) - Y0 * Math.sin(a0), Y = X0 * Math.sin(a0) + Y0 * Math.cos(a0), v = Y / L; if (v < -0.05 || v > 1) continue; const q = Math.abs(X - c * v * v * 0.6) - w * Math.sqrt(sat(v + 0.05) * 1.6) * Math.pow(sat(1 - v), 0.75) * 1.7; if (q < d) { d = q; sh = (X - c * v * v * 0.6) / w; } } o.a = cov(d * 0.85); o.r = sat(0.78 - sh * 0.3 + (y - 0.1) * 0.25); o.g = 0; o.b = 0.2 + 0.8 * n(x * 6 + 9, y * 6 + 9); },
    [CELL.chevron]: (x, y, o) => { const f = (yy: number) => Math.min(seg(x, yy, -0.56, -0.28, 0, 0.24), seg(x, yy, 0.56, -0.28, 0, 0.24)); const d = f(y - 0.02); o.a = cov(d - 0.3); o.r = cov(d - 0.18); o.g = cov(f(y - 0.09) - 0.05, 0.05) * 0.7; o.b = 1; },
    [CELL.arc]: (x, y, o) => { const r = hyp(x, y + 0.35), a = Math.abs(Math.atan2(x, y + 0.35)); const w = 0.1 * sat(1 - a / 1.05); const d = Math.abs(r - 0.8) - w; o.a = a > 1.05 ? 0 : cov(d); o.r = sat(0.9 - a * 0.7); o.g = cov(d + 0.05, 0.04) * 0.8; o.b = 1; },
    [CELL.rays]: (x, y, o) => { const r = hyp(x, y), a = Math.atan2(y, x), k = 0.5 + 0.5 * Math.cos(a * 9 + Math.sin(a * 3) * 0.7); o.a = ss(0.35, 0.75, k) * sat(1 - r / 0.96) * ss(0, 0.2, r); o.r = 1; o.g = 0; o.b = 1; },
    [CELL.fish]: (x, y, o) => { bevel(fish, 0.22, 0.7)(x, y, o); o.r *= 1 - cov(circle(x, y, -0.5, 0.1, 0.07)); },
    [CELL.slice]: (x, y, o) => { const r = hyp(x, y), a = Math.atan2(y, x); o.a = cov(r - 0.84); const pith = cov(r - 0.7, 0.05); let s = 0; for (let i = 0; i < 9; i++) { const b = (i / 9) * 6.283; const X = x * Math.cos(b) + y * Math.sin(b), Y = -x * Math.sin(b) + y * Math.cos(b); s = Math.max(s, cov(hyp((X - 0.4) / 0.15, Y / 0.055) * 0.055 - 0.055)); } o.r = sat(pith * (0.82 - s * 0.35) + 0.0 * a); o.g = s * 0.4; o.b = 1; },
    [CELL.spring]: (x, y, o) => { let d = 9; for (let i = -3; i < 4; i++) d = Math.min(d, seg(x, y, -0.4, i * 0.22 - 0.06, 0.4, i * 0.22 + 0.06), seg(x, y, 0.4, i * 0.22 + 0.06, -0.4, i * 0.22 + 0.16)); o.a = cov(d - 0.07); o.r = sat(0.75 + x); o.g = cov(d - 0.02) * sat(-x * 2); o.b = 1; },
    [CELL.gear]: bevel((x, y) => { const r = hyp(x, y), a = Math.atan2(y, x); return Math.max(r - 0.66 - 0.16 * ss(-0.2, 0.2, Math.cos(a * 8)), 0.24 - r); }, 0.14, 0.7),
    [CELL.scratch]: (x, y, o) => { let d = 9; for (const c of [-0.45, 0, 0.45]) { const t = (y + 0.9 - Math.abs(c) * 0.3) / 1.7; const w = t < 0 || t > 1 ? 0 : 0.1 * Math.sin(Math.PI * Math.pow(t, 0.6)); d = Math.min(d, Math.abs(x - c - 0.08 * y * y) - w); } o.a = cov(d) * (Math.abs(y) < 0.92 ? 1 : 0); o.r = 1; o.g = 0.5; o.b = sat(0.5 - y * 0.5) * 0.9 + 0.1; },
    [CELL.note]: bevel((x, y) => Math.min(hyp((x + 0.22) / 1.2, y + 0.5) - 0.24, seg(x, y, 0.02, -0.45, 0.02, 0.6) - 0.05, seg(x, y, 0.02, 0.6, 0.42, 0.25) - 0.09), 0.1),
    [CELL.chip]: bevel((x, y) => poly(x, y, [[-0.8, -0.12], [0.6, -0.26], [0.85, 0.02], [0.5, 0.2], [-0.7, 0.18]]) - 0.03, 0.14, 0.7),
  };
}

export function makeAtlas(cell: number): THREE.DataTexture {
  const S = cell * GRID, data = new Uint8Array(S * S * 4), o: Out = { r: 0, g: 0, b: 0, a: 0 };
  for (const [k, f] of Object.entries(cells(cell))) {
    const id = +k, cx = (id % GRID) * cell, cy = Math.floor(id / GRID) * cell;
    for (let j = 0; j < cell; j++) for (let i = 0; i < cell; i++) {
      const x = ((i + 0.5) / cell) * 2 - 1, y = ((j + 0.5) / cell) * 2 - 1;
      o.r = o.g = o.a = 0; o.b = 1; f(x, y, o);
      const e = 1 - ss(0.93, 0.99, Math.max(Math.abs(x), Math.abs(y))), q = ((cy + j) * S + cx + i) * 4;
      data[q] = sat(o.r) * 255; data[q + 1] = sat(o.g) * 255; data[q + 2] = sat(o.b) * 255; data[q + 3] = sat(o.a) * e * 255;
    }
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  return t;
}

// ───────── Stickers: full-colour comic words, the ghost and the alert marker ─────────
export const STICK = { bonk: 0, meow: 1, hiss: 2, zap: 3, pop: 4, yoink: 5, ghost: 6, alert: 7 } as const;
const WORDS: [string, string, string, number][] = [
  ['BONK!', '#fff27a', '#ff9a1f', -4], ['MEOW!', '#ffd0e4', '#ff5b93', 4], ['HISS!', '#e4ff8a', '#52c234', -5], ['ZAP!', '#e2fbff', '#4db4ff', 5], ['POP!', '#ffffff', '#8fd8ff', -4], ['YOINK!', '#ffe9b0', '#ff7d4a', 3],
];
export function makeStickers(w: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w * 2; c.height = w * 2; const g = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 2; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const draw = () => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.lineJoin = 'round'; g.textAlign = 'center';
    const k = w / 512;
    const cell = (i: number) => g.setTransform(k, 0, 0, k, (i % 2) * w + w / 2, Math.floor(i / 2) * (w / 2) + w / 4);
    WORDS.forEach(([t, a, b, rot], i) => {
      cell(i); g.rotate((rot * Math.PI) / 180); let fs = 170; g.font = `${fs}px "Lilita One", "Arial Black", sans-serif`;
      const tw = g.measureText(t).width; if (tw > 420) { fs *= 420 / tw; g.font = `${fs}px "Lilita One", "Arial Black", sans-serif`; }
      // letters sit on a bouncing line and grow toward the end
      const ch = [...t], ws = ch.map(q => g.measureText(q).width), W = ws.reduce((p, q) => p + q, 0);
      for (const pass of [0, 1, 2]) {
        let x = -W / 2;
        ch.forEach((q, j) => {
          const f = j / (ch.length - 1); g.save(); g.translate(x + ws[j] / 2, fs * 0.34 + Math.sin(j * 2.2) * 9 - f * 10); g.rotate((f - 0.5) * 0.16 + Math.sin(j * 2.6) * 0.05); const s = 0.94 + f * 0.14; g.scale(s, s);
          if (pass === 0) { g.strokeStyle = '#ffffff'; g.lineWidth = 46; g.strokeText(q, 0, 0); }
          if (pass === 1) { g.strokeStyle = '#3b1b4d'; g.lineWidth = 28; g.strokeText(q, 0, 0); g.translate(0, 9); g.strokeText(q, 0, 0); }
          if (pass === 2) { const gr = g.createLinearGradient(0, -fs * 0.72, 0, 0); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.12, a); gr.addColorStop(0.46, a); gr.addColorStop(0.54, b); gr.addColorStop(1, b); g.fillStyle = gr; g.fillText(q, 0, 0); }
          g.restore(); x += ws[j];
        });
      }
    });
    // little cat ghost
    cell(STICK.ghost); g.scale(1.02, 1.02);
    const body = () => { g.beginPath(); g.moveTo(-72, 96); g.bezierCurveTo(-88, 40, -86, -20, -74, -48); g.lineTo(-70, -100); g.quadraticCurveTo(-66, -112, -54, -102); g.lineTo(-26, -80); g.quadraticCurveTo(0, -88, 26, -80); g.lineTo(54, -102); g.quadraticCurveTo(66, -112, 70, -100); g.lineTo(74, -48); g.bezierCurveTo(86, -20, 88, 40, 72, 96); g.quadraticCurveTo(58, 116, 44, 98); g.quadraticCurveTo(28, 78, 12, 98); g.quadraticCurveTo(0, 114, -14, 98); g.quadraticCurveTo(-30, 78, -44, 98); g.quadraticCurveTo(-58, 116, -72, 96); g.closePath(); };
    body(); g.strokeStyle = 'rgba(120,130,220,.9)'; g.lineWidth = 12; g.stroke();
    const gg = g.createLinearGradient(0, -110, 0, 110); gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.6, '#eef0ff'); gg.addColorStop(1, '#bcc4ff'); g.fillStyle = gg; g.fill();
    g.fillStyle = '#ffc6dc'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 62, -90); g.lineTo(s * 40, -74); g.lineTo(s * 65, -58); g.closePath(); g.fill(); g.beginPath(); g.ellipse(s * 50, 4, 13, 8, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#3b2a5c'; g.lineWidth = 8; g.lineCap = 'round';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 32 - 11, -33); g.lineTo(s * 32 + 11, -11); g.moveTo(s * 32 + 11, -33); g.lineTo(s * 32 - 11, -11); g.stroke(); }
    g.lineWidth = 6; g.beginPath(); g.moveTo(-14, 8); g.quadraticCurveTo(-7, 17, 0, 8); g.quadraticCurveTo(7, 17, 14, 8); g.stroke(); g.fillStyle = '#ff7fa8'; g.beginPath(); g.ellipse(6, 22, 8, 11, 0.2, 0, 7); g.fill();
    // alert marker: a fat rounded "!" in a warning burst
    cell(STICK.alert); g.beginPath();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, r = i % 2 ? 88 : 116; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.strokeStyle = '#ffffff'; g.lineWidth = 16; g.stroke(); const ga = g.createLinearGradient(0, -110, 0, 110); ga.addColorStop(0, '#ff7a52'); ga.addColorStop(1, '#e8203e'); g.fillStyle = ga; g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-19, -66); g.quadraticCurveTo(0, -84, 19, -66); g.lineTo(11, 18); g.quadraticCurveTo(0, 28, -11, 18); g.closePath(); g.fill(); g.beginPath(); g.arc(0, 50, 17, 0, 7); g.fill();
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load('80px "Lilita One"').then(draw).catch(() => {});
  return tex;
}
