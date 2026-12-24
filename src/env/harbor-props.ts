/** Models of Fishbone Harbor. All of them write into a Geo; the origin is the middle of the foot unless noted. */
import { Geo, catHead, catenary, disc, fishShape, rrect, type Glow, type P2, type St, type V3 } from './props-lib';

/** Texture layers of the harbor's array (0 = none). */
export const T = { planks: 1, plaster: 2, brick: 3, corr: 4, shingle: 5, metal: 6, concrete: 7, plain: 8, net: 9, signA: 11, signB: 12, stripes: 10 };
export const WATER_Y = -9;

export interface HousePal { wall: string; wallTop: string; trim: string; roof: string; roofTop: string; shut: string; awn: string }
export const PALS: HousePal[] = [
  { wall: '#d9705c', wallTop: '#ee9478', trim: '#fff0dc', roof: '#3f6f7c', roofTop: '#5a93a0', shut: '#3d7f8a', awn: '#ef6a55' },
  { wall: '#e9cfa4', wallTop: '#f8e6c4', trim: '#ffffff', roof: '#b8503f', roofTop: '#dd7a5e', shut: '#d4614f', awn: '#2f9a9c' },
  { wall: '#4f9a9c', wallTop: '#7cbcb6', trim: '#fff3e0', roof: '#7d4a44', roofTop: '#a8685a', shut: '#f2c067', awn: '#f2b04c' },
  { wall: '#e3a44e', wallTop: '#f6c578', trim: '#fff4e2', roof: '#4b5f80', roofTop: '#6d84a4', shut: '#4a7f94', awn: '#ef6a55' },
  { wall: '#c9d6d2', wallTop: '#e9efe6', trim: '#ffffff', roof: '#c25a48', roofTop: '#e88a68', shut: '#39808e', awn: '#e8584c' },
  { wall: '#8f86a8', wallTop: '#b3a7c0', trim: '#fff0e0', roof: '#4a6670', roofTop: '#6b8d92', shut: '#ffcf8a', awn: '#39a0a0' },
];
const WOOD = '#8a5f45', WOODL = '#b88a62', DARK = '#4a3a3a', IRON = '#3f4a56', ROPE = '#d9bd8c';
const LIT = '#ffc46a';

// ───────────── architecture ─────────────
export function windowAt(g: Geo, x: number, y: number, z: number, w: number, h: number, p: HousePal, o: { shut?: boolean; box?: boolean; lit?: number } = {}): void {
  const lit = o.lit ?? 0.9, t = 0.09;
  g.face(x, y + h / 2, z + 0.02, w, h, { c: '#d9823f', t: '#ffd48c', e: lit, r: 0.15 });
  g.box(x, y - t, z, w + 2 * t, t, 0.16, { c: p.trim, ao: 0.2 }, 0.03); g.box(x, y + h, z, w + 2 * t + 0.08, t + 0.04, 0.2, { c: p.trim }, 0.03);
  g.box(x - w / 2 - t / 2, y, z, t, h, 0.14, { c: p.trim }, 0.025); g.box(x + w / 2 + t / 2, y, z, t, h, 0.14, { c: p.trim }, 0.025);
  g.box(x, y, z, 0.05, h, 0.1, { c: p.trim }, 0.015); g.boxc(x, y + h * 0.58, z, w, 0.05, 0.1, { c: p.trim }, 0.015);
  if (o.shut) for (const s of [-1, 1]) g.box(x + s * (w * 0.5 + t + w * 0.2), y - 0.03, z + 0.03, w * 0.38, h + 0.06, 0.08, { c: p.shut, t: p.shut, L: T.planks, u: 1.2 }, 0.03);
  if (o.box) { g.box(x, y - t - 0.24, z + 0.16, w + 0.1, 0.22, 0.26, { c: WOOD, L: T.planks }, 0.04); const n = g.fine ? 5 : 3; for (let i = 0; i < n; i++) { const X = x + (i / (n - 1) - 0.5) * (w - 0.1); g.ball(X, y - 0.05, z + 0.2, 0.13, 0.12, 0.12, { c: '#4c8a55', t: '#8cc06a' }, 6); g.ball(X + 0.04, y + 0.05, z + 0.25, 0.055, 0.055, 0.055, { c: g.pick(['#ff7a80', '#ffe07a', '#fff', '#ff9a5c']) }, 5); } }
}
/** Curved awning in stripes with a scalloped edge; hangs from (x, y, z) toward +z. */
export function awning(g: Geo, x: number, y: number, z: number, w: number, d: number, col: string, alt = '#fff4e2', drop = 0.55): void {
  const n = Math.max(3, Math.round(w / 0.42) | 1), sw = w / n, nv = g.fine ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? alt : col, x0 = x - w / 2 + i * sw, f = (v: number): [number, number] => [y - drop * Math.pow(v, 1.5), z + d * v];
    g.sheet((u, v) => { const [Y, Z] = f(v); return [x0 + u * sw, Y + Math.sin(u * Math.PI) * 0.025, Z]; }, 1, nv, { c, t: c, r: 0.8, L: T.stripes }, 0.3, 1, true);
    const r = sw / 2, pts: P2[] = [[-r, 0.02], ...Array.from({ length: g.fine ? 6 : 4 }, (_, k, m = g.fine ? 5 : 3) => [-Math.cos((k / m) * Math.PI) * r, -0.12 - Math.sin((k / m) * Math.PI) * r * 0.8] as P2), [r, 0.02]];
    g.slab(pts, 0.03, { c, r: 0.8, w: [0.02, 0] }, 0.01, x0 + r, y - drop, z + d);
  }
  g.rod(x - w / 2, y - drop + 0.02, z + d, x + w / 2, y - drop + 0.02, z + d, 0.03, { c: '#fff', r: 0.4 }, 5);
  for (const s of [-1, 1]) g.rod(x + s * (w / 2 - 0.05), y - drop, z + d - 0.03, x + s * (w / 2 - 0.05), y - drop - 0.35, z, 0.025, { c: IRON, r: 0.4 }, 5);
}
/** Pitched roof over a w × d plan at height y. `front`: the gable faces the camera. */
export function gable(g: Geo, y: number, w: number, d: number, rise: number, p: { roof: string; roofTop: string; trim: string; wall: string; wallTop: string }, front: boolean, over = 0.35, wallL: number = T.planks): void {
  const W = front ? w : d, D = front ? d : w;
  g.in(0, y, 0, () => {
    const L = Math.hypot(W / 2, rise), a = Math.atan2(rise, W / 2), len = L + over;
    for (const s of [-1, 1]) {
      const mx = s * (W / 4 + (over * Math.cos(a)) / 2), my = rise / 2 - (over * Math.sin(a)) / 2;
      g.boxc(mx, my + 0.1, 0, len, 0.16, D + over * 2, { c: p.roof, t: p.roofTop, L: T.shingle, u: 0.42, r: 0.75, q: s < 0 ? 1 : -1 }, 0.06, 0, -s * a);
      for (const e of [-1, 1]) g.boxc(mx, my + 0.02, e * (D / 2 + over - 0.02), len, 0.24, 0.1, { c: p.trim }, 0.04, 0, -s * a);
      g.boxc(s * (W / 2 + over * Math.cos(a)), -over * Math.sin(a) + 0.02, 0, 0.12, 0.14, D + over * 2, { c: p.trim }, 0.04);
    }
    g.lathe(0, rise + 0.14, -D / 2 - over, [[0.001, 0], [0.13, 0], [0.13, D + over * 2], [0.001, D + over * 2]], { c: p.roofTop, r: 0.6 }, 8, Math.PI / 2);
    for (const e of front ? [1] : [1, -1]) g.slab([[-W / 2, -0.02], [W / 2, -0.02], [0, rise]], 0.12, { c: p.wallTop, L: wallL, u: 0.46 }, 0.02, 0, 0, e * (D / 2 - 0.06), e < 0 ? Math.PI : 0);
  }, front ? 0 : Math.PI / 2);
}
/** Two pointed ears on a roof or cabin, `s` wide in total. */
export function ears(g: Geo, x: number, y: number, z: number, s: number, c: string, inner = '#ffb7a8', h = s * 0.36, d = s * 0.16): void {
  for (const k of [-1, 1]) {
    const o: P2[] = [[-s * 0.17, 0], [s * 0.17, 0], [s * 0.1, h * 0.55], [k * s * 0.05, h], [-s * 0.1, h * 0.55]];
    g.slab(o, d, { c, t: c }, d * 0.4, x + k * s * 0.31, y, z, 0, -k * 0.12, 0, true);
    g.slab(o.map(q => [q[0] * 0.55, q[1] * 0.62 + h * 0.06] as P2), 0.04, { c: inner }, 0.015, x + k * s * 0.31, y, z + d / 2 + 0.01, 0, -k * 0.12);
  }
}
/** Painted cat face: eyes, nose, whiskers, on a plane facing +z. */
export function catFace(g: Geo, x: number, y: number, z: number, s: number, o: { lit?: number; ink?: string; closed?: boolean } = {}): void {
  const ink = o.ink ?? '#3a2a35', e = o.lit ?? 0;
  for (const k of [-1, 1]) {
    if (o.closed) g.tube(Array.from({ length: 6 }, (_, i) => [x + k * s * 0.24 + Math.cos((i / 5) * Math.PI) * s * 0.1, y - Math.sin((i / 5) * Math.PI) * -s * 0.08, z + 0.01] as V3), s * 0.022, { c: ink }, 4);
    else { g.ball(x + k * s * 0.24, y, z, s * 0.105, s * 0.14, s * 0.035, { c: e ? '#ffe08a' : ink, e, r: 0.15 }, 10); if (!e) g.ball(x + k * s * 0.24 + s * 0.03, y + s * 0.05, z + s * 0.03, s * 0.035, s * 0.04, s * 0.015, { c: '#fff', e: 0.6 }, 6); }
    for (const q of [-0.05, 0.05]) g.rod(x + k * s * 0.34, y - s * 0.15 + q * s, z + 0.01, x + k * s * 0.56, y - s * 0.15 + q * s * 2.2, z + 0.01, s * 0.012, { c: ink }, 4);
    g.tube([[x, y - s * 0.15, z + 0.015], [x + k * s * 0.03, y - s * 0.21, z + 0.015], [x + k * s * 0.09, y - s * 0.2, z + 0.015]], s * 0.014, { c: ink }, 4);
  }
  g.ball(x, y - s * 0.13, z, s * 0.045, s * 0.032, s * 0.03, { c: '#ff8f8a', r: 0.3 }, 7);
}
/** Framed board with one cell of a sign layer. rect = uv in the layer. */
export function board(g: Geo, x: number, y: number, z: number, w: number, h: number, L: number, uv: [number, number, number, number], frame = WOOD, ry = 0, e = 0.25): void {
  g.in(x, y, z, () => { g.boxc(0, 0, 0, w + 0.14, h + 0.14, 0.1, { c: frame, L: T.planks }, 0.04); g.face(0, 0, 0.06, w, h, { c: '#ffffff', L, e, r: 0.5 }, uv); }, ry);
}
export const SIGNS: Record<string, [number, number, [number, number, number, number]]> = { // layer, aspect, uv rect (4 rows per layer)
  market: [T.signA, 4, [0, 0.75, 1, 1]], chips: [T.signA, 4, [0, 0.5, 1, 0.75]], bait: [T.signA, 4, [0, 0.25, 1, 0.5]], sushi: [T.signA, 4, [0, 0, 1, 0.25]],
  rope: [T.signB, 4, [0, 0.75, 1, 1]], inn: [T.signB, 4, [0, 0.5, 1, 0.75]], net: [T.signB, 4, [0, 0.25, 1, 0.5]], port: [T.signB, 4, [0, 0, 1, 0.25]],
};
export function sign(g: Geo, k: string, x: number, y: number, z: number, w: number, ry = 0, frame = WOOD): void { const [L, a, uv] = SIGNS[k]; board(g, x, y, z, w, w / a, L, uv, frame, ry); }

