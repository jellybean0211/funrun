/** Blocks by look and theme, and one-way platforms. All builders work in level coordinates; moving solids are offset as a whole. */
import * as THREE from 'three';
import type { Block, Motion, Platform } from '../core/types';
import { Ctx, hash, wob } from './ctx';
import { Geo, L, M, RAW, clamp, grid, mixc, rgb, type Sty } from './geo';
import { sisalPost } from './sisal';
import { DOME8, ground, planks, drape, sweepTop, torus, turfProfile, turfTint } from './terrain';
import { flower, tuft } from './flora';
import { ICON, cell } from './textures';

export const ZF = 1.95, ZB = -2.35, ZD = ZF - ZB, ZM = (ZF + ZB) / 2;
/** Flat icon plate facing the viewer. */
export function plate(c: Ctx, g: Geo, icon: number, x: number, y: number, z: number, s: number, rim = '#ffffff', rot = 0): void {
  const n = c.theme === 'neon'; g.box(s + .12, s + .12, .1, .045, M(x, y, z, 0, 0, rot), { c: n ? '#3a2d7a' : mixc(rim, '#a08070', .3), c2: n ? '#6a5cc0' : rim, r: .45 });
  const q = s / 2, C = Math.cos(rot), S = Math.sin(rot), P = (a: number, b: number) => [x + a * C - b * S, y + a * S + b * C, z + .056]; g.quad(P(-q, -q), P(q, -q), P(q, q), P(-q, q), { c: RAW, l: L.ICONS, r: .45, glow: n ? 1.6 : 0 }, cell(icon));
}
/** Post behind the lanes from y down to the ground (or a stub into the pit). */
export function backPost(c: Ctx, x: number, y: number, r: number, z = -2.42): void {
  const f = c.ground(x, y) ?? y - 14, g = c.g(x), h = y - f; if (h < .2) return; const n = c.theme;
  g.cyl(r, h, 10, M(x, f, z), n === 'neon' ? { c: '#4a3f92', c2: '#8d83d8', r: .4, m: .3, l: L.METAL } : { c: '#a9683e', c2: '#d3965c', l: L.WOOD, r: .7 }); g.lathe([[r, 0], [r * 1.5, .04], [r * 1.5, .2], [r, .28]], 10, M(x, f, z), { c: c.pal.sisalTrim, r: .5 });
}
const arrowFor = (m: Motion) => Math.abs(m.dy) > Math.abs(m.dx) ? ICON.UP : ICON.ARROW;

