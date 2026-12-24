/** Models of Neon Alley. Origin = middle of the foot; fronts face +z. */
import { Geo, catHead, catenary, disc, fishShape, rrect, type Glow, type P2, type St, type V3 } from './props-lib';
import { catFace, chick, ears, mouse } from './harbor-props';

/** Texture layers of the neon array. From `shopA` on the alpha channel is a glow mask. */
export const N = { planks: 1, plaster: 2, brick: 3, corr: 4, tiles: 5, metal: 6, concrete: 7, plain: 8, grate: 9, stripes: 10, signA: 11, signB: 12, vert: 13, winA: 14, winB: 15, winC: 16, poster: 17 };
export const PINK = '#ff3fa4', CYAN = '#37e6ff', AMBER = '#ffb03a', LIME = '#9dff5a', VIOLET = '#a56bff', RED = '#ff4d55', CREAM = '#ffe9c4';
export interface Block { wall: string; top: string; trim: string; tile: number }
export const WALLS: Block[] = [
  { wall: '#54407e', top: '#7a5fa8', trim: '#9f8bc8', tile: N.brick }, { wall: '#2f5478', top: '#4a7aa0', trim: '#86b2cc', tile: N.plaster }, { wall: '#75406f', top: '#a05c92', trim: '#d39cc0', tile: N.brick },
  { wall: '#35466e', top: '#54689a', trim: '#93a8d4', tile: N.concrete }, { wall: '#3a6470', top: '#569098', trim: '#9ad0cc', tile: N.plaster }, { wall: '#6a4a5c', top: '#94707e', trim: '#d0a8a8', tile: N.brick },
];
const IRON = '#2c2a48', IRONL = '#4c4a72', GLASS = '#1e2450';
const neon = (c: string, b = 0, e = 2.6): St => ({ c, e, b, r: 0.3 });