export interface HouseOpts { w: number; h: number; d: number; pal: HousePal; front?: boolean; rise?: number; awn?: boolean; sign?: string; tile?: number; shop?: boolean; ears?: boolean; chimney?: boolean; balcony?: boolean; stilts?: number }
export function house(g: Geo, x: number, y: number, z: number, o: HouseOpts, gl?: Glow): void {
  const { w, h, d, pal: p } = o, rise = o.rise ?? w * 0.42, zf = d / 2, tile = o.tile ?? T.planks, F = 2.5;
  g.in(x, y, z, () => {
    if (o.stilts) for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) piling(g, sx * (w / 2 - 0.3), sz * (d / 2 - 0.3), 0, o.stilts, 0.17);
    g.box(0, 0, 0, w + 0.16, 0.42, d + 0.16, { c: '#8d8078', t: '#b3a698', L: T.brick, u: 0.4, ao: 0.4 }, 0.06);
    g.box(0, 0.3, 0, w, h - 0.3, d, { c: p.wall, t: p.wallTop, L: tile, u: tile === T.brick ? 0.4 : 0.46, ao: 0.35, r: 0.8 }, 0.07);
    for (const s of [-1, 1]) g.box(s * (w / 2 - 0.04), 0.35, zf - 0.04, 0.22, h - 0.35, 0.22, { c: p.trim, ao: 0.25 }, 0.05);
    const up = o.sign ? 3.95 : F + 0.75, floors = h - 0.35 < up + 1 ? 1 : 2 + Math.floor((h - 0.35 - up - 1) / F), base = (f: number) => up + (f - 1) * F;
    for (let f = 1; f < floors; f++) g.boxc(0, base(f) - 0.4, zf, w + 0.12, 0.16, 0.16, { c: p.trim }, 0.05);
    g.boxc(0, h - 0.06, zf + 0.02, w + 0.2, 0.2, 0.2, { c: p.trim }, 0.06);
    gable(g, h, w, d, rise, p, !!o.front, 0.38, tile);
    // ground floor
    const n = Math.max(1, Math.round(w / 1.9)), step = w / n;
    if (o.shop) {
      g.box(0, 0.42, zf, w * 0.82, 1.65, 0.14, { c: WOOD, L: T.planks, ao: 0.3 }, 0.05);
      g.face(0, 1.35, zf + 0.09, w * 0.76, 1.25, { c: '#c96b35', t: '#ffc977', e: 0.8, r: 0.15 });
      for (let i = 0; i <= 3; i++) g.box((i / 3 - 0.5) * w * 0.76, 0.7, zf + 0.06, 0.07, 1.3, 0.1, { c: p.trim }, 0.02);
      g.box(0, 0.42, zf + 0.35, w * 0.84, 0.34, 0.6, { c: p.shut, t: p.shut, L: T.planks }, 0.06);
      for (let i = 0; i < (g.fine ? 7 : 4); i++) fish(g, (i / (g.fine ? 6 : 3) - 0.5) * w * 0.7, 0.84, zf + 0.42, 0.5, g.pick(['#8fd0d8', '#ffa27a', '#c6d6e6']), g.r(-0.3, 0.3), 1.2);
    } else {
      const dx = (g.rand() < 0.5 ? -1 : 1) * (w / 2 - 0.95);
      door(g, dx, 0.32, zf, p);
      for (let i = 0; i < n; i++) { const X = -w / 2 + step * (i + 0.5); if (Math.abs(X - dx) > 1.05) windowAt(g, X, 1.05, zf, 0.78, 1.0, p, { shut: step > 1.75, box: g.rand() < 0.5, lit: g.r(0.3, 1.2) }); }
    }
    if (o.awn) awning(g, 0, 2.75, zf, w * 0.96, 1.15, p.awn);
    for (let f = 1; f < floors; f++) for (let i = 0; i < n; i++) { const X = -w / 2 + step * (i + 0.5); windowAt(g, X, base(f), zf, 0.76, 1.0, p, { shut: step > 1.7, box: !o.balcony && !o.sign && g.rand() < 0.5, lit: g.rand() < 0.3 ? 0.1 : g.r(0.5, 1.3) }); }
    if (o.balcony && floors > 1) balcony(g, 0, base(1) - 0.35, zf, w * 0.8, 0.9, p.trim);
    if (o.front && rise > 1.3) { // round gable window
      g.cyl(0, h + rise * 0.36, zf - 0.02, 0.42, 0.42, 0.1, { c: p.trim }, 14, 0.03, Math.PI / 2); g.lathe(0, h + rise * 0.36, zf + 0.09, [[0.3, 0], [0.0001, 0.02]], { c: '#ffc977', e: 0.9, r: 0.15 }, 14, Math.PI / 2);
      g.boxc(0, h + rise * 0.36, zf + 0.1, 0.6, 0.05, 0.05, { c: p.trim }, 0.01); g.boxc(0, h + rise * 0.36, zf + 0.1, 0.05, 0.6, 0.05, { c: p.trim }, 0.01);
    }
    if (!o.front) { const k = o.ears ? 1 : w > 5 ? 1 : 0; for (let i = 0; i < k; i++) dormer(g, (i - (k - 1) / 2) * 2.4, h + rise * 0.12, d * 0.27, p, !!o.ears); }
    else if (o.ears) ears(g, 0, h + rise - 0.25, zf + 0.1, w * 0.36, p.roofTop);
    if (o.chimney) { const cx = w * 0.27; g.box(cx, h + rise * 0.3, -d * 0.12, 0.62, rise * 0.75 + 0.9, 0.62, { c: '#a8604e', t: '#c98068', L: T.brick, u: 0.7 }, 0.05); g.box(cx, h + rise * 1.05 + 0.86, -d * 0.12, 0.78, 0.16, 0.78, { c: p.trim }, 0.05); g.cyl(cx, h + rise * 1.05 + 1.0, -d * 0.12, 0.17, 0.14, 0.34, { c: '#c4553f' }, 8); }
    if (o.sign) sign(g, o.sign, 0, o.awn ? 3.12 : 2.85, zf + 0.12, Math.min(w * 0.74, 3.8));
    // lantern by the wall
    const lx = w / 2 - 0.1; g.rod(lx, 2.35, zf, lx, 2.45, zf + 0.45, 0.03, { c: IRON, r: 0.4 }, 5); lantern(g, lx, 2.05, zf + 0.45, 0.8); gl?.halo(x + lx, y + 2.1, z + zf + 0.5, 1.1, '#ffb050', 0.35);
  });
}
export function lantern(g: Geo, x: number, y: number, z: number, s = 1): void {
  g.cyl(x, y - 0.13 * s, z, 0.1 * s, 0.13 * s, 0.05 * s, { c: IRON, r: 0.4 }, 8); g.cyl(x, y - 0.08 * s, z, 0.09 * s, 0.12 * s, 0.24 * s, { c: LIT, e: 2.4 }, 8, 0.01); g.cyl(x, y + 0.16 * s, z, 0.17 * s, 0.03 * s, 0.13 * s, { c: IRON, r: 0.4 }, 8, 0.02);
}
function door(g: Geo, x: number, y: number, z: number, p: HousePal): void {
  g.box(x, y, z, 1.12, 2.02, 0.16, { c: p.trim, ao: 0.2 }, 0.05); g.box(x, y, z + 0.07, 0.88, 1.86, 0.1, { c: p.shut, L: T.planks, u: 0.6 }, 0.03, 0, 0, 0);
  g.lathe(x, y + 1.4, z + 0.13, [[0.2, 0], [0.0001, 0.015]], { c: '#ffd48c', e: 0.9 }, 12, Math.PI / 2); g.torus(x, y + 1.4, z + 0.13, 0.2, 0.035, { c: p.trim }, 12, 5);
  g.ball(x + 0.3, y + 0.9, z + 0.16, 0.05, 0.05, 0.05, { c: '#ffd98a', r: 0.25 }, 6); g.box(x, y - 0.18, z + 0.32, 1.3, 0.2, 0.6, { c: '#a59888', L: T.concrete }, 0.05);
  // cat flap
  g.box(x, y + 0.1, z + 0.1, 0.36, 0.4, 0.06, { c: p.trim }, 0.05);
}
function dormer(g: Geo, x: number, y: number, z: number, p: HousePal, cat: boolean): void {
  g.in(x, y, z, () => {
    g.box(0, -0.2, 0, 1.3, 1.35, 1.2, { c: p.wallTop, L: T.planks, u: 0.4 }, 0.05); windowAt(g, 0, 0.2, 0.61, 0.66, 0.62, p, { lit: 1 });
    if (cat) { ears(g, 0, 1.1, 0.35, 1.5, p.roofTop); g.boxc(0, 1.18, 0.05, 1.56, 0.16, 1.5, { c: p.roofTop, L: T.shingle }, 0.06); }
    else gable(g, 1.15, 1.3, 1.2, 0.55, p, true, 0.16);
  });
}
function balcony(g: Geo, x: number, y: number, z: number, w: number, d: number, c: string): void {
  g.box(x, y, z + d / 2, w, 0.12, d, { c: WOODL, L: T.planks }, 0.03); g.boxc(x, y + 0.85, z + d, w + 0.06, 0.08, 0.1, { c }, 0.03);
  const n = Math.round(w / (g.fine ? 0.28 : 0.6)); for (let i = 0; i <= n; i++) g.box(x + (i / n - 0.5) * w, y + 0.1, z + d, 0.055, 0.74, 0.055, { c }, 0.015);
  for (const s of [-1, 1]) g.boxc(x + s * w * 0.4, y - 0.28, z + d * 0.35, 0.1, 0.1, d * 1.05, { c: WOOD }, 0.03, 0, 0, -0.75);
}

