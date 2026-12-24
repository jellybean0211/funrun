/** Catnip Meadows: noon, turquoise sky, rolling mown hills, a cat-tower castle, windmills, balloons, and a lush festive verge right behind the track. */
import * as THREE from 'three';
import { rng } from '../render/kit';
import type { EnvView } from '../core/types';
import { along, envMat, fbm, finishEnv, margin, noise, scatter, setRim, sheet, sky, skyEnvMap, smooth, sunRig, type EnvCtx, type Item } from './common';
import { bush, castle, balloon, cottage, daisies, fence, grove, lavender, lilies, mushrooms, rocks, sails, sleepingCat, topiary, tree, tulips, windmill, WINDMILL_HUB, yarnBall, type TreeLook } from './meadow-props';
import { clouds, grassTuft } from './common-foliage';
import { birdGeo, buntingGeo, critterMat, drift, flyers, foreground, gullGeo, mouseGeo, strokesTex } from './common-props';

const SUN = new THREE.Vector3(-0.62, 0.86, 0.52).normalize();
const FRONT = -2.75;                             // where the verge begins, tucked under the back edge of the track
const G: Record<string, TreeLook> = {
  lime: { dark: '#3f8c30', light: '#a6dc4e', tip: '#dcf486' }, green: { dark: '#2a7a3c', light: '#74c652', tip: '#b4e672' },
  teal: { dark: '#25725c', light: '#5fc08c', tip: '#a2e6b4' }, pink: { dark: '#c8608c', light: '#ffb4d2', tip: '#ffe6f0' }, far: { dark: '#4a945a', light: '#98d274', tip: '#c0e890' },
};
/** On phones these kinds are drawn as another one: fewer draw calls, same density. */
const FEW: Record<string, string> = { treeC: 'treeA', bushA: 'bushB', bushC: 'bushB', topB: 'topA', mouse: 'bird', lav: 'daisy', sun: 'daisy', tall: 'grass', lip: 'grass' };
type Occ = { x: number; z: number; r: number; k: number };

