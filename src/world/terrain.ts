/** Solid ground per theme: a swept walkable top with a rounded lip, and a layered skirt that wraps around the ends so that walls are as finished as the front. */
import * as THREE from 'three';
import type { Terrain } from '../core/types';
import { Ctx, hash, heightFn, wob } from './ctx';
import { Geo, L, M, clamp, grid, lerp, mixc, rgb, smooth, type Sty, type Tint } from './geo';
import { flower, tuft } from './flora';
import { sisalWall } from './sisal';
import { ICON, cell } from './textures';

export const FRONT = 2.2, BACK = -2.6;

/** Column positions from x0 to x1: every polyline vertex plus steps of at most `st`. */
function columns(t: Terrain, x0: number, x1: number, step: number): number[] {
  const out = [x0]; const keys = t.points.map(p => p[0]).filter(x => x > x0 + .02 && x < x1 - .02); keys.push(x1);
  for (const k of keys) { const a = out[out.length - 1], n = Math.max(1, Math.ceil((k - a) / step)); for (let i = 1; i <= n; i++) out.push(a + (k - a) * i / n); }
  return out;
}

/** Sweeps a cross-section (z, dy) from the back over the top to under the front lip, with rounded noses at both ends. */
export function sweepTop(c: Ctx, t: Terrain, prof: (x: number, j: number, o: { z: number; y: number }) => void, nv: number, step: number, over: number, r: number, s: Sty, tint: (x: number, j: number, y: number, o: Tint) => void, target?: Geo): void {
  const h = heightFn(t), a = t.points[0][0], b = t.points[t.points.length - 1][0], xs = columns(t, a + r - over, b - r + over, step), nose = c.lo ? 2 : 3;
  const cols: { x: number; hx: number; k: number }[] = [];
  for (let i = nose; i >= 1; i--) { const th = i / nose * Math.PI / 2; cols.push({ x: a + r - over - r * Math.sin(th), hx: a, k: 1 - Math.cos(th) }); }
  for (const x of xs) cols.push({ x, hx: x, k: 0 });
  for (let i = 1; i <= nose; i++) { const th = i / nose * Math.PI / 2; cols.push({ x: b - r + over + r * Math.sin(th), hx: b, k: 1 - Math.cos(th) }); }
  const o = { z: 0, y: 0 }, P: { z: number; y: number }[] = [];
  const gr = grid(cols.length, nv, (i, jj, q) => {
    const C = cols[i], j = nv - 1 - jj;
    if (jj === 0) { P.length = 0; for (let k = 0; k < nv; k++) { prof(C.x, k, o); P.push({ z: o.z, y: o.y }); } }
    let { z, y } = P[j];
    if (C.k > 0) {
      const p0 = P[Math.max(0, j - 1)], p1 = P[Math.min(nv - 1, j + 1)], dz = p1.z - p0.z, dy = p1.y - p0.y, l = Math.hypot(dz, dy) || 1;   // outward normal of a back → top → front profile
      z += dy / l * r * C.k; y -= dz / l * r * C.k;
    }
    q.x = C.x; q.y = h(C.x) + y; q.z = z;
  });
  const S = s.s ?? 4, arc: number[] = [0]; for (let j = 1; j < nv; j++) { prof(a, j - 1, o); const z = o.z, y = o.y; prof(a, j, o); arc.push(arc[j - 1] + Math.hypot(o.z - z, o.y - y)); }
  const uv = (i: number, j: number): [number, number] => [cols[i].x / S, -arc[nv - 1 - j] / S], tn = (i: number, j: number, q: Tint) => { tint(cols[i].x, nv - 1 - j, gr.p[(i * nv + j) * 3 + 1], q); };
  if (target) target.addGrid(gr, null, s, uv, tn); else c.spread(gr, s, uv, tn);
}
/** Turf hanging over the end faces: side = 1 for the right end. */
export function drape(c: Ctx, g: Geo, x: number, y: number, side: number, zb: number, zf: number, thick: number, s: Sty): void {
  const n = Math.ceil((zf - zb) / (c.lo ? .3 : .14)), rows: [number, number, number][] = [[-.05, -thick + .02, .85], [.02, -thick - .04, 1], [.07, -thick + .06, .85], [.06, -thick * .5, .3], [.0, -.1, 0], [-.12, -.012, 0]], k = Math.min(1, thick / .4), C = [TURF_LOW, TURF_RIM, TURF_RIM, TURF_LIP, TURF, TURF].map(rgb);
  g.addG(grid(n + 1, rows.length, (i, j, o) => { const u = i / n, z = side > 0 ? lerp(zf, zb, u) : lerp(zb, zf, u), [q, d, sc] = rows[j]; o.x = x + side * (.1 + q); o.y = y + d - scallop(z * .95 + x) * sc * k; o.z = z; }), s, (i, j) => [(side > 0 ? lerp(zf, zb, i / n) : lerp(zb, zf, i / n)) / 4, rows[j][1] / 4], (_i, j, o) => { o.r = C[j][0]; o.g = C[j][1]; o.b = C[j][2]; o.ao = j ? 1 : .4; });
}