// ───────────── quay ─────────────
/** Mooring post from y down by `len`, with an iron band and a wet, weedy foot. */
export function piling(g: Geo, x: number, z: number, y: number, len: number, r = 0.2, cap = true): void {
  const wy = Math.max(-len, WATER_Y - y - 20);
  g.cyl(x, y + wy, z, r * 1.06, r, -wy, { c: '#5d4438', t: '#a27a58', L: T.planks, u: 0.8, ao: 0.3 }, 8, 0.03);
  if (cap) g.cyl(x, y - 0.05, z, r * 1.12, r * 0.92, 0.12, { c: '#d9c2a0' }, 8, 0.05);
  if (g.fine) g.cyl(x, y - 0.75, z, r * 1.12, r * 1.12, 0.16, { c: IRON, r: 0.5 }, 8, 0.03);
}
export function crate(g: Geo, x: number, y: number, z: number, s: number, ry = 0, c = WOODL): void {
  g.in(x, y, z, () => {
    g.box(0, 0.02, 0, s * 0.94, s * 0.94, s * 0.94, { c: '#8d6244', t: c, L: T.planks, u: 0.9, ao: 0.3 }, 0.04);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * s * 0.45, 0, sz * s * 0.45, s * 0.13, s, s * 0.13, { c }, 0.03);
    for (const yy of [0.07, 0.93]) for (const k of [-1, 1]) { g.boxc(0, yy * s, k * s * 0.46, s, s * 0.12, s * 0.1, { c }, 0.03); g.boxc(k * s * 0.46, yy * s, 0, s * 0.1, s * 0.12, s, { c }, 0.03); }
    g.boxc(0, s * 0.5, s * 0.475, s * 0.1, s * 1.02, s * 0.05, { c }, 0.02, 0, 0.75);
  }, ry);
}
export function fish(g: Geo, x: number, y: number, z: number, l: number, c: string, rz = 0, rx = 0, w = 0): void {
  g.in(x, y, z, () => { g.slab(fishShape(l), l * 0.16, { c, t: c, r: 0.25, w }, l * 0.07, 0, 0, 0, 0, 0, 0, false); g.ball(-l * 0.33, l * 0.05, l * 0.08, l * 0.035, l * 0.035, l * 0.02, { c: '#2a2430' }, 5, 3); }, 0, 1, -rx, rz);
}
export function fishCrate(g: Geo, x: number, y: number, z: number, w: number, d: number, ry = 0, col = '#7fb7c4'): void {
  g.in(x, y, z, () => {
    const h = 0.42; g.box(0, 0, 0, w - 0.06, h * 0.6, d - 0.06, { c: '#dff2f5', r: 0.3 }, 0.05);
    for (const k of [-1, 1]) { g.box(0, 0, k * (d / 2), w, h, 0.06, { c: col, L: T.planks }, 0.02); g.box(k * (w / 2), 0, 0, 0.06, h, d, { c: col, L: T.planks }, 0.02); }
    const n = g.fine ? 6 : 3; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n - 0.5; fish(g, k * w * 0.8, h * 0.78 + g.r(0, 0.05), g.r(-0.12, 0.12) * d, 0.62, g.pick(['#ff9a78', '#8ccfd8', '#c9dbe8', '#ffc574']), g.r(0.9, 2.1), g.r(0.5, 0.9)); }
    for (let i = 0; i < (g.fine ? 7 : 0); i++) g.ball(g.r(-0.4, 0.4) * w, h * 0.62, g.r(-0.4, 0.4) * d, 0.09, 0.07, 0.08, { c: '#f4fcff', r: 0.15 }, 5, 3);
  }, ry);
}
export function barrel(g: Geo, x: number, y: number, z: number, s = 1, c = '#a8734c'): void {
  g.lathe(x, y, z, [[0, 0], [0.3 * s, 0], [0.33 * s, 0.05 * s], [0.4 * s, 0.32 * s], [0.42 * s, 0.5 * s], [0.4 * s, 0.68 * s], [0.33 * s, 0.95 * s], [0.3 * s, 1 * s], [0.27 * s, 0.95 * s], [0, 0.94 * s]], { c: '#7b4f38', t: c, L: T.planks, u: 1, ao: 0.25 }, 12);
  for (const [h, r] of [[0.16, 0.375], [0.8, 0.375]]) g.lathe(x, y + h * s, z, [[r * s, 0], [r * s * 1.03, 0.01], [r * s * 1.03, 0.07 * s], [r * s, 0.08 * s]], { c: IRON, r: 0.4 }, 12);
}
export function bollard(g: Geo, x: number, y: number, z: number, s = 1): void {
  g.lathe(x, y, z, [[0, 0], [0.34 * s, 0], [0.34 * s, 0.08 * s], [0.2 * s, 0.16 * s], [0.17 * s, 0.5 * s], [0.3 * s, 0.6 * s], [0.32 * s, 0.7 * s], [0.2 * s, 0.8 * s], [0, 0.83 * s]], { c: '#3b4f5e', t: '#5f7c8c', r: 0.35 }, 12);
  g.torus(x, y + 0.28 * s, z, 0.21 * s, 0.05 * s, { c: ROPE }, 12, 5, Math.PI / 2); g.torus(x, y + 0.37 * s, z, 0.2 * s, 0.05 * s, { c: ROPE }, 12, 5, Math.PI / 2 + 0.1);
}
export function buoy(g: Geo, x: number, y: number, z: number, s = 1, c = '#ef5f4c', rz = 0): void {
  g.in(x, y, z, () => { g.lathe(0, 0, 0, [[0, 0], [0.2, 0.04], [0.32, 0.2], [0.34, 0.34]], { c }, 12); g.lathe(0, 0, 0, [[0.34, 0.34], [0.32, 0.5], [0.26, 0.62]], { c: '#fff4e2' }, 12); g.lathe(0, 0, 0, [[0.26, 0.62], [0.13, 0.78], [0.08, 0.82], [0.08, 0.95], [0, 0.97]], { c }, 12); g.torus(0, 1.0, 0, 0.07, 0.02, { c: IRON }, 8, 4); }, 0, s, 0, rz);
}
export function lifering(g: Geo, x: number, y: number, z: number, s = 1, ry = 0): void { g.in(x, y, z, () => { for (let i = 0; i < 4; i++) { g.torus(0, 0, 0, 0.36, 0.1, { c: i % 2 ? '#fff4e6' : '#ee5a48' }, 5, 7, 0, 0, (i * Math.PI) / 2 + 0.4, Math.PI / 2); } }, ry, s); }
export function tyre(g: Geo, x: number, y: number, z: number, r = 0.42, ry = 0): void { g.torus(x, y, z, r, r * 0.36, { c: '#2c3038', t: '#454b55', r: 0.75 }, 12, 6, 0, ry); }
export function coil(g: Geo, x: number, y: number, z: number, s = 1): void { for (let i = 0; i < 3; i++) g.torus(x, y + 0.06 * s + i * 0.1 * s, z, (0.4 - i * 0.03) * s, 0.06 * s, { c: ROPE, t: '#f0d8a8' }, 14, 5, Math.PI / 2); }
export function boneFish(g: Geo, x: number, y: number, z: number, l: number, sway = 0.06): void {
  const c = '#fff2dc', w: [number, number] = [sway * 1.4, sway];
  g.in(x, y, z, () => { // hangs head down
    g.tube([[0, 0, 0], [0.01, -l * 0.35, 0], [0, -l * 0.7, 0]], l * 0.022, { c, w }, 4);
    for (let i = 0; i < 4; i++) { const a = l * (0.12 + i * 0.045), Y = -l * (0.2 + i * 0.12); g.tube([[-a, Y + a * 0.35, 0], [0, Y, 0], [a, Y + a * 0.35, 0]], l * 0.018, { c, w }, 4); }
    g.slab([[0, -l * 0.02], [l * 0.13, l * 0.12], [0, l * 0.06], [-l * 0.13, l * 0.12]], 0.03, { c, w }, 0.01);
    g.slab([[-l * 0.13, -l * 0.7], [0, -l], [l * 0.13, -l * 0.7], [0, -l * 0.63]], 0.05, { c, w }, 0.02); g.ball(-l * 0.04, -l * 0.78, 0.03, l * 0.025, l * 0.025, 0.012, { c: '#3a2a35', w }, 5, 3);
  });
}
/** Rack of drying fish bones (and the odd fish). */
export function dryingRack(g: Geo, x: number, y: number, z: number, w: number, h = 2.3): void {
  for (const s of [-1, 1]) { g.rod(x + s * w / 2, y, z - 0.35, x + s * w / 2, y + h, z, 0.06, { c: WOOD, t: WOODL }, 6); g.rod(x + s * w / 2, y, z + 0.35, x + s * w / 2, y + h + 0.05, z, 0.06, { c: WOOD, t: WOODL }, 6); }
  const a: V3 = [x - w / 2, y + h - 0.04, z], b: V3 = [x + w / 2, y + h - 0.04, z]; g.rope(a, b, 0.1, 0.025, { c: ROPE }, 6);
  const n = Math.round(w / 0.55), pts = catenary(a, b, 0.1, n);
  for (let i = 1; i < n; i++) { const p = pts[i]; if (g.rand() < 0.72) boneFish(g, p[0], p[1] - 0.05, p[2], g.r(0.75, 1.05)); else fish(g, p[0], p[1] - 0.45, p[2], 0.8, g.pick(['#ff9a78', '#8ccfd8']), Math.PI / 2, 0, 0.05); }
}
/** Fishing net draped over a rail between two posts. */
export function netRack(g: Geo, x: number, y: number, z: number, w: number, h = 1.7): void {
  for (const s of [-1, 1]) g.cyl(x + s * w / 2, y, z, 0.09, 0.07, h + 0.12, { c: WOOD, t: WOODL, L: T.planks }, 7);
  g.rod(x - w / 2, y + h, z, x + w / 2, y + h, z, 0.05, { c: WOODL }, 6);
  g.sheet((u, v) => [x + (u - 0.5) * w * 0.94, y + h - v * h * (0.72 + 0.16 * Math.sin(u * 9)), z + 0.08 + Math.sin(u * 14) * 0.09 * v + v * 0.32], g.fine ? 14 : 7, 4, { c: '#4f9a96', t: '#7cc0b4', L: T.net, w: [0.05, 0] }, w * 0.9, h * 0.9, true);
  for (let i = 0; i < 5; i++) g.ball(x + (i / 4 - 0.5) * w * 0.86, y + h * 0.3 + Math.sin(i * 3) * 0.12, z + 0.4, 0.1, 0.1, 0.1, { c: i % 2 ? '#fff4e2' : '#ef6a55' }, 7);
}
export function lampPost(g: Geo, x: number, y: number, z: number, h = 3.6, gl?: Glow): void {
  g.lathe(x, y, z, [[0, 0], [0.24, 0], [0.24, 0.1], [0.13, 0.22], [0.12, 0.6], [0.07, 0.7], [0.055, h - 0.1], [0.05, h]], { c: '#2f5560', t: '#4c7c86', r: 0.4 }, 10);
  g.tube([[x, y + h - 0.35, z], [x + 0.1, y + h + 0.12, z], [x + 0.36, y + h + 0.2, z], [x + 0.52, y + h, z]], 0.035, { c: '#3c6670', r: 0.4 }, 5);
  lantern(g, x + 0.52, y + h - 0.24, z, 1.3); gl?.halo(x + 0.52, y + h - 0.2, z + 0.1, 1.5, '#ffb050', 0.45); ears(g, x, y + h - 0.02, z, 0.3, '#3c6670', '#ffc46a');
}
/** Rope with bulbs. */
export function stringLights(g: Geo, a: V3, b: V3, sag: number, gl?: Glow, n = 9): void {
  g.rope(a, b, sag, 0.018, { c: '#4a3a40' }, 10); const p = catenary(a, b, sag, n), C = ['#ffb84a', '#ff7a5c', '#ffe08a', '#6fe0d0'];
  for (let i = 1; i < n; i++) { const q = p[i], c = C[i % 4]; g.cyl(q[0], q[1] - 0.09, q[2], 0.035, 0.03, 0.08, { c: DARK }, 5, 0.005); g.ball(q[0], q[1] - 0.17, q[2], 0.085, 0.1, 0.085, { c, e: 2.6 }, 7, 5); gl?.halo(q[0], q[1] - 0.17, q[2] + 0.1, 0.55, c, 0.4); }
}
/** Bunting of small flags. */
export function bunting(g: Geo, a: V3, b: V3, sag: number, n = 12): void {
  g.rope(a, b, sag, 0.015, { c: '#fff0dc' }, 10); const p = catenary(a, b, sag, n), C = ['#ef6a55', '#fff0d8', '#39a0a0', '#f5b84e'];
  for (let i = 0; i < n; i++) { const q = p[i], r = p[i + 1], mx = (q[0] + r[0]) / 2, my = (q[1] + r[1]) / 2; g.slab([[-0.17, 0], [0, -0.42], [0.17, 0]], 0.02, { c: C[i % 4], r: 0.85, w: [0.07, 0] }, 0.005, mx, my, (q[2] + r[2]) / 2, 0, Math.atan2(r[1] - q[1], r[0] - q[0]), 0, true); }
}

