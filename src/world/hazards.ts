/** Saws, spikes, crushers and swinging balls. Static parts go into the chunks; what moves is one mesh per hazard, posed by the sim's hazardPose(). */
import * as THREE from 'three';
import type { Hazard } from '../core/types';
import { hazardPose } from '../sim/index';
import { Ctx } from './ctx';
import { Geo, L, M, mixc, type Sty } from './geo';
import { DOME8, torus } from './terrain';
import { backPost } from './solids';

export interface HazardView { mesh: THREE.Mesh; h: Hazard; x0: number; x1: number }
const steel = (c: Ctx, k = 0): Sty => ({ c: mixc('#a9b4c8', c.pal.dark, .1 + k), c2: mixc('#f6f9ff', c.pal.dark, k), l: L.METAL, r: .3, m: .22 });
const RED = '#ff2014', RED2 = '#ff5238';

/** Three toothed discs on an axle, radius 1. */
function sawGeo(c: Ctx): THREE.BufferGeometry {
  const g = new Geo(), n = 12, sh = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = -i / n * 6.2832, b = -(i + .62) / n * 6.2832, d = -(i + .8) / n * 6.2832; if (!i) sh.moveTo(Math.cos(a) * .8, Math.sin(a) * .8); else sh.lineTo(Math.cos(a) * .8, Math.sin(a) * .8); sh.quadraticCurveTo(Math.cos((a + b) / 2) * .84, Math.sin((a + b) / 2) * .84, Math.cos(b) * 1, Math.sin(b) * 1); sh.quadraticCurveTo(Math.cos(d) * .95, Math.sin(d) * .95, Math.cos(d) * .82, Math.sin(d) * .82); }
  const ex = new THREE.ExtrudeGeometry(sh, { depth: .07, bevelEnabled: true, bevelThickness: .035, bevelSize: .035, bevelOffset: -.035, bevelSegments: 1, curveSegments: 2 }); const S = steel(c);
  for (const z of [.95, 0, -.95]) {
    g.add(ex, M(0, 0, z - .035), { ...S, c2: S.c, c: mixc(S.c2!, '#c9d3e6', .3), glow: c.theme === 'neon' ? .35 : .08 }); const f = z > .5;
    for (const q of f ? [1, -1] : [1]) { g.add(torus(c, .6, .055), M(0, 0, z + q * .07), { c: RED, glow: c.theme === 'neon' ? 2.4 : 1.5, r: .4 }); }
    if (f) { g.lathe([[.5, 0], [.5, .05], [.46, .08], [.2, .1], [.2, .16], [.16, .2], [0, .21]], 18, M(0, 0, z + .06, Math.PI / 2, 0, 0), { c: '#c81c1c', c2: '#ff4a30', r: .32, glow: c.theme === 'neon' ? 1 : .3 }); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832; g.add(DOME8, M(Math.cos(a) * .34, Math.sin(a) * .34, z + .13, Math.PI / 2, 0, 0, .055), { c: '#ffe9c8', r: .3, m: .4 }); } }
  }
  g.add(new THREE.CylinderGeometry(.13, .13, 3, 10), M(0, 0, -.35, Math.PI / 2, 0, 0), S); return g.build();
}
function spikes(c: Ctx, h: Extract<Hazard, { kind: 'spikes' }>): void {
  const g = c.g(h.x), n = Math.max(2, Math.round(h.w / .5)), up = h.dir === 'up' ? 1 : -1, W = h.w / n, S = steel(c), z0 = -1.75, z1 = 1.55, nz = c.lo ? 4 : 5, X = h.x + h.w / 2;
  g.box(h.w + .16, .17, z1 - z0 + .5, .07, M(X, h.y + up * .055, (z0 + z1) / 2), { c: '#a3161a', c2: '#f03626', r: .4, glow: c.theme === 'neon' ? .5 : .12 }); g.box(h.w + .02, .12, .06, .02, M(X, h.y + up * .055, z1 + .25), { c: '#ffd02e', l: L.STRIPES, s: 1.6, r: .45, glow: c.theme === 'neon' ? .7 : 0 });
  for (let i = 0; i < n; i++) for (let j = 0; j < nz; j++) { const x = h.x + (i + .5) * W + (j % 2 ? .06 : -.06), z = z0 + (j + .5) * (z1 - z0) / nz; g.lathe([[.21, .1], [.215, .15], [.13, .3], [.055, .5], [.014, .6], [0, .605]], c.lo ? 7 : 9, M(x, h.y, z, up > 0 ? 0 : Math.PI, 0, 0), { ...S, ao: 1 }); g.lathe([[.24, .1], [.27, .13], [.27, .18], [.22, .21]], c.lo ? 7 : 9, M(x, h.y, z, up > 0 ? 0 : Math.PI, 0, 0), { c: RED, glow: c.theme === 'neon' ? 1.6 : .9, r: .4 }); }
}
/** Grumpy steel-and-rubber stamp with cat ears; origin = lower-left corner of the box. */
function crusherGeo(c: Ctx, w: number, h: number): THREE.BufferGeometry {
  const g = new Geo(), X = w / 2, z0 = -1.75, z1 = 1.6, D = z1 - z0, Z = (z0 + z1) / 2, n = c.theme === 'neon', A = n ? ['#51438f', '#9384e6'] : c.theme === 'harbor' ? ['#7a6f86', '#c9bfd0'] : ['#8b7f96', '#d5cbd8'], bs: Sty = { c: A[0], c2: A[1], l: n ? L.METAL : L.STONE, r: .5, m: n ? .3 : 0 };
  g.box(w, h - .3, D, .2, M(X, .3 + (h - .3) / 2, Z), bs); g.box(w + .0, .4, D + .1, .1, M(X, .2, Z), { c: '#ffd02e', l: L.STRIPES, r: .45, s: 2, glow: n ? .6 : 0 });
  g.box(w - .2, .06, D - .2, .02, M(X, .03, Z), { c: '#4a2030' }); const m = Math.max(3, Math.round(w / .5)); for (let i = 0; i < m; i++) g.box(w / m * .6, .12, .12, .04, M((i + .5) * w / m, .06, z1 + .02), { c: '#e8edf6', r: .3, m: .4 });
  // the face
  const s = Math.min(w / 2.6, h / 2.2), fy = .42 + (h - .42) * .52, z = z1 + .01; for (const q of [-1, 1]) {
    g.add(new THREE.SphereGeometry(1, 14, 10), M(X + q * .52 * s, fy + .22 * s, z, 0, 0, 0, .34 * s, .27 * s, .1), { c: '#fff2b0', c2: '#ffd23a', glow: 1.5, r: .2 }); g.box(.09 * s, .36 * s, .06, .02, M(X + q * .49 * s, fy + .19 * s, z + .09), { c: '#2a1020', r: .2 }); g.box(.86 * s, .24 * s, .24, .07, M(X + q * .55 * s, fy + .47 * s, z + .06, 0, 0, q * .36), { ...bs, c: mixc(A[0], '#3a2030', .3), c2: A[0] });
    g.add(new THREE.ConeGeometry(.36 * s, .5 * s, 4, 1), M(X + q * (w / 2 - .4 * s), h + .16 * s, .6, 0, Math.PI / 4, 0, 1.15, 1, 1.5), { ...bs, c: A[1] }); g.add(new THREE.ConeGeometry(.2 * s, .32 * s, 4, 1), M(X + q * (w / 2 - .4 * s), h + .14 * s, .6 + .34 * s, 0, Math.PI / 4, 0), { c: '#ff8a9a', r: .6 });
    for (const k of [-1, 1]) g.box(.42 * s, .05 * s, .05, .02, M(X + q * .98 * s, fy - .2 * s + k * .1 * s, z + .03, 0, 0, q * k * .2), { c: '#fff4e6', r: .4 });
  }
  g.add(new THREE.SphereGeometry(1, 10, 7), M(X, fy - .06 * s, z + .04, 0, 0, 0, .13 * s, .09 * s, .1), { c: '#ff7f92', r: .3 }); g.box(1.15 * s, .32 * s, .06, .03, M(X, fy - .42 * s, z), { c: '#3a1226', r: .5 }); for (let i = 0; i < 5; i++) g.add(new THREE.ConeGeometry(.1 * s, .24 * s, 4), M(X + (i - 2) * .22 * s, fy - .36 * s - (i % 2) * .1 * s, z + .06, i % 2 ? 0 : Math.PI, 0, 0, 1, 1, .5), { c: '#fffaf0', r: .3 });
  for (const q of [.16, w - .16]) for (const y of [.62, h - .2]) g.add(DOME8, M(q, y, z1 - .02, Math.PI / 2, 0, 0, .07), { c: '#e8edf6', r: .25, m: .5 });
  // piston
  const T = steel(c); g.cyl(.3, 14, 14, M(X, h - .05, -.2), T); for (let y = .8; y < 9; y += .9) g.add(torus(c, .3, .045), M(X, h + y, -.2, Math.PI / 2, 0, 0), { c: RED, r: .4, glow: .3 }); g.lathe([[.62, 0], [.62, .14], [.5, .24], [.34, .28]], 14, M(X, h - .03, -.2), { c: '#b81c1c', c2: RED2, r: .4 }); return g.build();
}
function crusherFrame(c: Ctx, h: Extract<Hazard, { kind: 'crusher' }>): void {
  const g = c.g(h.x), X = h.x + h.w / 2, y = h.y + h.h + .75, fl = h.y - h.drop, n = c.theme === 'neon', F: Sty = n ? { c: '#3a2f78', c2: '#8175d0', l: L.METAL, r: .4, m: .3 } : { c: '#a9683e', c2: '#dba163', l: L.WOOD, r: .65 };
  g.box(h.w + 1, .62, 2.9, .12, M(X, y + .3, -.9), F); g.box(h.w + 1.04, .2, .08, .03, M(X, y + .3, .56), { c: '#ffd02e', l: L.STRIPES, s: 1.8, r: .45, glow: n ? .6 : 0 }); g.lathe([[.4, 0], [.52, .04], [.52, .2], [.4, .24]], 14, M(X, y + .56, -.2), { c: '#b81c1c', c2: RED2, r: .4 });
  for (const q of [-1, 1]) { backPost(c, X + q * (h.w / 2 + .3), y + .1, .2, -2.2); g.lathe([[0, 0], [.13, .02], [.15, .12], [.1, .2], [0, .24]], 10, M(X + q * (h.w / 2 + .3), y + .6, .1), { c: '#ff4a2e', glow: 3.4 }); }
  g.box(h.w + .1, .06, 3.5, .025, M(X, fl - .008, -.08), { c: '#ff3a24', l: L.STRIPES, r: .5, s: 2.2, glow: n ? .8 : .1 });
}
function swingerGeo(c: Ctx, len: number, r: number): THREE.BufferGeometry {
  const g = new Geo(), S = steel(c), z0 = -.95, z1 = .85, n = Math.round((len - r) / .3), step = (len - r * .8) / n, tg = new THREE.TorusGeometry(.13, .042, c.lo ? 5 : 6, c.lo ? 8 : 12);
  for (let i = 0; i < n; i++) g.add(tg, M(0, -(i + .5) * step, -.05, 0, i % 2 ? Math.PI / 2 : 0, 0, .85, 1.5, 1), S);
  // capsule-shaped ball reaching over all four lanes
  const body = new THREE.CapsuleGeometry(r * .8, (z1 - z0) - r * .6, 6, c.lo ? 12 : 18); g.add(body, M(0, -len, (z0 + z1) / 2, Math.PI / 2, 0, 0), { c: '#5b5570', c2: '#9a93b0', l: L.METAL, r: .32, m: .45 });
  const cone = new THREE.ConeGeometry(.19 * r / .8, .36 * r / .8, c.lo ? 6 : 8, 1), zs = [.62, -.05, -.72]; for (const z of zs) { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832 + (z ? .39 : 0); g.add(cone, M(Math.cos(a) * r * .9, -len + Math.sin(a) * r * .9, z, 0, 0, a - Math.PI / 2), { c: '#c3121a', c2: '#ff4a34', r: .3, glow: c.theme === 'neon' ? .9 : .25 }); } }
  for (const z of [.28, -.4]) g.add(torus(c, r * .8, .06), M(0, -len, z), { c: RED, glow: c.theme === 'neon' ? 2.4 : 1.5 });
  const fz = z1 + r * .28; for (const a of [0, 1.2566, 2.5133, 3.7699, 5.0265]) g.add(cone, M(Math.cos(a + .3) * r * .48, -len + Math.sin(a + .3) * r * .48, fz - .02, Math.sin(a + .3) * .6 + Math.PI / 2 - .5, 0, -Math.cos(a + .3) * .5, .8), { c: '#c3121a', c2: '#ff4a34', r: .3, glow: c.theme === 'neon' ? .9 : .25 }); g.add(cone, M(0, -len, z1 + r * .45, Math.PI / 2, 0, 0, .9), { c: '#c3121a', c2: '#ff4a34', r: .3, glow: c.theme === 'neon' ? .9 : .25 });
  g.lathe([[.0, 0], [.2, 0], [.24, .06], [.2, .16], [.1, .2], [.1, .34]], 12, M(0, -len + r * .72, -.05), { c: '#b81c1c', c2: RED2, r: .35 }); return g.build();
}
function swingerFrame(c: Ctx, h: Extract<Hazard, { kind: 'swinger' }>): void {
  const g = c.g(h.x), n = c.theme === 'neon', F: Sty = n ? { c: '#3a2f78', c2: '#8175d0', l: L.METAL, r: .4, m: .3 } : { c: '#a9683e', c2: '#dba163', l: L.WOOD, r: .65 }, f = c.ground(h.x, h.y);
  g.box(.42, .46, 3, .08, M(h.x, h.y + .28, -1.15), F); g.box(.46, .2, .06, .02, M(h.x, h.y + .28, .37), { c: '#ffd02e', l: L.STRIPES, s: 1.2, r: .4, glow: n ? .7 : 0 }); g.lathe([[.0, -.2], [.24, -.18], [.28, 0], [.24, .18], [0, .2]], 14, M(h.x, h.y, -.05, Math.PI / 2, 0, 0), { c: '#b81c1c', c2: RED2, r: .35 });
  if (f !== null) { backPost(c, h.x, h.y + .5, .24, -2.45); g.box(.16, 1.5, .16, .04, M(h.x, h.y - .45, -2, .75, 0, 0), F); } else { for (const q of [-.12, .12]) g.tube([[h.x + q, h.y + .5, -1.6], [h.x + q, h.y + 14, -1.9]], .05, 5, M(), { c: n ? '#8d83d8' : c.pal.rope, l: n ? L.METAL : L.SISAL, s: 1.2 }); }
  void DOME8;
}
function sawRail(c: Ctx, h: Extract<Hazard, { kind: 'saw' }>): void {
  const g = c.g(h.x), S = steel(c, .1), z = -2.02, m = h.motion, x1 = h.x + (m?.dx ?? 0), y1 = h.y + (m?.dy ?? 0), len = Math.hypot(x1 - h.x, y1 - h.y), a = Math.atan2(y1 - h.y, x1 - h.x), X = (h.x + x1) / 2, Y = (h.y + y1) / 2, base = c.ground(X, h.y + .5), near = base !== null && h.y - base < h.r;
  if (len > .1) { g.box(len + .7, .34, .2, .09, M(X, Y, z, 0, 0, a), { c: '#b81c1c', c2: RED2, r: .4 }); g.box(len + .36, .13, .08, .03, M(X, Y, z + .1, 0, 0, a), { c: '#3a2030', r: .4 }); const n = Math.max(2, Math.round(len / .8)); for (let i = 0; i <= n; i++) g.add(DOME8, M(h.x + (x1 - h.x) * i / n + Math.sin(a) * .235, h.y + (y1 - h.y) * i / n - Math.cos(a) * -.0 + .12 * Math.cos(a), z + .1, Math.PI / 2, 0, 0, .035), { c: '#ffd9a0', glow: 2 }); }
  else g.lathe([[0, 0], [.32, 0], [.34, .1], [.26, .2], [.0, .22]], 14, M(h.x, h.y, z - .02, Math.PI / 2, 0, 0), S);
  if (near) { // slots in the ground
    const lo = Math.min(h.x, x1), hi = Math.max(h.x, x1), half = Math.sqrt(Math.max(.05, h.r * h.r - (h.y - base!) ** 2)) + .08; const W = hi - lo + half * 2, n = c.theme === 'neon'; g.box(W + .34, .04, 2.62, .016, M(X, base! + .002, 0), { c: '#b81c1c', c2: RED2, r: .4, glow: n ? .7 : .12 }); g.box(W + .14, .044, 2.42, .016, M(X, base! + .006, 0), { c: '#4a2a3a', c2: '#5e3a4a', r: .5, l: L.METAL }); for (const zz of [.95, 0, -.95]) g.box(W, .05, .2, .012, M(X, base! + .008, zz), { c: '#170a14', r: .6, ao: .5 });
  } else for (const q of len > 2 ? [h.x, x1] : [X]) { const y = q === h.x ? h.y : q === x1 ? y1 : Y; if (c.ground(q, y) !== null) backPost(c, q, y + .1, .13, z - .1); }
}