export interface Col { x: number; z: number; nx: number; nz: number; s: number; h: number; wall: boolean }
/** Plan-view path: left wall → rounded corner → front → corner → right wall. */
export function skirtPath(t: Terrain, zf: number, inset: number, r: number, step: number, dz: number): Col[] {
  const h = heightFn(t), a = t.points[0][0] + inset, b = t.points[t.points.length - 1][0] - inset, out: Col[] = []; let s = 0; const nw = Math.max(2, Math.ceil((zf - r - BACK) / dz)); r = Math.min(r, (b - a) * .4);
  const push = (x: number, z: number, nx: number, nz: number, wall: boolean) => { const p = out[out.length - 1]; if (p) s += Math.hypot(x - p.x, z - p.z); out.push({ x, z, nx, nz, s, h: h(x), wall }); };
  for (let i = 0; i <= nw; i++) push(a, lerp(BACK, zf - r, i / nw), -1, 0, true);
  for (let i = 1; i < 4; i++) { const th = i / 4 * Math.PI / 2; push(a + r - r * Math.cos(th), zf - r + r * Math.sin(th), -Math.cos(th), Math.sin(th), false); }
  for (const x of columns(t, a + r, b - r, step)) push(x, zf, 0, 1, false);
  for (let i = 1; i < 4; i++) { const th = i / 4 * Math.PI / 2; push(b - r + r * Math.sin(th), zf - r + r * Math.cos(th), Math.sin(th), Math.cos(th), false); }
  for (let i = 0; i <= nw; i++) push(b, lerp(zf - r, BACK, i / nw), 1, 0, true);
  return out;
}
/** Emits a skirt grid; j runs downward from the top so uv v = -depth. f returns outward displacement and fills depth. */
export function skirt(c: Ctx, path: Col[], nv: number, f: (col: Col, j: number, o: { d: number; out: number }) => void, bottom: number, s: Sty, tint: (col: Col, j: number, d: number, o: Tint) => void, target?: Geo): void {
  const o = { d: 0, out: 0 }, dep = new Float32Array(path.length * nv);
  const gr = grid(path.length, nv, (i, jj, q) => { const j = nv - 1 - jj, p = path[i]; f(p, j, o); const y = j === nv - 1 ? bottom : Math.max(bottom, p.h - o.d); q.x = p.x + p.nx * o.out; q.z = p.z + p.nz * o.out; q.y = y; dep[i * nv + jj] = o.d; });
  const S = s.s ?? 4, uv = (i: number, j: number): [number, number] => [path[i].s / S, gr.p[(i * nv + j) * 3 + 1] / S], tn = (i: number, j: number, q: Tint) => tint(path[i], nv - 1 - j, dep[i * nv + j], q);
  if (target) target.addGrid(gr, null, s, uv, tn); else c.spread(gr, s, uv, tn);
}

/** How deep below its top a terrain can be seen: the camera never looks further than about 7 below the lowest ground nearby. */
export function visibleDepth(c: Ctx, t: Terrain): number {
  const a = t.points[0][0] - 14, b = t.points[t.points.length - 1][0] + 14; let hi = -1e9, lo = 1e9;
  for (const p of t.points) { hi = Math.max(hi, p[1]); lo = Math.min(lo, p[1]); }
  for (const u of c.level.terrain) for (const p of u.points) if (p[0] > a && p[0] < b) lo = Math.min(lo, p[1]);
  return Math.min(hi - t.bottom, hi - lo + 7.5);
}
/** Dark contact where the ground meets a higher neighbour. */
export function wallShade(c: Ctx, t: Terrain): (x: number) => number {
  const p = t.points, a = p[0][0], b = p[p.length - 1][0]; let l = 0, r = 0;
  for (const u of c.level.terrain) if (u !== t) { const q = u.points, e = q[q.length - 1]; if (Math.abs(q[0][0] - b) < .05) r = clamp((q[0][1] - p[p.length - 1][1]) / 2); if (Math.abs(e[0] - a) < .05) l = clamp((e[1] - p[0][1]) / 2); }
  return x => 1 - .5 * l * Math.exp(-Math.max(0, x - a) / .5) - .5 * r * Math.exp(-Math.max(0, b - x) / .5);
}

export function buildTerrain(c: Ctx): void { c.level.terrain.forEach((t, i) => { ground(c, t, i); walls(c, t); }); }
export function ground(c: Ctx, t: Terrain, i: number): void { if (c.theme === 'meadow') meadow(c, t, i); else if (c.theme === 'harbor') harbor(c, t, i); else neon(c, t, i); }

/** Climbable cladding on every face a racer can meet: left faces always, right faces when they form a shaft. */
function walls(c: Ctx, t: Terrain): void {
  const p = t.points, a = p[0], b = p[p.length - 1]; if (a[0] <= c.x0 + 3) return;
  const lo = c.ground(a[0] - .4, a[1] - .05), foot = lo ?? -1e9, free = Math.min(a[1] - Math.max(foot, t.bottom), lo === null ? 9 : 15);
  if (free > .9) sisalWall(c, c.g(a[0]), a[0], -1, a[1], a[1] - free, foot > -1e8);
  const lr = c.ground(b[0] + .4, b[1] - .05), fr = Math.min(b[1] - Math.max(lr ?? -1e9, t.bottom), 15);
  const shaft = c.level.terrain.some(u => u !== t && u.points[0][0] > b[0] && u.points[0][0] < b[0] + 6.5 && u.points[0][1] > b[1] - 3) || c.level.blocks.some(k => k.h > 3 && k.x > b[0] && k.x < b[0] + 6);
  if (fr > 2.4 && lr !== null && shaft) sisalWall(c, c.g(b[0]), b[0], 1, b[1], b[1] - fr, true);
}

