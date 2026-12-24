/** Boost pads, springs, item boxes and fish. Boxes and fish are instanced; only what is near the camera is uploaded. */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ThemeId, World } from '../core/types';
import { rbox } from '../render/kit';
import { Ctx, hash } from './ctx';
import { Geo, L, M, clamp, mixc } from './geo';
import { torus } from './terrain';
import { padMaterial, shellMaterial } from './uber';

const Z0 = -1.85, Z1 = 1.68, VIEW = 26;
/** Outlined paw print in the xy plane, about 1 unit wide, bevelled. */
export function pawGeo(depth: number, lo: boolean, fat = 0): THREE.BufferGeometry {
  const e = (x: number, y: number, a: number, b: number, r: number) => { const s = new THREE.Shape(); s.absellipse(x, y, a, b, 0, Math.PI * 2, false, r); return s; }, pad = new THREE.Shape(); pad.moveTo(0, .0); pad.bezierCurveTo(.13, .02, .29, -.13, .29, -.27); pad.bezierCurveTo(.29, -.41, .14, -.4, 0, -.35); pad.bezierCurveTo(-.14, -.4, -.29, -.41, -.29, -.27); pad.bezierCurveTo(-.29, -.13, -.13, .02, 0, .0);
  const g = new THREE.ExtrudeGeometry([pad, e(-.41, .07, .065, .105, .4), e(-.15, .3, .07, .115, .12), e(.15, .3, .07, .115, -.12), e(.41, .07, .065, .105, -.4)], { depth, bevelEnabled: true, bevelThickness: .045, bevelSize: .035 + fat, bevelSegments: lo ? 1 : 2, curveSegments: lo ? 5 : 8 }); g.translate(0, 0, -depth / 2); return toCreasedNormals(g, 1);
}
function fishGeo(lo: boolean): THREE.BufferGeometry {
  const s = new THREE.Shape(); s.moveTo(.5, 0); s.bezierCurveTo(.42, .2, .2, .29, .02, .27); s.bezierCurveTo(-.12, .25, -.2, .14, -.27, .07); s.bezierCurveTo(-.34, .13, -.42, .27, -.53, .27); s.bezierCurveTo(-.5, .12, -.46, .05, -.46, 0); s.bezierCurveTo(-.46, -.05, -.5, -.12, -.53, -.27); s.bezierCurveTo(-.42, -.27, -.34, -.13, -.27, -.07); s.bezierCurveTo(-.2, -.14, -.12, -.25, .02, -.27); s.bezierCurveTo(.2, -.29, .42, -.2, .5, 0);
  const x = new THREE.ExtrudeGeometry(s, { depth: .08, bevelEnabled: true, bevelThickness: .06, bevelSize: .055, bevelSegments: lo ? 1 : 3, curveSegments: lo ? 4 : 7 }); x.translate(0, 0, -.04); const g = new Geo();
  g.add(toCreasedNormals(x, 1.1), M(), { c: '#f59a12', c2: '#ffd84a', r: .22, m: .45, glow: .5 }); const d = new THREE.SphereGeometry(1, 8, 6);
  for (const q of [-1, 1]) { g.add(d, M(.27, .06, q * .1, 0, 0, 0, .07, .078, .03), { c: '#3a1a10', r: .2 }); g.add(d, M(.295, .088, q * .125, 0, 0, 0, .026), { c: '#ffffff', glow: 1 }); g.add(d, M(-.05, -.03, q * .11, 0, 0, .25, .12, .06, .03), { c: '#ffc21a', c2: '#fff0a0', r: .2, glow: .8 }); g.add(d, M(.44, -.05, q * .035, 0, 0, 0, .035, .02, .05), { c: '#b85a10' }); for (const y of [-.1, 0, .1]) g.box(.13, .022, .03, .01, M(-.4, y * 1.3, q * .098, 0, 0, -y * 2.4), { c: '#c9700e' }); }
  return g.build();
}
function ribbonGeo(c: Ctx): THREE.BufferGeometry {
  const g = new Geo(), n = c.theme === 'neon', A = { c: n ? '#ff3fb4' : '#ff4f5e', c2: n ? '#ff8ae0' : '#ff8088', r: .35, glow: n ? 1 : .22 }, h = .515, w = .15;
  g.box(h * 2 - .06, .035, w, .012, M(0, h, 0), A); g.box(w, .035, h * 2 - .06, .012, M(0, h, 0), A); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.box(x ? .035 : w, .24, x ? w : .035, .014, M(x * h, h - .13, z * h), A);
  // glossy corner caps
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) g.box(.2, .2, .2, .075, M(x * .425, y * .425, z * .425), { c: n ? '#5af0ff' : '#ffb81f', c2: n ? '#b8f8ff' : '#ffe06a', r: .22, m: .2, glow: n ? 1 : .3 });
  for (const s of [-1, 1]) { g.add(torus(c, .13, .05), M(s * .15, h + .13, 0, 0, 0, s * .5, 1.25, .8, 1.5), A); g.box(.2, .035, .11, .015, M(s * .16, h + .05, .1, .2, s * .5, -s * .4), A); } g.add(new THREE.SphereGeometry(.075, 10, 8), M(0, h + .07, 0, 0, 0, 0, 1, .9, 1.2), A); return g.build();
}