// ───────────── neon signs ─────────────
const smoothClosed = (p: P2[]): V3[] => p.map(q => [q[0], q[1], 0] as V3);
/** Bent glass tubes on a dark backing board. */
export function neonSign(g: Geo, kind: 'paw' | 'fish' | 'cat' | 'bowl' | 'tea' | 'moon' | 'heart', x: number, y: number, z: number, s: number, gl: Glow | null, o: { a?: string; b?: string; back?: boolean; bl?: number } = {}): void {
  const A = o.a ?? PINK, B = o.b ?? CYAN, bl = o.bl ?? 0, R = 0.042, S = g.fine ? 5 : 4, z0 = 0.17, t = (p: V3[], c: string, closed = false, b = bl) => g.tube(p, R, neon(c, b), S, closed, 0, 0, z0);
  const ring = (cx: number, cy: number, rx: number, ry: number, n = 12): V3[] => disc(ry, n, rx, cx, cy).map(q => [q[0], q[1], 0]);
  g.in(x, y, z, () => {
    if (o.back !== false) { g.slab(kind === 'cat' ? catHead(1.12, 24) : kind === 'fish' ? rrect(2.5, 1.5, 0.6) : disc(1.18, 20), 0.12, { c: '#2a1f4a', t: '#3d2e68', r: 0.35 }, 0.04, 0, kind === 'cat' ? 0 : 0, 0); }
    if (kind === 'paw') { t(smoothClosed(Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 6.283, k = 1 + 0.13 * Math.cos(3 * (a - 1.57)); return [Math.cos(a) * 0.5 * k, -0.3 + Math.sin(a) * 0.4 * k]; })), A, true); [[-0.66, 0.12, 0.35], [-0.25, 0.5, 0.1], [0.25, 0.5, -0.1], [0.66, 0.12, -0.35]].forEach(q => t(ring(q[0], q[1], 0.16, 0.23, 9), B, true)); }
    if (kind === 'fish') { t(smoothClosed(fishShape(2.0, 9)), A, true); t(ring(-0.62, 0.08, 0.08, 0.08, 7), B, true); for (const k of [-0.3, 0, 0.3]) t([[k, 0.22, 0], [k + 0.1, 0, 0], [k, -0.22, 0]], B); }
    if (kind === 'cat') { t(smoothClosed(catHead(0.95, 26)), A, true); for (const k of [-1, 1]) { t([[k * 0.52, 0.08, 0], [k * 0.4, 0.2, 0], [k * 0.26, 0.2, 0], [k * 0.15, 0.08, 0]], B); t([[k * 0.55, -0.18, 0], [k * 0.98, -0.1, 0]], AMBER); t([[k * 0.55, -0.32, 0], [k * 0.94, -0.42, 0]], AMBER); t([[0, -0.2, 0], [k * 0.06, -0.33, 0], [k * 0.2, -0.32, 0]], AMBER); } }
    if (kind === 'bowl') { t([[-0.85, 0, 0], [0.85, 0, 0]], A); t(Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i / 8) * Math.PI; return [Math.cos(a) * 0.78, Math.sin(a) * 0.72, 0] as V3; }), A); t([[-0.3, -0.8, 0], [0.3, -0.8, 0]], A); for (let i = 0; i < 3; i++) t([[-0.4 + i * 0.4, 0.15, 0], [-0.3 + i * 0.4, 0.3, 0], [-0.5 + i * 0.4, 0.48, 0], [-0.36 + i * 0.4, 0.68, 0]], CREAM, false, 1 + (i * 0.33 + 0.02)); t([[0.25, 0.05, 0], [1.0, 0.75, 0]], AMBER); t([[0.42, 0.05, 0], [1.1, 0.6, 0]], AMBER); }
    if (kind === 'tea') { t([[-0.5, 0.42, 0], [-0.36, -0.8, 0], [0.36, -0.8, 0], [0.5, 0.42, 0]], A, true); t(Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [Math.cos(a) * 0.5, 0.42 + Math.sin(a) * 0.3, 0] as V3; }), CREAM); t([[0.05, 0.3, 0], [0.3, 1.1, 0]], B); for (const [a, b] of [[-0.2, -0.62], [0.05, -0.64], [0.22, -0.52], [-0.08, -0.45], [-0.24, -0.36]]) g.ball(a, b, z0, 0.075, 0.075, 0.06, neon(AMBER, bl), 7, 4); }
    if (kind === 'moon') t(Array.from({ length: 18 }, (_, i) => { const k = i / 18, a = k < 0.6 ? 0.6 + (k / 0.6) * 5.1 : 5.7 - ((k - 0.6) / 0.4) * 4.6, r = k < 0.6 ? 0.85 : 0.62, c = k < 0.6 ? 0 : 0.42; return [Math.cos(a) * r + c, Math.sin(a) * r, 0] as V3; }), A, true);
    if (kind === 'heart') t(smoothClosed(Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * 6.283; return [0.055 * 16 * Math.pow(Math.sin(a), 3), 0.055 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; })), A, true);
  }, 0, s);
  gl?.halo(x, y, z + 0.35, s * 1.9, A, 0.34, bl); gl?.halo(x, y, z + 0.3, s * 1.0, B, 0.2, bl);
}
/** Chasing arrow made of chevrons, pointing along +x (or −x). */
export function arrows(g: Geo, x: number, y: number, z: number, n: number, s: number, c: string, dir = 1, rz = 0): void {
  g.in(x, y, z, () => { g.boxc(0, 0, 0, n * 0.62 + 0.6, 1.0, 0.12, { c: '#241a40', r: 0.35 }, 0.05); for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * 0.62 * dir; g.tube([[X - 0.15 * dir, 0.3, 0.13], [X + 0.15 * dir, 0, 0.13], [X - 0.15 * dir, -0.3, 0.13]], 0.055, neon(c, 2 + ((i + 0.5) / n) * 0.98), 5); } }, 0, s, 0, rz);
}
export const TEXT: Record<string, [number, number, [number, number, number, number]]> = { // layer, aspect, rect
  pawn: [N.signA, 4, [0, 0.75, 1, 1]], mart: [N.signA, 4, [0, 0.5, 1, 0.75]], club: [N.signA, 4, [0, 0.25, 1, 0.5]], chill: [N.signA, 4, [0, 0, 1, 0.25]],
  hour: [N.signB, 4, [0, 0.75, 1, 1]], cola: [N.signB, 4, [0, 0.5, 1, 0.75]], purrlor: [N.signB, 4, [0, 0.25, 1, 0.5]], arcade: [N.signB, 4, [0, 0, 1, 0.25]],
  hotel: [N.vert, 0.25, [0, 0, 0.25, 1]], rameow: [N.vert, 0.25, [0.25, 0, 0.5, 1]], naps: [N.vert, 0.25, [0.5, 0, 0.75, 1]], tuna: [N.vert, 0.25, [0.75, 0, 1, 1]],
};
export function textSign(g: Geo, k: string, x: number, y: number, z: number, w: number, col: string, gl: Glow | null, o: { ry?: number; e?: number; bl?: number; ear?: boolean } = {}): void {
  const [L, a, uv] = TEXT[k], h = w / a;
  g.in(x, y, z, () => { g.boxc(0, 0, 0, w + 0.26, h + 0.26, 0.24, { c: '#2b2150', t: '#46387a', r: 0.35 }, 0.08); g.boxc(0, 0, 0.1, w + 0.1, h + 0.1, 0.1, { c: '#120d28' }, 0.03); g.face(0, 0, 0.16, w, h, { c: '#ffffff', L, e: o.e ?? 1.5, b: o.bl ?? 0, r: 0.4 }, uv); if (o.ear) ears(g, 0, h / 2 + 0.1, 0, Math.min(w, 2.4), '#46387a', col, 0.7, 0.2); }, o.ry ?? 0);
  gl?.halo(x, y, z + 0.4, Math.max(w, h) * 0.75, col, 0.3, o.bl ?? 0, Math.max(h, w * 0.4) * 1.1);
}