// ───────────────────────── meadow ─────────────────────────
const SOIL = ['#f8e4b8', '#f0c587', '#e3a066', '#cf8152', '#b5684a', '#9a5647'];
const BAND = [.32, 1.15, 2.35, 3.75, 5.6, 8, 14, 40];
export const scallop = (x: number) => { const k = x * 1.05 + .22 * Math.sin(x * .8), f = k - Math.floor(k); return .34 * Math.pow(Math.sin(f * Math.PI), .6) * (.72 + .28 * Math.sin(Math.floor(k) * 2.4)); };
/** Turf cap profile; fz scales the depth for narrower things, thick the lip. */
export function turfProfile(zb: number, zf: number, thick: number): (x: number, j: number, o: { z: number; y: number }) => void {
  const f = Math.min(1, thick / .5), q = Math.min(1, thick / .4);
  return (x, j, o) => {
    const s = j >= 9 ? scallop(x) * q : 0;
    switch (j) {
      case 0: o.z = zb + .1; o.y = -thick - .15 * f; break; case 1: o.z = zb - .12; o.y = -thick * .55; break; case 2: o.z = zb - .06; o.y = -.13 * f; break; case 3: o.z = zb + .12; o.y = -.02; break;
      case 4: o.z = zb + .5; o.y = 0; break; case 5: o.z = zf - .45; o.y = 0; break; case 6: o.z = zf - .08; o.y = -.012; break; case 7: o.z = zf + .14; o.y = -.075 * f; break; case 8: o.z = zf + .29; o.y = -.21 * f; break;
      case 9: o.z = zf + .35; o.y = -.36 * f - s * .35; break; case 10: o.z = zf + .335; o.y = -thick + .04 * f - s * .9; break; case 11: o.z = zf + .25; o.y = -thick - .04 * f - s; break; case 12: o.z = zf + .12; o.y = -thick - .02 * f - s * .92; break; default: o.z = zf - .2; o.y = -thick + .12 * f;
    }
  };
}
const TURF = '#8edb3f', TURF_LIP = '#4fb53a', TURF_LOW = '#2f9140', TURF_RIM = '#a9ec55';
export function turfTint(shade: (x: number) => number, sty: Sty): (x: number, j: number, y: number, o: Tint) => void {
  const top = rgb(TURF), lip = rgb(TURF_LIP), low = rgb(TURF_LOW), rim = rgb(TURF_RIM), back = rgb('#5fbb3c');
  return (x, j, _y, o) => {
    o.s = sty; const C = j <= 2 ? low : j === 3 ? back : j <= 6 ? top : j === 7 ? top : j === 8 ? lip : j === 9 ? lip : j === 10 ? rim : j === 11 ? rim : low;
    const v = 1 + .05 * wob(x * .5, 3); o.r = C[0] * v; o.g = C[1] * v; o.b = C[2] * v;
    if (j === 8) { o.r = lerp(lip[0], top[0], .35); o.g = lerp(lip[1], top[1], .35); o.b = lerp(lip[2], top[2], .35); }
    o.ao = j >= 12 ? .3 : j <= 1 ? .5 : j === 3 ? .85 : 1; if (j >= 3 && j <= 7) o.ao *= shade(x);
  };
}
function meadow(c: Ctx, t: Terrain, ti: number): void {
  const a = t.points[0][0], b = t.points[t.points.length - 1][0], h = heightFn(t), vis = visibleDepth(c, t), sh = wallShade(c, t), s: Sty = { c: TURF, l: L.TURF, r: .72 };
  sweepTop(c, t, turfProfile(BACK, FRONT, .56), 14, c.lo ? .3 : .19, .1, .22, s, turfTint(sh, s));
  drape(c, c.g(a), a, h(a), -1, BACK - .08, FRONT + .3, .5, s); drape(c, c.g(b), b, h(b), 1, BACK - .08, FRONT + .3, .5, s);

  // stones and buried treasures first: the soil darkens around them
  const G = (x: number) => c.g(x), stones: [number, number, number][][] = [], i0 = Math.floor(a) - 2, sph = new THREE.SphereGeometry(1, c.lo ? 8 : 12, c.lo ? 6 : 8);
  const cols = ['#e9e2d6', '#cfc8cf', '#dcc9b0', '#b9b5c4', '#f3eadb'];
  for (let x = a + 1; x < b - .8; x += c.rr(.7, 2.1)) {
    const y = h(x), r = c.rnd() < .22 ? c.rr(.3, .46) : c.rr(.1, .24), d = .95 + r + c.rnd() * c.rnd() * (vis - 2.4); for (let k = Math.floor(x - r * 2); k <= Math.floor(x + r * 2); k++) (stones[k - i0] ??= []).push([x, y - d, r]);
    G(x).add(sph, M(x, y - d, FRONT - .02, c.rr(-.3, .3), c.rr(-.4, .4), c.rr(-.5, .5), r * c.rr(1, 1.35), r * c.rr(.75, 1), r * .62), { c: mixc(c.pick(cols), '#a98a8a', .25), c2: c.pick(cols), l: L.STONE, r: .7, jit: .06, s: 2 });
  }
  const V = Math.min(vis, t.bottom < -1e3 ? vis : h(a) - t.bottom + 50), bands: number[] = []; for (const d of BAND) { bands.push(d); if (d > V) break; }
  const us = c.lo ? [0, .2, .75, 1] : [0, .06, .2, .5, .8, .94, 1], nv = (bands.length - 1) * us.length + 1, amp = (k: number) => k === 0 ? 0 : Math.min(.2, .07 + k * .05);
  const bd = (k: number, x: number) => bands[k] + amp(k) * wob(x * .7, k * 1.7 + ti);
  const cellAt = (s0: number, k: number) => { const w = 3.1 + (k % 3) * .7, u = s0 / w + hash(k, 3) * 5, i = Math.floor(u), j0 = i + .22 * (hash(i, k) - .5), j1 = i + 1 + .22 * (hash(i + 1, k) - .5), f = (u - j0) / (j1 - j0); return f < 0 ? { i: i - 1, d: -f * w } : f > 1 ? { i: i + 1, d: (f - 1) * w } : { i, d: Math.min(f, 1 - f) * w }; };
  const rowK = (j: number) => Math.min(bands.length - 2, Math.floor(j / us.length)), C = SOIL.map(rgb);
  skirt(c, skirtPath(t, FRONT - .12, .14, .3, c.lo ? .5 : c.hi ? .3 : .36, .45), nv, (p, j, o) => {
    if (j === nv - 1) { o.d = bands[bands.length - 1] + 1; o.out = 0; return; }
    const k = rowK(j), u = us[j % us.length], q = p.s; o.d = lerp(bd(k, q), bd(k + 1, q), u);
    const pill = 1 - Math.pow(Math.abs(2 * u - 1), 3.2), e = cellAt(q, k), gr = smooth(0, .3, e.d);
    o.out = (p.wall ? .3 : 1) * (pill * (.06 + .13 * gr) + [.02, .1, 0, .08, .02, .06, 0][k] + .055 * wob(q * 1.9, o.d * 1.3 + k) * pill);
  }, t.bottom, { c: '#fff', l: L.SOIL, r: .85, s: 4 }, (p, j, d, o) => {
    const k = j === nv - 1 ? bands.length - 2 : rowK(j), u = j === nv - 1 ? 1 : us[j % us.length], e = cellAt(p.s, k), v = 1 + (hash(e.i, k + 7) - .5) * .16, A = C[Math.min(k, C.length - 1)], deep = 1 - .5 * smooth(2.5, 10, d);
    o.r = A[0] * v * lerp(.86, 1, deep); o.g = A[1] * v * deep; o.b = A[2] * v * lerp(1.04, deep, .5) * deep;
    o.ao = (u === 0 || u === 1 ? .5 : 1) * (.45 + .55 * smooth(0, .28, e.d)) * (k === 0 ? lerp(.35, 1, smooth(.45, 1.2, d)) : 1);
    const near = p.wall ? undefined : stones[Math.floor(p.x) - i0]; if (near) { const y = p.h - d; for (const q of near) { const dx = p.x - q[0], dy = y - q[1], D = Math.hypot(dx, dy); if (D < q[2] * 1.9) o.ao *= lerp(.55, 1, smooth(q[2] * .9, q[2] * 1.9, D)); } }
  });

  // roots from under the lip
  if (!c.lo) for (let x = a + 1.5; x < b - 1; x += c.rr(2.2, 6)) {
    const y = h(x) - .62, n = 7, l = c.rr(.5, 1.5), pts: [number, number, number][] = [], dir = c.rnd() < .5 ? -1 : 1, w = c.rr(0, 6);
    for (let i = 0; i < n; i++) { const k = i / (n - 1); pts.push([x + dir * (k * k * .7 * l + .08 * Math.sin(k * 7 + w)), y - k * l, FRONT + .04 + .1 * Math.sin(k * 3 + w)]); }
    G(x).tube(pts, k => lerp(.075, .014, k), 5, M(), { c: '#9a6238', c2: '#7a4a2e', l: L.WOOD, r: .8 });
  }
  // fossils: fish bones and paw prints
  for (let x = a + c.rr(4, 9); x < b - 3; x += c.rr(13, 24)) {
    const y = h(x) - c.rr(1.7, 2.6), g = G(x), z = FRONT + .06, r = c.rr(-.5, .5), S: Sty = { c: '#fff3da', c2: '#fffaf0', r: .55, l: L.STONE };
    if (c.rnd() < .6) {
      const T = M(x, y, z, 0, 0, r, .8); const w = (A: THREE.Matrix4) => T.clone().multiply(A);
      g.tube([[-.45, 0, 0], [0, .03, .02], [.6, 0, 0]], .045, 5, T, S); for (let i = 0; i < 4; i++) { const q = -.22 + i * .2, k = .28 - i * .045; g.tube([[q - .06, k, -.03], [q, 0, .04], [q - .06, -k, -.03]], .035, 5, T, S); }
      g.add(sph, w(M(-.58, 0, 0, 0, 0, 0, .2, .19, .09)), S); g.add(sph, w(M(-.6, .05, .075, 0, 0, 0, .045)), { c: '#6b4636' }); g.tube([[.8, .22, -.02], [.6, 0, .02], [.8, -.22, -.02]], .04, 5, T, S);
    } else { const T = M(x, y, z, 0, 0, r, .5), w = (A: THREE.Matrix4) => T.clone().multiply(A), S2: Sty = { c: '#b06a48', c2: '#8f5239', r: .9, l: L.SOIL }; g.add(sph, w(M(0, -.18, 0, 0, 0, 0, .36, .28, .07)), S2); for (const [dx, dy] of [[-.4, .12], [-.14, .36], [.14, .36], [.4, .12]]) g.add(sph, w(M(dx, dy, 0, 0, 0, 0, .12, .16, .06)), S2); }
  }
  // grass and flowers along both edges
  const den = c.lo ? .75 : c.hi ? .26 : .38;
  for (let x = a + .1; x < b - .1; x += c.rr(.6, 1.4) * den) { const y = h(x), g = c.soft(x), k = c.rnd(); if (k < .88) tuft(c, g, x, y - .05, c.rr(2.22, 2.42), c.rr(.5, .85)); else flower(c, g, x, y - .04, c.rr(2.1, 2.35), c.rr(.4, .55)); }
  for (let x = a + .1; x < b - .1; x += c.rr(.6, 1.4) * den * 1.1) { const y = h(x), g = c.soft(x), z = c.rr(-2.62, -2.05), k = c.rnd(); if (k < .8) tuft(c, g, x, y - .05, z, c.rr(.85, 1.6)); else flower(c, g, x, y - .04, z, c.rr(.8, 1.35)); }
}