// ───────────────────────── crates ─────────────────────────
function crate(c: Ctx, g: Geo, x: number, y: number, w: number, h: number, seed: number): void {
  const nx = Math.max(1, Math.round(w / 1.4)), ny = Math.max(1, Math.round(h / 1.4)), W = w / nx, H = h / ny, n = c.theme === 'neon', D = 1.3, ic = [ICON.FISH, ICON.PAW, ICON.BONE, ICON.CAT, ICON.MILK, ICON.HEART, ICON.YARN];
  const tone = n ? [['#5147a0', '#8278d4'], ['#5a3f98', '#9a78d6']] : c.theme === 'harbor' ? [['#c98a55', '#edbd80'], ['#3f8f96', '#69bfc0']] : [['#c98a50', '#f0c07c'], ['#d08f52', '#f4c988']];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < 3; k++) {
    const s = seed * 7 + i * 3 + j * 5 + k, X = x + (i + .5) * W + (k ? (hash(s, 1) - .5) * .06 : 0), Y = y + (j + .5) * H, Z = 1.2 - k * 1.32, [a, b] = tone[(seed + i + j) % 2 === 0 ? 0 : hash(s, 4) > .7 ? 1 : 0], body: Sty = { c: a, c2: b, l: n ? L.METAL : L.WOOD, r: n ? .4 : .65, m: n ? .25 : 0, jit: .05, ao: .92 }, trim: Sty = n ? { c: '#8f86dc', c2: '#c4bcff', r: .35, m: .3, l: L.METAL } : { c: mixc(b, '#8a5230', .35), c2: mixc(b, '#fff0d0', .25), l: L.WOOD, r: .6 };
    const from = g.n, bw = .19 * Math.min(W, H) / 1.4; g.box(W - .1, H - .1, D - .08, .03, M(0, 0, 0), { ...body, ao: .78 });
    if (!n && k === 0) for (let q = 1; q < 4; q++) g.box(W - .2, .018, .02, .004, M(0, -H / 2 + q * H / 4, D / 2 - .035), { c: '#5b3524', r: 1, ao: .4 });
    for (const q of [-1, 1]) { g.box(W, bw, D, .035, M(0, q * (H - bw) / 2, 0), k ? { ...trim, ao: .8 } : trim); if (k === 0) { g.box(bw, H - bw * 2 + .02, .1, .03, M(q * (W - bw) / 2, 0, D / 2 - .05), trim); } }
    if (k === 0) for (const p of [-1, 1]) for (const q of [-1, 1]) { if (n) g.box(.26, .26, .06, .025, M(p * (W / 2 - .13), q * (H / 2 - .13), D / 2 + .02), { c: '#2ee6ff', glow: 1.7 }); else { g.box(.3, .3, .05, .02, M(p * (W / 2 - .145), q * (H / 2 - .145), D / 2 + .015), { c: c.pal.sisalTrim, c2: mixc(c.pal.sisalTrim, '#ffffff', .15), r: .4 }); g.add(DOME8, M(p * (W / 2 - .145), q * (H / 2 - .145), D / 2 + .035, Math.PI / 2, 0, 0, .05), { c: '#fff0d8', r: .3, m: .3 }); } }
    for (const q of [-1, 1]) g.box(.03, H - bw * 2, D - .1, .01, M(q * (W / 2 - .04), 0, 0), trim);
    if (k === 0) { const sz = Math.min(W, H) * .5; plate(c, g, ic[Math.floor(hash(s, 9) * ic.length)], 0, 0, D / 2 - .02, sz, n ? '#fff' : '#fff0d8', (hash(s, 5) - .5) * .12); }
    const ry = k ? (hash(s, 2) - .5) * .08 : 0, C = Math.cos(ry), S = Math.sin(ry); for (let q = from; q < g.n; q++) { const px = g.p[q * 3], pz = g.p[q * 3 + 2], nx0 = g.nr[q * 3], nz0 = g.nr[q * 3 + 2]; g.p[q * 3] = X + px * C + pz * S; g.p[q * 3 + 1] += Y; g.p[q * 3 + 2] = Z - px * S + pz * C; g.nr[q * 3] = nx0 * C + nz0 * S; g.nr[q * 3 + 2] = -nx0 * S + nz0 * C; }
  }
}

// ───────────────────────── scratching-post towers ─────────────────────────
function pillar(c: Ctx, g: Geo, x: number, y: number, w: number, h: number, mot?: Motion): void {
  const P = c.pal, X = x + w / 2, n = c.theme === 'neon', plush = n ? '#7a3fd0' : c.theme === 'harbor' ? '#1fa3a8' : '#35b2d8', r = Math.min(.36, w * .24);
  g.box(w - .08, h - .3, ZD - .3, .1, M(X, y + h / 2, ZM - .1), { c: mixc(P.sisal, '#8a5a34', .25), c2: P.sisal, l: L.SISAL, r: .95, s: 3, flip: h >= ZD - .3 && h >= w });
  sisalPost(c, g, x + r - .01, ZF - r + .16, y + .2, y + h - .3, r, -1); sisalPost(c, g, x + w - r + .01, ZF - r + .16, y + .2, y + h - .3, r, 1);
  // plush cap and foot
  g.box(w + .06, .4, ZD + .35, .16, M(X, y + h - .2, ZM + .06), { c: mixc(plush, '#20104a', .25), c2: mixc(plush, '#ffffff', .18), r: .95, s: 2, glow: n ? .25 : 0 }); g.box(w + .04, .34, ZD + .3, .13, M(X, y + .17, ZM + .06), { c: mixc(plush, '#20104a', .35), c2: plush, r: .95, s: 2 });
  g.box(w + .1, .07, ZD + .4, .03, M(X, y + h - .42, ZM + .06), { c: '#fff4e0', c2: P.sisalTrim, r: .5, glow: n ? 1.4 : 0 });
  if (w > 2) {
    const z = ZF + .02; plate(c, g, mot ? arrowFor(mot) : ICON.UP, X, y + Math.min(h - 1, 2.1), z, Math.min(1, w - 1.4), '#fff0d8');
    for (let q = y + 3.5; q < y + h - 1; q += 1.7) for (let i = -1; i <= 1; i++) g.box(.07, .95, .04, .02, M(X + i * .22 + .1 * Math.sin(q), q, ZF - .06, 0, 0, -.3), { c: mixc(P.sisal, '#7a4426', .7), ao: .7 });
  }
  // pompon on a string
  if (h > 2.5) { const px = x + w * .5, py = y + h - .4, l = Math.min(1.1, h * .3); g.tube([[px, py, ZF + .28], [px + .04, py - l * .5, ZF + .34], [px, py - l, ZF + .32]], .018, 4, M(), { c: '#fff4e0' }); g.add(new THREE.SphereGeometry(.17, 10, 8), M(px, py - l - .12, ZF + .32), { c: P.sisalTrim, c2: mixc(P.sisalTrim, '#ffffff', .35), r: .95, l: L.SISAL, s: .7 }); }
}