/** Static frames go into the chunks; the animated surface of all pads is one mesh. */
function pads(c: Ctx, root: THREE.Object3D): { mesh: THREE.Mesh | null } {
  if (!c.level.pads.length) return { mesh: null }; const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], th = c.theme, edge = th === 'neon' ? '#2ee6ff' : th === 'harbor' ? '#ffc931' : '#ffcf2e', body = th === 'neon' ? '#4a3f92' : '#f4f7fb';
  const at = (x: number, y: number) => { let b = y; for (const t of c.level.terrain) { const q = t.points; if (x < q[0][0] || x > q[q.length - 1][0]) continue; for (let i = 1; i < q.length; i++) if (x <= q[i][0]) { const v = q[i - 1][1] + (q[i][1] - q[i - 1][1]) * (x - q[i - 1][0]) / (q[i][0] - q[i - 1][0]); if (Math.abs(v - y) < 2.4) b = v; break; } } return b; };
  for (const p of c.level.pads) {
    const onGround = Math.abs(at(p.x + p.w / 2, p.y) - p.y) < 1.6 && !c.level.platforms.some(q => p.x >= q.x - .1 && p.x <= q.x + q.w && Math.abs(q.y - p.y) < .05) && !c.level.blocks.some(q => p.x >= q.x - .1 && p.x <= q.x + q.w && Math.abs(q.y + q.h - p.y) < .05), h = (x: number) => onGround ? at(x, p.y) : p.y, n = 8, g = c.g(p.x), z1 = onGround ? Z1 : 1.25, z0 = onGround ? Z0 : -1.7, zm = (z0 + z1) / 2, D = z1 - z0;
    const from = g.n; g.box(p.w + .3, .13, D + .34, .06, M(p.x + p.w / 2, -.01, zm), { c: mixc(body, '#506080', .3), c2: body, r: .35 }); for (const z of [z0 - .06, z1 + .06]) g.box(p.w + .2, .1, .12, .04, M(p.x + p.w / 2, .05, z), { c: edge, r: .35, glow: th === 'neon' ? 2.6 : .5 }); g.warp(from, h);
    const strip = (l: (x: number) => [number, number, number], r: (x: number) => [number, number, number], nf: (x: number) => [number, number, number]) => { const s = P.length / 3; for (let k = 0; k <= n; k++) { const x = p.x + p.w * k / n; P.push(...l(x), ...r(x)); N.push(...nf(x), ...nf(x)); U.push(x, 0, x, 1); } for (let k = 0; k < n; k++) { const q = s + k * 2; I.push(q, q + 2, q + 3, q, q + 3, q + 1); } };
    strip(x => [x, h(x) + .062, z1], x => [x, h(x) + .062, z0], x => { const d = (h(x + .1) - h(x - .1)) / .2, l = Math.hypot(d, 1); return [-d / l, 1 / l, 0]; });
    // upright arrow board behind the lanes: readable from the side
    const zb = z0 - .28, bw = Math.min(p.w, 3), bx = p.x + (p.w - bw) / 2, f2 = g.n; g.box(bw + .16, .62, .12, .05, M(bx + bw / 2, .5, zb), { c: mixc(body, '#506080', .35), c2: body, r: .35 }); for (const q of [.2, bw - .2]) g.box(.12, .3, .12, .03, M(bx + q, .1, zb), { c: edge, r: .4 }); g.warp(f2, h);
    strip(x => { const X = bx + (x - p.x) / p.w * bw; return [X, h(X) + .24, zb + .066]; }, x => { const X = bx + (x - p.x) / p.w * bw; return [X, h(X) + .76, zb + .066]; }, () => [0, 0, 1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new THREE.Mesh(g, padMaterial(th)); m.receiveShadow = true; root.add(m); return { mesh: m };
}

function springTop(c: Ctx): { cush: THREE.BufferGeometry; coil: THREE.BufferGeometry } {
  const g = new Geo(), P = c.pal, n = c.theme === 'neon', A = n ? '#ffd23a' : '#ffc62e';
  g.lathe([[0, -.16], [.6, -.16], [.76, -.1], [.82, .02], [.8, .15], [.68, .25], [.4, .3], [0, .31]], 24, M(0, 0, -.1, 0, 0, 0, 1, 1, 1.75), { c: mixc(A, '#e07a10', .5), c2: A, r: .35, glow: n ? .5 : .08 }); g.add(torus(c, .77, .07), M(0, .02, -.1, Math.PI / 2, 0, 0, 1.06, 1.8, 1.3), { c: P.help2, r: .35, glow: n ? 2 : .25 });
  g.add(pawGeo(.04, true), M(0, .3, -.1, -Math.PI / 2, 0, 0, 1.05, 1.9, .6), { c: '#ff6f8f', r: .4, glow: n ? 1 : .1 }); const h = new Geo(), pts: [number, number, number][] = [], T = 2.6, m = c.lo ? 26 : 44; for (let i = 0; i <= m; i++) { const k = i / m, a = k * T * 6.2832; pts.push([Math.cos(a) * .5, k, Math.sin(a) * .75 - .1]); } h.tube(pts, .07, 6, M(), { c: '#eaf2ff', r: .25, m: .2, l: L.METAL }); return { cush: g.build(), coil: h.build() };
}

export interface Pickups { update(w: World, t: number, dt: number, camX: number): void; spring(i: number): void; box(i: number): void; coin(i: number): void; dispose(): void }
const back = (k: number) => { const s = 2.2, q = k - 1; return 1 + q * q * ((s + 1) * q + s); };

export function buildPickups(c: Ctx, mat: THREE.Material, pawMat: THREE.Material, root: THREE.Object3D): Pickups {
  const lv = c.level, pad = pads(c, root), nb = lv.boxes.length, nc = lv.coins.length, n = c.theme === 'neon', gold: Record<ThemeId, [string, string]> = { meadow: ['#fff3c0', '#ffffff'], harbor: ['#fff3c0', '#ffffff'], neon: ['#ffe9a0', '#ffffff'] };
  // springs
  const st = springTop(c), springs = lv.springs.map(s => {
    const g = c.g(s.x); g.lathe([[0, 0], [.84, 0], [.88, .05], [.84, .14], [.6, .17], [0, .17]], 20, M(s.x, s.y, 0, 0, 0, 0, 1, 1, 1.7), { c: '#d8493c', c2: c.pal.sisalTrim, r: .4, glow: n ? .5 : 0 }); const cush = new THREE.Mesh(st.cush, mat), coil = new THREE.Mesh(st.coil, mat); cush.castShadow = cush.receiveShadow = coil.castShadow = true; cush.position.set(s.x, s.y + .66, 0); coil.position.set(s.x, s.y + .14, 0); root.add(cush, coil); return { cush, coil, y: s.y, x: s.x, age: 9 };
  });
  // item boxes
  const inst = (g: THREE.BufferGeometry, m: THREE.Material, k: number, cast: boolean) => { const i = new THREE.InstancedMesh(g, m, Math.max(1, k)); i.frustumCulled = false; i.castShadow = cast; i.count = 0; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(i); return i; };
  const cap = Math.min(nb, 40), shellG = rbox(1, 1, 1, .17, c.lo ? 2 : 4), fade = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, cap)), 1); fade.setUsage(THREE.DynamicDrawUsage); shellG.setAttribute('aFade', fade); const shellM = shellMaterial(c.q);
  const pg = new Geo(), [ga, gb] = gold[c.theme], pw = pawGeo(.16, c.lo); pg.add(pawGeo(.1, c.lo, .06), M(0, 0, -.07), { c: '#5a1f8a', c2: '#7a2fb0', r: .4 }); pg.add(pw, M(0, 0, .05), { c: ga, c2: gb, glow: n ? 1.5 : .9, r: .25 }); const paws = inst(pg.build(), pawMat, cap, true), rib = inst(ribbonGeo(c), mat, cap, true), shell = inst(shellG, shellM, cap, false); shell.renderOrder = 5; paws.renderOrder = 6;
  const boxOn = new Float32Array(nb).fill(9), boxPop = new Float32Array(nb).fill(9), coinOn = new Float32Array(nc).fill(9), coinPop = new Float32Array(nc).fill(9), fishCap = Math.min(nc, 90), fish = inst(fishGeo(c.lo), mat, fishCap, true);
  const m4 = new THREE.Matrix4(), e = m4.elements, set = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, ry: number, sx: number, sy: number) => { const C = Math.cos(ry), S = Math.sin(ry); e[0] = C * sx; e[1] = 0; e[2] = -S * sx; e[4] = 0; e[5] = sy; e[6] = 0; e[8] = S * sx; e[9] = 0; e[10] = C * sx; e[12] = x; e[13] = y; e[14] = z; im.setMatrixAt(i, m4); };
  return {
    update(w, t, dt, camX) {
      if (pad.mesh) pad.mesh.visible = true;
      for (const s of springs) {
        s.age += dt; const v = Math.abs(s.x - camX) < VIEW; s.cush.visible = s.coil.visible = v; if (!v) continue; const a = s.age, y = a < .07 ? 1 - .72 * (a / .07) : 1 + Math.exp(-(a - .07) * 5) * 1.1 * Math.sin((a - .07) * 24) * (a < 2 ? 1 : 0) + (a >= .07 && a < .3 ? (1 - (a - .07) / .23) * .25 : 0), k = Math.max(.25, y); s.coil.scale.y = .4 * k; s.cush.position.y = s.y + .28 + .4 * k; s.cush.scale.y = clamp(.85 + .15 * k, .7, 1.25); }
      let k = 0;
      for (let i = 0; i < nb; i++) {
        const here = w.boxTimer[i] <= 0; boxPop[i] += dt; if (here) boxOn[i] += dt; else boxOn[i] = 0; const b = lv.boxes[i]; if (Math.abs(b.x - camX) > VIEW || k >= cap) continue;
        const ph = hash(i, 1) * 6.28, bob = Math.sin(t * 2.1 + ph) * .09, ry = t * .85 + ph;
        if (here) { const g = boxOn[i], s = g < .4 ? Math.max(.001, back(g / .4)) : 1, S = 1.16 * s; set(shell, k, b.x, b.y + bob, 0, ry, S, S); set(rib, k, b.x, b.y + bob, 0, ry, S, S); const pu = .82 * s * (1 + .06 * Math.sin(t * 4.2 + ph)); set(paws, k, b.x, b.y + bob + .01, 0, Math.sin(t * 1.3 + ph) * .4, pu, pu); fade.setX(k, 1); k++; }
        else if (boxPop[i] < .3) { const q = boxPop[i] / .3, S = 1.16 * (1 + .75 * Math.sqrt(q)); set(shell, k, b.x, b.y + bob, 0, ry + q, S, S); const r = Math.max(.001, 1.16 * (1 + q * .5) * (1 - q)); set(rib, k, b.x, b.y + bob + q * .4, 0, ry + q * 5, r, r); const pu = Math.max(.001, .82 * (1 + q) * (1 - q * q)); set(paws, k, b.x, b.y + bob + q * 1.5, 0, q * 9, pu, pu); fade.setX(k, (1 - q) * (1 - q)); k++; }
      }
      shell.count = rib.count = paws.count = k; shell.visible = rib.visible = paws.visible = k > 0; if (k) { shell.instanceMatrix.needsUpdate = rib.instanceMatrix.needsUpdate = paws.instanceMatrix.needsUpdate = fade.needsUpdate = true; }
      k = 0;
      for (let i = 0; i < nc; i++) {
        const here = w.coinTimer[i] <= 0; coinPop[i] += dt; if (here) coinOn[i] += dt; else coinOn[i] = 0; const b = lv.coins[i]; if (Math.abs(b.x - camX) > VIEW || k >= fishCap) continue; const ry = t * 2.6 - b.x * .35, bob = Math.sin(t * 2.6 + b.x * .7) * .05;
        if (here) { const g = coinOn[i], s = .84 * (g < .35 ? Math.max(.001, back(g / .35)) : 1); set(fish, k++, b.x, b.y + bob, 0, ry, s, s); }
        else if (coinPop[i] < .28) { const q = coinPop[i] / .28, s = Math.max(.001, .84 * (1 + .5 * q) * (1 - q * q * q)); set(fish, k++, b.x, b.y + bob + 1.1 * Math.sin(q * 1.9), 0, ry + q * 9, s, s); }
      }
      fish.count = k; fish.visible = k > 0; if (k) fish.instanceMatrix.needsUpdate = true;
    },
    spring(i) { if (springs[i]) springs[i].age = 0; }, box(i) { boxPop[i] = 0; }, coin(i) { coinPop[i] = 0; },
    dispose() { for (const g of [st.cush, st.coil]) g.dispose(); for (const m of [shell, rib, paws, fish]) { m.geometry.dispose(); m.dispose(); } shellM.dispose(); if (pad.mesh) { pad.mesh.geometry.dispose(); (pad.mesh.material as THREE.Material).dispose(); } },
  };
}