// ───────────────────────── harbor ─────────────────────────
export const PLANKS = ['#f0c283', '#e6b272', '#f5cf97', '#dca666', '#ecbb7c'];
/** Loose planks laid across, each following the slope. Returns nothing; emits into the chunks. */
export function planks(c: Ctx, h: (x: number) => number, a: number, b: number, zb: number, zf: number, thick: number, target?: Geo): void {
  const w0 = .58, n = Math.max(1, Math.round((b - a) / w0)), w = (b - a) / n, dot = c.lo ? null : new THREE.SphereGeometry(1, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < n; i++) {
    const x = a + (i + .5) * w, g = target ?? c.g(x), from = g.n, jf = c.rr(-.06, .1), jb = c.rr(-.08, .08), y0 = -c.rnd() * .018, sunk = (i * 7 + 3) % 13 === 0 ? .92 : 1, red = i % 23 === 11;
    const col = red ? '#ff8f74' : c.pick(PLANKS);
    g.box(w - .035, thick, zf + jf - zb - jb, .035, M(x, y0 - thick / 2, (zf + jf + zb + jb) / 2), { c: mixc(col, '#8a5636', .35), c2: col, l: L.WOOD, r: .62, jit: .05, ao: sunk });
    if (dot) for (const z of [zf - .3, zb + .3]) for (const q of [-.16, .16]) g.add(dot, M(x + q * w / .58, y0 - .004, z, 0, 0, 0, .035, .02, .035), { c: '#6f6a78', r: .35, m: .7, l: L.METAL });
    g.warp(from, X => h(X));
  }
}
function harbor(c: Ctx, t: Terrain, ti: number): void {
  const a = t.points[0][0], b = t.points[t.points.length - 1][0], h = heightFn(t), vis = visibleDepth(c, t), len = b - a, sh = wallShade(c, t);
  const P = c.pal, pier = len < 17 && len > 5 && vis < 12 && ti % 2 === 1;
  const n0 = c.geos.map(g => g?.n ?? 0); planks(c, h, a - .06, b + .06, BACK - .1, FRONT + .2, .17); c.geos.forEach((g, i) => g?.warp(n0[i] ?? 0, null, x => sh(x)));
  // dark bed under the gaps
  const bed = columns(t, a + .05, b - .05, 1); c.spread(grid(bed.length, 2, (i, j, o) => { o.x = bed[i]; o.y = h(bed[i]) - .13; o.z = j ? -2.5 : 2.1; }), { c: '#5b3826', r: .9, ao: .5 });
  // long beams under the lip, front and back
  const run = (step: number, f: (x0: number, x1: number, i: number) => void) => { const n = Math.max(1, Math.round(len / step)); for (let i = 0; i < n; i++) f(a + len * i / n, a + len * (i + 1) / n, i); };
  run(1.3, (x0, x1, i) => { const x = (x0 + x1) / 2, g = c.g(x), f = g.n, w = x1 - x0; g.box(w - (i % 3 ? 0 : .03), .36, .26, .05, M(x, -.36, FRONT + .1), { c: '#9c5c39', c2: '#c17c4c', l: L.WOOD, r: .7, jit: .07 }); if (i % 3 === 0 && i) for (const q of [-.2, .2]) g.box(.27, .4, .06, .03, M(x0 + q, -.36, FRONT + .25), { c: '#5c5a6a', c2: '#85849a', r: .4, m: .75, l: L.METAL }); g.warp(f, X => h(X)); });

  // pilings with rope collars, fenders and swags
  const pn = Math.max(1, Math.round((len - 1.2) / 5.2)), deep = Math.min(vis + 1, h(a) - t.bottom), px: number[] = []; for (let i = 0; i <= pn; i++) px.push(a + .6 + (len - 1.2) * i / pn);
  const wood = (g: Geo, x: number, z: number, top: number, bot: number, r: number) => {
    const n = 7, y0 = bot - top; g.addGrid(grid(11, n, (i, j, o) => { const th = i / 10 * Math.PI * 2, k = j / (n - 1), rr = j === n - 1 ? 0 : j === n - 2 ? r * .82 : r * (1.06 - .06 * k); o.x = x + Math.sin(th) * rr; o.z = z + Math.cos(th) * rr; o.y = top + (j >= n - 2 ? 0 : j === n - 3 ? -.05 : y0 * (1 - k * 1.5)); }, true), null, { c: '#8a5434', l: L.WOOD, r: .75 }, (i, j) => [j * deep / 24, i / 10 * .5],
      (_i, j, o) => { const k = clamp(j / 4), A = rgb('#3f5a52'), B = rgb('#b97a4c'), q = smooth(.15, .7, k); for (const [f, e] of [['r', 0], ['g', 1], ['b', 2]] as const) o[f] = lerp(A[e], B[e], q); if (j >= n - 2) { const w = rgb('#fff0d6'); o.r = w[0]; o.g = w[1]; o.b = w[2]; } });
  };
  px.forEach((x, i) => {
    const g = c.g(x), y = h(x); wood(g, x, FRONT + .42, y + .12, y - deep, .25);
    g.lathe([[.27, -.12], [.33, -.06], [.33, .12], [.27, .18]], 10, M(x, y - .28, FRONT + .42), { c: P.rope, l: L.SISAL, r: .9, s: 2.2 });
    if (i % 3 === 1) { g.add(torus(c, .34, .14), M(x, y - 1.75, FRONT + .74), { c: '#4b4658', c2: '#6b6680', r: .85 }); g.tube([[x, y - .3, FRONT + .68], [x, y - 1.4, FRONT + .78]], .03, 5, M(), { c: P.rope, l: L.SISAL, s: 1 }); }
    if (i % 4 === 2) { g.lathe([[0, -.42], [.16, -.38], [.24, -.1], [.22, .16], [.1, .36], [0, .4]], 10, M(x + .55, y - 1.25, FRONT + .45, 0, 0, .06), { c: '#fff3e0', c2: '#ff6a52', r: .35 }); g.tube([[x + .2, y - .35, FRONT + .5], [x + .5, y - .9, FRONT + .48]], .025, 5, M(), { c: P.rope }); }
    const x2 = px[i + 1]; if (x2 !== undefined) { const pts: [number, number, number][] = []; for (let k = 0; k <= 10; k++) { const u = k / 10; pts.push([lerp(x, x2, u), lerp(h(x), h(x2), u) - .3 - Math.sin(u * Math.PI) * .42, FRONT + .5 + .06 * Math.sin(u * Math.PI)]); } g.tube(pts, .055, 6, M(), { c: P.rope, l: L.SISAL, r: .9, s: 1.4 }); }
  });
  if (pier) {   // open timber pier: back pilings, braces, and only the ends clad
    px.forEach((x, i) => { const g = c.g(x), y = h(x); wood(g, x, -2.2, y - .2, y - deep, .24); const x2 = px[i + 1];
      for (const z of [FRONT - .1, -2.1]) if (x2 !== undefined) for (const s of [0, 1]) { const y1 = s ? -.7 : -3.1, y2 = s ? -3.1 : -.7, dx = x2 - x, dy = y2 - y1 + h(x2) - y; g.box(Math.hypot(dx, dy), .2, .12, .03, M((x + x2) / 2, (y + h(x2)) / 2 + (y1 + y2) / 2, z - s * .13, 0, 0, Math.atan2(dy, dx)), { c: '#8a5434', c2: '#a86b43', l: L.WOOD, ao: z < 0 ? .55 : .85 }); } });
    for (const [x, s] of [[a, 1], [b, -1]] as const) { const g = c.g(x), y = h(x), d = Math.min(deep, 5); for (let i = 0; i * .5 < d - .3; i++) g.box(.14, .47, FRONT - BACK, .03, M(x + s * .1, y - .5 - i * .5, (FRONT + BACK) / 2), { c: c.pick(['#b4774a', '#a86b43', '#c0834f']), l: L.WOOD, jit: .06, ao: 1 - i * .06 }); }
    return;
  }
  // stone quay: individually laid blocks around the front and the ends, weed line at the bottom
  const path = skirtPath(t, FRONT - .16, .14, .2, 3, 2.3); skirt(c, path, 3, (_p, j, o) => { o.d = .16 + j * 3; o.out = 0; }, t.bottom, { c: '#6b5a66', l: L.STONE, r: .9 }, (_p, j, d, o) => { o.ao = j === 0 ? .3 : .6; void d; });
  const row = .82, rows = Math.ceil((vis - .5) / row), cs = ['#efe0c8', '#e2cfb6', '#d9c8bd', '#f3e7d2', '#cfc0ba'];
  const stone = (g: Geo, x: number, y: number, z: number, w: number, d: number, k: number, ry: number) => { const wet = smooth(-5.5, -9, y), cc = mixc(mixc(c.pick(cs), '#8d8088', Math.min(.22, k * .045)), '#4f7f74', wet * .75); g.box(w - .05, row - .05, d, .1, M(x, y, z, 0, ry, 0), { c: mixc(cc, '#6b5866', .22), c2: cc, l: L.STONE, r: .8 - .35 * wet, jit: .05, ao: lerp(.55, 1, smooth(.4, 1.5, k)) }); };
  for (let j = 0; j < rows; j++) {
    const d = .52 + (j + .5) * row; let x = a + .06 + (j % 2 ? .75 : 0); if (j % 2) stone(c.g(a), a + .44, h(a) - d, FRONT - .18, .76, .42, d, 0);
    while (x < b - .3) { let w = c.rr(1.15, 1.95); if (b - .06 - (x + w) < .7) w = b - .06 - x; const m = x + w / 2, g = c.g(m), f = g.n; stone(g, m, h(m) - d, FRONT - .18 + c.rr(0, .07), w, .42, d, 0); g.warp(f, X => h(X) - h(m)); x += w; }
    for (const [ex, s, y] of [[a, -1, h(a)], [b, 1, h(b)]] as const) if (d < 9) { const g = c.g(ex); let z = BACK + (j % 2 ? .6 : 0); while (z < FRONT - .5) { const w = Math.min(1.5, FRONT - .4 - z); stone(g, ex - s * .2, y - d, z + w / 2, w, .36, d, Math.PI / 2); z += w; } }
  }
  // drain pipes with weed and a ladder now and then
  for (let x = a + c.rr(4, 8); x < b - 3; x += c.rr(9, 17)) {
    const g = c.g(x), y = h(x); if (c.rnd() < .5) { g.lathe([[.18, 0], [.3, 0], [.34, .05], [.34, .2], [.28, .24], [.18, .24], [.16, .02]], 12, M(x, y - 2, FRONT, Math.PI / 2, 0, 0), { c: '#ff8a6a', r: .4, m: .2 }); g.add(new THREE.CircleGeometry(.2, 10), M(x, y - 2, FRONT + .1), { c: '#231a2c', ao: .4 }); for (const [q, l] of [[-.09, .9], [.01, 1.5], [.1, 1.15]]) g.tube([[x + q, y - 2.18, FRONT + .16], [x + q * 1.1, y - 2.2 - l * .5, FRONT + .1], [x + q, y - 2.2 - l, FRONT + .1]], k => .055 * (1 - k * .75), 5, M(), { c: '#3f8a72', c2: '#2f6a5c', r: .3 }); }
    else { for (const q of [-.34, .34]) g.box(.09, 3.9, .08, .03, M(x + q, y - 2.45, FRONT + .27), { c: '#c8452f', c2: '#ff8a72', r: .4, l: L.METAL }); for (let i = 0; i < 9; i++) { const yy = y - .75 - i * .42; g.tube([[x - .32, yy, FRONT + .12], [x - .32, yy, FRONT + .3], [x + .32, yy, FRONT + .3], [x + .32, yy, FRONT + .12]], .035, 5, M(), { c: '#e8604c', c2: '#ff8a72', r: .4, m: .3, l: L.METAL }); } }
  }
}
const tor = new Map<string, THREE.TorusGeometry>();
export function torus(c: { lo: boolean }, R: number, r: number, arc = Math.PI * 2): THREE.TorusGeometry { const k = `${R}|${r}|${arc}|${c.lo}`; let g = tor.get(k); if (!g) tor.set(k, g = new THREE.TorusGeometry(R, r, c.lo ? 6 : 8, c.lo ? 12 : 20, arc)); return g; }

