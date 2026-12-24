/** Start arch with countdown lights, finish arch with flags and confetti cannons, chequered ground at both. */
import * as THREE from 'three';
import type { ThemeId } from '../core/types';
import { Ctx } from './ctx';
import { Geo, L, M, grid, mixc, rgb, type Sty } from './geo';
import { DOME, DOME8, torus } from './terrain';

const COL: Record<ThemeId, { a: string; a2: string; b: string; b2: string; trim: string }> = {
  meadow: { a: '#f0483c', a2: '#ff7a66', b: '#fff1d8', b2: '#ffffff', trim: '#ffcf2e' }, harbor: { a: '#ff7258', a2: '#ffa085', b: '#fff0d6', b2: '#ffffff', trim: '#1fb0b8' }, neon: { a: '#7a35c8', a2: '#b06af0', b: '#3a2f78', b2: '#8175d0', trim: '#2ee6ff' },
};
/** Puffy candy-striped post. */
function post(c: Ctx, g: Geo, x: number, y: number, z: number, h: number, r: number): void {
  const C = COL[c.theme], n = c.theme === 'neon', seg = c.lo ? 12 : 18, rows = c.lo ? 10 : 20, sub = c.lo ? 2 : 4, ns = 4, cols = [C.a2, C.b2].map(rgb);
  const gr = grid(ns * (sub + 1) + 1, rows + 1, (i, j, o) => { const s = Math.floor(i / (sub + 1)), u = Math.min(ns, s + (i % (sub + 1)) / sub), k = j / rows, a = (u / ns + k * h * .16) * Math.PI * 2, q = r * (1.12 - .12 * k); o.x = x + Math.sin(a) * q; o.z = z + Math.cos(a) * q; o.y = y + h * k; });
  for (let i = 0; i < gr.nu; i++) for (let j = 0; j <= rows; j++) { const q = (i * gr.nv + j) * 3, dx = gr.p[q] - x, dz = gr.p[q + 2] - z, l = Math.hypot(dx, dz); gr.n[q] = dx / l; gr.n[q + 1] = 0; gr.n[q + 2] = dz / l; }
  g.addGrid(gr, null, { c: '#fff', r: .35, glow: n ? .35 : 0 }, undefined, (i, j, o) => { const q = cols[Math.floor(Math.min(i, ns * (sub + 1) - 1) / (sub + 1)) % 2]; o.r = q[0]; o.g = q[1]; o.b = q[2]; o.ao = Math.min(1, .55 + j / rows * 3); });
  g.lathe([[r * 1.1, 0], [r * 1.9, .03], [r * 2, .16], [r * 1.7, .3], [r * 1.15, .36]], seg, M(x, y, z), { c: C.a, c2: C.a2, r: .4 }); g.lathe([[r * 1.0, 0], [r * 1.5, .06], [r * 1.5, .24], [r, .3]], seg, M(x, y + h - .3, z), { c: C.trim, r: .35, glow: n ? 2 : .1 });
}
/** Chequered carpet across the lanes with raised side trims. */
function carpet(c: Ctx, x: number, w: number): void {
  const n = Math.max(2, Math.ceil(w)), g = c.g(x), h = (q: number) => c.ground(q) ?? 0; g.addG(grid(n + 1, 2, (i, j, o) => { o.x = x + w * i / n; o.y = h(o.x) + .014; o.z = j ? -2.2 : 2.02; }), { c: '#ffffff', l: L.CHECKER, r: .5, glow: c.theme === 'neon' ? .22 : 0 }, (i, j) => [i / n * w / 4.2, j * 1.005]);
}
const flagCol: Record<ThemeId, string[]> = { meadow: ['#ff5d4f', '#ffd23a', '#35b9d6', '#fff4e2', '#5cc04a'], harbor: ['#ff7258', '#fff0d6', '#1fb0b8', '#ffc931'], neon: ['#ff4fc8', '#2ee6ff', '#ffd23a', '#a06aff'] };
function bunting(c: Ctx, g: Geo, a: [number, number, number], b: [number, number, number], sag: number): void {
  const n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .55)), P = (k: number): [number, number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k]; g.tube(Array.from({ length: n + 1 }, (_, i) => P(i / n)), .022, 4, M(), { c: '#fff4e2' });
  const F = flagCol[c.theme]; for (let i = 0; i < n; i++) { const p = P((i + .5) / n), s = .19, st: Sty = { c: F[i % F.length], r: .6, sway: .3, glow: c.theme === 'neon' ? .9 : 0 }; for (const q of [1, -1]) g.quad([p[0] - s * q, p[1], p[2]], [p[0] - s * .05 * q, p[1] - .46, p[2] + .02], [p[0] + s * .05 * q, p[1] - .46, p[2] + .02], [p[0] + s * q, p[1], p[2]], st); }
}
/** Waving pennant made of a grid, two-sided. */
export function flag(g: Geo, x: number, y: number, z: number, w: number, h: number, sty: Sty, checker = false, n = 10): void {
  for (const q of [1, -1]) { const from = g.n; g.addG(grid(n + 1, 4, (i, j, o) => { const k = q > 0 ? i / n : 1 - i / n; o.x = x + w * k; o.y = y - h * (1 - j / 3) * (checker ? 1 : 1 - .5 * k) - h * (checker ? 0 : .25) * k; o.z = z + q * .012; }), { ...sty, l: checker ? L.CHECKER : sty.l, sway: .51 }, (i, j) => [(q > 0 ? i / n : 1 - i / n) * w / 1.9, j / 3 * h / 1.9]); for (let i = from; i < g.n; i++) g.m[i * 4 + 3] = (.503 + .4 * (g.p[i * 3] - x) / w) * 255; }
}
function bannerBoard(c: Ctx, X: number, y: number, z: number, w: number, h: number, half: 0 | 1): void {
  const g = c.g(X), C = COL[c.theme], n = c.theme === 'neon', s = c.sign(X), v0 = half ? 0 : .5, N = 16, bulge = (u: number) => .35 * (1 - u * u), arc = (u: number) => .28 * (1 - u * u);
  s.addG(grid(N + 1, 2, (i, j, o) => { const u = i / N * 2 - 1; o.x = X + u * w / 2; o.y = y + arc(u) + (j - .5) * h; o.z = z + .13 + bulge(u); }), { c: '#ffffff', r: .5 }, (i, j) => [i / N, v0 + .004 + j * .492]);
  const rail = (d: number, r: number, S: Sty) => g.tube(Array.from({ length: N + 1 }, (_, i) => { const u = i / N * 2 - 1; return [X + u * (w / 2 + .1), y + arc(u) + d, z + .1 + bulge(u)] as [number, number, number]; }), r, 8, M(), S);
  rail(h / 2 + .06, .13, { c: C.trim, r: .3, glow: n ? 2.4 : .08 }); rail(-h / 2 - .06, .13, { c: C.trim, r: .3, glow: n ? 2.4 : .08 }); g.addG(grid(N + 1, 2, (i, j, o) => { const u = 1 - i / N * 2; o.x = X + u * w / 2; o.y = y + arc(u) + (j - .5) * h; o.z = z - .05 + bulge(u); }), { c: C.a });
  for (let i = 0; i < 11; i++) { const u = i / 10 * 2 - 1; for (const d of [-1, 1]) g.add(DOME8, M(X + u * (w / 2 - .1), y + arc(u) + d * (h / 2 + .06), z + .21 + bulge(u), Math.PI / 2, 0, 0, .065), { c: '#fff2c4', glow: 2.6 }); }
  // cat ears on top: the brand of the race
  for (const q of [-1, 1]) { const u = q * .66, sh = new THREE.Shape(); sh.moveTo(-.62, 0); sh.quadraticCurveTo(-.5, .75, q * .28, 1.12); sh.quadraticCurveTo(.56, .7, .62, 0); const ex = new THREE.ExtrudeGeometry(sh, { depth: .16, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 2, curveSegments: 6 }); g.add(ex, M(X + u * w / 2, y + arc(u) + h / 2 + .08, z + bulge(u) - .06, 0, 0, -q * .12), { c: C.a, c2: C.a2, r: .4 }); g.add(ex, M(X + u * w / 2, y + arc(u) + h / 2 + .13, z + bulge(u) + .12, 0, 0, -q * .12, .56, .62, .7), { c: '#ff9ab0', c2: '#ffc2cc', r: .5, glow: n ? .8 : 0 }); }
}
function cannon(c: Ctx, x: number, y: number, z: number, dir: number): void {
  const g = c.g(x), C = COL[c.theme]; const T = M(x, y + .42, z, 0, 0, -dir * .5), w = (A: THREE.Matrix4) => T.clone().multiply(A), n = c.theme === 'neon';
  g.lathe([[0, -.42], [.26, -.36], [.32, -.12], [.25, .5], [.34, .56], [.36, .7], [.27, .72], [.22, .6], [.2, .1]], 16, w(M()), { c: C.a, c2: C.a2, r: .35 }); g.lathe([[.29, 0], [.33, .03], [.33, .13], [.29, .16]], 16, w(M(0, .12, 0)), { c: C.trim, r: .3, glow: n ? 2 : .1 }); g.add(DOME, w(M(0, .52, 0, 0, 0, 0, .23, .14, .23)), { c: '#ffe27a', c2: '#ff8ac0', glow: .6 });
  for (const q of [-1, 1]) { g.add(torus(c, .22, .07), M(x, y + .28, z + q * .34), { c: '#fff4e2', r: .4 }); g.add(DOME8, M(x, y + .28, z + q * .4, q * Math.PI / 2, 0, 0, .08), { c: C.trim }); }
}