// ───────────── facades ─────────────
export function windowN(g: Geo, x: number, y: number, z: number, w: number, h: number, trim: string, o: { ac?: boolean; warm?: boolean; dark?: boolean; cat?: boolean } = {}): void {
  const lit = !o.dark, c = o.warm === false ? ['#4fc4e8', '#a8f0ff'] : g.pick([['#ff9a3c', '#ffd58a'], ['#ff7a5a', '#ffc090'], ['#f2a65a', '#ffe6b0']]);
  g.face(x, y + h / 2, z + 0.03, w, h, lit ? { c: c[0], t: c[1], e: g.r(0.75, 1.2), r: 0.12 } : { c: '#1a1c44', t: '#3a3f80', r: 0.06 });
  if (lit && g.fine && g.rand() < 0.45) { const s = g.rand() < 0.5 ? -1 : 1; g.face(x + s * w * 0.32, y + h / 2, z + 0.035, w * 0.32, h, { c: '#b8546a', t: '#d87a80', e: 0.35 }); }
  if (o.cat && lit) { const X = x - w * 0.14; g.slab(catHead(0.17, 14, 0.7), 0.02, { c: '#33204a' }, 0.004, X, y + 0.42, z + 0.05); g.slab([[-0.17, 0], [0.17, 0], [0.12, 0.34], [-0.12, 0.34]], 0.02, { c: '#33204a' }, 0.004, X, y, z + 0.05); g.tube([[X + 0.12, y + 0.05, z + 0.06], [X + 0.32, y + 0.06, z + 0.06], [X + 0.36, y + 0.26, z + 0.06]], 0.035, { c: '#33204a' }, 4); }
  g.box(x, y - 0.12, z + 0.02, w + 0.24, 0.12, 0.24, { c: trim, ao: 0.2 }, 0.03); g.box(x, y + h, z, w + 0.2, 0.11, 0.18, { c: trim }, 0); for (const s of [-1, 1]) g.box(x + s * (w / 2 + 0.045), y, z, 0.09, h, 0.14, { c: trim }, 0);
  g.box(x, y, z, 0.055, h, 0.1, { c: trim }, 0); g.boxc(x, y + h * 0.6, z, w, 0.055, 0.1, { c: trim }, 0);
  if (o.ac) acUnit(g, x, y - 0.75, z + 0.3, 0.8);
}
export function acUnit(g: Geo, x: number, y: number, z: number, s = 1): void {
  g.in(x, y, z, () => { g.box(0, 0, 0, 1, 0.66, 0.56, { c: '#8f9cc0', t: '#c4cee6', r: 0.45, ao: 0.25 }, 0.07); g.torus(-0.16, 0.33, 0.285, 0.22, 0.025, { c: '#5a6490' }, 12, 4); g.lathe(-0.16, 0.33, 0.28, [[0.2, 0], [0.0001, 0.01]], { c: '#2f3560' }, 10, Math.PI / 2); for (let i = 0; i < 2; i++) g.boxc(-0.16, 0.33, 0.3, 0.38, 0.03, 0.02, { c: '#6a76a4' }, 0, 0, i * 1.57 + 0.4); for (let i = 0; i < 3; i++) g.boxc(0.3, 0.2 + i * 0.13, 0.285, 0.24, 0.05, 0.03, { c: '#6a76a4' }, 0); g.boxc(0, -0.05, 0, 1.05, 0.06, 0.3, { c: IRON }, 0); }, 0, s);
}
export function railing(g: Geo, x0: number, x1: number, y: number, z: number, h = 0.95, c = IRONL, glow?: string): void {
  const w = x1 - x0, cx = (x0 + x1) / 2, n = Math.max(1, Math.round(w / 1.6)); g.rod(x0, y + h, z, x1, y + h, z, 0.05, { c, r: 0.35 }, 6); g.rod(x0, y + h * 0.55, z, x1, y + h * 0.55, z, 0.03, { c, r: 0.35 }, 4); g.rod(x0, y + 0.16, z, x1, y + 0.16, z, 0.03, { c, r: 0.35 }, 4);
  for (let i = 0; i <= n; i++) { const x = x0 + (i / n) * w; g.box(x, y, z, 0.1, h + 0.05, 0.1, { c, r: 0.35 }, 0); if (g.fine) g.ball(x, y + h + 0.1, z, 0.09, 0.08, 0.09, { c }, 6, 4); }
  if (glow) g.boxc(cx, y + h - 0.09, z + 0.01, w, 0.035, 0.035, { c: glow, e: 2.4 }, 0);
}
/** Iron balcony platforms zig-zagging down a wall. */
export function fireEscape(g: Geo, x: number, y0: number, z: number, floors: number, F: number, w = 2.4): void {
  const c = '#5a3f66', C = '#80608c';
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * F; g.box(x, y, z + 0.5, w, 0.09, 1.0, { c, t: C, r: 0.4 }, 0); g.boxc(x, y + 0.85, z + 1, w, 0.07, 0.07, { c: C }, 0); g.boxc(x, y + 0.45, z + 1, w, 0.04, 0.04, { c: C }, 0);
    const n = g.fine ? 9 : 4; for (let i = 0; i <= n; i++) g.box(x + (i / n - 0.5) * w, y, z + 1, 0.035, 0.85, 0.035, { c: C }, 0); for (const s of [-1, 1]) { g.boxc(x + s * w / 2, y + 0.85, z + 0.5, 0.06, 0.06, 1, { c: C }, 0); g.rod(x + s * w * 0.4, y, z + 0.95, x + s * w * 0.4, y - 0.7, z, 0.035, { c }, 4); }
    if (f < floors - 1) { const d = f % 2 ? 1 : -1; for (const k of [0, 0.42]) g.rod(x - d * w * 0.36, y + 0.1, z + 0.45 + k, x + d * w * 0.3, y + F, z + 0.45 + k, 0.035, { c: C }, 4); const st = g.fine ? 8 : 4; for (let i = 1; i < st; i++) { const k = i / st; g.boxc(x - d * w * 0.36 + d * w * 0.66 * k, y + 0.1 + (F - 0.1) * k, z + 0.66, 0.2, 0.03, 0.42, { c }, 0); } }
  }
}
export function waterTower(g: Geo, x: number, y: number, z: number, s = 1, cat = true): void {
  g.in(x, y, z, () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.rod(a * 0.95, 0, b * 0.95, a * 0.75, 1.9, b * 0.75, 0.08, { c: IRONL }, 5); g.rod(-0.9, 0.3, 0.9, 0.8, 1.6, 0.85, 0.04, { c: IRONL }, 4); g.rod(0.9, 0.3, 0.9, -0.8, 1.6, 0.85, 0.04, { c: IRONL }, 4);
    g.cyl(0, 1.82, 0, 1.35, 1.35, 0.14, { c: '#4a3a5c' }, 14); g.cyl(0, 1.95, 0, 1.22, 1.16, 2.1, { c: '#6b4a5c', t: '#a0707c', L: N.planks, u: 0.5, q: 1, ao: 0.3 }, 18, 0.05); for (const h of [2.2, 2.95, 3.75]) g.lathe(0, h, 0, [[1.2, 0], [1.26, 0.02], [1.26, 0.1], [1.19, 0.12]], { c: IRON, r: 0.35 }, 18);
    g.lathe(0, 4.02, 0, [[1.32, 0], [1.36, 0.08], [0.85, 0.62], [0.12, 1.0], [0, 1.02]], { c: '#4e3b78', t: '#7a62aa', L: N.metal, u: 0.5, r: 0.45 }, 18); if (cat) { ears(g, 0, 4.42, 0.35, 1.9, '#6a5498', PINK, 0.85, 0.3); g.in(0, 3.05, 1.19, () => catFace(g, 0, 0.1, 0, 1.3, { lit: 1.6, ink: '#2a1c40' })); }
    g.ball(0, 5.1, 0, 0.1, 0.1, 0.1, { c: RED, e: 3, b: 1.3 }, 6);
  }, 0, s);
}
export function roofGear(g: Geo, x0: number, x1: number, y: number, z: number, gl: Glow | null, tower = false): void {
  const w = x1 - x0; if (tower) waterTower(g, x0 + w * 0.3, y, z - 0.6, 0.95);
  g.box(x0 + w * 0.68, y, z - 0.4, 1.3, 0.9, 1.1, { c: '#7682ac', t: '#a5b1d6', L: N.metal, u: 0.5, ao: 0.3, r: 0.45 }, 0.07); g.cyl(x0 + w * 0.68, y + 0.9, z - 0.4, 0.42, 0.42, 0.12, { c: IRONL }, 12); for (let i = 0; i < 3; i++) g.boxc(x0 + w * 0.68, y + 1.04, z - 0.4, 0.72, 0.03, 0.1, { c: '#c4cee6' }, 0, i * 1.05);
  g.tube([[x0 + w * 0.9, y, z], [x0 + w * 0.9, y + 0.8, z], [x0 + w * 0.92, y + 1.02, z + 0.1], [x0 + w * 0.92, y + 1.0, z + 0.4]], 0.15, { c: '#6a76a4', t: '#97a4cc', r: 0.4 }, 7);
  const ax = x0 + w * 0.12; g.rod(ax, y, z - 0.8, ax, y + 2.6, z - 0.8, 0.035, { c: IRONL }, 4); for (let i = 0; i < 4; i++) g.boxc(ax, y + 1.5 + i * 0.3, z - 0.8, 1.0 - i * 0.18, 0.03, 0.03, { c: IRONL }, 0); g.ball(ax, y + 2.65, z - 0.8, 0.07, 0.07, 0.07, { c: RED, e: 3, b: 1.6 }, 6); gl?.halo(ax, y + 2.65, z - 0.6, 0.8, RED, 0.5, 1.6);
}
export function shopfront(g: Geo, x: number, z: number, w: number, col: string, trim: string, gl: Glow): void {
  g.box(x, 0, z, w, 2.9, 0.22, { c: '#33285c', t: '#4e4084', r: 0.4 }, 0.06); g.face(x - w * 0.12, 1.25, z + 0.12, w * 0.62, 1.7, { c: '#ff8a4a', t: '#ffd890', e: 0.95, r: 0.1 });
  for (let i = 0; i <= 3; i++) g.box(x - w * 0.43 + (i / 3) * w * 0.62, 0.38, z + 0.1, 0.07, 1.74, 0.08, { c: trim }, 0); g.boxc(x - w * 0.12, 1.55, z + 0.14, w * 0.62, 0.05, 0.08, { c: trim }, 0);
  const n = g.fine ? 7 : 4; for (let i = 0; i < n; i++) { const X = x - w * 0.4 + (i / (n - 1)) * w * 0.56, h = g.r(0.18, 0.4); g.cyl(X, 0.42, z + 0.13, 0.09, 0.07, h, { c: g.pick(['#7a3a5a', '#3a4a7a', '#8a5a3a', '#4a2a5a']) }, 6, 0.02); }
  g.box(x + w * 0.35, 0.05, z + 0.08, w * 0.2, 2.15, 0.12, { c: '#ff9f5a', t: '#ffd48a', e: 0.7 }, 0.03); g.boxc(x + w * 0.35, 1.1, z + 0.16, w * 0.23, 2.3, 0.05, { c: '#3a2d66' }, 0); g.face(x + w * 0.35, 1.3, z + 0.195, w * 0.15, 1.2, { c: '#ffb066', t: '#ffe0a0', e: 0.9 });
  g.box(x, 0, z + 0.3, w * 0.98, 0.3, 0.5, { c: '#4a3d78', t: '#6b5aa0', L: N.tiles, u: 0.8 }, 0.05); g.boxc(x, 2.86, z + 0.16, w + 0.1, 0.07, 0.1, { c: col, e: 2.2 }, 0);
  gl.pool(x, 0.03, z + 1.7, w * 0.6, 1.7, '#ff9f5a', 0.32); gl.halo(x - w * 0.1, 1.3, z + 0.6, w * 0.6, '#ff8a4a', 0.13);
}
export interface FacadeOpts { w: number; h: number; d?: number; k: number; floors?: boolean; shop?: string; escape?: boolean; tower?: boolean; gear?: boolean; balcony?: boolean; deep?: number }
/** A whole building: base at y = 0 (walkway level) up to h, and `deep` further down into the canyon. */
export function building(g: Geo, x: number, z: number, o: FacadeOpts, gl: Glow): void {
  const b = WALLS[o.k % WALLS.length], { w, h } = o, d = o.d ?? 6, deep = o.deep ?? 26, F = 2.6, zf = d / 2;
  g.in(x, 0, z, () => {
    g.box(0, 0, 0, w, h, d, { c: b.wall, t: b.top, L: b.tile, u: b.tile === N.brick ? 0.36 : 0.22, r: 0.72, ao: 0.25 }, 0.08); g.box(0, -deep, 0, w, deep, d, { c: '#2a1c58', t: b.wall, L: b.tile, u: b.tile === N.brick ? 0.36 : 0.22, r: 0.72 }, 0.08);
    const cols = Math.max(2, Math.floor((w - 0.8) / 1.75)), step = (w - 0.7) / cols, first = o.shop ? 3.6 : 0.9;
    for (const s of [-1, 1]) g.box(s * (w / 2 - 0.14), 0, zf - 0.1, 0.34, h, 0.34, { c: b.wall, t: b.trim, r: 0.6 }, 0.06); g.boxc(0, first - 0.42, zf + 0.02, w + 0.1, 0.18, 0.22, { c: b.trim }, 0.05);
    // cornice and parapet
    g.boxc(0, h - 0.5, zf + 0.06, w + 0.2, 0.16, 0.26, { c: b.trim }, 0.05); g.boxc(0, h - 0.02, zf, w + 0.42, 0.34, 0.56, { c: b.trim, t: b.trim, r: 0.5 }, 0.1); g.boxc(0, h + 0.28, zf - 0.02, w + 0.1, 0.36, 0.2, { c: b.top }, 0.06);
    if (g.fine) { const m = Math.round(w / 0.7); for (let i = 0; i <= m; i++) g.boxc((i / m - 0.5) * w * 0.96, h - 0.29, zf + 0.12, 0.16, 0.24, 0.24, { c: b.trim }, 0); }
    for (const s of [-1, 1]) g.box(s * (w / 2 - 0.05), h - 0.05, 0, 0.24, 0.48, d, { c: b.top }, 0.06); g.boxc(0, h + 0.02, 0, w - 0.2, 0.06, d - 0.2, { c: '#3a3262', L: N.concrete, u: 0.3, r: 0.6 }, 0);
    const esc = o.escape ? cols - 1 : -1; let row = 0;
    for (let y = first; y < h - 1.9; y += F, row++) for (let i = 0; i < cols; i++) { if (o.balcony && row === 1 && i === 0) { balconyN(g, -w / 2 + 0.35 + step, y - 0.55, zf, step * 2 - 0.3, gl); } windowN(g, -w / 2 + 0.35 + step * (i + 0.5), y, zf, Math.min(1.05, step * 0.62), 1.4, b.trim, { dark: g.rand() < 0.34, warm: g.rand() < 0.72, ac: g.fine && i !== esc && g.rand() < 0.2 && y > 4, cat: g.rand() < 0.3 }); }
    // the storeys below the walkway: flat lit windows are enough down there
    const c2 = cols, r2 = 6; g.face(0, -1.6 - r2 * 1.25, zf + 0.01, c2 * step, r2 * 2.5, { c: '#ffffff', L: N.winA, e: 1.1, r: 0.3 }, [0, 0.25, c2 / 8, 0.25 + r2 / 8]);
    if (o.escape) fireEscape(g, w / 2 - 0.35 - step / 2, first - 0.55, zf, Math.max(1, Math.floor((h - first - 0.6) / F)), F, Math.min(2.3, step + 0.5));
    // drain pipe and cables
    g.rod(-w / 2 + 0.42, -10, zf + 0.12, -w / 2 + 0.42, h - 0.5, zf + 0.12, 0.07, { c: b.trim, r: 0.4 }, 6); if (g.fine) for (let y = 0.6; y < h; y += 2.2) g.cyl(-w / 2 + 0.42, y, zf + 0.12, 0.1, 0.1, 0.12, { c: b.trim }, 6, 0);
    if (o.shop) shopfront(g, 0, zf, w * 0.86, o.shop, b.trim, gl0(gl, x, 0, z));
    if (o.gear !== false) roofGear(g, -w / 2, w / 2, h + 0.05, 0, null, o.tower);
  });
}
/** Glow recorder shifted into a parent frame. */
function gl0(gl: Glow, X: number, Y: number, Z: number): Glow { return { halo: (x: number, y: number, z: number, r: number, c: string, a?: number, b?: number, ry?: number) => gl.halo(x + X, y + Y, z + Z, r, c, a, b, ry), pool: (x: number, y: number, z: number, rx: number, rz: number, c: string, a?: number, b?: number) => gl.pool(x + X, y + Y, z + Z, rx, rz, c, a, b) } as unknown as Glow; }
function balconyN(g: Geo, x: number, y: number, z: number, w: number, gl: Glow): void {
  void gl; g.box(x, y, z + 0.5, w, 0.16, 1.05, { c: '#4a3d78', t: '#7a68b0' }, 0.05); railing(g, x - w / 2 + 0.05, x + w / 2 - 0.05, y + 0.16, z + 0.98, 0.8, '#8f7fc4');
  for (const k of [-0.35, 0.05]) { g.cyl(x + k * w, y + 0.16, z + 0.6, 0.16, 0.2, 0.3, { c: '#c9607a' }, 8); g.ball(x + k * w, y + 0.62, z + 0.6, 0.27, 0.3, 0.25, { c: '#1f5a5c', t: '#58b08c' }, 7); }
  const c = ['#d8d0f0', '#ff8fb4', '#7fd8e8']; g.rope([x - w * 0.45, y + 1.55, z + 0.95], [x + w * 0.45, y + 1.55, z + 0.95], 0.08, 0.015, { c: '#d8d0f0' }, 4, 3); for (let i = 0; i < 3; i++) g.slab([[-0.2, 0], [-0.17, -0.5], [0.17, -0.5], [0.2, 0]], 0.03, { c: c[i], w: [0.06, 0] }, 0.01, x + (i - 1) * w * 0.27, y + 1.47, z + 0.95, 0, 0, 0, true);
}
/** Paper lantern with ribs. */
export function lantern(g: Geo, x: number, y: number, z: number, r: number, c: string, gl: Glow | null, sway: number | [number, number] = 0.05): void {
  g.lathe(x, y - r, z, [[0.3 * r, 0], [0.72 * r, 0.16 * r], [0.98 * r, 0.62 * r], [1.05 * r, r], [0.98 * r, 1.38 * r], [0.72 * r, 1.84 * r], [0.3 * r, 2 * r]], { c, t: '#ffd9a0', e: 1.35, w: sway }, 12); for (const h of [-1, 1]) g.cyl(x, y + h * r * 0.98 - 0.05, z, 0.36 * r, 0.36 * r, 0.1, { c: '#3a2050', w: sway }, 8, 0);
  if (g.fine) for (const h of [-0.5, 0, 0.5]) g.torus(x, y + h * r, z, r * (h ? 0.93 : 1.05), 0.012, { c: '#a03050', w: sway }, 12, 3, Math.PI / 2); g.tube([[x, y - r, z], [x, y - r * 1.7, z]], 0.03, { c: '#ffb0a0', w: sway }, 4); gl?.halo(x, y, z + r, r * 3.2, c, 0.34);
}
export function lanternRow(g: Geo, a: V3, b: V3, sag: number, n: number, gl: Glow | null, cols = [RED, AMBER, PINK], r = 0.26): void {
  g.rope(a, b, sag, 0.018, { c: '#1a1430' }, 10, 3); catenary(a, b, sag, n).slice(1, -1).forEach((q, i) => { lantern(g, q[0], q[1] - r * 1.35, q[2], r * (0.9 + 0.2 * g.rand()), cols[i % cols.length], gl); });
}
export function bulbRow(g: Geo, a: V3, b: V3, sag: number, n: number, gl: Glow | null, cols = [CYAN, PINK, AMBER]): void {
  g.rope(a, b, sag, 0.016, { c: '#1a1430' }, 10, 3); catenary(a, b, sag, n).slice(1, -1).forEach((q, i) => { const c = cols[i % cols.length]; g.ball(q[0], q[1] - 0.1, q[2], 0.075, 0.09, 0.075, { c, e: 3 }, 6, 4); gl?.halo(q[0], q[1] - 0.1, q[2] + 0.1, 0.5, c, 0.4); });
}
export function lampN(g: Geo, x: number, y: number, z: number, h: number, c: string, gl: Glow): void {
  g.lathe(x, y, z, [[0, 0], [0.24, 0], [0.24, 0.12], [0.12, 0.3], [0.08, 0.5], [0.06, h]], { c: '#3a3468', t: '#6a62a4', r: 0.35 }, 9); g.ball(x, y + h + 0.24, z, 0.3, 0.27, 0.3, { c, t: '#ffffff', e: 2.0 }, 12, 7); ears(g, x, y + h + 0.36, z, 0.62, '#4a4280', c, 0.3, 0.12); g.cyl(x, y + h - 0.06, z, 0.1, 0.2, 0.12, { c: '#3a3468' }, 9);
  gl.halo(x, y + h + 0.24, z + 0.3, 1.9, c, 0.42); gl.beam([x, y + h + 0.1, z], [x, y, z], 0.2, 1.5, c, 0.13); gl.pool(x, y + 0.03, z, 1.8, 1.1, c, 0.35);
}
/** Vending machine: tins of tuna and fizzy fish. */
export function vending(g: Geo, x: number, y: number, z: number, c: string, gl: Glow): void {
  g.box(x, y, z, 1.15, 2.1, 0.85, { c, t: c, r: 0.35, ao: 0.25 }, 0.1); g.face(x - 0.12, y + 1.4, z + 0.435, 0.72, 0.95, { c: '#c8f4ff', t: '#ffffff', e: 1.2, r: 0.1 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) g.cyl(x - 0.39 + i * 0.18, y + 1.0 + r * 0.3, z + 0.45, 0.055, 0.055, 0.2, { c: g.pick([PINK, '#2f7fd0', AMBER, '#3fae7a']) }, 6, 0.01);
  g.box(x - 0.12, y + 0.25, z + 0.43, 0.72, 0.26, 0.05, { c: '#1f1a3c' }, 0); g.boxc(x + 0.42, y + 1.35, z + 0.43, 0.14, 0.5, 0.05, { c: '#ffffff', e: 0.6 }, 0); ears(g, x, y + 2.05, z + 0.1, 1.05, c, '#fff', 0.36, 0.18); gl.pool(x, y + 0.03, z + 1, 0.9, 0.8, '#9fe8ff', 0.4); gl.halo(x, y + 1.4, z + 0.6, 1.2, '#9fe8ff', 0.2);
}
/** Noodle cart with a striped roof, stools and a lantern each side. */
export function noodleCart(g: Geo, x: number, y: number, z: number, gl: Glow): void {
  g.in(x, y, z, () => {
    g.box(0, 0.35, 0, 3.0, 0.95, 1.1, { c: '#8a3350', t: '#c4506a', L: N.planks, u: 0.6, ao: 0.3 }, 0.08); g.boxc(0, 1.35, 0.1, 3.25, 0.12, 1.4, { c: '#d9a066', t: '#f0c088', L: N.planks }, 0.04); for (const s of [-1, 1]) { g.cyl(s * 1.0, 0.33, 0.62, 0.33, 0.33, 0.12, { c: '#2c2448' }, 14, 0.04, Math.PI / 2); g.cyl(s * 1.0, 0.33, 0.72, 0.14, 0.14, 0.06, { c: AMBER }, 8, 0.02, Math.PI / 2); g.rod(s * 1.4, 1.35, -0.4, s * 1.4, 2.75, -0.4, 0.05, { c: '#d9a066' }, 6); g.rod(s * 1.4, 1.35, 0.55, s * 1.4, 2.55, 0.55, 0.05, { c: '#d9a066' }, 6); }
    const n = 9; for (let i = 0; i < n; i++) { const w = 3.5 / n, X = -1.75 + (i + 0.5) * w; g.boxc(X, 2.78, 0.2, w, 0.1, 1.7, { c: i % 2 ? '#fff0dc' : '#e8485e', r: 0.7 }, 0.03, 0, 0, 0.14); g.box(X, 2.4, 1.02, w, 0.28, 0.04, { c: i % 2 ? '#fff0dc' : '#e8485e' }, 0); }
    g.cyl(-0.75, 1.4, 0, 0.36, 0.42, 0.42, { c: '#8f9cc0', t: '#d0daf0', r: 0.25 }, 14); g.cyl(-0.75, 1.8, 0, 0.36, 0.36, 0.03, { c: '#ffd48a', e: 0.7 }, 12, 0); for (let i = 0; i < 3; i++) { g.lathe(0.2 + i * 0.48, 1.42, 0.42, [[0.06, 0], [0.14, 0.02], [0.2, 0.16]], { c: '#fff0dc', t: '#ff8fa8' }, 9); g.ball(0.2 + i * 0.48, 1.56, 0.42, 0.17, 0.05, 0.17, { c: '#ffc86a' }, 8, 4); }
    lantern(g, -1.55, 2.2, 0.95, 0.24, RED, null); lantern(g, 1.55, 2.2, 0.95, 0.24, RED, null); g.boxc(0, 2.62, 0.1, 2.6, 0.05, 0.05, { c: '#ffd48a', e: 2.6 }, 0); for (const X of [-0.8, 0, 0.8]) { g.cyl(X, 0, 1.35, 0.17, 0.12, 0.5, { c: '#4a3d78' }, 7); g.cyl(X, 0.5, 1.35, 0.22, 0.22, 0.12, { c: '#e8485e' }, 10); }
    mouse(g, 0.55, 1.05, -0.35, 1.6, 0.05);
  });
  gl.halo(x, y + 2.2, z + 0.9, 2.6, '#ffab5a', 0.28); gl.halo(x - 1.55, y + 2.2, z + 1.2, 0.9, RED, 0.35); gl.halo(x + 1.55, y + 2.2, z + 1.2, 0.9, RED, 0.35); gl.pool(x, y + 0.03, z + 1.3, 2.3, 1.2, '#ffab5a', 0.4);
}
/** Cheering folk under umbrellas. */
export function crowdN(g: Geo, x0: number, x1: number, y: number, z: number, n: number): void {
  if (!g.fine) n = Math.ceil(n * 0.6);
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + g.r(0.2, 0.8)) / n) * (x1 - x0), Z = z + g.r(-0.4, 0.4), s = g.r(0.95, 1.25); if (g.rand() < 0.55) chick(g, x, y, Z, s, 0.16, g.rand() < 0.3 ? 1 : 0); else mouse(g, x, y, Z, s, 0.12);
    if (g.rand() < 0.5) { const c = g.pick([PINK, '#48b8d8', '#ffc24a', '#8f7fe0']), U = 0.62; g.rod(x + 0.25, y + 0.35, Z, x + 0.12, y + 1.45, Z, 0.02, { c: '#d8d0f0' }, 4); g.lathe(x + 0.12, y + 1.22, Z, [[U, 0], [U * 0.86, 0.13], [U * 0.5, 0.27], [0.02, 0.34]], { c, t: c, r: 0.35 }, 8); g.lathe(x + 0.12, y + 1.215, Z, [[0.02, 0.3], [U * 0.98, 0]], { c: '#3a2f5c' }, 8); }
  }
}