// ───────────────────────── things to slide under ─────────────────────────
function ceiling(c: Ctx, g: Geo, x: number, y: number, w: number, h: number, seed: number): void {
  const X = x + w / 2, sh = Math.min(.4, h * .3), n = c.theme === 'neon', yb = y + sh, top = y + h, H = h - sh;
  // the warning edge: a fat striped bumper right above the gap
  g.box(w + .04, sh, ZD + .1, .11, M(X, y + sh / 2, ZM + .05), { c: '#ffd02e', l: L.STRIPES, r: .4, s: 2.6, glow: n ? .55 : 0 }); g.quad([x + .1, y + .012, ZB + .1], [x + w - .1, y + .012, ZB + .1], [x + w - .1, y + .012, ZF - .1], [x + .1, y + .012, ZF - .1], { c: '#5a4038', ao: .4 });
  const nl = Math.max(1, Math.round(w / 3)); for (let i = 0; i < nl; i++) { const lx = x + (i + .5) * w / nl; g.lathe([[0, -.16], [.1, -.13], [.13, -.04], [.1, 0]], 10, M(lx, y + .01, -1.95), { c: n ? '#5af0ff' : '#ffd98a', glow: 3.2 }); }
  if (c.theme === 'meadow') {
    // clipped flowering hedge in a planter
    const nx = Math.max(6, Math.ceil(w / (c.lo ? .5 : .24))), prof = [[ZB + .12, 0], [ZB - .02, H * .5], [ZB + .08, H - .16], [ZB + .3, H], [-1, H], [0, H], [1, H], [ZF - .22, H], [ZF - .03, H - .1], [ZF + .05, H - .3], [ZF + .04, H * .62], [ZF + .04, H * .4], [ZF + .02, H * .2], [ZF - .1, 0]], s: Sty = { c: '#4aa83a', l: L.TURF, r: .8, s: 2.4 }, C1 = rgb('#8bd64a'), C2 = rgb('#3c9440');
    g.addG(grid(nx + 3, prof.length, (i, jj, o) => { const j = prof.length - 1 - jj, k = clamp((i - 1) / nx), end = i === 0 || i === nx + 2, [z, yy] = prof[j], b = j > 8 || j < 2 ? .06 * wob((x + k * w) * 5.1, j * 2.3) + .05 * wob((x + k * w) * 9.7, j * 4.1) : 0; o.x = x + .03 + k * (w - .06) + (end ? 0 : (i === 1 ? -.03 : i === nx + 1 ? .03 : 0)); o.y = yb + (end ? H * .45 + (yy - H * .45) * .05 : yy); o.z = (end ? ZM + (z - ZM) * .05 : z) + b; }), s, (i, j) => [i * .25, -j * .12], (_i, jj, o) => { const j = prof.length - 1 - jj, k = j >= 3 && j <= 7 ? 1 : j === 8 || j === 2 ? .7 : .25; o.r = C2[0] + (C1[0] - C2[0]) * k; o.g = C2[1] + (C1[1] - C2[1]) * k; o.b = C2[2] + (C1[2] - C2[2]) * k; o.ao = j >= 12 || j === 0 ? .55 : j === 11 ? .85 : 1; });
    g.box(w + .1, .16, ZD + .26, .06, M(X, yb + .02, ZM + .05), { c: '#b06c3c', c2: '#e0a566', l: L.WOOD, r: .6 });
    const sph = new THREE.SphereGeometry(1, 7, 5); for (let q = x + .3; q < x + w - .2; q += c.rr(.28, .75)) { const yy = yb + c.rr(.25, H - .15), col = c.pick(['#ffffff', '#ff7f9a', '#ffd94a', '#ff6a5a']), z = ZF + .07, R = c.rr(.055, .085); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + q; g.add(sph, M(q + Math.cos(a) * R, yy + Math.sin(a) * R, z, 0, 0, 0, R * .75, R * .75, .035), { c: col, r: .6 }); } g.add(sph, M(q, yy, z + .02, 0, 0, 0, R * .55), { c: '#ffc62e' }); }
  } else if (c.theme === 'harbor') {
    const cols = seed % 2 ? ['#2f9ba0', '#4bb9b6'] : ['#ff8468', '#ffa587'], m = Math.max(1, Math.round(H / .42)), bh = H / m;
    for (let i = 0; i < m; i++) g.box(w - .04, bh - .015, .16, .03, M(X, yb + (i + .5) * bh, ZF - .06 + (i % 2 ? .02 : 0), -.05, 0, 0), { c: cols[0], c2: cols[1], l: L.WOOD, r: .6, jit: .05 });
    for (const e of [x + .06, x + w - .06]) { g.box(.16, H, ZD, .04, M(e, yb + H / 2, ZM), { c: '#e8d9c0', c2: '#fff4e2', l: L.WOOD, r: .6 }); }
    planks(c, () => top, x, x + w, ZB, ZF + .16, .14, g); const np = Math.floor((w - 2.6) / 2.4); if (H > .7) for (let i = 0; i < np; i++) { const px = x + 2.6 + (i + .5) * (w - 3) / np, py = yb + H * .47, R = Math.min(.36, H * .3); g.add(torus(c, R, .075), M(px, py, ZF + .05), { c: '#fff4e2', r: .35 }); g.add(new THREE.CircleGeometry(R, 16), M(px, py, ZF + .04), { c: '#ffcf7a', c2: '#ffe8b0', glow: .9, r: .2 }); }
  } else {
    g.box(w - .08, H, ZD, .07, M(X, yb + H / 2 - .003, ZM), { c: '#2f256a', c2: '#5a4cb0', l: L.METAL, r: .4, m: .2 }); for (const e of [yb + .1, top - .1]) g.box(w - .02, .07, .08, .02, M(X, e, ZF + .01), { c: seed % 2 ? '#ff4fc8' : '#2ee6ff', glow: 2.6 });
    const s = Math.min(H - .26, 1.5), rows = Math.max(1, Math.floor((H - .1) / (s + .25))), cn = Math.floor((w - 1.9) / (s + .3)), ids = [ICON.FISH, ICON.CHEV, ICON.CAT, ICON.MEOW, ICON.CHEV, ICON.PAW, ICON.MILK]; if (s > .5) for (let r = 0; r < rows; r++) for (let i = 0; i < cn; i++) plate(c, g, ids[(i + r * 3 + seed) % ids.length], x + 1.8 + (i + .5) * (w - 2) / cn, yb + (r + .5) * H / rows, ZF + .02, s);
    for (let i = 0; i <= Math.floor(w / 2.2); i++) g.box(.08, H - .1, .06, .02, M(x + .1 + i * (w - .2) / Math.floor(w / 2.2), yb + H / 2, ZF + .01), { c: '#8d83d8', r: .4 });
  }
  if (H > .55) { const s = Math.min(.86, H - .22); plate(c, g, ICON.DUCK, x + s * .5 + .2, yb + H * .48, ZF + .14, s, '#fff0d8'); }
  if (!c.into) for (const e of w > 3 ? [x + .5, X, x + w - .5] : [X]) backPost(c, e, y + .1, .17); 
}