export function createMeadow(ctx: EnvCtx): EnvView {
  const { u } = ctx, L = ctx.length, haze = '#aedff4';
  u.hazeColor.value.set(haze); u.hazeSun.value.set('#e6f4ee'); u.hazeSunDir.value.copy(SUN);
  u.haze.value.set(30, 200, 0.96, 0.4); u.mist.value.set(-60, -50, 0, 0); u.blur.value.set(55, 190, 0.85, 0); u.wind.value.set(0.34, 0, 0.1, 1.15);
  setRim('#dff4ff', 0.3, 2.8);
  sky(ctx, { top: '#0f86dc', mid: '#3fb4ee', horizon: '#c4ebf7', below: haze, sunDir: SUN, sunColor: '#fff3d0', sunSize: 0, glow: 0.35, clouds: 0.35, cloudLit: '#ffffff', cloudShade: '#a9d8f0', midAt: 0.13, topAt: 0.5 });
  const sun = sunRig(ctx, { dir: SUN, color: '#fff0d2', intensity: 3.15, sky: '#c9ebff', floor: '#93b85a', fill: 0.75, soft: 2.4 });
  const envMap = skyEnvMap(ctx, { top: '#3a9fe0', horizon: '#d6f1fb', floor: '#7fae55', sunDir: SUN, sunColor: '#fff3da', level: 0.3, key: 6, panels: [{ dir: [0.2, 1, 0.5], size: 2.2, color: '#ffffff', power: 1.1 }, { dir: [1, 0.35, 0.3], size: 1.6, color: '#d8f0ff', power: 0.6 }] });

  // ───── landform ─────
  const X0 = -margin(-20), X1 = L + margin(-20);
  const ponds: Occ[] = []; for (let x = X0 + 30, r = rng(77); x < X1; x += 62 + r() * 40) ponds.push({ x, z: -9.6, r: 3 + r() * 1.1, k: 0 });
  const waterY = (p: Occ) => ctx.ground(p.x) - 0.4;
  const RIDGE: [number, number, number, number, number][] = [ // z, half width, height, wavelength, phase
    [-32, 12, 3.0, 27, 0.3], [-58, 14, 5.2, 44, 1.7], [-92, 19, 7.0, 70, 0.9], [-135, 24, 11, 88, 2.6], [-190, 34, 21, 118, 4.1], [-262, 40, 31, 170, 0.4]];
  const h0 = (x: number, z: number) => {
    const t = smooth(-14, -80, z), b = ctx.ground(x) * (1 - t) + ctx.base(x) * t;
    let h = b - 0.42 + 1.0 * smooth(-3.0, -8.5, z) + 0.3 * Math.sin(x * 0.19 + z * 0.35) * smooth(-3.4, -7, z) + 0.9 * smooth(-9, -20, z) * (noise(x * 0.09, z * 0.09) - 0.3);
    for (const [rz, w, a, l, p] of RIDGE) { const d = (z - rz) / w; if (d > 3 || d < -3) continue; const n = 0.5 + 0.5 * Math.sin((x / l) * 6.2832 + p + 0.7 * Math.sin((x / l) * 2.6 + p * 2)); h += a * (0.32 + 0.68 * n * n * (3 - 2 * n)) * Math.exp(-d * d); }
    return h;
  };
  const H = (x: number, z: number) => {
    let h = h0(x, z);
    if (z > -16) for (const p of ponds) { const dx = x - p.x; if (dx > 8 || dx < -8) continue; const d = Math.hypot(dx * 0.72, (z - p.z) * 1.25) / p.r; if (d < 1.7) h += (ctx.ground(p.x) - 0.85 - h) * (1 - smooth(0.8, 1.45, d)); }
    return h;
  };
  const inPond = (x: number, z: number, m = 1.25) => ponds.some(p => Math.hypot((x - p.x) * 0.72, (z - p.z) * 1.25) < p.r * m);
  // two winding paths; the shader paints them, the fences follow them. Same formula in GLSL.
  const path = (x: number) => -25 + 4.5 * Math.sin(x * 0.045 + 1) + 2 * Math.sin(x * 0.11);

  // ───── things on the verge (first, so that the ground can carry their contact shadow) ─────
  const occ: Occ[] = [], shade = (x: number, z: number, r: number, k: number) => { occ.push({ x: x + 0.35 * r, z: z - 0.3 * r, r, k }); };
  const free = (x: number, z: number, r: number) => !occ.some(o => Math.abs(o.x - x) < 8 && Math.hypot(o.x - x, (o.z - z) * 1.2) < (o.r + r) * 0.72);
  const items: Record<string, Item[]> = {}, put = (k: string, i: Item) => { k = (ctx.low && FEW[k]) || k; (items[k] ??= []).push(i); };
  const step = (r: () => number, a: number, b: number) => a + r() * (b - a);
  for (const p of ponds) { put('lily', { x: p.x - 0.6, y: waterY(p) + 0.03, z: p.z + 0.5, ry: p.x }); if (p.r > 3.5) put('lily', { x: p.x + 1.9, y: waterY(p) + 0.03, z: p.z - 0.6, ry: 2, s: 0.8 }); }
  along(ctx, { seed: 11, z: [-8.6, -7.2], gap: [44, 70], from: X0 + 12 }, (x, z, r, i) => { if (inPond(x, z, 1.6)) return; put(i % 2 ? 'topB' : 'topA', { x, y: H(x, z) - 0.06, z, ry: step(r, -0.25, 0.35), s: step(r, 0.95, 1.15) }); shade(x, z, 2.1, 0.55); });
  along(ctx, { seed: 21, z: [-14.5, -8.8], gap: [5, 11] }, (x, z, r, i) => {
    if (inPond(x, z, 1.5) || !free(x, z, 2)) return; const kind = ['treeA', 'treeB', 'treeC', 'treeA', 'treeP'][Math.floor(r() * 5)], s = step(r, 0.82, 1.2); void i;
    put(kind, { x, y: H(x, z) - 0.1, z, ry: r() * 6.28, s, tint: new THREE.Color().setHSL(0.18 + r() * 0.1, 0.35, 0.86 + r() * 0.12) }); shade(x, z, 2.0 * s, 0.55); shade(x + 1.9 * s, z - 1.5 * s, 2.0 * s, 0.4);
  });
  along(ctx, { seed: 31, z: [-9.5, -4.6], gap: [2.2, 6.5] }, (x, z, r) => { if (inPond(x, z, 1.35) || !free(x, z, 0.9)) return; const s = step(r, 0.65, 1.25); put(r() < 0.45 ? 'bushB' : r() < 0.6 ? 'bushC' : 'bushA', { x, y: H(x, z) - 0.05, z, ry: step(r, -0.7, 0.7), s: [s * 1.1, s, s] }); shade(x, z, 1.15 * s, 0.5); });
  along(ctx, { seed: 41, z: [-6.5, -3.6], gap: [9, 24] }, (x, z, r) => { if (inPond(x, z) || !free(x, z, 0.4)) return; put('mush', { x, y: H(x, z) - 0.03, z, ry: r() * 6, s: step(r, 0.8, 1.7) }); shade(x, z, 0.8, 0.4); });
  along(ctx, { seed: 47, z: [-7.5, -3.4], gap: [8, 20] }, (x, z, r) => { if (!free(x, z, 0.5)) return; const s = step(r, 0.7, 1.5); put('rock', { x, y: H(x, z), z, ry: r() * 6, s }); shade(x, z, 0.8 * s, 0.4); });
  for (const p of ponds) for (let i = 0, r = rng(p.x | 0); i < 9; i++) { const a = -2.6 + i * 0.62 + r() * 0.2, x = p.x + (Math.cos(a) * p.r * 1.12) / 0.72, z = p.z + (Math.sin(a) * p.r * 1.12) / 1.25; if (r() < 0.75) put('rock', { x, y: H(x, z) + 0.02, z, ry: r() * 6, s: step(r, 0.45, 0.8) }); }
  // flowers grow in drifts of one kind
  const FL = ['daisy', 'tulip', 'lav', 'sun'];
  along(ctx, { seed: 51, z: [-10.5, -3.3], gap: [0.26, 0.86], dense: true }, (x, z, r) => {
    if (inPond(x, z, 1.15)) return; const n = noise(x * 0.11 + 3, z * 0.2); if (n < 0.34 && r() < 0.8) return; const kind = FL[Math.min(3, Math.floor(noise(x * 0.055 + 40, z * 0.05) * 5.4 - 0.7 + r() * 0.5) & 3)];
    const T = ['#ff5a4e', '#ffc93a', '#ff7fb0', '#ffffff'], tint = kind === 'tulip' ? T[Math.floor(noise(x * 0.09 + 90) * 4.6) % 4] : undefined; put(kind, { x, y: H(x, z) - 0.02, z, ry: step(r, -0.5, 0.5), s: step(r, 0.8, 1.35), tint });
  });
  // festive line: bunting and spectators
  const SP = 4.2;
  for (let x = X0; x < X1; x += SP) { const a = Math.floor(x / 34); if (noise(a * 3.7, 2) < 0.42) continue; const z = -4.35, y = H(x, z), y2 = H(x + SP, z); if (Math.abs(y2 - y) > 1.6) continue; put('bunt', { x, y, z, rz: Math.atan2(y2 - y, SP), s: [Math.hypot(SP, y2 - y) / SP, 1, 1] }); }
  along(ctx, { seed: 61, z: [-4.0, -3.35], gap: [6, 15] }, (x, _z, r) => {
    const n = 2 + Math.floor(r() * 4), B = ['#ffd84a', '#ff9d8a', '#8fd6ff', '#fff4e2', '#b7ec8a'], M = ['#fff1e0', '#d9d4d6', '#f0c9a0'];
    for (let i = 0; i < n; i++) { const px = x + i * 1.0 + r() * 0.2, pz = -3.45 - r() * 0.8, m = r() < 0.42; put(m ? 'mouse' : 'bird', { x: px, y: H(px, pz) - 0.02, z: pz, ry: 0.25 + (r() - 0.5) * 0.7, s: step(r, 1.1, 1.4), tint: m ? M[Math.floor(r() * 3)] : B[Math.floor(r() * 5)] }); shade(px, pz, 0.35, 0.35); }
  });
  along(ctx, { seed: 71, z: [-2.95, -3.3], gap: [0.1, 0.24], dense: true }, (x, z, r) => put('lip', { x, y: H(x, z) - 0.04, z, s: step(r, 0.75, 1.3), ry: step(r, -0.4, 0.4) }));
  along(ctx, { seed: 72, z: [-9, -3.3], gap: [0.05, 0.13], dense: true }, (x, z, r) => { if (!inPond(x, z, 1.02)) put('grass', { x, y: H(x, z) - 0.03, z, s: step(r, 0.7, 1.35), ry: step(r, -0.5, 0.5), tint: new THREE.Color().setHSL(0.24 + 0.05 * r(), 0.4, 0.78 + 0.2 * noise(x * 0.3, z * 0.3)) }); });
  along(ctx, { seed: 73, z: [-13, -4], gap: [0.5, 1.8], dense: true }, (x, z, r) => { if (!inPond(x, z, 0.98) && noise(x * 0.2, z * 0.3 + 7) > 0.45) put('tall', { x, y: H(x, z) - 0.05, z, s: step(r, 0.8, 1.4), ry: step(r, -0.5, 0.5) }); });

  // ───── ground ─────
  const strokes = ctx.own(strokesTex(512, 3)), cA = new THREE.Color('#58a838'), cB = new THREE.Color('#8ccb48'), cC = new THREE.Color('#3f8f3a'), cD = new THREE.Color('#b9dd62'), dirt = new THREE.Color('#c9a26c'), bins = new Map<number, Occ[]>();
  for (const o of occ) for (let b = Math.floor((o.x - o.r) / 8); b <= Math.floor((o.x + o.r) / 8); b++) (bins.get(b) ?? bins.set(b, []).get(b)!).push(o);
  const near = envMat(ctx, { roughness: 0.95, rim: 0.4, decl: 'uniform sampler2D uTx;', uniforms: { uTx: { value: strokes } }, frag: `{ vec2 p = vWP.xz; float a = texture2D(uTx, p * vec2(0.21, 0.30)).r, b = texture2D(uTx, p * 0.047 + 0.37).r; diffuseColor.rgb *= (0.62 + 0.82 * a) * (0.8 + 0.42 * b); }` });
  sheet(ctx, near, {
    name: 'verge', receive: true, dx: ctx.low ? 1.25 : 0.6, chunk: 40, from: X0, to: X1, h: H,
    rows: [[FRONT + 0.12, 0.5], [FRONT + 0.04, 0.16], [FRONT, 0], -2.95, -3.3, -3.8, -4.4, -5, -5.6, -6.2, -6.8, -7.4, -8, -8.6, -9.2, -9.8, -10.4, -11, -11.8, -12.8, -14, -15.5, -17],
    color: (x, z, _y, c, d) => {
      const n = fbm(x * 0.12, z * 0.2, 0, 3); c.copy(cA).lerp(cB, smooth(0.35, 0.72, n)).lerp(cC, smooth(0.62, 0.9, noise(x * 0.31 + 9, z * 0.4)) * 0.45);
      let s = 1; for (const o of bins.get(Math.floor(x / 8)) ?? []) { const q = ((x - o.x) ** 2 + ((z - o.z) * 1.15) ** 2) / (o.r * o.r); if (q < 2.2) s *= 1 - o.k * Math.exp(-q * 1.6); }
      for (const p of ponds) { if (Math.abs(x - p.x) > 8) continue; const q = Math.hypot((x - p.x) * 0.72, (z - p.z) * 1.25) / p.r; if (q < 1.3) c.lerp(dirt, 1 - smooth(0.95, 1.22, q)); if (q < 1) c.multiplyScalar(0.45 + 0.55 * smooth(0.5, 1.02, q)); }
      if (d > 0) s *= 0.8; c.multiplyScalar(s * (0.82 + 0.18 * smooth(-2.9, -3.8, z)));
    },
  });
  // hills: mowing stripes, tulip fields, a path, all painted per pixel
  const hills = envMat(ctx, { roughness: 1, rim: 0.15, decl: 'uniform sampler2D uTx; float hN(vec2 a){ return fract(sin(dot(a, vec2(12.9898, 78.233))) * 43758.5453); }', uniforms: { uTx: { value: strokes } }, frag: /* glsl */`{
    vec2 p = vWP.xz; float dist = -p.y, a = texture2D(uTx, p * vec2(0.09, 0.14)).r, b = texture2D(uTx, p * 0.021 + 0.21).r; float dt = smoothstep(150.0, 30.0, dist);
    diffuseColor.rgb *= mix(1.0, 0.68 + 0.66 * a, dt) * (0.78 + 0.46 * b);
    // fields: a jittered quilt that bends with the land
    vec2 q = vec2(p.x + 5.0 * sin(p.y * 0.07), p.y + 5.0 * sin(p.x * 0.05)) / vec2(26.0, 19.0), i = floor(q), f = fract(q); float r = hN(i), ang = (hN(i + 7.0) - 0.5) * 1.6;
    float e = min(min(f.x, 1.0 - f.x) * 26.0, min(f.y, 1.0 - f.y) * 19.0), field = smoothstep(0.5, 0.9, e) * smoothstep(-19.0, -23.0, p.y);
    float s = dot(p, vec2(cos(ang), sin(ang))), w = fwidth(s);
    float st = smoothstep(-0.25, 0.25, sin(s * 1.9)) ; st = mix(st, 0.5, smoothstep(0.7, 1.8, w));
    vec3 g = diffuseColor.rgb;
    vec3 mown = g * mix(vec3(0.86, 0.90, 0.80), vec3(1.16, 1.12, 0.98), st);
    float rows = smoothstep(-0.1, 0.5, sin(s * 3.6) + (a - 0.5) * 1.6); rows = mix(rows, 0.55, smoothstep(0.35, 1.0, w));
    vec3 fl = r < 0.52 ? vec3(0.93, 0.18, 0.16) : r < 0.60 ? vec3(1.0, 0.62, 0.06) : r < 0.68 ? vec3(0.55, 0.30, 0.86) : vec3(1.0, 0.36, 0.56);
    vec3 crop = mix(g * vec3(0.62, 0.8, 0.6), fl * (0.72 + 0.5 * a), rows);
    vec3 wheat = vec3(0.86, 0.66, 0.22) * (0.72 + 0.5 * a) * (0.88 + 0.2 * st);
    vec3 c = r < 0.44 ? mown : r < 0.76 ? crop : r < 0.86 ? wheat : g;
    diffuseColor.rgb = mix(g * (e < 0.9 ? 0.82 : 1.0), c, field);
    float pz = -25.0 + 4.5 * sin(p.x * 0.045 + 1.0) + 2.0 * sin(p.x * 0.11), pd = abs(p.y - pz) + (a - 0.5) * 0.5;
    { vec2 k = p * 0.016 + vec2(uTime * 0.012, 0.0); float cs = sin(k.x * 2.1 + 1.3 * sin(k.y * 1.7)) + sin(k.y * 2.9 + 1.7 * sin(k.x * 1.3 + 2.0)); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.76, 0.86), smoothstep(0.35, 0.95, cs)); }
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.70, 0.46) * (0.7 + 0.55 * a), smoothstep(1.5, 1.15, pd)); }` });
  const hillC = (x: number, z: number, y: number, c: THREE.Color) => { const n = fbm(x * 0.035, z * 0.05, 0, 3); c.copy(cA).lerp(cB, smooth(0.3, 0.75, n)); const t = smooth(-20, 14, y - ctx.base(x) + z * 0.06); c.lerp(cD, 0.28 * t).multiplyScalar(0.86 + 0.2 * t); };
  const q = ctx.low ? 1.7 : 1, rowsOf = (a: number, b: number, d: number) => { const n = Math.ceil((a - b) / (d * q)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
  sheet(ctx, hills, { name: 'hillsA', dx: 1.8 * q, chunk: ctx.low ? 100 : 60, h: (x, z) => h0(x, z) - (z > -16.5 ? 0.06 : 0), color: hillC, rows: rowsOf(-16, -62, 1.9) });
  sheet(ctx, hills, { name: 'hillsB', dx: 4 * q, chunk: ctx.low ? 200 : 110, h: (x, z) => h0(x, z) - (z > -61 ? 0.2 : 0), color: hillC, rows: rowsOf(-60, -160, 5) });
  const m0 = new THREE.Color('#4f9a6a'), m1 = new THREE.Color('#7db48c'), m2 = new THREE.Color('#e9f6fb');
  sheet(ctx, envMat(ctx, { roughness: 1, rim: 0 }), { name: 'mountains', dx: 7 * q, chunk: ctx.low ? 340 : 170, h: (x, z) => h0(x, z) + (z < -160 ? 9 * (fbm(x * 0.02, z * 0.025, 4, 3) - 0.5) * smooth(-160, -190, z) : -0.5), rows: rowsOf(-156, -400, 11), color: (x, z, y, c) => { c.copy(m0).lerp(m1, fbm(x * 0.03, z * 0.04)); c.lerp(m2, smooth(24, 30, y - ctx.base(x) + 7 * noise(x * 0.06, z * 0.06))); } });

  // ───── gorge: a stacked cliff under the verge and a river at its foot, seen through every gap in the track ─────
  const river = ctx.level ? ctx.level.killY - 1 : -15.5;
  cliff(ctx, X0, X1, h0, river, strokes);
  water(ctx, X0, X1, river, ponds, waterY);

  // ───── props ─────
  const hiA = ctx.high ? 1 : ctx.low ? 0.4 : 0.7, plant = (sway: number, swayH: number) => envMat(ctx, { roughness: 0.85, rim: 0.5, sway, swayH, glow: 0.13 }), leafy = plant(0.10, 3), solid = envMat(ctx, { roughness: 0.6 });
  const S = (name: string, g: () => THREE.BufferGeometry, m: THREE.Material, o: { cast?: boolean; receive?: boolean; pad?: number } = {}) => { if (items[name]) scatter(ctx, g(), m, items[name], { ...o, name }); };
  const lod = ctx.low ? 1 : 0;
  S('treeA', () => tree('round', G.lime, lod, 1, '#ff4b3a'), leafy, { receive: true }); S('treeB', () => tree('tall', G.green, lod, 2), leafy, { receive: true }); S('treeC', () => tree('round', G.green, lod, 3), leafy, { receive: true }); S('treeP', () => tree('round', G.pink, lod, 4), leafy, { receive: true });
  const bl = Math.round(200 * hiA); S('bushA', () => bush(G.green, 1, bl), leafy, { receive: true }); S('bushB', () => bush(G.lime, 2, bl, '#ffffff'), leafy, { receive: true }); S('bushC', () => bush(G.teal, 3, bl, '#ff8fb8'), leafy, { receive: true });
  S('topA', () => topiary(G.green, 0, hiA), leafy, { receive: true }); S('topB', () => topiary(G.lime, 1, hiA), leafy, { receive: true });
  S('mush', () => mushrooms('#d8322a', '#ff5f46'), envMat(ctx, { roughness: 0.35 }), { receive: true }); S('rock', () => rocks(4), solid, { receive: true });
  const fm = plant(0.14, 0.6); S('daisy', () => daisies('#ffffff', '#ffc83a', ctx.high ? 7 : 5, 1), fm, { receive: true }); S('sun', () => daisies('#ffd23f', '#a8622a', ctx.high ? 7 : 5, 2), fm, { receive: true }); S('tulip', () => tulips(ctx.high ? 6 : 4, 1), fm, { receive: true }); S('lav', () => lavender('#7a5ad8', '#c3a4ff', 1), fm, { receive: true });
  S('lip', () => grassTuft({ blades: 8, h: 0.42, w: 0.12, r: 0.26, root: '#4d9a30', tip: '#a6dc55', seed: 4, lean: 0.6 }), plant(0.12, 0.45), { receive: true });
  S('grass', () => grassTuft({ blades: 7, h: 0.5, w: 0.1, r: 0.3, root: '#4a9632', tip: '#a9dd5c', seed: 5 }), plant(0.16, 0.5), { receive: true });
  S('tall', () => grassTuft({ blades: 12, h: 1.05, w: 0.1, r: 0.34, root: '#3f8a34', tip: '#c9e67a', seed: 6, lean: 0.5 }), plant(0.3, 1), { receive: true });
  if (!ctx.low) S('lily', lilies, solid, { receive: true });
  S('bunt', () => buntingGeo(SP, 2.15, ['#ff5f4f', '#fff6e4', '#28b8d8', '#ffc928', '#fff6e4', '#ff8fb8'], 7, 0.5), envMat(ctx, { roughness: 0.7, side: THREE.DoubleSide, vert: '{ float k = smoothstep(0.0, 0.12, transformed.x) * smoothstep(0.0, 0.12, 4.2 - transformed.x); wp.z += k * 0.09 * sin(uTime * 3.0 + wp.x * 2.3 + wp.y * 2.0); }' }), { receive: true });
  const cm = critterMat(ctx); S('bird', birdGeo, cm, { receive: true }); S('mouse', mouseGeo, cm, { receive: true });

  // ───── the country beyond ─────
  const mill: Item[] = [], blades: Item[] = [], fences: Item[] = [], farA: Item[] = [], farB: Item[] = [], farP: Item[] = [], groves: Item[] = [], homes: Item[] = [], homes2: Item[] = [], big: Record<string, Item[]> = { castle: [], yarn: [], cat: [] }, bal: Item[][] = [[], [], []], keep: Occ[] = [];
  along(ctx, { seed: 81, z: [-54, -42], gap: [58, 96], from: -36 }, (x, z, r) => { const s = step(r, 0.85, 1.05), y = h0(x, z) - 0.1; mill.push({ x, y, z, s }); blades.push({ x: x + WINDMILL_HUB[0] * s, y: y + WINDMILL_HUB[1] * s, z: z + WINDMILL_HUB[2] * s, s }); keep.push({ x, z, r: 5, k: 0 }); });
  along(ctx, { seed: 83, z: [-112, -96], gap: [66, 80], from: -58 }, (x, z, r, i) => {
    const kind = ['castle', 'cat', 'yarn'][i % 3];
    if (kind === 'castle') { z = -98; big.castle.push({ x, y: h0(x, z) - 0.5, z, s: 0.66 }); for (let j = 0; j < 9; j++) { const a = (j < 5 ? -1 : 1) * (12 + (j % 5) * 4.4 + r() * 2), vz = z + 9 - r() * 8; (j % 2 || ctx.low ? homes : homes2).push({ x: x + a, y: h0(x + a, vz) - 0.3, z: vz, ry: step(r, -0.5, 0.5), s: step(r, 1.0, 1.4) }); } keep.push({ x, z, r: 20, k: 0 }); }
    else if (kind === 'yarn') { z = -112; const s = 9; big.yarn.push({ x, y: h0(x, z) + s * 0.62, z, s, ry: r() }); keep.push({ x, z, r: 16, k: 0 }); }
    else { z = -94; big.cat.push({ x, y: h0(x, z) - 0.6, z, s: 0.8, ry: 0.08 }); keep.push({ x, z: z + 2, r: 20, k: 0 }); }
  });
  along(ctx, { seed: 85, z: [-60, -40], gap: [16, 44] }, (x, z, r) => { if (keep.some(k => Math.hypot(k.x - x, k.z - z) < k.r + 3)) return; (r() < 0.5 || ctx.low ? homes : homes2).push({ x, y: h0(x, z) - 0.25, z, ry: step(r, -0.6, 0.6), s: step(r, 0.85, 1.1) }); keep.push({ x, z, r: 3.5, k: 0 }); });
  const clear = (x: number, z: number, m: number) => Math.abs(z - path(x)) > m && !keep.some(k => Math.abs(k.x - x) < k.r && Math.abs(k.z - z) < k.r);
  along(ctx, { seed: 87, z: [-62, -17], gap: [0.9, 3.4], dense: true }, (x, z, r) => { if (!clear(x, z, 2.6) || noise(x * 0.05, z * 0.07 + 20) < 0.42) return; const it: Item = { x, y: h0(x, z) - 0.15, z, ry: r() * 6.28, s: step(r, 0.62, 1.05) * (1 + (-z - 17) * 0.005), tint: new THREE.Color().setHSL(0.2 + r() * 0.1, 0.3, 0.84 + r() * 0.14) }; (r() < 0.12 && !ctx.low ? farP : r() < 0.55 || ctx.low ? farA : farB).push(it); });
  along(ctx, { seed: 89, z: [-150, -64], gap: ctx.low ? [3.4, 11] : [2.6, 8.6], dense: true }, (x, z, r) => { if (!clear(x, z, 0) || noise(x * 0.03, z * 0.05 + 50) < 0.4) return; groves.push({ x, y: h0(x, z) - 0.3, z, ry: r() * 6.28, s: step(r, 0.9, 1.5) }); });
  for (let x = -margin(-24); x < L + margin(-24); x += 3) { if (noise(Math.floor(x / 27) * 2.3, 8) < 0.45) continue; const z = path(x) + 2.1, z2 = path(x + 3) + 2.1, y = h0(x, z), y2 = h0(x + 3, z2); fences.push({ x, y: y - 0.05, z, ry: Math.atan2(-(z2 - z), 3), rz: Math.atan2(y2 - y, 3), s: [Math.hypot(3, z2 - z, y2 - y) / 3, 1.25, 1.25] }); }
  along(ctx, { seed: 91, z: [-120, -62], gap: [30, 58] }, (x, z, r, i) => bal[ctx.low ? 0 : i % 3].push({ x, y: ctx.base(x) + 9 + r() * 9 + (-z - 60) * 0.07, z, s: step(r, 0.95, 1.35), ry: step(r, -0.35, 0.35) }));
  const farL = plant(0, 1); scatter(ctx, tree('round', G.far, 1, 5), farL, farA, { name: 'farA' }); scatter(ctx, tree('tall', G.green, 1, 6), farL, farB, { name: 'farB' }); scatter(ctx, tree('round', G.pink, 1, 7), farL, farP, { name: 'farP' }); scatter(ctx, grove(G.far, 8), farL, groves, { name: 'groves' });
  scatter(ctx, fence(), solid, fences, { name: 'fence' }); scatter(ctx, windmill(), solid, mill, { name: 'mill' });
  scatter(ctx, sails(), envMat(ctx, { roughness: 0.7, vert: '{ float a = -uTime * (0.55 + 0.25 * seed) + seed * 6.0, c = cos(a), s = sin(a); vec3 l = wp.xyz - ip; wp.xy = ip.xy + mat2(c, s, -s, c) * l.xy; }' }), blades, { name: 'sails' });
  scatter(ctx, cottage(1), solid, homes, { name: 'homes' }); scatter(ctx, cottage(2), solid, homes2, { name: 'homes2' });
  scatter(ctx, castle(), envMat(ctx, { roughness: 0.6, haze: 0.72 }), big.castle, { name: 'castle' }); scatter(ctx, yarnBall('#e8476a', '#ff8fa6', ctx.low ? 18 : 30), envMat(ctx, { roughness: 0.9, haze: 0.66 }), big.yarn, { name: 'yarn' }); scatter(ctx, sleepingCat({ dark: '#4f9a3c', light: '#a5d65a' }, ctx.low ? 5 : 10), envMat(ctx, { roughness: 1, rim: 0.6, haze: 0.8 }), big.cat, { name: 'cathill' });
  const bob = envMat(ctx, { roughness: 0.55, haze: 0.6, vert: 'wp.y += sin(uTime * 0.5 + seed * 20.0) * 0.8; wp.x += sin(uTime * 0.23 + seed * 9.0) * 1.6;' });
  ([['#ff7a4d', '#fff1d8', '#ffc9b8'], ['#35b6d6', '#fff6e4', '#ffb9c9'], ['#ffc833', '#ff6f61', '#ffe9c2']] as const).forEach((c, i) => bal[i].length && scatter(ctx, balloon(c[0], c[1], c[2], ctx.low ? 18 : 28), bob, bal[i], { pad: 14, name: 'balloon' }));

  const cl: (Item & { variant?: number })[] = [];
  along(ctx, { seed: 95, z: [-300, -235], gap: [34, 70] }, (x, z, r, i) => cl.push({ x, y: ctx.base(x) + 12 + r() * 12, z, s: step(r, 4.2, 7.2), variant: i % 2, ry: step(r, -0.4, 0.4) }));
  along(ctx, { seed: 96, z: [-215, -170], gap: [50, 95] }, (x, z, r) => cl.push({ x, y: ctx.base(x) + 23 + r() * 8, z, s: [step(r, 1.6, 2.8), step(r, 1.3, 2.0), 2], variant: 2 }));
  clouds(ctx, cl, { lit: '#ffffff', shade: '#9ccbee', under: '#cbe6f6', sunDir: SUN, rimColor: '#ffffff', rimPower: 0.12, haze: 0.2, drift: 0.35 });

  // ───── life ─────
  const wingC = ['#ffb02e', '#ff6fa0', '#5cc8ff', '#fff3a0'], fly: Item[] = [], gulls: Item[] = [];
  along(ctx, { seed: 101, z: [-7.5, -3.2], gap: [5, 13], dense: true }, (x, z, r) => fly.push({ x, y: H(x, z) + 1 + r() * 1.6, z, ry: r() * 6, s: step(r, 0.8, 1.25), tint: wingC[Math.floor(r() * 4)] }));
  if (!ctx.low) flyers(ctx, butterfly(), fly, { flap: 17, amp: 1.05, speed: 0, wander: 1.5 });
  along(ctx, { seed: 103, z: [-120, -70], gap: [40, 80] }, (x, z, r) => { const y = ctx.base(x) + 17 + r() * 10; for (let i = 0; i < 5; i++) gulls.push({ x: x + Math.abs(i - 2) * -2.4 + r(), y: y + Math.abs(i - 2) * 0.5 + r(), z: z + (i - 2) * 3, s: 1.3, ry: 0.15 }); });
  if (!ctx.low) flyers(ctx, gullGeo('#ffffff', '#ffffff', '#8fa3b8'), gulls, { flap: 6, amp: 0.6, speed: 1.1, wander: 1, glide: true, pad: 90 });
  drift(ctx, { n: 46, colors: ['#ffc3d8', '#ffffff', '#ffdbe7', '#ffe9a8'], size: 0.17 });
  foreground(ctx, { cells: 4, gap: [3.5, 12], level: 0.85, draw: leafSprite });

  return finishEnv(ctx, { sun, envMap, fog: new THREE.Fog(haze, 60, 460), look: { exposure: 1.12, bloom: 0.32, bloomThreshold: 1.05, saturation: 1.1, contrast: 1.1, vignette: 0.16, lift: '#04060c', gain: '#fffdf8' } });
}

function butterfly(): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], w = (s: number, pts: [number, number][], c: THREE.Color) => { for (let i = 1; i + 1 < pts.length; i++) for (const j of [0, i, i + 1]) { pos.push(pts[j][0], 0, pts[j][1] * s); nor.push(0, 1, 0); (j === 0 ? new THREE.Color('#5a3a30') : c).toArray(col, col.length); } };
  const c = new THREE.Color('#ffffff'), d = new THREE.Color('#e6dcd6');
  for (const s of [-1, 1]) { w(s, [[0, 0], [0.16, 0.12], [0.22, 0.27], [0.12, 0.33], [0, 0.24]], c); w(s, [[0, 0], [0, 0.22], [-0.1, 0.25], [-0.17, 0.16], [-0.1, 0.03]], d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Foreground silhouettes: 0 blades, 1 daisies, 2 broad leaves, 3 clover. */
function leafSprite(c: CanvasRenderingContext2D, w: number, h: number, i: number): void {
  const r = rng(i * 7 + 3), cx = w / 2, grad = c.createLinearGradient(0, h, 0, h * 0.2); grad.addColorStop(0, '#2f7a2c'); grad.addColorStop(1, '#93cf4a');
  const blade = (x: number, x2: number, y2: number, b: number) => { c.beginPath(); c.moveTo(x - b, h + 10); c.quadraticCurveTo(x - b * 0.4 + (x2 - x) * 0.2, h * 0.5 + y2 * 0.4, x2, y2); c.quadraticCurveTo(x + b + (x2 - x) * 0.3, h * 0.55 + y2 * 0.4, x + b, h + 10); c.fill(); };
  c.fillStyle = grad;
  if (i === 2) for (let k = 0; k < 9; k++) blade(cx + (k - 4) * 12, cx + (k - 4) * 27, h * (0.16 + Math.abs(k - 4) * 0.12), 17);
  else for (let k = 0; k < 22; k++) { const x = cx + (r() - 0.5) * w * 0.72, e = Math.abs(x - cx) / w; blade(x, x + (x - cx) * 0.35 + (r() - 0.5) * 34, h * (0.2 + r() * 0.3 + e * 0.9), 9 + r() * 6); }
  if (i === 1 || i === 3) for (let k = 0; k < 2; k++) { const x = cx + (k - 0.5) * 74 + r() * 14, y = h * (0.40 + r() * 0.12), R = 15 + r() * 5; c.fillStyle = grad; blade(x + 6, x, y, 7); c.fillStyle = i === 1 ? '#ffffff' : '#ff86ad'; for (let p = 0; p < 8; p++) { const a = (p / 8) * 6.28; c.beginPath(); c.ellipse(x + Math.cos(a) * R * 0.75, y + Math.sin(a) * R * 0.6, R * 0.5, R * 0.36, a, 0, 6.3); c.fill(); } c.fillStyle = '#ffc93a'; c.beginPath(); c.arc(x, y, R * 0.42, 0, 6.3); c.fill(); }
}

/** Rock wall of big rounded stones in courses (drawn per pixel over a gently bulging sheet), with hanging moss, cooling and hazing downward. */
function cliff(ctx: EnvCtx, x0: number, x1: number, top: (x: number, z: number) => number, river: number, tx: THREE.Texture): void {
  const step = 1.6, L = 48, nx = Math.round(L / step), nr = 12, c = new THREE.Color();
  const mat = envMat(ctx, { roughness: 0.92, rim: 0.2, decl: 'uniform float uRv; uniform sampler2D uTx; float hC(vec2 a){ return fract(sin(dot(a, vec2(12.9898, 78.233))) * 43758.5453); }', uniforms: { uRv: { value: river }, uTx: { value: tx } }, frag: /* glsl */`{
    vec2 q = vWP.xy; q += vec2(0.22 * sin(q.y * 1.3 + q.x * 0.4), 0.30 * sin(q.x * 0.55) + 0.14 * sin(q.x * 1.7 + 1.0)); float depth = 1.0 - vColor.r;
    float ry = q.y / 1.35, id = floor(ry), fy = fract(ry), w = 1.7 + 1.1 * hC(vec2(id, 3.0)), rx = q.x / w + hC(vec2(id, 9.0)) * 7.0, ix = floor(rx), fx = fract(rx), r = hC(vec2(id, ix));
    vec2 e = vec2(min(fx, 1.0 - fx) * w, min(fy, 1.0 - fy) * 1.35); float d = min(e.x, e.y), corner = length(max(vec2(0.34) - e, 0.0)); d = min(d, 0.34 - corner);
    float body = smoothstep(0.015, 0.16, d);
    vec3 stone = mix(vec3(0.80, 0.60, 0.36), vec3(0.93, 0.77, 0.52), r); stone *= 0.72 + 0.56 * texture2D(uTx, vWP.yx * vec2(0.22, 0.11)).r;
    float lit = smoothstep(0.35, 1.0, fy) * 0.34 + 0.76; vec3 k = mix(vec3(0.36, 0.25, 0.20), stone * lit, body);
    k += vec3(0.16, 0.14, 0.09) * smoothstep(0.10, 0.17, e.y) * smoothstep(0.30, 0.20, e.y) * step(0.5, fy) * body;
    // moss cushions sit on some ledges, thick near the top
    float ms = step(0.52 + depth * 0.45, hC(vec2(ix, id) + 21.0)) * smoothstep(-0.05, 0.05, fy - 0.58 - 0.09 * sin(q.x * 7.0) - 0.05 * sin(q.x * 17.0)); k = mix(k, vec3(0.30, 0.52, 0.16) * (0.7 + 0.6 * smoothstep(0.6, 1.0, fy)), ms * body);
    k = mix(k, vec3(0.34, 0.52, 0.66) * (0.35 + 0.65 * dot(k, vec3(0.4))), 0.14 + depth * 0.62);
    k = mix(k, vec3(0.62, 0.86, 0.92), smoothstep(5.0, 0.0, vWP.y - uRv) * 0.55);
    diffuseColor.rgb = k * mix(vec3(0.80, 0.80, 0.86), vec3(0.72, 0.80, 0.92), depth); }` });
  for (let cx = x0; cx < x1; cx += L) {
    const P: number[] = [], Cc: number[] = [], I: number[] = [];
    for (let i = 0; i <= nx; i++) { const x = cx + (i / nx) * L, t = top(x, FRONT) - 0.12, H = t - (river - 1.5);
      for (let j = 0; j <= nr; j++) {
        const k = j / nr, y = t - H * k, d = smooth(0.3, 12, t - y);
        P.push(x, y, FRONT - 0.3 - (0.5 + 1.5 * k) * noise(x * 0.17, y * 0.2 + 7) * smooth(0, 0.12, k)); c.setRGB(1 - d, 1, 1).toArray(Cc, Cc.length);
        if (i < nx && j < nr) { const a = i * (nr + 1) + j, b = a + nr + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
      } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'cliff'; ctx.root.add(m);
  }
}

/** River in the gorge plus the ponds, one material: soft toon ripples and sparkles over a sky-reflecting surface. */
function water(ctx: EnvCtx, x0: number, x1: number, y: number, ponds: Occ[], pondY: (p: Occ) => number): void {
  const m = envMat(ctx, { roughness: 0.12, vertexColors: false, color: '#2fa8c4', rim: 1.2, frag: /* glsl */`{ vec2 p = vWP.xz * vec2(0.8, 1.7); float t = uTime * 0.8;
    float a = sin(p.x * 1.1 + t + 1.7 * sin(p.y * 0.7 - t * 0.5)) + sin(p.y * 1.7 - t * 0.8 + 1.3 * sin(p.x * 0.8 + t * 0.4)); float l = smoothstep(0.1, 0.0, abs(a - 0.6)) * 0.35 + smoothstep(1.72, 1.9, a) * 0.8;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.96, 0.98), l * smoothstep(60.0, 10.0, vWD) * 0.7); diffuseColor.rgb *= 0.92 + 0.16 * sin(p.x * 0.35 + p.y * 0.5); }` });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 34).rotateX(-Math.PI / 2), m); river.position.set((x0 + x1) / 2, y, 12.5); river.receiveShadow = true; river.name = 'river'; ctx.root.add(river);
  scatter(ctx, new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), m, ponds.map(p => ({ x: p.x, y: pondY(p), z: p.z, s: [(p.r * 1.25) / 0.72, 1, (p.r * 1.25) / 1.25] as [number, number, number] })), { receive: true, name: 'ponds' });
}