// ───────────────────────── neon ─────────────────────────
const NBRICK = ['#6c56b8', '#5a63bd', '#7d4f9f', '#4f6aa8'];
function neon(c: Ctx, t: Terrain, ti: number): void {
  const a = t.points[0][0], b = t.points[t.points.length - 1][0], h = heightFn(t), vis = visibleDepth(c, t), len = b - a, sh = wallShade(c, t), led = ti % 2 ? '#ff4fc8' : '#2ee6ff', led2 = ti % 2 ? '#2ee6ff' : '#ff4fc8';
  const wall = NBRICK[ti % NBRICK.length], roof = rgb('#a9a6dc');
  // roof slab
  const xs = columns(t, a + .04, b - .04, .5), zs = [-2.45, -2.2, -1.2, 0, 1.2, 1.85, 2.0];
  c.spread(grid(xs.length, zs.length, (i, j, o) => { o.x = xs[i]; o.y = h(xs[i]); o.z = zs[zs.length - 1 - j]; }), { c: '#a9a6dc', l: L.ROOF, r: .62 }, (i, j) => [xs[i] / 4, zs[zs.length - 1 - j] / 4], (i, j, o) => { const z = zs[zs.length - 1 - j]; o.r = roof[0]; o.g = roof[1]; o.b = roof[2]; o.ao = sh(xs[i]) * (z < -2.3 ? .4 : z < -2.1 ? .7 : 1); });
  const run = (step: number, f: (x0: number, x1: number, i: number) => void) => { const n = Math.max(1, Math.round(len / step)); for (let i = 0; i < n; i++) f(a - .06 + (len + .12) * i / n, a - .06 + (len + .12) * (i + 1) / n, i); };
  // front coping with the LED strip tucked under it, back parapet
  run(2, (x0, x1, i) => {
    const x = (x0 + x1) / 2, w = x1 - x0, g = c.g(x), f = g.n;
    g.box(w - .03, .26, .6, .06, M(x, -.075, FRONT + .08), { c: '#b9b0ea', c2: '#e6e0ff', l: L.STONE, r: .5, jit: .03, s: 3 });
    g.box(w + .02, .09, .1, .03, M(x, -.27, FRONT + .24), { c: led, glow: 2.6, r: .4 });
    g.box(w + .02, .34, .3, .03, M(x, -.46, FRONT + .06), { c: '#3a2f78', c2: '#574a9e', r: .55, l: L.METAL, m: .1, ao: .9 });
    if (i % 2 === 0) g.box(.24, .5, .4, .05, M(x0 + .14, -.44, FRONT + .1), { c: '#7d70c8', c2: '#b0a6ea', r: .5 });
    g.box(w - .03, .5, .22, .05, M(x, .2, BACK + .08), { c: '#5b4fa8', c2: '#8d83d8', l: L.STONE, r: .7, jit: .04 }); g.box(w - .02, .12, .34, .04, M(x, .49, BACK + .08), { c: '#cfc6f6', r: .45 });
    if (i % 3 === 1) g.add(c.lo ? DOME8 : DOME, M(x, .54, BACK + .1, 0, 0, 0, .09, .1, .09), { c: led2, glow: 3 });
    g.warp(f, X => h(X));
  });
  for (const [e, q] of [[a, -1], [b, 1]] as const) { const g = c.g(e), y = h(e), f = g.n; g.box(.34, .22, 4.3, .05, M(e - q * .11, -.108, -.2), { c: '#b9b0ea', c2: '#dcd5ff', l: L.STONE, r: .5, s: 3 }); g.box(.08, .08, 4.3, .025, M(e + q * .02, -.27, -.2), { c: led, glow: 2.6 }); g.box(.2, .3, 4.3, .03, M(e - q * .08, -.45, -.2), { c: '#3a2f78', c2: '#574a9e', l: L.METAL, r: .5 }); g.warp(f, X => len > 1.5 ? h(X) : y); }
  // facade
  const W = rgb(wall), dv = [.45, .8, 1.4, 3, 6, 10, 20]; const nv = dv.findIndex(d => d > vis) + 1 || dv.length;
  skirt(c, skirtPath(t, FRONT, .1, .06, 2, 1.2), nv + 1, (_p, j, o) => { o.d = dv[Math.min(j, dv.length - 1)]; o.out = 0; }, t.bottom, { c: wall, l: L.BRICK, r: .85 }, (_p, _j, d, o) => { const k = 1 - .45 * smooth(1.5, 9, d); o.r = W[0] * k; o.g = W[1] * k; o.b = W[2] * lerp(1, k, .7); o.ao = lerp(.5, 1, smooth(.5, 1.5, d)); });
  // storeys: windows, cornices, pipes, vents and small signs
  const flH = 2.55; for (let bx = 0, n = Math.max(1, Math.floor((len - .5) / 2.25)), w = len / n; bx < n; bx++) {
    const x = a + (bx + .5) * w, g = c.g(x), top = Math.min(h(x - 1), h(x + 1), h(x)), kind = hash(bx + ti * 13, 2);
    for (let f = 0; top - 1.9 - f * flH > top - vis; f++) {
      const y = top - 1.95 - f * flH, k = hash(bx * 3 + f * 17, ti + 1), wx = x + (hash(bx, f) - .5) * .08; if (n > 1 && bx && kind > .86) continue;
      const lit = k < .62, id = lit ? Math.floor(k / .62 * 10) : 10 + Math.floor((k - .62) / .38 * 6), WW = Math.min(1.36, w - .5), WH = 1.5;
      const [u0, v0, u1, v1] = cell(id); g.quad([wx - WW / 2, y - WH / 2, FRONT + .03], [wx + WW / 2, y - WH / 2, FRONT + .03], [wx + WW / 2, y + WH / 2, FRONT + .03], [wx - WW / 2, y + WH / 2, FRONT + .03], { c: '#d5d5d5', l: L.WINDOWS, r: .15, glow: lit ? 1.15 : 0 }, [u0, v0, u1, v1]);
      const fr: Sty = { c: '#4a3f92', c2: '#8379cf', r: .5 }; for (const q of [-1, 1]) g.box(.12, WH + .2, .16, .03, M(wx + q * (WW / 2 + .04), y, FRONT + .06), fr); g.box(WW + .2, .12, .16, .03, M(wx, y + WH / 2 + .04, FRONT + .06), fr); g.box(.07, WH, .08, .02, M(wx, y, FRONT + .06), fr); if (!c.lo) g.box(WW, .07, .08, .02, M(wx, y + .1, FRONT + .06), fr);
      g.box(WW + .42, .14, .34, .04, M(wx, y - WH / 2 - .08, FRONT + .14), { c: '#8e84d6', c2: '#c5bdf4', r: .5 });
      if (k < .1 || (k > .3 && k < .36)) for (let i = 0; i < 5; i++) g.add(DOME8, M(wx - .5 + i * .25, y - WH / 2 - .01, FRONT + .2, 0, 0, 0, .14, .17, .11), { c: '#2f8f6a', c2: i % 2 ? '#ff7ac0' : '#6fdc8a', r: .8 });
      else if (k > .9) acUnit(g, wx, y - WH / 2 + .32, FRONT + .3, .85);
    }
    if (n > 1 && bx && kind > .86) { const L0 = Math.min(vis, 9), pc = '#7f86d8'; g.tube([[x, top - .7, FRONT + .2], [x, top - L0, FRONT + .2]], .13, 8, M(), { c: pc, r: .4, m: .4, l: L.METAL }); for (let d = 1.2; d < L0; d += 1.7) g.lathe([[.13, 0], [.19, .02], [.19, .14], [.13, .16]], 9, M(x, top - d, FRONT + .2), { c: '#b0b4ee', r: .35, m: .5 }); }
    if (bx && kind < .2 && !c.lo) sign3(c, g, x - w / 2, top - 1.8, FRONT + .1, Math.floor(kind * 40));
  }
  if (len > 6) for (let f = 0; f * flH < vis - 3; f++) run(5, (x0, x1) => { const x = (x0 + x1) / 2, g = c.g(x), fr = g.n; g.box(x1 - x0, .16, .2, .04, M(x, -3.18 - f * flH, FRONT + .06), { c: '#574aa4', c2: '#8f86dc', r: .6, l: L.STONE }); const y0 = h(x0), y1 = h(x1), m = Math.min(y0, y1); if (Math.abs(y0 - y1) < .02) g.warp(fr, () => m); else g.warp(fr, X => h(X)); });
}
export const DOME = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), DOME8 = new THREE.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2);
/** Air conditioner with fan grille. */
export function acUnit(g: Geo, x: number, y: number, z: number, s: number): void {
  g.box(.95 * s, .66 * s, .5 * s, .07, M(x, y, z), { c: '#8f96cc', c2: '#dfe3ff', r: .5, l: L.METAL }); g.cyl(.25 * s, .05, 14, M(x - .16 * s, y, z + .24 * s, Math.PI / 2, 0, 0), { c: '#38306e', r: .6 });
  for (let i = 0; i < 3; i++) g.box(.44 * s, .05 * s, .03, .01, M(x - .16 * s, y, z + .3 * s, 0, 0, i * Math.PI / 3), { c: '#b9bfee', r: .4 }); g.box(.05, .4 * s, .03, .01, M(x + .32 * s, y, z + .255 * s), { c: '#5b61a0' });
}
/** Projecting box sign with a glowing icon. */
export function sign3(c: Ctx, g: Geo, x: number, y: number, z: number, i: number): void {
  const ids = [ICON.FISH, ICON.MEOW, ICON.OPEN, ICON.MILK, ICON.CAT, ICON.PAW, ICON.YARN, ICON.HEART], id = ids[i % ids.length], s = .92, cs = ['#5af0ff', '#ff6ad5', '#ffd24a'][i % 3];
  g.box(s + .12, s + .12, .2, .07, M(x, y, z + .14), { c: '#2a1f5c', c2: '#4a3d92', r: .4 }); const q = s / 2 - .03, zz = z + .245; g.quad([x - q, y - q, zz], [x + q, y - q, zz], [x + q, y + q, zz], [x - q, y + q, zz], { c: '#d5d5d5', l: L.ICONS, glow: 1.9, r: .3 }, cell(id));
  for (const d of [-1, 1]) { g.box(s + .06, .05, .07, .02, M(x, y + d * (s / 2 + .03), z + .22), { c: cs, glow: 2.4 }); g.box(.05, s + .06, .07, .02, M(x + d * (s / 2 + .03), y, z + .22), { c: cs, glow: 2.4 }); } void c;
}