// ───────────── life ─────────────
const BIRDS: [string, string, string][] = [['#ffd35c', '#ffe89a', '#ff9a3c'], ['#f6f1ea', '#ffffff', '#ff9a4c'], ['#5fb6c4', '#a9e0de', '#ffb04c'], ['#f08a78', '#ffc4b0', '#ffc24c'], ['#7f8fc0', '#b8c4e6', '#ffb04c']];
/** Round little bird, about 0.7 tall; hops when `hop` > 0. */
export function chick(g: Geo, x: number, y: number, z: number, s = 1, hop = 0.18, prop = 0): void {
  const [c, belly, beak] = g.pick(BIRDS), b = 0.02 + g.rand() * 0.97, w = -hop, S = (o: St): St => ({ ...o, w, b });
  g.in(x, y, z, () => {
    g.ball(0, 0.32, 0, 0.3, 0.31, 0.28, S({ c, t: c, ao: 0.25 }), 11); g.ball(0, 0.27, 0.075, 0.235, 0.22, 0.22, S({ c: belly }), 9);
    for (const k of [-1, 1]) { g.ball(k * 0.105, 0.42, 0.25, 0.04, 0.052, 0.025, S({ c: '#2a2230', r: 0.15 }), 6, 4); g.ball(k * 0.29, hop ? 0.42 : 0.3, 0.02, 0.07, 0.17, 0.11, S({ c }), 6, 4, hop ? k * -0.9 : k * -0.25); g.ball(k * 0.1, 0.03, 0.06, 0.07, 0.035, 0.1, S({ c: beak }), 5, 3); }
    g.cyl(0, 0.35, 0.25, 0.05, 0.005, 0.11, S({ c: beak }), 6, 0.005, Math.PI / 2 + 0.1); g.ball(0.02, 0.63, 0, 0.035, 0.09, 0.035, S({ c }), 5, 3, -0.5);
    if (prop === 1) { g.torus(0, 0.24, 0, 0.27, 0.055, S({ c: '#ef6a55' }), 10, 5, Math.PI / 2 - 0.15); }
    if (prop === 2) { g.rod(0.34, 0.4, 0.05, 0.42, 1.05, 0.05, 0.018, S({ c: '#fff0d8' }), 4); g.slab([[0, 0], [0.42, 0.13], [0, 0.26]], 0.02, S({ c: g.pick(['#ef6a55', '#39a0a0', '#f5b84e']) }), 0.005, 0.4, 0.78, 0.05, 0, 0.1, 0, true); }
  }, g.r(-0.4, 0.4), s);
}
export function mouse(g: Geo, x: number, y: number, z: number, s = 1, hop = 0.14): void {
  const c = g.pick(['#b8aab0', '#e6d6c8', '#a88a7a', '#d8c0b0']), b = 0.02 + g.rand() * 0.97, w = -hop, S = (o: St): St => ({ ...o, w, b }), cl = g.pick(['#ef6a55', '#2f8f98', '#f5b84e']);
  g.in(x, y, z, () => {
    g.lathe(0, 0, 0, [[0, 0], [0.2, 0.02], [0.23, 0.14], [0.19, 0.3], [0.12, 0.42]], S({ c: cl, ao: 0.25 }), 9); g.ball(0, 0.52, 0.02, 0.21, 0.19, 0.19, S({ c }), 10); g.ball(0, 0.47, 0.18, 0.09, 0.07, 0.09, S({ c: '#fff0e6' }), 7, 5); g.ball(0, 0.49, 0.27, 0.03, 0.025, 0.02, S({ c: '#ff8a8a' }), 5, 3);
    for (const k of [-1, 1]) { g.cyl(k * 0.19, 0.7, -0.02, 0.14, 0.14, 0.045, S({ c }), 10, 0.015, Math.PI / 2, 0, -k * 0.3); g.cyl(k * 0.19, 0.7, 0.025, 0.09, 0.09, 0.02, S({ c: '#ffb0a8' }), 8, 0.005, Math.PI / 2, 0, -k * 0.3); g.ball(k * 0.085, 0.55, 0.185, 0.032, 0.042, 0.02, S({ c: '#2a2230', r: 0.15 }), 6, 4); g.ball(k * 0.24, 0.42, 0.04, 0.055, 0.12, 0.055, S({ c }), 5, 4, -k * 2.2); }
    g.tube([[0, 0.08, -0.18], [0.16, 0.06, -0.3], [0.32, 0.18, -0.3], [0.38, 0.34, -0.26]], 0.02, S({ c: '#f0a8a0' }), 4);
  }, g.r(-0.4, 0.4), s);
}
export function crowd(g: Geo, x0: number, x1: number, y: number, z: number, n: number): void {
  if (!g.fine) n = Math.ceil(n * 0.6);
  for (let i = 0; i < n; i++) { const x = x0 + ((i + g.r(0.2, 0.8)) / n) * (x1 - x0), Z = z + g.r(-0.5, 0.5), s = g.r(0.95, 1.3); if (g.rand() < 0.62) chick(g, x, y, Z, s, 0.2, Math.floor(g.r(0, 3.4))); else mouse(g, x, y, Z, s); }
}
/** Gull, perched: about 0.6 long, facing +x. */
export function gull(g: Geo, x: number, y: number, z: number, s = 1, ry = 0): void {
  g.in(x, y, z, () => {
    g.ball(0, 0.26, 0, 0.3, 0.16, 0.16, { c: '#ffffff', ao: 0.25 }, 10, 6, 0.18); g.ball(-0.08, 0.3, 0, 0.28, 0.11, 0.175, { c: '#9fb0bd' }, 9, 5, 0.12); g.ball(-0.34, 0.24, 0, 0.12, 0.035, 0.05, { c: '#39414c' }, 6, 4, 0.1);
    g.ball(0.24, 0.45, 0, 0.125, 0.125, 0.115, { c: '#ffffff' }, 9, 6); g.cyl(0.33, 0.43, 0, 0.045, 0.012, 0.16, { c: '#ffb23c' }, 6, 0.005, 0, 0, -Math.PI / 2 - 0.12);
    for (const k of [-1, 1]) { g.ball(0.29, 0.48, k * 0.09, 0.022, 0.026, 0.015, { c: '#2a2230' }, 5, 3); g.rod(0.02, 0, k * 0.06, 0.0, 0.16, k * 0.06, 0.016, { c: '#ff9a3c' }, 4); }
  }, ry, s);
}
/** Gliding gull; wings along z, tips weighted in uv.x for the flap in the shader. */
export function flyingGull(g: Geo): void {
  g.ball(0, 0, 0, 0.42, 0.14, 0.14, { c: '#dfe8ee', t: '#ffffff' }, 9, 6); g.ball(0.36, 0.07, 0, 0.13, 0.12, 0.11, { c: '#ffffff' }, 8, 5); g.cyl(0.46, 0.06, 0, 0.04, 0.01, 0.15, { c: '#ffb23c' }, 5, 0.005, 0, 0, -Math.PI / 2 - 0.1);
  g.slab([[-0.36, -0.1], [-0.66, -0.16], [-0.62, 0], [-0.66, 0.16], [-0.36, 0.1]], 0.04, { c: '#ffffff' }, 0.015, 0, 0.02, 0, 0, 0, -Math.PI / 2, true);
  for (const k of [-1, 1]) g.sheet((u, v) => { const L = 1.25 * u, sw = -0.3 * u * u, ch = 0.3 * (1 - 0.65 * u * u); return [0.12 + sw - v * ch, 0.07, k * (0.08 + L)]; }, 6, 2, { c: '#e8eef2' }, 1, 1, k > 0);
  for (const k of [-1, 1]) g.sheet((u, v) => { const L = 1.25 * (0.84 + u * 0.17), t = 0.84 + u * 0.17, sw = -0.3 * t * t, ch = 0.3 * (1 - 0.65 * t * t); return [0.12 + sw - v * ch, 0.075, k * (0.08 + L)]; }, 1, 1, { c: '#39414c' }, 1, 1, k > 0);
}