// ───────────── vehicles ─────────────
export function trainCar(g: Geo, head: boolean): void { // 13 long, along x, wheels at y = 0
  g.box(0, 0.35, 0, 13, 3.0, 2.9, { c: '#d9deee', t: '#f4f6ff', r: 0.3 }, 0.5); g.boxc(0, 1.05, 0, 13.04, 0.4, 2.96, { c: PINK, r: 0.35 }, 0.1); g.boxc(0, 2.05, 1.45, 11.8, 1.15, 0.06, { c: '#2a2450', r: 0.2 }, 0); g.boxc(0, 3.4, 0, 12, 0.18, 1.8, { c: '#8a90b8' }, 0.08);
  for (let i = 0; i < 6; i++) { const x = -4.9 + i * 1.96; g.face(x, 2.05, 1.49, 1.55, 0.92, { c: '#ffb85a', t: '#fff0c0', e: 1.7 }); if (g.fine) { const k = x + g.r(-0.4, 0.4); g.slab(catHead(0.24, 14), 0.02, { c: '#4a3050' }, 0.005, k, 1.86, 1.51); g.slab([[-0.26, -0.3], [0.26, -0.3], [0.18, 0.05], [-0.18, 0.05]], 0.02, { c: '#4a3050' }, 0.005, k, 1.88, 1.505); } }
  g.box(0, -0.1, 0, 12, 0.5, 2.3, { c: '#2c2848' }, 0.1); for (const x of [-4.4, -3, 3, 4.4]) g.cyl(x, 0.05, 1.05, 0.36, 0.36, 0.15, { c: '#4a4670' }, 9, 0.03, Math.PI / 2);
  if (head) { g.ball(6.1, 1.8, 0, 1.6, 1.45, 1.42, { c: '#e6eaf6', t: '#ffffff', r: 0.3 }, 14, 9); g.ball(6.75, 2.2, 0, 1.1, 0.62, 1.12, { c: GLASS, t: '#5a64b0', r: 0.08 }, 12, 7); ears(g, 0, 0, 0, 0.01, '#fff'); g.in(5.6, 3.1, 0, () => ears(g, 0, 0, 0, 2.2, '#f4f6ff', PINK, 0.8, 0.4), Math.PI / 2); for (const s of [-1, 1]) g.ball(7.35, 1.15, s * 0.7, 0.3, 0.2, 0.24, { c: '#fff4c8', e: 3.5 }, 7); }
}
export function taxi(g: Geo): void { // 3.4 long, facing +x
  g.box(0, 0.32, 0, 3.4, 0.75, 1.55, { c: '#ffffff', r: 0.25 }, 0.28); g.box(-0.2, 0.95, 0, 1.9, 0.68, 1.36, { c: '#ffffff', t: '#ffffff', r: 0.25 }, 0.3); g.boxc(-0.2, 1.3, 0, 1.95, 0.4, 1.2, { c: '#2a2a58', r: 0.08 }, 0.12); g.boxc(-0.2, 1.28, 0, 1.6, 0.4, 1.42, { c: '#2a2a58', r: 0.08 }, 0.12);
  for (const x of [-1.05, 1.05]) for (const s of [-1, 1]) g.cyl(x, 0.34, s * 0.7, 0.34, 0.34, 0.16, { c: '#26243c' }, 9, 0.04, Math.PI / 2); for (const s of [-1, 1]) { g.ball(1.66, 0.72, s * 0.5, 0.1, 0.14, 0.2, { c: '#fff2c0', e: 4 }, 6, 4); g.ball(-1.68, 0.74, s * 0.5, 0.07, 0.12, 0.2, { c: '#ff3a4a', e: 3.5 }, 6, 4); } ears(g, 0, 1.6, 0, 1.0, '#ffffff', '#ffd0a0', 0.3, 0.14); g.box(-0.3, 1.62, 0, 0.6, 0.2, 0.3, { c: '#ffd35c', e: 2 }, 0.05);
}
export function drone(g: Geo): void {
  g.ball(0, 0, 0, 0.5, 0.32, 0.42, { c: '#c8d2f0', t: '#ffffff', r: 0.3 }, 12, 8); g.ball(0.12, -0.02, 0.32, 0.26, 0.16, 0.14, { c: '#1c1a3c', r: 0.1 }, 8, 5); for (const s of [-1, 1]) g.ball(0.12 + s * 0.1, 0, 0.455, 0.045, 0.06, 0.02, { c: CYAN, e: 3 }, 6, 4); ears(g, 0, 0.22, 0.05, 0.7, '#e4eaff', PINK, 0.28, 0.12);
  for (const s of [-1, 1]) for (const k of [-1, 1]) { g.rod(s * 0.3, 0.05, k * 0.25, s * 0.85, 0.16, k * 0.5, 0.045, { c: '#7a80b0' }, 5); g.cyl(s * 0.85, 0.14, k * 0.5, 0.07, 0.07, 0.16, { c: '#4a4a78' }, 6); g.cyl(s * 0.85, 0.29, k * 0.5, 0.42, 0.42, 0.012, { c: '#8fa0e0', r: 0.3 }, 12, 0); }
  for (const s of [-1, 1]) g.rod(s * 0.2, -0.28, 0, s * 0.3, -0.55, 0, 0.02, { c: '#7a80b0' }, 4); g.boxc(0, -0.8, 0, 0.72, 0.5, 0.6, { c: '#d99a62', t: '#f0bc84' }, 0.06); g.boxc(0, -0.8, 0, 0.14, 0.53, 0.63, { c: PINK }, 0); g.ball(0, -0.33, 0.2, 0.05, 0.05, 0.05, { c: RED, e: 3.5, b: 1.2 }, 5, 3);
}