// ───────────────────────── big solids ─────────────────────────
/** Shipping container. */
function container(c: Ctx, g: Geo, x: number, y: number, w: number, h: number, seed: number, hung: boolean): void {
  const cs = [['#d94f3d', '#ff7e62'], ['#1b8d98', '#3dbcbd'], ['#e8a428', '#ffce5a'], ['#e9dcc6', '#fff6e6']][seed % 4], X = x + w / 2, n = Math.max(4, Math.round(w / .42)), b = .26;
  g.box(w - .12, h - .1, ZD - .12, .04, M(X, y + h / 2 - .03, ZM), { c: mixc(cs[0], '#30203a', .3), r: .6, ao: .7 });
  for (let i = 0; i < n; i++) g.box((w - b * 2) / n * .62, h - b * 2 + .06, .1, .04, M(x + b + (i + .5) * (w - b * 2) / n, y + h / 2, ZF - .04), { c: cs[0], c2: cs[1], l: L.METAL, r: .45 });
  const F: Sty = { c: mixc(cs[0], '#30203a', .12), c2: cs[1], l: L.METAL, r: .4 }; for (const q of [y + b / 2, y + h - b / 2]) g.box(w, b, ZD + .06, .05, M(X, q, ZM), F); for (const q of [x + b / 2, x + w - b / 2]) g.box(b, h, ZD + .06, .05, M(q, y + h / 2, ZM), F);
  for (const p of [x + .16, x + w - .16]) for (const q of [y + .16, y + h - .16]) g.box(.36, .36, .12, .04, M(p, q, ZF + .02), { c: '#fff0d8', r: .4 });
  const m = Math.max(2, Math.round(w / .8)); for (let i = 0; i < m; i++) g.box(w / m - .08, .05, ZD - .35, .02, M(x + (i + .5) * w / m, y + h - .015, ZM), { c: cs[1], c2: mixc(cs[1], '#ffffff', .25), l: L.METAL, r: .5 });
  if (w > 3.5) plate(c, g, [ICON.FISH, ICON.ANCHOR, ICON.CAT, ICON.MILK][seed % 4], X, y + h / 2, ZF + .05, Math.min(1.15, h - .8), '#fff0d8');
  if (hung) for (const q of [x + .3, x + w - .3]) { g.tube([[q, y + h, ZB + .1], [q, y + h + 15, ZB - .3]], .045, 5, M(), { c: '#7d7a90', r: .4, m: .6, l: L.METAL }); g.add(torus(c, .16, .05), M(q, y + h + .12, ZB + .1, 0, .6, 0), { c: '#ffc931', r: .35, m: .4 }); }
}
/** Little work boat: flat deck exactly on the block's top. */
function boat(c: Ctx, g: Geo, x: number, y: number, w: number, h: number, seed: number): void {
  const X = x + w / 2, cs = [['#e2503f', '#ff8468'], ['#1b8d98', '#48c4c4'], ['#e8a428', '#ffd76a']][seed % 3], nx = 22, R = 15, hw = w / 2;
  // hull rings along x; section from the keel up to the gunwale on the near side and back
  const gr = grid(nx + 1, R * 2 + 1, (i, j, o) => { const u = i / nx * 2 - 1, v = j / (R * 2) * 2 - 1, e = Math.pow(Math.abs(u), 5), s = Math.abs(v), d = Math.pow(s, .55), full = 1 - .55 * e; o.x = X + u * hw * (.9 + .1 * s) + (u > 0 ? .25 : .12) * s * e; o.y = y + (h - .12) * (Math.pow(s, 1.9) * .92 + .08 * s) + .22 * e * (1 - s); o.z = ZM + .1 + Math.sign(v) * (ZD / 2 + .22) * d * full; }, false);
  g.addGrid(gr, null, { c: cs[0], r: .3, l: L.GRAIN }, undefined, (_i, j, o) => { const s = Math.abs(j / (R * 2) * 2 - 1), a = rgb(s > .82 ? '#fff4e2' : s > .4 ? cs[0] : '#7a2f3a'); o.r = a[0]; o.g = a[1]; o.b = a[2]; o.ao = .6 + .4 * s; });
  g.box(w - .3, .1, ZD - .1, .02, M(X, y + h - .17, ZM), { c: '#5b3826', ao: .5 }); planks(c, () => y + h, x + .04, x + w - .04, ZB - .05, ZF + .12, .12, g);
  g.tube(Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1, e = Math.pow(Math.abs(u), 5); return [X + u * (hw + .1), y + h - .2 + .08 * e, ZF + .34 - 1.6 * e] as [number, number, number]; }), .1, 7, M(), { c: c.pal.rope, l: L.SISAL, s: 1.5, r: .9 });
  for (const q of [-.55, 0, .55]) { g.add(torus(c, .3, .13), M(X + q * w * .8, y + h - .75, ZF + .4), { c: q ? '#4b4658' : '#ff6a52', c2: q ? '#6f6a84' : '#fff2e0', r: .8 }); g.tube([[X + q * w * .8, y + h - .15, ZF + .34], [X + q * w * .8, y + h - .5, ZF + .44]], .03, 4, M(), { c: c.pal.rope }); }
  plate(c, g, ICON.ANCHOR, X - w * .22, y + h * .5, ZF + .2, Math.min(.7, h * .36), '#fff0d8');
  // wheelhouse stub and mast behind the lanes
  g.box(1.5, 1.5, .7, .14, M(X - w * .3, y + h + .72, ZB - .25), { c: '#f0dfc6', c2: '#fff6e8', l: L.WOOD, r: .5 }); g.box(1.8, .18, 1, .08, M(X - w * .3, y + h + 1.55, ZB - .25), { c: cs[0], c2: cs[1], r: .4 }); for (const q of [-.36, .36]) { g.box(.58, .62, .06, .05, M(X - w * .3 + q, y + h + .92, ZB + .11), { c: cs[0], c2: cs[1], r: .4 }); g.box(.44, .48, .06, .04, M(X - w * .3 + q, y + h + .92, ZB + .14), { c: '#ffb84a', c2: '#ffe6a0', glow: 1, r: .2 }); } g.box(1.54, .16, .74, .04, M(X - w * .3, y + h + .3, ZB - .25), { c: cs[0], c2: cs[1], r: .4 });
  g.cyl(.07, 2.8, 8, M(X + w * .28, y + h, ZB - .1), { c: '#c98a55', l: L.WOOD }); const fc = [cs[1], '#fff4e2']; for (let i = 0; i < 6; i++) g.box(.13, .5 - i * .06, .02, .008, M(X + w * .28 + .12 + i * .13, y + h + 2.4, ZB - .1), { c: fc[i % 2], sway: .55 + i * .07 });
}
/** Night tram: windows with passengers, headlights, roof to run on. */
function tram(c: Ctx, g: Geo, x: number, y: number, w: number, h: number, seed: number): void {
  const X = x + w / 2, cs = seed % 2 ? ['#d02f9a', '#ff78d0'] : ['#1f7fd0', '#58d0ff'], n = Math.max(2, Math.round((w - 2) / 1.3));
  g.box(w, h - .1, ZD, .3, M(X, y + h / 2 - .05, ZM), { c: mixc(cs[0], '#1a1040', .25), c2: cs[1], r: .25, m: .15 }); g.box(w - .5, .12, ZD - .3, .05, M(X, y + h - .06, ZM), { c: '#b8b2ec', c2: '#ddd8ff', l: L.METAL, r: .45 }); for (let i = 0; i < Math.round(w / 1.2); i++) g.box(.06, .03, ZD - .5, .01, M(x + .6 + i * 1.2, y + h + .005, ZM), { c: '#8a82c8' });
  const wh = h * .42, wy = y + h * .56; g.box(w - .5, wh + .16, .06, .03, M(X, wy, ZF), { c: '#1c1446', r: .3 });
  for (let i = 0; i < n; i++) { const px = x + 1 + (i + .5) * (w - 2) / n, q = (w - 2) / n / 2 - .07, u = cell([1, 0, 4, 2, 3, 8, 5][(i + seed) % 7]); g.quad([px - q, wy - wh / 2, ZF + .035], [px + q, wy - wh / 2, ZF + .035], [px + q, wy + wh / 2, ZF + .035], [px - q, wy + wh / 2, ZF + .035], { c: RAW, l: L.WINDOWS, glow: 1.2, r: .15 }, [u[0], u[1] + .02, u[2], u[3] - .05]); }
  for (const q of [y + .16, y + h * .28]) g.box(w - .2, .06, .06, .02, M(X, q, ZF + .02), { c: cs[1], glow: 2.4 }); for (const s of [-1, 1]) for (const z of [1.3, -.4]) g.add(DOME8, M(X + s * (w / 2 - .02), y + h * .3, z, 0, 0, -s * Math.PI / 2, .16, .1, .16), { c: s > 0 ? '#fff2c0' : '#ff4a5a', glow: 3.5 });
  for (const s of [-.33, .33]) { g.box(1.6, .3, ZD - .8, .1, M(X + s * w, y - .12, ZM), { c: '#3a2f78', c2: '#6a5cc0', r: .4, m: .3 }); g.box(1.2, .06, ZD - 1, .02, M(X + s * w, y - .29, ZM), { c: cs[1], glow: 2.8 }); }
}
/** Floating chunk of roof or meadow, optionally moving. */
function island(c: Ctx, g: Geo, b: Block, seed: number): void {
  const { x, y, w, h } = b, keep = c.into; c.into = keep ?? g; ground(c, { points: [[x, y + h], [x + w, y + h]], bottom: y }, seed); c.into = keep; const X = x + w / 2, rest = c.ground(X, y + .1), floating = rest === null || rest < y - .15;
  if (c.theme === 'meadow') { if (floating) belly(c, g, x + .16, x + w - .16, y + .05, Math.min(.9, w * .16), BACKZ, 2.05, '#a86046', '#7d463c'); }
  else { g.box(w + .02, .2, 4.6, .07, M(X, y + .04, -.2), { c: '#3a2f78', c2: '#7568c4', l: L.METAL, r: .4, m: .2 }); if (floating) { g.box(w - .6, .08, .12, .03, M(X, y - .08, 1.9), { c: seed % 2 ? '#ffd23a' : '#2ee6ff', glow: 2.8 }); for (const s of [-1, 1]) if (!b.motion) backPost(c, X + s * (w / 2 - .7), y, .2, -2.3); if (b.motion) pods(g, x, w, y - .02, c); } }
}
const BACKZ = -2.45;
/** Rounded underside of floating ground. */
function belly(c: Ctx, g: Geo, a: number, b: number, y: number, d: number, zb: number, zf: number, col: string, low: string): void {
  const nx = Math.max(6, Math.ceil((b - a) / (c.lo ? .7 : .35))), nz = c.lo ? 5 : 8, C = rgb(col), D = rgb(low), Y = (x: number, z: number) => { const u = (x - a) / (b - a) * 2 - 1, v = (z - zb) / (zf - zb) * 2 - 1; return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), .6) * Math.pow(Math.max(0, 1 - v * v * v * v), .5) * (.85 + .3 * wob(x * 1.7, z * .8)); };
  g.addG(grid(nx + 1, nz + 1, (i, j, o) => { o.x = a + (b - a) * i / nx; o.z = zb + (zf - zb) * j / nz; o.y = y - d * Y(o.x, o.z); }), { c: col, l: L.SOIL, r: .9 }, undefined, (i, j, o) => { const k = Y(a + (b - a) * i / nx, zb + (zf - zb) * j / nz); o.r = C[0] + (D[0] - C[0]) * k; o.g = C[1] + (D[1] - C[1]) * k; o.b = C[2] + (D[2] - C[2]) * k; o.ao = 1 - .15 * k; });
}
/** Hover engines under neon things. */
function pods(g: Geo, x: number, w: number, y: number, c: Ctx): void { for (const q of w > 3 ? [x + .7, x + w - .7] : [x + w / 2]) for (const z of [.9, -1.2]) { g.lathe([[.12, .1], [.3, .04], [.34, -.1], [.26, -.24], [.2, -.24]], c.lo ? 8 : 12, M(q, y, z, 0, 0, 0), { c: '#3a2f78', c2: '#9a90e8', r: .3, m: .4 }); g.lathe([[0, -.3], [.2, -.24], [.22, -.2]], c.lo ? 8 : 12, M(q, y, z), { c: '#ff8af0', glow: 4 }); } }