// ───────────── boats ─────────────
/** Hull along x (bow at +x), waterline at y = 0. L long, B wide, D freeboard, K draught. */
export function hull(g: Geo, L: number, B: number, D: number, K: number, c: string, keel: string, stripe: string, sheer = 0.5): (u: number) => { y: number; b: number; x: number } {
  const bw = (u: number) => B / 2 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.42) / 0.58), 2.3)), 0.8) * (0.8 + 0.2 * Math.min(1, u / 0.18)), top = (u: number) => D + sheer * D * Math.pow(Math.max(0, (u - 0.35) / 0.65), 2) + 0.12 * D * Math.pow(1 - Math.min(1, u / 0.35), 2);
  const X = (u: number, v: number) => (u - 0.5) * L + (u > 0.5 ? (u - 0.5) * 2 : 0) * (v - 0.6) * L * 0.09;
  const nu = g.fine ? 16 : 9;
  for (const s of [1, -1]) {
    const at = (u: number, v: number): V3 => { const b = bw(u), t = top(u), y = -K + v * (t + K), k = Math.pow(v, 0.42); return [X(u, v), y, s * b * k]; };
    const cut = (u: number) => K / (top(u) + K);
    g.sheet((u, v) => at(u, v * cut(u) * 1.08), nu, 3, { c: keel, t: keel, r: 0.5 }, 1, 1, s > 0);
    g.sheet((u, v) => at(u, cut(u) * 1.08 + v * (0.94 - cut(u) * 1.08)), nu, 3, { c, t: c, L: T.planks, r: 0.45, ao: 0.2 }, L * 0.25, D * 0.4, s > 0);
    g.sheet((u, v) => at(u, 0.86 + v * 0.14).map((q, i) => (i === 2 ? q * 1.015 : q)) as V3, nu, 1, { c: stripe, r: 0.45 }, 1, 1, s > 0);
    g.tube(Array.from({ length: nu + 1 }, (_, i) => { const u = i / nu, p = at(u, 1); return [p[0], p[1] + 0.02, p[2]] as V3; }), 0.055 * Math.sqrt(D + 0.4), { c: '#fff0dc', r: 0.4 }, 6);
  }
  g.sheet((u, v) => [X(u, 1), top(u) * 0.86, (v - 0.5) * 2 * bw(u) * 0.97], nu, 1, { c: '#c79c6e', L: T.planks }, L * 0.3, B * 0.3, false);
  { const t = top(0); g.sheet((u, v) => { const y = -K + v * (t + K); return [-L / 2 - 0.0, y, (0.5 - u) * 2 * bw(0) * Math.pow(v, 0.42)]; }, 4, 2, { c, L: T.planks }, 1, 1, false); }
  return u => ({ y: top(u), b: bw(u), x: X(u, 1) });
}
export function fishingBoat(g: Geo, c = '#ffffff', stripe = '#ef6a55', gl?: Glow): void {
  const at = hull(g, 8.6, 2.9, 1.15, 0.7, c, '#c44a3c', stripe, 0.8), dk = 0.98;
  // face on the bow, both sides
  for (const s of [1, -1]) { const p = at(0.77); g.in(p.x, 0.98, s * (p.b * 0.93), () => { g.ball(0, 0, 0, 0.22, 0.29, 0.06, { c: '#fff', r: 0.2 }, 12); g.ball(0.04, 0, 0.045, 0.13, 0.19, 0.03, { c: '#2a2433', r: 0.1 }, 10); g.ball(0.08, 0.08, 0.075, 0.05, 0.06, 0.012, { c: '#fff', e: 0.5 }, 6); for (const q of [-0.07, 0.03, 0.13]) g.rod(0.42, -0.12 - q, 0.02, 0.86, -0.12 - q * 2.2, -0.06, 0.018, { c: '#3a2a35' }, 4); }, s > 0 ? 0.42 : Math.PI - 0.42, 1, -0.12); }
  g.ball(at(1).x - 0.05, 1.45, 0, 0.17, 0.14, 0.17, { c: '#ff8a80', r: 0.3 }, 8);
  // cabin
  g.box(-1.2, dk, 0, 2.3, 1.75, 1.75, { c: '#fff2dd', t: '#ffffff', L: T.planks, u: 0.4, ao: 0.25 }, 0.1); g.box(-1.1, dk + 1.75, 0, 2.75, 0.16, 2.15, { c: stripe }, 0.07); ears(g, -1.1, dk + 1.88, 0.3, 1.9, stripe);
  for (const s of [1, -1]) for (const x of [-1.8, -0.75]) g.in(0, 0, 0, () => { g.boxc(x, dk + 1.08, 0.88, 0.8, 0.72, 0.08, { c: '#3d6f7c' }, 0.06); g.face(x, dk + 1.08, 0.925, 0.62, 0.54, { c: '#ff9f55', t: '#ffe2a0', e: 0.8, r: 0.1 }); }, s > 0 ? 0 : Math.PI);
  g.boxc(0.0, dk + 1.1, 0, 0.06, 0.7, 1.3, { c: '#ffd48c', e: 0.6, r: 0.1 }, 0.02);
  // mast, boom, rigging, flags
  g.cyl(0.95, dk, 0, 0.11, 0.06, 4.6, { c: WOOD, t: WOODL }, 8); g.rod(0.95, dk + 1.2, 0, 3.0, dk + 2.7, 0, 0.055, { c: WOODL }, 6); g.rod(0.95, dk + 1.2, 0, -2.9, dk + 3.0, 0, 0.055, { c: WOODL }, 6);
  for (const [x, y] of [[4.3, 1.75], [-4.1, 1.3], [3.0, dk + 2.7], [-2.9, dk + 3.0]]) g.rod(0.95, dk + 4.4, 0, x, y, 0, 0.016, { c: '#5a4a48' }, 3);
  g.sheet((u, v) => [0.95 + u * 2.0, dk + 1.25 + u * 1.45 - v * (1.1 - 0.5 * u) - Math.sin(u * Math.PI) * 0.15, Math.sin(u * 12) * 0.1 * v], 10, 3, { c: '#3f8f8c', t: '#7cc0b4', L: T.net, w: [0.07, 0] }, 2, 1.1); g.slab([[0, 0], [0.75, 0.22], [0, 0.44]], 0.03, { c: stripe, w: 0.06 }, 0.01, 0.98, dk + 4.15, 0, 0, 0, 0, true);
  crate(g, 2.2, dk + 0.05, 0.3, 0.6, 0.3); fishCrate(g, 1.9, dk + 0.02, -0.55, 0.8, 0.6); buoy(g, -3.3, 0.95, 0.95, 0.8, '#ef5f4c', 0.2); tyre(g, -2.5, 0.75, 1.42, 0.3); tyre(g, -0.2, 0.72, 1.5, 0.3); tyre(g, -2.5, 0.75, -1.42, 0.3);
  gull(g, -1.7, dk + 1.9, -0.4, 1); lantern(g, 0.95, dk + 3.6, 0.14, 1.2); gl?.halo(0.95, dk + 3.6, 0.3, 1.4, '#ffb050', 0.4);
}
export function tug(g: Geo, c = '#2f8f98', gl?: Glow): void {
  const at = hull(g, 9.4, 4.2, 1.55, 0.9, c, '#a8413a', '#fff0dc', 0.55), dk = 1.36; void at;
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const p = at(0.12 + i * 0.12); tyre(g, p.x, 1.0, s * (p.b * 0.97), 0.36); }
  g.torus(4.75, 1.75, 0, 0.5, 0.22, { c: '#3a3f48' }, 12, 7, 0, Math.PI / 2, 0);
  // big cat-headed wheelhouse
  g.box(0.3, dk, 0, 4.6, 1.5, 2.9, { c: '#ffe9cb', t: '#fff6e6', L: T.planks, u: 0.35, ao: 0.3 }, 0.14); g.boxc(0.3, dk + 1.55, 0, 4.95, 0.16, 3.2, { c: '#ef6a55' }, 0.07);
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) g.in(-1.2 + i * 1.0, dk + 0.85, s * 1.46, () => { g.torus(0, 0, 0, 0.26, 0.06, { c: '#3d6f7c' }, 12, 6); g.lathe(0, 0, 0, [[0.25, 0], [0.0001, 0.03]], { c: '#ffc977', e: 0.9, r: 0.1 }, 12, Math.PI / 2); }, s > 0 ? 0 : Math.PI);
  g.slab(catHead(1.45, 36, 0.5), 2.5, { c: '#ff9a5c', t: '#ffb97a', r: 0.5 }, 0.32, 1.0, dk + 2.85, 0, 0, 0, 0, true);
  for (const s of [1, -1]) g.in(1.0, dk + 2.8, s * 1.26, () => { catFace(g, 0, 0.12, 0, 2.3); for (const k of [-1, 1]) g.ball(k * 0.2, -0.32, -0.02, 0.28, 0.2, 0.07, { c: '#fff2e0' }, 9); for (const k of [-0.32, 0, 0.32]) g.slab([[-0.08, 0], [0.08, 0], [0.03, -0.42], [-0.03, -0.42]], 0.04, { c: '#d96a38' }, 0.01, k, 1.22 - Math.abs(k) * 0.3, 0); }, s > 0 ? 0 : Math.PI);
  // funnel
  g.lathe(-2.4, dk + 1.4, 0, [[0.62, 0], [0.58, 2.4]], { c: '#ef6a55', r: 0.45 }, 16); g.lathe(-2.4, dk + 2.5, 0, [[0.605, 0], [0.63, 0.04], [0.62, 0.56], [0.595, 0.6]], { c: '#fff4e2' }, 16); g.lathe(-2.4, dk + 3.7, 0, [[0.6, 0], [0.67, 0.06], [0.67, 0.3], [0.5, 0.32], [0.48, 0.05]], { c: '#39414c' }, 16);
  g.rod(-0.8, dk + 1.6, 0.8, -0.8, dk + 3.9, 0.8, 0.05, { c: '#fff' }, 5); g.slab([[0, 0], [-0.8, 0.22], [0, 0.44]], 0.03, { c: '#ffd35c', w: 0.06 }, 0.01, -0.82, dk + 3.4, 0.8, 0, 0, 0, true);
  lifering(g, -0.2, dk + 0.8, 1.48, 0.9); coil(g, -3.8, dk - 0.05, 0.4, 1.1); bollard(g, 3.5, dk, 0.5, 0.8); lantern(g, 2.4, dk + 1.9, 1.35, 1.2); gl?.halo(2.4, dk + 1.9, 1.5, 1.6, '#ffb050', 0.4);
}
export function rowboat(g: Geo, c = '#f2b04c'): void {
  hull(g, 4, 1.5, 0.55, 0.3, c, '#8a4a3a', '#fff0dc', 0.6); for (const x of [-0.8, 0.5]) g.boxc(x, 0.46, 0, 0.35, 0.07, 1.25, { c: WOODL, L: T.planks }, 0.02); g.rod(-0.4, 0.55, 0.7, 1.4, 0.2, 1.7, 0.04, { c: WOODL }, 5); chick(g, -0.8, 0.5, 0, 1, 0.08, 1);
}
/** Ocean steamer, 46 long. */
export function steamer(g: Geo): void {
  const at = hull(g, 46, 8, 4.4, 1.6, '#2f5f74', '#b84a3e', '#fff0dc', 0.42); const dk = 4.0;
  const tiers: [number, number, number, number][] = [[-3, 30, 6.4, 0], [-3.5, 24, 5.6, 2.3], [-3, 17, 4.8, 4.5]];
  for (const [x, w, d, y] of tiers) {
    g.box(x, dk + y, 0, w, 2.2, d, { c: '#ffe6cc', t: '#fff8ee', L: T.planks, u: 0.18, ao: 0.25 }, 0.2); g.boxc(x, dk + y + 2.25, 0, w + 1.2, 0.2, d + 1.2, { c: '#fff4e2' }, 0.08);
    const n = Math.round(w / 1.5); for (let i = 0; i < n; i++) g.boxc(x + ((i + 0.5) / n - 0.5) * w * 0.96, dk + y + 1.15, d / 2, 0.7, 0.75, 0.08, { c: '#ffb865', e: g.rand() < 0.75 ? 1.2 : 0.1, r: 0.15 }, 0.03);
    const m = Math.round(w / 1.2); for (let i = 0; i <= m; i++) g.box(x + (i / m - 0.5) * (w + 1), dk + y + 2.3, d / 2 + 0.5, 0.07, 0.6, 0.07, { c: '#fff' }, 0.01); g.boxc(x, dk + y + 2.95, d / 2 + 0.5, w + 1, 0.08, 0.08, { c: '#c98b62' }, 0.02);
  }
  for (let i = 0; i < 3; i++) { const x = -9.5 + i * 6; g.in(x, dk + 6.7, 0, () => { g.lathe(0, 0, 0, [[1.3, 0], [1.2, 5.4]], { c: '#e8584c', r: 0.5 }, 18); g.lathe(0, 3.9, 0, [[1.26, 0], [1.34, 0.08], [1.33, 0.5], [1.24, 0.56]], { c: '#fff4e2' }, 18); g.lathe(0, 4.9, 0, [[1.22, 0], [1.4, 0.1], [1.4, 0.7], [1.0, 0.72], [0.95, 0.2]], { c: '#39414c' }, 18); g.slab(catHead(0.72, 24), 0.12, { c: '#fff4e2' }, 0.04, 0, 2.2, 1.3); }, 0, 1, 0, 0.09); }
  for (const x of [15, -19]) { g.cyl(x, dk + 0.4, 0, 0.2, 0.09, 13, { c: '#c98b62' }, 7); g.rod(x, dk + 3, 0, x + (x > 0 ? -5 : 5), dk + 8, 0, 0.09, { c: '#e0a878' }, 5); }
  for (const [a, b] of [[15, 22.5], [15, -3], [-19, -23]]) g.rod(a, dk + 13, 0, b, b === -3 ? dk + 9 : 5.2, 0, 0.04, { c: '#5a4a48' }, 3);
  const n = 20; for (let i = 0; i < n; i++) { const u = 0.08 + (i / n) * 0.8, p = at(u); g.in(p.x, 2.2, p.b * 0.9, () => { g.torus(0, 0, 0, 0.3, 0.07, { c: '#fff0dc' }, 10, 5); g.lathe(0, 0, 0, [[0.28, 0], [0.0001, 0.03]], { c: '#ffc06a', e: 1.2 }, 10, Math.PI / 2); }); }
  g.in(at(0.88).x, 3.6, at(0.88).b * 0.86, () => catFace(g, 0, 0, 0, 2.4), 0.5);
  for (let i = 0; i < 4; i++) g.in(-14 + i * 6.5, dk + 2.4, 3.9, () => { hull(g, 3.2, 1.2, 0.55, 0.35, '#f5b84e', '#e08a3c', '#fff'); });
}