export interface Gates { lamps: THREE.Mesh | null; setLight(n: number): void; update(dt: number): void; dispose(): void }
export function buildGates(c: Ctx): Gates {
  const lv = c.level, C = COL[c.theme], n = c.theme === 'neon', zb = -2.35;
  // ── start ──
  const x = lv.startX + 1.3, y = c.ground(x) ?? 0, hw = 4.5; for (const q of [-1, 1]) { const px = x + q * hw; post(c, c.g(px), px, y - .02, zb, 4.9, .27); const g = c.g(px); g.add(new THREE.SphereGeometry(.34, 14, 10), M(px, y + 5.1, zb), { c: C.trim, r: .25, glow: n ? 1.6 : .1 }); }
  carpet(c, lv.startX + .55, 2.1); bannerBoard(c, x, y + 4.5, zb + .1, hw * 2 - .7, 1.75, 0); const g = c.g(x);
  bunting(c, g, [x - hw, y + 4.4, zb], [x - hw - 6, y + 2.6, zb - .3], .7); bunting(c, g, [x + hw, y + 4.4, zb], [x + hw + 6, y + 2.6, zb - .3], .7); for (const q of [-1, 1]) { const px = x + q * (hw + 6); c.g(px).cyl(.08, 2.7, 8, M(px, c.ground(px) ?? 0, zb - .3), { c: C.b2, r: .5 }); c.g(px).add(DOME, M(px, (c.ground(px) ?? 0) + 2.7, zb - .3, 0, 0, 0, .13), { c: C.trim }); }
  // countdown lamps: a hanging bar under the banner
  const ly = y + 3.22; g.box(3.5, .78, .34, .16, M(x, ly, zb + .42), { c: '#3a2c48', c2: '#5e4a72', r: .35 }); for (const q of [-1.2, 1.2]) g.box(.12, .3, .12, .03, M(x + q, ly + .46, zb + .42), { c: C.b2, r: .4 }); for (let i = 0; i < 4; i++) g.add(torus(c, .29, .05), M(x + (i - 1.5) * .8, ly, zb + .6), { c: '#1f1630', r: .4 });
  const lampG = new Geo(); for (let i = 0; i < 4; i++) lampG.add(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M((i - 1.5) * .8, 0, 0, Math.PI / 2, 0, 0, .27, .13, .27), { c: i < 3 ? '#ff4030' : '#3dff6a', r: .25 }); const lg = lampG.build(), lamps = new THREE.Mesh(lg); lamps.position.set(x, ly, zb + .58);
  const mt = lg.attributes.aMat as THREE.BufferAttribute, co = lg.attributes.color as THREE.BufferAttribute, per = mt.count / 4, bright = ['#ff4030', '#ff4030', '#ff4030', '#3dff6a'].map(v => new THREE.Color(v)); let off = -1;
  const setLight = (k: number) => { for (let i = 0; i < 4; i++) { const on = k === 0 || (k > 0 && i < 4 - k && i < 3), col = k === 0 ? bright[3] : bright[i], d = on ? 1 : .22; for (let j = 0; j < per; j++) { mt.setX(i * per + j, on ? .62 : .0); co.setXYZ(i * per + j, col.r * d, col.g * d, col.b * d); } } mt.needsUpdate = co.needsUpdate = true; if (k === 0) off = 3; }; setLight(-1);
  // ── finish ──
  const fx = lv.finishX + .8, fy = c.ground(fx) ?? 0, fw = 5.6; carpet(c, lv.finishX, 3.2); for (const q of [-1, 1]) { const px = fx + q * fw; post(c, c.g(px), px, fy - .02, zb, 5.5, .32); const h = c.g(px); h.cyl(.07, 1.7, 8, M(px, fy + 5.4, zb), { c: C.b2, r: .4 }); h.add(DOME, M(px, fy + 7.1, zb, 0, 0, 0, .13), { c: C.trim, glow: n ? 2 : 0 }); flag(h, px + .05, fy + 7, zb, 1.7, 1, { c: '#ffffff', r: .6, glow: n ? .3 : 0 }, true); }
  bannerBoard(c, fx, fy + 5.15, zb + .1, fw * 2 - .9, 1.95, 1); const f = c.g(fx); f.box(fw * 2 - .7, .5, .26, .08, M(fx, fy + 3.86, zb + .3), { c: '#ffffff', l: L.CHECKER, s: 2, r: .45, glow: n ? .3 : 0 });
  for (const q of [-1, 1]) { cannon(c, fx + q * (fw - 1.15), fy, zb + .15, q * -1); cannon(c, fx + q * (fw + 1.2), fy, zb + .05, q); bunting(c, f, [fx + q * fw, fy + 5.2, zb], [fx + q * (fw + 7), fy + 3, zb - .3], .8); const px = fx + q * (fw + 7), gy = c.ground(px) ?? fy; c.g(px).cyl(.08, 3.1, 8, M(px, gy, zb - .3), { c: C.b2, r: .5 }); c.g(px).add(DOME, M(px, gy + 3.1, zb - .3, 0, 0, 0, .13), { c: C.trim }); }
  // podium steps with a golden fish trophy a little further on
  const tx = lv.finishX + 13, ty = c.ground(tx) ?? 0, tg = c.g(tx); for (const [i, dx, h] of [[0, 0, .95], [1, -1.55, .65], [2, 1.55, .45]] as const) tg.box(1.5, h, .9, .1, M(tx + dx, ty + h / 2, zb - .1), { c: mixc([C.trim, '#c9d3e0', '#e09a5a'][i], '#5a3a50', .15), c2: [C.trim, '#eef3fb', '#f0b47a'][i], r: .4, glow: n ? .3 : 0 });
  tg.lathe([[0, 0], [.34, .02], [.36, .1], [.12, .2], [.1, .42], [.3, .62], [.46, 1], [.5, 1.2], [.42, 1.2], [.36, .98], [.0, .7]], 18, M(tx, ty + .95, zb - .1), { c: '#f0960f', c2: '#ffdf55', r: .22, m: .5, glow: .3 }); for (const q of [-1, 1]) tg.add(torus(c, .22, .05), M(tx + q * .55, ty + 1.92, zb - .1), { c: '#ffc52e', r: .22, m: .5, glow: .3 });
  c.busy.push([x - hw - .8, x + hw + .8], [fx - fw - 2, fx + fw + 2], [tx - 3, tx + 3]);
  return { lamps, setLight, update(dt) { if (off > 0) { off -= dt; if (off <= 0) setLight(-1); } }, dispose() { lg.dispose(); } };
}