/** Farm lift: planter box with turf on top. */
function lift(c: Ctx, g: Geo, b: Block): void {
  const { x, y, w, h } = b, X = x + w / 2, s: Sty = { c: '#8edb3f', l: L.TURF, r: .72 };
  g.box(w - .06, h - .1, ZD, .1, M(X, y + h / 2 - .08, ZM), { c: '#b9743f', c2: '#e7ab68', l: L.WOOD, r: .6, ao: .85 }); for (const q of [y + .12, y + h - .52]) g.box(w + .06, .22, ZD + .12, .07, M(X, q, ZM), { c: '#e8493c', c2: '#ff7d68', r: .4 }); for (const q of [x + .12, x + w - .12]) g.box(.24, h - .2, ZD + .14, .06, M(q, y + h / 2 - .06, ZM), { c: '#c98a50', c2: '#f4c988', l: L.WOOD, r: .6 });
  sweepTop(c, { points: [[x, y + h], [x + w, y + h]], bottom: y }, turfProfile(ZB + .1, ZF - .1, .2), 14, .2, .06, .14, s, turfTint(() => 1, s), g); for (const e of [-1, 1]) drape(c, g, e < 0 ? x : x + w, y + h, e, ZB, ZF + .15, .2, s); plate(c, g, arrowFor(b.motion!), X, y + h * .42, ZF + .08, Math.min(.62, h * .55), '#fff0d8');
  for (let q = x + .3; q < x + w; q += c.rr(.4, .9)) tuft(c, g, q, y + h - .04, c.rr(-2.2, -1.9), .8);
}