// ───────────── port ─────────────
export const BOXC = ['#e8705a', '#2f9298', '#f3e2c2', '#e59a4a', '#4f7fa0', '#d95a5a', '#5aa89a'];
export function container(g: Geo, x: number, y: number, z: number, c: string, len = 6, ry = 0, logo = false): void {
  g.in(x, y, z, () => {
    g.box(0, 0.05, 0, len - 0.1, 2.3, 2.2, { c, t: c, L: T.corr, u: 0.36, ao: 0.25, r: 0.55 }, 0.05);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * (len / 2 - 0.08), 0, sz * 1.06, 0.2, 2.42, 0.2, { c }, 0);
    for (const yy of [0.08, 2.32]) for (const s of [-1, 1]) { g.boxc(0, yy, s * 1.09, len, 0.18, 0.12, { c }, 0); }
    if (logo && g.fine) { g.slab(fishShape(1.6), 0.04, { c: '#fff6e6' }, 0.01, 0, 1.2, 1.15); }
  }, ry);
}
/** Quay gantry crane, 26 tall, arm toward the camera (+z) and back; a cat looks out of the cab. */
export function crane(g: Geo, c = '#ef6a55', H = 20): void {
  const m: St = { c, t: c, L: T.metal, u: 0.25, r: 0.5 }, w = 5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { g.boxc(sx * w * 0.5, H * 0.4, sz * 2.6, 0.6, H * 0.8, 0.6, m, 0.1, 0, sx * 0.02); g.box(sx * w * 0.5, -0.3, sz * 2.6, 1.3, 0.7, 1.1, { c: '#39505c' }, 0.15); }
  for (const sz of [-1, 1]) { for (const y of [0.22, 0.5, 0.8]) g.boxc(0, H * y, sz * 2.6, w + 0.4, 0.5, 0.5, m, 0.08); g.rod(-w / 2, H * 0.24, sz * 2.6, w / 2, H * 0.48, sz * 2.6, 0.14, { c }, 6); g.rod(w / 2, H * 0.52, sz * 2.6, -w / 2, H * 0.78, sz * 2.6, 0.14, { c }, 6); }
  // arm along x with a lattice
  const A = H * 0.86, x0 = -8, x1 = 15; for (const sz of [-0.8, 0.8]) { g.boxc((x0 + x1) / 2, A, sz, x1 - x0, 0.32, 0.32, m, 0.06); } g.boxc((x0 + x1) / 2 - 1.5, A + 1.5, 0, x1 - x0 - 5, 0.26, 0.26, m, 0.05);
  const n = 15; for (let i = 0; i < n; i++) { const a = x0 + 1 + (i / n) * (x1 - x0 - 5), b = a + (x1 - x0 - 5) / n; g.rod(a, A, 0.8, (a + b) / 2, A + 1.5, 0, 0.06, { c }, 4); g.rod((a + b) / 2, A + 1.5, 0, b, A, 0.8, 0.06, { c }, 4); }
  g.boxc(0, H * 1.08, 0, 0.5, H * 0.42, 0.5, m, 0.08, 0, 0.06); g.rod(0.4, H * 1.28, 0, x1 - 1, A + 0.2, 0, 0.06, { c: '#5a4a48' }, 4); g.rod(0.4, H * 1.28, 0, x0 + 1, A + 0.2, 0, 0.06, { c: '#5a4a48' }, 4);
  g.box(-6.4, A - 0.2, 0, 2.6, 1.9, 2.4, { c: '#fff0dc', L: T.metal }, 0.15);
  // cab with ears and the load
  g.box(3.4, A - 2.5, 1.2, 2.0, 2.0, 1.9, { c: '#fff0dc' }, 0.25); g.face(3.4, A - 1.4, 2.16, 1.6, 1.0, { c: '#ffa75c', t: '#ffe2a0', e: 0.9 }); ears(g, 3.4, A - 0.55, 1.6, 1.8, '#fff0dc');
  g.rod(9.5, A, -0.3, 9.5, A - 5.4, -0.3, 0.04, { c: '#4a3f44' }, 3); g.rod(8.2, A, -0.3, 8.2, A - 5.4, -0.3, 0.04, { c: '#4a3f44' }, 3); container(g, 8.85, A - 8, -0.3, '#2f9298', 6);
  g.ball(0, H * 1.3, 0, 0.35, 0.35, 0.35, { c: '#ff5a4a', e: 3, b: 1.5 }, 8);
}
/** Lighthouse 22 tall on its rock, waterline at 0. Returns the lamp height. */
export function lighthouse(g: Geo): number {
  // rock: stacked, bent boulders
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 2 + Math.sqrt(i) * 1.45, s = 2.6 - i * 0.05; g.ball(Math.cos(a) * r * 1.25, 0.4 + (26 - i) * 0.07, Math.sin(a) * r * 0.75, s * 1.25, s * g.r(0.6, 0.95), s, { c: '#6f5f6a', t: g.pick(['#c4a08e', '#b59488', '#d0ac94']), L: T.concrete, u: 0.25, ao: 0.3 }, 7, 5, g.r(-0.3, 0.3)); }
  g.lathe(0, 2, 0, [[0, 0], [7.4, 0], [7.2, 0.5], [6, 0.9], [0, 1.1]], { c: '#7f9a5a', t: '#a8bf6a' }, 16);
  g.in(0, 2.7, 0, () => {
    const H = 15, n = 5, R = (y: number) => 2.7 - 1.05 * Math.pow(y / H, 0.8);
    g.lathe(0, -0.2, 0, [[3.3, 0], [3.3, 0.7], [3.0, 0.9], [2.7, 0.92]], { c: '#e6d8c4', L: T.brick }, 20);
    for (let i = 0; i < n; i++) { const y0 = (i / n) * H, y1 = ((i + 1) / n) * H, k = i % 2 ? '#fff3e2' : '#ec5f4e'; g.lathe(0, 0, 0, [[R(y0), y0], [R((y0 + y1) / 2), (y0 + y1) / 2], [R(y1), y1]], { c: k, L: T.plaster, u: 0.3, r: 0.6 }, 22); }
    for (const [y, a] of [[2.6, 0.2], [6, -0.3], [9.5, 0.35], [12.6, -0.1]]) g.in(Math.sin(a) * R(y), y, Math.cos(a) * R(y) - 0.04, () => { g.slab([[-0.36, -0.5], [0.36, -0.5], [0.36, 0.2], [0.2, 0.5], [0, 0.6], [-0.2, 0.5], [-0.36, 0.2]], 0.16, { c: '#fff' }, 0.04); g.boxc(0, -0.02, 0.09, 0.42, 0.7, 0.04, { c: '#ffc977', e: 1.4 }, 0.02); }, a);
    g.box(0, 0, 2.62, 1.3, 2.1, 0.4, { c: '#3d7f8a', L: T.planks }, 0.08);
    g.lathe(0, H - 0.3, 0, [[1.6, 0], [2.35, 0.55], [2.45, 0.6], [2.45, 0.85], [1.5, 0.88]], { c: '#fff4e2' }, 22);
    const m = 16; for (let i = 0; i < m; i++) { const a = (i / m) * 6.283; g.cyl(Math.cos(a) * 2.3, H + 0.5, Math.sin(a) * 2.3, 0.05, 0.05, 0.9, { c: '#39505c' }, 5, 0); } g.torus(0, H + 1.4, 0, 2.3, 0.06, { c: '#39505c' }, 24, 5, Math.PI / 2); g.torus(0, H + 0.95, 0, 2.3, 0.04, { c: '#39505c' }, 24, 4, Math.PI / 2);
    g.cyl(0, H + 0.5, 0, 1.25, 1.25, 2.1, { c: '#ffd98a', e: 3.2 }, 14, 0.02); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.2; g.cyl(Math.cos(a) * 1.3, H + 0.5, Math.sin(a) * 1.3, 0.07, 0.07, 2.15, { c: '#39505c' }, 5, 0); }
    // cat-ear roof with a sleepy face
    g.lathe(0, H + 2.6, 0, [[1.3, 0], [1.75, 0.02], [1.78, 0.2], [1.5, 0.75], [0.95, 1.25], [0.3, 1.52], [0, 1.56]], { c: '#d9503f', t: '#f47a62', r: 0.45 }, 22);
    ears(g, 0, H + 3.05, 0.25, 3.1, '#e8604e', '#ffc4b0', 1.5, 0.7); g.in(0, H + 3.1, 1.52, () => catFace(g, 0, 0.12, 0.05, 1.5, { closed: true, ink: '#5a1f24' }), 0, 1, -0.55);
    g.ball(0, H + 4.4, 0, 0.2, 0.2, 0.2, { c: '#ffd98a', r: 0.2 }, 8); g.rod(0, H + 4.4, 0, 0, H + 5.6, 0, 0.04, { c: '#39505c' }, 4);
  });
  // keeper's cottage
  house(g, 5.2, 2.9, 0.4, { w: 3.6, h: 2.5, d: 3, pal: PALS[4], front: false, rise: 1.4, chimney: true });
  return 2.7 + 15 + 1.5;
}
export function tree(g: Geo, x: number, y: number, z: number, s: number): void {
  g.cyl(x, y, z, 0.16 * s, 0.1 * s, 1.1 * s, { c: '#6b4a3a' }, 6); for (const [a, b, c, r] of [[0, 1.5, 0, 0.75], [0.45, 1.3, 0.1, 0.5], [-0.45, 1.35, -0.05, 0.52], [0.05, 1.95, 0, 0.5]]) g.ball(x + a * s, y + b * s, z + c * s, r * s, r * 0.85 * s, r * s, { c: '#4b7a4e', t: '#a8b860', ao: 0.3 }, 8);
}
export { rrect, disc };