// ───────────── city behind ─────────────
/** Tower with a window texture on the front and right side. */
export function tower(g: Geo, x: number, z: number, y0: number, w: number, h: number, d: number, o: { c: string; t: string; L: number; e: number; crown?: number; cell?: number }): void {
  const cell = o.cell ?? 1.5, nx = Math.max(2, Math.round(w / cell)), ny = Math.max(2, Math.round((h - 1) / (cell * 1.25))), u0 = Math.floor(g.rand() * 8) / 8, v0 = Math.floor(g.rand() * 8) / 8, uv: [number, number, number, number] = [u0, v0, u0 + nx / 8, v0 + ny / 8];
  g.box(x, y0, z, w, h, d, { c: o.c, t: o.t, r: 0.6 }, Math.min(0.5, w * 0.05)); const st: St = { c: '#ffffff', L: o.L, e: o.e, r: 0.35 };
  g.face(x, y0 + h / 2 - 0.2, z + d / 2 + 0.03, w * 0.9, h - 1.4, st, uv); g.face(x + w / 2 + 0.03, y0 + h / 2 - 0.2, z, d * 0.86, h - 1.4, st, uv, Math.PI / 2); g.face(x - w / 2 - 0.03, y0 + h / 2 - 0.2, z, d * 0.86, h - 1.4, st, uv, -Math.PI / 2);
  const y = y0 + h; g.boxc(x, y + 0.02, z, w + 0.5, 0.4, d + 0.5, { c: o.t }, 0.14);
  switch (o.crown ?? 0) {
    case 1: g.box(x, y, z, w * 0.66, h * 0.1 + 1.5, d * 0.66, { c: o.c, t: o.t }, 0.2); g.rod(x, y, z, x, y + h * 0.1 + 5, z, 0.12, { c: o.t }, 4); g.ball(x, y + h * 0.1 + 5, z, 0.3, 0.3, 0.3, { c: RED, e: 3, b: 1 + g.rand() }, 6, 4); break;
    case 2: ears(g, x, y - 0.1, z + d * 0.2, w * 1.02, o.t, g.pick([PINK, CYAN]), w * 0.42, d * 0.3); break;
    case 3: g.cyl(x, y, z, w * 0.4, w * 0.34, 1.6, { c: o.t }, 14); g.ball(x, y + 1.6, z, w * 0.34, w * 0.26, w * 0.34, { c: o.t }, 14, 7); break;
    case 4: g.boxc(x, y + 0.7, z + d * 0.4, w * 0.9, 0.14, 0.14, { c: g.pick([PINK, CYAN, AMBER]), e: 2.4 }, 0); break;
  }
}
