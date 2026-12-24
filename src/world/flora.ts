/** Grass tufts, flowers and bushes: small stamps prepared once per track, then copied into the chunks. */
import * as THREE from 'three';
import type { Ctx } from './ctx';
import { Geo, M, lerp, mixc, type Sty } from './geo';

interface Kit { tufts: Geo[]; flowers: Geo[]; bush: Geo[]; shroom: Geo }
const kits = new WeakMap<Ctx, Kit>();

/** Curved blade: a flattened three-sided tube. */
function blade(g: Geo, x: number, z: number, h: number, lean: number, dir: number, w: number, c: string, c2: string): void {
  const n = 3, pts: [number, number, number][] = []; for (let i = 0; i < n; i++) { const k = i / (n - 1); pts.push([x + Math.cos(dir) * lean * k * k, h * k * (1 - .12 * k * lean), z + Math.sin(dir) * lean * k * k]); }
  const from = g.n; g.tube(pts, k => w * (k < .75 ? 1.05 : .05), 3, M(), { c, c2, r: .7 }); for (let i = from; i < g.n; i++) { g.m[i * 4 + 3] = Math.min(.49, .42 * (g.p[i * 3 + 1] / h)) * 255; g.nr[i * 3 + 1] = Math.abs(g.nr[i * 3 + 1]) + .55; const q = Math.hypot(g.nr[i * 3], g.nr[i * 3 + 1], g.nr[i * 3 + 2]); for (let k = 0; k < 3; k++) g.nr[i * 3 + k] /= q; }
}
function kit(c: Ctx): Kit {
  let k = kits.get(c); if (k) return k; const r = c.rr.bind(c), greens: [string, string][] = [['#4fae33', '#b9f05c'], ['#45a336', '#9fe64e'], ['#3f9c3c', '#c8f56a']];
  const tufts = [0, 1, 2, 3].map(i => { const g = new Geo(), [a, b] = greens[i % 3], n = c.lo ? 4 : 6; for (let j = 0; j < n; j++) blade(g, r(-.1, .1), r(-.06, .06), r(.26, .46), r(.08, .24), (j / n) * Math.PI * 2 + r(-.3, .3), r(.028, .042), a, b); return g; });
  const sph = new THREE.SphereGeometry(1, c.lo ? 6 : 8, c.lo ? 4 : 5), petal = (col: string, core: string, n: number, s: number) => {
    const g = new Geo(), h = .42, S: Sty = { c: '#3f9c3c', c2: '#7fce4c', r: .7 }; g.tube([[0, 0, 0], [.02, h * .5, .01], [0, h, .03]], .02, 4, M(), S); blade(g, 0, 0, .2, .16, .4, .035, '#3f9c3c', '#9fe64e'); blade(g, 0, 0, .17, .16, 3.4, .035, '#3f9c3c', '#9fe64e');
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.add(sph, M(Math.cos(a) * .095 * s, h + Math.sin(a) * .095 * s, .05, 0, 0, a, .08 * s, .052 * s, .026 * s), { c: mixc(col, '#ff9ac0', .12), c2: col, r: .55 }); }
    g.add(sph, M(0, h, .075, 0, 0, 0, .055 * s, .055 * s, .04 * s), { c: core, r: .5 }); for (let i = 0; i < g.n; i++) g.m[i * 4 + 3] = Math.min(.49, .3 * Math.max(0, g.p[i * 3 + 1] / .4)) * 255; return g;
  };
  const tulip = (col: string, top: string) => { const g = new Geo(); g.tube([[0, 0, 0], [.02, .2, .01], [0, .38, 0]], .022, 4, M(), { c: '#3f9c3c', c2: '#7fce4c' }); blade(g, 0, 0, .3, .12, .3, .04, '#3f9c3c', '#8fd84e'); blade(g, 0, 0, .26, .14, 3.3, .04, '#3f9c3c', '#8fd84e'); g.lathe([[0, 0], [.075, .03], [.1, .1], [.075, .19], [.05, .2], [0, .14]], 7, M(0, .37, 0), { c: col, c2: top, r: .45 }); for (let i = 0; i < g.n; i++) g.m[i * 4 + 3] = Math.min(.49, .3 * Math.max(0, g.p[i * 3 + 1] / .4)) * 255; return g; };
  const flowers = [petal('#ffffff', '#ffc62e', 7, 1), petal('#ff7f8f', '#fff0b0', 5, 1.15), petal('#ffd94a', '#e8833a', 6, 1), tulip('#e8364a', '#ff8a7a'), petal('#b48cff', '#fff0b0', 5, 1.05), petal('#ffffff', '#ffc62e', 7, 1.15)];
  const bush = [0, 1].map(i => { const g = new Geo(), s2 = new THREE.SphereGeometry(1, c.lo ? 8 : 12, c.lo ? 5 : 8), n = 7; for (let j = 0; j < n; j++) { const k = j / (n - 1) * 2 - 1, q = r(.26, .36) * (1 - .3 * Math.abs(k)); g.add(s2, M(k * .55, q * .72 + r(0, .16) * (1 - Math.abs(k)), r(-.14, .14), 0, r(0, 3), 0, q, q * .92, q), { c: '#2f8f3a', c2: i ? '#86d94a' : '#6fcf48', r: .8, jit: .06 }); }
    for (let j = 0; j < 9; j++) { const a = r(0, Math.PI), e = r(.2, 1.1); g.add(sph, M(Math.cos(a) * .6 * Math.cos(e * .7), .25 + Math.sin(e) * .32, .3 * Math.cos(e) + .1, 0, 0, 0, .045), { c: i ? '#ff5f6d' : '#fff', r: .4 }); } return g; });
  const shroom = new Geo(); shroom.lathe([[.0, 0], [.07, 0], [.055, .1], [.06, .2]], 8, M(), { c: '#f3dfc0', c2: '#fff6e6' }); shroom.lathe([[.05, .17], [.17, .15], [.19, .2], [.15, .3], [.07, .36], [0, .37]], 12, M(), { c: '#e23b35', c2: '#ff6a55', r: .3 }); for (const [a, e] of [[1.2, .5], [1.9, .9], [.4, .8], [2.6, .45], [1.5, 1.35]]) shroom.add(sph, M(Math.cos(a) * Math.cos(e) * .165, .2 + Math.sin(e) * .16, Math.sin(a) * Math.cos(e) * .165, 0, 0, 0, .032, .025, .032), { c: '#fff8ea' });
  kits.set(c, k = { tufts, flowers, bush, shroom }); return k;
}
export function tuft(c: Ctx, g: Geo, x: number, y: number, z: number, s: number): void { g.stamp(c.pick(kit(c).tufts), M(x, y, z, 0, c.rr(0, 6.3), 0, s), c.rr(.9, 1.1)); }
export function flower(c: Ctx, g: Geo, x: number, y: number, z: number, s: number): void { g.stamp(c.pick(kit(c).flowers), M(x, y, z, c.rr(-.25, -.05), c.rr(-.5, .5), c.rr(-.12, .12), s)); }
export function bush(c: Ctx, g: Geo, x: number, y: number, z: number, s: number): void { g.stamp(c.pick(kit(c).bush), M(x, y, z, 0, c.rr(-.4, .4), 0, s)); }
export function shroom(c: Ctx, g: Geo, x: number, y: number, z: number, s: number): void { g.stamp(kit(c).shroom, M(x, y, z, 0, c.rr(0, 6), c.rr(-.15, .15), s)); }