export function buildHazards(c: Ctx, mat: THREE.Material, root: THREE.Object3D): HazardView[] {
  const out: HazardView[] = [], cache = new Map<string, THREE.BufferGeometry>(), geo = (k: string, f: () => THREE.BufferGeometry) => { let g = cache.get(k); if (!g) cache.set(k, g = f()); return g; };
  const add = (h: Hazard, g: THREE.BufferGeometry, x0: number, x1: number) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; root.add(m); out.push({ mesh: m, h, x0, x1 }); return m; };
  for (const h of c.level.hazards) switch (h.kind) {
    case 'saw': { sawRail(c, h); const d = h.motion?.dx ?? 0, m = add(h, geo('saw', () => sawGeo(c)), h.x + Math.min(0, d) - h.r, h.x + Math.max(0, d) + h.r); m.scale.set(h.r, h.r, 1); break; }
    case 'spikes': spikes(c, h); break;
    case 'crusher': crusherFrame(c, h); add(h, geo(`c${h.w}|${h.h}`, () => crusherGeo(c, h.w, h.h)), h.x, h.x + h.w); break;
    case 'swinger': swingerFrame(c, h); add(h, geo(`s${h.len}|${h.r}`, () => swingerGeo(c, h.len, h.r)), h.x - h.len, h.x + h.len); break;
  }
  return out;
}
export function poseHazard(v: HazardView, t: number): void {
  const h = v.h, p = hazardPose(h, t), m = v.mesh;
  if (h.kind === 'swinger') { m.position.set(h.x, h.y, 0); m.rotation.z = p.angle; }
  else if (h.kind === 'saw') { m.position.set(p.x, p.y, 0); m.rotation.z = p.angle; }
  else if (h.kind === 'crusher') { const j = Math.abs(p.angle) > 0 ? p.angle * 1.6 : 0, X = h.w / 2, Y = h.h / 2; m.rotation.z = p.angle * .5; m.position.set(p.x + j * .4 + X - (X * Math.cos(p.angle * .5) - Y * Math.sin(p.angle * .5)), p.y + Y - (X * Math.sin(p.angle * .5) + Y * Math.cos(p.angle * .5)), 0); }
}