export function buildBlock(c: Ctx, g: Geo, b: Block, i: number): void {
  const { x, y, w, h } = b, look = b.look ?? 'default';
  if (look === 'crate') crate(c, g, x, y, w, h, i + Math.round(x * 3)); else if (look === 'pillar') { pillar(c, g, x, y, w, h, b.motion); if (!b.motion) { const f = c.ground(x + w / 2, y + .1); if (f !== null && f < y - .5) backPost(c, x + w / 2, y + .1, .22); } } else if (look === 'ceiling') ceiling(c, g, x, y, w, h, i);
  else if (c.theme === 'harbor') { const f = c.ground(x + w / 2, y + .1); if (b.motion && w >= 4.5) boat(c, g, x, y, w, h, i); else container(c, g, x, y, w, h, i, !b.motion && (f === null || f < y - .3)); }
  else if (b.motion && c.theme === 'meadow') lift(c, g, b);
  else if (b.motion && w >= 7) tram(c, g, x, y, w, h, i);
  else island(c, g, b, i);
}

// ───────────────────────── one-way platforms ─────────────────────────
export function buildPlatform(c: Ctx, g: Geo, p: Platform, i: number): void {
  const { x, y, w } = p, X = x + w / 2, zb = -1.95, zf = 1.45, d = zf - zb, zm = (zb + zf) / 2;
  if (c.theme === 'meadow') {
    const s: Sty = { c: '#8edb3f', l: L.TURF, r: .72 }; sweepTop(c, { points: [[x, y], [x + w, y]], bottom: y - .4 }, turfProfile(zb, zf - .2, .2), 14, .18, .1, .15, s, turfTint(() => 1, s), g); for (const e of [-1, 1]) drape(c, g, e < 0 ? x : x + w, y, e, zb - .05, zf + .05, .2, s);
    belly(c, g, x - .02, x + w + .02, y - .16, .62 + Math.min(.3, w * .02), zb + .02, zf + .02, '#f6d08c', '#c9784e');
    for (let q = x + .2; q < x + w - .1; q += c.rr(.35, .9)) { tuft(c, g, q, y - .04, c.rr(-1.95, -1.6), c.rr(.7, 1.15)); if (c.rnd() < .5) tuft(c, g, q, y - .05, c.rr(1.3, 1.5), c.rr(.45, .7)); if (c.rnd() < .16) flower(c, g, q, y - .03, -1.75, c.rr(.7, 1)); }
    if (!c.lo) for (let q = x + .8; q < x + w - .5; q += c.rr(1.2, 2.6)) { const l = c.rr(.35, .8), dx = c.rr(-.2, .2); g.tube([[q, y - .5, .9], [q + dx * .5, y - .6 - l * .5, 1], [q + dx, y - .6 - l, .9]], k => .05 * (1 - k * .8), 4, M(), { c: '#9a6238', l: L.WOOD }); }
  } else if (c.theme === 'harbor') {
    planks(c, () => y, x, x + w, zb, zf, .13, g); for (const z of [zf - .35, zb + .4]) g.box(w - .1, .2, .22, .05, M(X, y - .23, z), { c: '#9c5c39', c2: '#c98955', l: L.WOOD, r: .7 }); g.box(w + .04, .13, .12, .04, M(X, y - .08, zf + .06), { c: '#fff0d8', c2: '#ffffff', r: .5 });
    for (const q of [x + .22, x + w - .22]) {
      const R: Sty = { c: c.pal.rope, l: L.SISAL, r: .9, s: 1.2 }; g.box(.3, .34, .4, .07, M(q, y - .15, zf - .04), { c: '#e8604c', c2: '#ff8a72', r: .4 }); g.tube([[q, y - .3, zb + .1], [q, y + 3, zb + .06], [q, y + 15, zb]], .05, 6, M(), R); g.add(torus(c, .13, .055), M(q, y + .06, zb + .1, Math.PI / 2, 0, 0), R); g.lathe([[.0, -.14], [.1, -.1], [.13, 0], [.1, .1], [0, .14]], 8, M(q, y + 2.4, zb + .06), { c: '#ff7258', c2: '#ffb09a', r: .4 });
    }
  } else {
    const lc = i % 2 ? '#ffd23a' : '#2ee6ff', n = Math.max(2, Math.round(w / 1.1)); for (let k = 0; k < n; k++) g.box(w / n - .04, .12, d - .1, .035, M(x + (k + .5) * w / n, y - .06, zm), { c: '#8f88d2', c2: k % 2 ? '#d5d0ff' : '#c3bdf6', l: L.METAL, r: .4, m: .15 });
    g.box(w + .06, .1, .1, .035, M(X, y - .07, zf + .02), { c: lc, glow: 3 }); for (const s of [-1, 1]) g.box(.1, .1, d, .035, M(X + s * (w / 2 + .0), y - .07, zm), { c: lc, glow: 2.4 }); g.box(w - .1, .1, .1, .03, M(X, y - .42, zf - .2), { c: '#5a4cb0', c2: '#8d83d8', r: .4, m: .3 });
    for (let k = 0; k < n; k++) { const a = x + .1 + k * (w - .2) / n, b = (w - .2) / n; g.box(Math.hypot(b, .28), .06, .06, .02, M(a + b / 2, y - .27, zf - .2, 0, 0, k % 2 ? Math.atan2(.28, b) : -Math.atan2(.28, b)), { c: '#8d83d8', r: .4, m: .3 }); } pods(g, x, w, y - .3, c);
  }
  if (p.motion && c.theme !== 'meadow') plate(c, g, arrowFor(p.motion), X, y - .32, zf + .16, .5, '#fff0d8'); else if (p.motion) plate(c, g, arrowFor(p.motion), X, y - .42, zf + .3, .52, '#fff0d8');
}
