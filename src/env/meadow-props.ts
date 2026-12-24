/** Models of the meadow: trees, topiary, windmill, castle, houses, balloons, yarn ball, sleeping-cat hill, flowers, mushrooms, fences. */
import * as THREE from 'three';
import { at, merge, paint, rbox, rng } from '../render/kit';
import { foliage, grassTuft, puff, shadePuff, type Blob } from './common-foliage';
import { ball, ear, lathe, lowProps } from './common-props';

const box: typeof rbox = (w, h, d, r, seg) => lowProps() ? new THREE.BoxGeometry(w, h, d) as unknown as ReturnType<typeof rbox> : rbox(w, h, d, r, seg);
const cyl = (r0: number, r1: number, h: number, s = 10) => at(new THREE.CylinderGeometry(r1, r0, h, s), 0, h / 2, 0);
const RED = '#e5493a', RED2 = '#ff7a5c', CREAM = '#fff1d8', CREAM2 = '#fffaf0', WOOD = '#a86b3c', STONE = '#c9bfae';

function trunk(h: number, r: number, branches: [number, number, number][] = [], seg = 9): THREE.BufferGeometry {
  const g = lathe([[r * 1.75, 0], [r * 1.25, h * 0.12], [r * 0.95, h * 0.4], [r * 0.85, h]], seg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.1 * Math.sin(a * 4 + p.getY(i) * 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals();
  const parts = [paint(g, '#7a4a2c', '#b98352')];
  for (const [ry, y, l] of branches) parts.push(at(paint(new THREE.CylinderGeometry(r * 0.35, r * 0.55, l, 6), '#9a6740'), Math.cos(ry) * l * 0.35, h * y + l * 0.3, Math.sin(ry) * l * 0.35, Math.sin(ry) * 0.75, 0, -Math.cos(ry) * 0.75));
  return merge(parts);
}
export interface TreeLook { dark: string; light: string; tip: string }
const ROUND: Blob[] = [[0, 3.05, 0, 1.0], [-1.15, 2.55, 0.35, 0.82], [1.2, 2.65, 0.25, 0.86], [0.1, 2.35, 1.0, 0.8], [-0.62, 3.75, 0.3, 0.82], [0.62, 3.95, 0.0, 0.84], [0.1, 2.5, -0.9, 0.8], [0.35, 3.2, 0.85, 0.66]];
const TALL: Blob[] = [[0, 2.1, 0, 0.95], [0.62, 2.0, 0.4, 0.68], [-0.62, 2.1, 0.35, 0.7], [0.12, 3.15, 0.1, 0.86], [-0.4, 3.35, 0.3, 0.55], [0.45, 3.0, 0.4, 0.55], [0, 4.2, 0, 0.68], [0.2, 4.0, 0.35, 0.45], [0, 5.05, 0, 0.46], [0, 5.6, 0, 0.24]];
/** lod 0 = close (≈ 1.5k triangles), 1 = middle distance (≈ 500), 2 = far (≈ 250). `fruit` hangs coloured balls in it. */
export function tree(kind: 'round' | 'tall', l: TreeLook, lod: 0 | 1 | 2, seed = 1, fruit?: string): THREE.BufferGeometry {
  const B = kind === 'round' ? ROUND : TALL, n = [350, 60, 0][lod], parts: THREE.BufferGeometry[] = [];
  parts.push(foliage(B, { leaves: n, leaf: [0.5, 0.92, 0.5][lod], dark: l.dark, light: l.light, tip: l.tip, detail: [5, 2, 2][lod], billow: lod === 2 ? 0.2 : 0.12, freq: 1.1, blend: 0.07, seed, aspect: 0.72 }));
  parts.push(trunk(kind === 'round' ? 2.4 : 1.7, 0.24, lod === 0 && kind === 'round' ? [[0.4, 0.75, 1.1], [2.8, 0.7, 1.1]] : [], [9, 7, 5][lod]));
  if (fruit && lod < 2) { const r = rng(seed + 3); for (let i = 0; i < (lod ? 5 : 9); i++) { const b = B[i % B.length], a = r() * 3.1, e = (r() - 0.7) * 1.0, R = b[3] * 1.02; parts.push(at(paint(ball(lod ? 0.17 : 0.15, lod ? 5 : 8, lod ? 3 : 5), new THREE.Color(fruit).multiplyScalar(0.75), fruit), b[0] + Math.cos(a) * Math.cos(e) * R, b[1] + Math.sin(e) * R, b[2] + Math.sin(a) * Math.cos(e) * R)); } }
  return merge(parts);
}
/** Clump of three far trees in one instance. */
export const grove = (l: TreeLook, seed: number) => merge([
  at(tree('round', l, 2, seed), 0, 0, 0, 0, 0, 0, 1.1), at(tree('tall', l, 2, seed + 1), 2.6, 0, -0.8, 0, 1, 0, 0.95), at(tree('round', l, 2, seed + 2), -2.4, -0.1, -0.5, 0, 2, 0, 0.8)]);

export function bush(l: TreeLook, seed: number, leaves: number, blossom?: string): THREE.BufferGeometry {
  const B: Blob[] = [[0, 0.5, 0, 0.72], [-0.75, 0.36, 0.05, 0.52], [0.72, 0.38, 0.05, 0.56], [0.2, 0.3, 0.4, 0.5], [-0.3, 0.8, -0.1, 0.45]];
  const parts = [foliage(B, { leaves, leaf: 0.25, dark: l.dark, light: l.light, tip: l.tip, detail: lowProps() ? 2 : 4, billow: 0.14, freq: 2, blend: 0.12, seed, floor: -0.05, aspect: 0.75 })];
  if (blossom) { const r = rng(seed); for (let i = 0, m = lowProps() ? 7 : 14; i < m; i++) { const b = B[i % 5], a = 0.2 + r() * 2.7, e = r() * 1.1, R = b[3] * 1.06, x = b[0] + Math.cos(a) * Math.cos(e) * R, y = b[1] + Math.sin(e) * R, z = b[2] + Math.sin(a) * Math.cos(e) * R; parts.push(at(flowerHead(blossom, '#ffe27a', 5, 0.115), x, y, z, 1.2 - e, (Math.PI / 2 - a), 0)); } }
  return merge(parts);
}
/** Flat flower facing up (+y): petals round a button. 3 triangles per petal. */
export function flowerHead(petal: THREE.ColorRepresentation, heart: THREE.ColorRepresentation, n: number, r: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], P = new THREE.Color(petal), D = P.clone().multiplyScalar(0.7), H = new THREE.Color(heart), HD = H.clone().multiplyScalar(0.7);
  const v = (a: number, d: number, y: number, c: THREE.Color, up = 0.5) => { const x = Math.cos(a), z = Math.sin(a); pos.push(x * d * r, y * r, z * d * r); const l = Math.hypot(up, 1); nor.push((x * up) / l, 1 / l, (z * up) / l); c.toArray(col, col.length); };
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, w = (3.1416 / n) * 0.98, lift = i % 2 ? 0.03 : 0;
    const q: [number, number, number, THREE.Color][] = [[a, 0.15, 0, D], [a - w, 0.62, 0.12 + lift, P], [a - w * 0.55, 0.95, 0.1 + lift, P], [a + w * 0.55, 0.95, 0.1 + lift, P], [a + w, 0.62, 0.12 + lift, P]];
    for (const t of [[0, 2, 1], [0, 3, 2], [0, 4, 3]]) for (const j of t) v(...q[j]); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832, b = ((i + 1) / 6) * 6.2832; v(a, 0.34, 0.06, HD, 0.9); v(0, 0, 0.26, H, 0); v(b, 0.34, 0.06, HD, 0.9); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const stem = (h: number, k = 0.018) => paint(new THREE.CylinderGeometry(k * 0.8, k, h, 3, 1, true).translate(0, h / 2, 0), '#4b8a2c', '#7cc046');
export function daisies(petal: string, heart: string, n = 7, seed = 1): THREE.BufferGeometry {
  const r = rng(seed * 31), parts = [grassTuft({ blades: 9, h: 0.34, w: 0.09, r: 0.4, root: '#3f7f2a', tip: '#84c948', seed })];
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = 0.1 + r() * 0.45, h = 0.28 + r() * 0.3; parts.push(at(stem(h), Math.cos(a) * d, 0, Math.sin(a) * d * 0.7), at(flowerHead(petal, heart, 7, 0.135 + r() * 0.04), Math.cos(a) * d, h, Math.sin(a) * d * 0.7, 0.75 + r() * 0.3, 0, (r() - 0.5) * 0.6)); }
  return merge(parts);
}
export function tulips(n = 6, seed = 1): THREE.BufferGeometry {
  const r = rng(seed * 17), parts: THREE.BufferGeometry[] = [grassTuft({ blades: 8, h: 0.42, w: 0.13, r: 0.36, root: '#2f7a3a', tip: '#7dc05a', seed })];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + r(), d = 0.08 + r() * 0.36, h = 0.42 + r() * 0.24, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.7;
    const cup = lathe([[0, 0], [0.08, 0.015], [0.115, 0.08], [0.1, 0.17], [0.085, 0.205], [0.05, 0.14]], 6), p = cup.attributes.position; for (let j = 0; j < p.count; j++) if (p.getY(j) > 0.19) p.setY(j, p.getY(j) + 0.035 * Math.sin(Math.atan2(p.getZ(j), p.getX(j)) * 3));
    parts.push(at(stem(h, 0.022), x, 0, z), at(paint(cup, '#cfcfcf', '#ffffff'), x, h - 0.01, z, (r() - 0.5) * 0.3, r(), (r() - 0.5) * 0.3, 1.15));
  }
  return merge(parts);
}
export function lavender(c0: string, c1: string, seed = 1): THREE.BufferGeometry {
  const r = rng(seed * 13), parts: THREE.BufferGeometry[] = [grassTuft({ blades: 8, h: 0.3, w: 0.07, r: 0.32, root: '#3d7a3a', tip: '#8cc66a', seed })];
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28, d = 0.06 + r() * 0.28, h = 0.3 + r() * 0.22, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.7, t = x * 0.5; parts.push(at(stem(h, 0.014), x, 0, z, 0, 0, -t), at(paint(lathe([[0, 0], [0.055, 0.04], [0.04, 0.09], [0.055, 0.13], [0.035, 0.19], [0.04, 0.23], [0, 0.32]], 5), c0, c1), x + t * h, h - 0.03, z, 0, r(), -t)); }
  return merge(parts);
}
export function mushrooms(cap: string, cap2: string): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z, s, t] of [[0, 0, 1, 0.05], [0.42, 0.12, 0.62, -0.22], [-0.34, 0.2, 0.46, 0.25]]) {
    const one = [paint(lathe([[0.15, 0], [0.11, 0.12], [0.095, 0.3], [0.12, 0.42], [0, 0.43]], 10), '#e0cdb0', CREAM2), at(paint(lathe([[0.1, 0], [0.34, 0.0], [0.4, 0.05], [0.38, 0.14], [0.28, 0.27], [0.14, 0.34], [0, 0.36]], 16), cap, cap2), 0, 0.38, 0), at(paint(lathe([[0, 0.02], [0.33, 0.0]].reverse() as [number, number][], 14), '#f0dcc0'), 0, 0.385, 0)];
    for (const [a, e, r] of [[1.2, 0.5, 0.07], [2.3, 0.75, 0.05], [0.3, 0.8, 0.055], [1.7, 1.15, 0.06], [3.0, 0.35, 0.045], [-0.5, 0.45, 0.05]]) one.push(at(paint(ball(r, 8, 5), CREAM2), Math.cos(a) * Math.cos(e) * 0.37, 0.4 + Math.sin(e) * 0.32, Math.sin(a) * Math.cos(e) * 0.37, 0, -a, e - 1.57, [1, 0.45, 1]));
    parts.push(at(merge(one), x, 0, z, 0, 0, t, s));
  }
  return merge(parts);
}
export function rocks(seed: number): THREE.BufferGeometry {
  const r = rng(seed), parts: THREE.BufferGeometry[] = [];
  for (const [x, z, s] of [[0, 0, 0.55], [0.62, 0.15, 0.32], [-0.5, 0.25, 0.26]]) { const q = puff([[0, 0, 0, 0.6], [0.4, -0.1, 0.1, 0.42], [-0.35, 0.05, 0, 0.42], [0.05, 0.3, 0, 0.35]], { detail: lowProps() ? 1 : 3, blend: 0.05, billow: 0.1, freq: 1.6, seed: seed + x }); parts.push(at(shadePuff(q, '#8d8378', '#e6ddcc', 0.6), x, s * 0.35, z, 0, r() * 6, 0, s)); }
  return merge(parts);
}
/** One 3-unit panel of a rounded white fence; origin at the left post, sheared by the caller's rz. */
export function fence(): THREE.BufferGeometry {
  const post = (x: number) => [at(paint(new THREE.CylinderGeometry(0.085, 0.1, 1.0, 7), '#d8cbb4', '#fffdf6'), x, 0.45, 0), at(paint(ball(0.12, 7, 5), '#fff8ea'), x, 0.98, 0)], rail = (y: number, a: string, b: string, rz: number) => at(paint(new THREE.CylinderGeometry(0.075, 0.075, 3.1, 6, 1, true).rotateZ(Math.PI / 2), a, b), 1.5, y, 0.07, 0, 0, rz, [1, 1, 0.6]);
  return merge([...post(0), ...post(1.5), rail(0.74, '#d9ccb4', '#ffffff', 0.012), rail(0.38, '#cfc2a9', '#fffaf0', -0.01)]);
}
export function lilies(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], pad = (x: number, z: number, r: number, a: number) => parts.push(at(paint(new THREE.CylinderGeometry(r, r * 0.92, 0.05, 16, 1, false, 0.35, 5.6), '#3f9a4a', '#7bd05c'), x, 0.05, z, 0, a, 0));
  pad(0, 0, 0.42, 0.5); pad(0.75, 0.3, 0.3, 2); pad(-0.7, 0.32, 0.34, 4); pad(0.35, -0.5, 0.26, 1);
  parts.push(at(flowerHead('#ffb6d5', '#ffe27a', 8, 0.24), 0.05, 0.11, 0.05, 0.3), at(flowerHead('#ffe3f0', '#ffe27a', 7, 0.17), 0.05, 0.16, 0.05, 0.3), at(flowerHead('#fff5fb', '#ffe27a', 7, 0.15), -0.7, 0.1, 0.32, 0.4));
  return merge(parts);
}

/** Clipped hedge in the shape of a sitting cat, ≈ 3.4 tall, looking at the camera. pose 0 sits, 1 stretches a paw up. */
export function topiary(l: TreeLook, pose: 0 | 1, leaves: number): THREE.BufferGeometry {
  const f = (b: Blob[], n: number, detail: number, seed: number, floor?: number) => foliage(b, { leaves: Math.round(n * 0.5 * leaves), leaf: 0.2, dark: l.dark, light: l.light, tip: l.tip, detail, billow: 0.03, freq: 3, blend: 0.09, seed, floor, aspect: 0.85, spread: 0.3 });
  const parts = [
    f([[0, 0.75, 0, 0.82], [0, 1.3, 0.05, 0.62], [-0.5, 0.45, 0.2, 0.5], [0.5, 0.45, 0.2, 0.5]], 520, 4, 3, 0),
    f([[0, 2.25, 0.12, 0.72], [-0.36, 2.12, 0.25, 0.46], [0.36, 2.12, 0.25, 0.46]], 420, 4, 5),
    ...[-1, 1].map(s => f([[s * 0.42, 2.72, 0.08, 0.27], [s * 0.5, 2.92, 0.08, 0.2], [s * 0.57, 3.1, 0.08, 0.13], [s * 0.61, 3.24, 0.08, 0.07]], 90, 3, 7 + s)),
    f([[0.75, 0.3, -0.2, 0.26], [1.05, 0.55, -0.15, 0.25], [1.2, 0.95, -0.1, 0.24], [1.1, 1.35, -0.05, 0.23], [0.92, 1.6, 0, 0.21]], 170, 3, 9),
    ...(pose ? [f([[-0.55, 1.35, 0.35, 0.22], [-0.85, 1.75, 0.4, 0.21], [-1.0, 2.1, 0.42, 0.25]], 110, 3, 12), f([[0.24, 0.35, 0.72, 0.24], [0.24, 0.12, 0.85, 0.26]], 80, 3, 13, 0)]
      : [f([[-0.24, 0.5, 0.62, 0.22], [-0.24, 0.12, 0.8, 0.26]], 80, 3, 11, 0), f([[0.24, 0.5, 0.62, 0.22], [0.24, 0.12, 0.8, 0.26]], 80, 3, 13, 0)]),
    // eyes and nose are planted flowers, a flower collar round the neck
    ...[-1, 1].map(s => at(flowerHead('#fff6d8', '#3a2a20', 9, 0.2), s * 0.3, 2.38, 0.78, 1.45, 0, 0)), at(flowerHead('#ff8fb0', '#ff6f9a', 6, 0.12), 0, 2.13, 0.84, 1.5, 0, 0),
  ];
  for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; parts.push(at(flowerHead(i % 2 ? '#ff6b57' : '#ffd23f', '#fff6d8', 6, 0.16), Math.cos(a) * 0.62, 1.66 - Math.sin(a) * 0.12, 0.05 + Math.sin(a) * 0.62, 1.2, Math.PI / 2 - a, 0)); }
  return merge(parts);
}

/** Windmill with a cat-eared cap, tower ≈ 7.5 tall, hub at WINDMILL_HUB, facing +z. */
export const WINDMILL_HUB: [number, number, number] = [0, 6.5, 1.75];
export function windmill(): THREE.BufferGeometry {
  const win = (x: number, y: number, z: number, s = 1) => [at(paint(box(0.72 * s, 0.95 * s, 0.14, 0.07, 1), '#fffaf0'), x, y, z), at(paint(box(0.5 * s, 0.72 * s, 0.16, 0.05, 1), '#3c6a8c', '#7fc0dc'), x, y, z + 0.02), at(paint(box(0.06, 0.72 * s, 0.18, 0.02, 1), '#fffaf0'), x, y, z + 0.03)];
  const parts = [
    paint(lathe([[2.05, -1], [2.05, 0.6], [1.95, 0.85], [1.88, 0.86]], 22), '#9d9284', STONE), paint(lathe([[1.86, 0.8], [1.62, 2.6], [1.38, 4.4], [1.24, 5.7], [1.3, 5.8]], 24), '#ecd6b2', CREAM2),
    at(paint(new THREE.TorusGeometry(1.52, 0.11, 6, 28), WOOD), 0, 3.35, 0, Math.PI / 2), at(paint(new THREE.TorusGeometry(1.34, 0.13, 6, 26), WOOD), 0, 5.72, 0, Math.PI / 2),
    paint(lathe([[1.55, 5.7], [1.58, 5.85], [1.48, 6.4], [1.22, 6.95], [0.8, 7.4], [0.36, 7.65], [0, 7.72]], 22), '#b83227', RED2),
    at(paint(ear(1.0, 1.25, 0.5), '#c43a2d', RED2), -0.78, 6.95, 0.1, 0, 0, 0.42), at(paint(ear(1.0, 1.25, 0.5), '#c43a2d', RED2), 0.78, 6.95, 0.1, 0, 0, -0.42), at(paint(ear(0.6, 0.8, 0.2), '#ffd9c2'), -0.8, 7.05, 0.32, 0, 0, 0.42), at(paint(ear(0.6, 0.8, 0.2), '#ffd9c2'), 0.8, 7.05, 0.32, 0, 0, -0.42),
    at(paint(cyl(0.2, 0.17, 0.7, 10), '#8a5a34'), 0, 6.5, 1.15, Math.PI / 2),
    at(paint(box(1.0, 1.7, 0.2, 0.1, 1), '#fffaf0'), 0, 0.95, 1.86, -0.08), at(paint(box(0.78, 1.48, 0.24, 0.08, 1), '#b5552f', '#e07b46'), 0, 0.92, 1.89, -0.08), at(paint(ball(0.07, 6, 5), '#ffd23f'), 0.25, 0.95, 2.03),
    ...win(0, 2.75, 1.62), ...win(-0.85, 4.45, 1.16, 0.75), ...win(0.85, 4.45, 1.16, 0.75), ...win(0, 5.0, 1.3, 0.6),
  ];
  return merge(parts);
}
export function sails(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [at(paint(ball(0.34, 12, 8), '#ffd23f'), 0, 0, 0.12, 0, 0, 0, [1, 1, 0.7])];
  for (let i = 0; i < 4; i++) {
    const one: THREE.BufferGeometry[] = [at(paint(box(0.15, 4.3, 0.12, 0.04, 1), '#8a5a34', WOOD), 0, 2.15, 0), at(paint(box(0.09, 3.3, 0.08, 0.03, 1), WOOD), 0.92, 2.5, 0)];
    for (let j = 0; j < 5; j++) one.push(at(paint(new THREE.BoxGeometry(0.95, 0.08, 0.08), WOOD), 0.46, 0.95 + j * 0.78, 0));
    one.push(at(paint(box(0.82, 3.05, 0.05, 0.02, 1), i % 2 ? '#fff3dc' : '#ff8a70', i % 2 ? '#ffffff' : '#ff6b57'), 0.47, 2.5, -0.05));
    parts.push(at(merge(one), 0, 0, 0, 0, 0, (i * Math.PI) / 2));
  }
  return merge(parts);
}
const roof = (r: number, h: number, seg = 18) => paint(lathe([[r * 1.0, -0.04 * h], [r * 1.18, 0], [r * 1.12, 0.05 * h], [r * 0.72, 0.34 * h], [r * 0.38, 0.66 * h], [r * 0.1, 0.94 * h], [0, h]], seg), '#b32d25', '#ff6f52');
const flag = (x: number, y: number, z: number, c: string, s = 1) => [at(paint(cyl(0.05 * s, 0.04 * s, 1.6 * s, 5), '#fff3da'), x, y, z), at(paint(box(0.95 * s, 0.55 * s, 0.05, 0.02, 1), c), x + 0.52 * s, y + 1.28 * s, z, 0, 0.15, 0.06)];
function tower(x: number, z: number, r: number, h: number, rh: number, o: { crenel?: boolean; flag?: string } = {}): THREE.BufferGeometry[] {
  const p = [at(paint(lathe([[r * 1.14, -4], [r * 1.12, 0.5], [r, 1.0], [r * 0.96, h * 0.8], [r * 1.16, h * 0.9], [r * 1.16, h], [0, h]], 18), '#e0c8a4', '#fffaf0'), x, 0, z), at(roof(r * 1.12, rh), x, h, z)];
  for (let i = 0; i < 2; i++) p.push(at(paint(box(r * 0.42, r * 0.72, 0.2, 0.1, 1), '#4a6f96', '#89c4e4'), x, h * (0.38 + i * 0.3), z + r * 0.98));
  if (o.flag) p.push(...flag(x, h + rh - 0.2, z, o.flag, r * 0.55));
  return p;
}
/** Cat-tower castle, ≈ 30 wide and 26 tall: the keep is a cat's head with roof ears, lit round windows as eyes and a gate for a mouth. */
export function castle(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const keep = paint(lathe([[5.4, -5], [5.3, 1], [4.9, 1.6], [4.8, 9.5], [5.3, 10.3], [5.3, 11.2], [4.9, 11.3], [4.4, 13], [3.0, 14.4], [1.2, 15.1], [0, 15.2]], 28), '#e2cba8', '#fffaf0'); parts.push(at(keep, 0, 0, 0, 0, 0, 0, [1, 1, 0.8]));
  for (const s of [-1, 1]) {
    parts.push(at(paint(ear(5.2, 6.6, 3.2, 12), '#b32d25', '#ff7a5c'), s * 3.05, 12.2, 0.2, 0, 0, s * -0.3), at(paint(ear(3.2, 4.4, 1.2, 10), '#ffd2bd', '#fff1e4'), s * 3.05, 12.6, 1.6, -0.08, 0, s * -0.3));
    parts.push(at(paint(ball(1.05, 18, 12), '#fffaf0'), s * 2.0, 8.1, 3.5, 0, s * 0.4, 0, [1, 1.12, 0.4]), at(paint(ball(0.82, 16, 10), '#1d3c57', '#59b7dc'), s * 2.0, 8.1, 3.75, 0, s * 0.4, 0, [1, 1.12, 0.4]), at(paint(ball(0.26, 8, 6), '#ffffff'), s * 2.0 - 0.3, 8.55, 4.1, 0, 0, 0, [1, 1, 0.4]));
    parts.push(...tower(s * 8.2, 1.4, 2.0, 8, 5.2, { flag: s < 0 ? '#ffd23f' : '#3fb6e8' }), ...tower(s * 12.6, -0.6, 1.5, 5.2, 3.9), ...tower(s * 5.6, -3.4, 1.6, 14, 5.6, { flag: '#ff6b57' }));
    parts.push(at(paint(box(8, 5.4, 1.6, 0.2, 1), '#dcc39d', '#fff6e4'), s * 8.6, 1.5, 0.2));
    for (let i = 0; i < 5; i++) parts.push(at(paint(box(0.85, 0.9, 1.7, 0.12, 1), '#fff6e4'), s * (5.4 + i * 1.6), 4.5, 0.2));
  }
  parts.push(at(paint(ball(0.42, 12, 8), '#ff7f9a'), 0, 6.75, 4.0, 0, 0, 0, [1.3, 0.85, 0.6]));
  parts.push(at(paint(box(3.5, 5.4, 1.2, 0.5, 1), '#fffaf0'), 0, 2.3, 3.7), at(paint(new THREE.CapsuleGeometry(1.2, 2.4, 6, 16), '#6a3f28', '#a9683c'), 0, 1.9, 3.95, 0, 0, 0, [1, 1, 0.4]));
  parts.push(...flag(0, 15, 0, '#ffd23f', 1.7));
  return merge(parts);
}
/** Cottage, ≈ 4 wide and 4.6 tall. */
export function cottage(seed: number): THREE.BufferGeometry {
  const r = rng(seed), w = 3.2 + r() * 0.8, h = 1.9 + r() * 0.5, d = 2.8, parts: THREE.BufferGeometry[] = [at(paint(box(w, h + 1.6, d, 0.14, 1), '#e8d2ae', CREAM2), 0, h / 2 - 0.8, 0)];
  const s = new THREE.Shape(), R = w / 2 + 0.42, H = 1.95; s.moveTo(-R, -0.12); s.quadraticCurveTo(-R * 0.55, H * 0.42, 0, H); s.quadraticCurveTo(R * 0.55, H * 0.42, R, -0.12); s.lineTo(R - 0.12, -0.24); s.quadraticCurveTo(0, 0.1, -R + 0.12, -0.24); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d + 0.5, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 6 });
  parts.push(at(paint(g, '#b0352a', seed % 2 ? '#ff7a55' : '#ff6a5c'), 0, h, -d / 2 - 0.25));
  parts.push(at(paint(box(0.5, 1.4, 0.5, 0.08, 1), '#c79a78', '#efd8bd'), w * 0.28, h + 1.3, -0.4), at(paint(box(0.64, 0.2, 0.64, 0.07, 1), RED), w * 0.28, h + 2.02, -0.4));
  parts.push(at(paint(box(0.8, 1.35, 0.16, 0.12, 1), seed % 2 ? '#3a86b8' : '#3f9a5c', seed % 2 ? '#6cc0e6' : '#7fd07a'), -w * 0.18, 0.66, d / 2 + 0.02));
  parts.push(at(paint(box(0.86, 0.86, 0.14, 0.08, 1), '#ffffff'), w * 0.25, 1.05, d / 2 + 0.02), at(paint(box(0.66, 0.66, 0.18, 0.06, 1), '#4d86a8', '#a9e0f2'), w * 0.25, 1.05, d / 2 + 0.03), at(paint(ball(0.3, 10, 7), '#4d86a8', '#a9e0f2'), 0, h + 0.75, d / 2 + 0.36, 0, 0, 0, [1, 1, 0.3]));
  return merge(parts);
}
/** Hot-air balloon with a cat's face and ears, ≈ 9 tall, origin at the basket. */
export function balloon(a: string, b: string, ears: string, seg = 32): THREE.BufferGeometry {
  const env = new THREE.SphereGeometry(3, seg, Math.round(seg * 0.45)), ca = new THREE.Color(a), cb = new THREE.Color(b), c = new THREE.Color();
  const g0 = env.toNonIndexed();
  const q = g0.attributes.position, col = new Float32Array(q.count * 3);
  for (let i = 0; i < q.count; i += 3) { const mx = (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3, mz = (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3, k = Math.floor(((Math.atan2(mz, mx) + Math.PI / 12) / 6.28318 + 1) * 12) % 2; for (let j = 0; j < 3; j++) { const y = q.getY(i + j) / 3; c.copy(k ? ca : cb).multiplyScalar(0.8 + 0.2 * Math.min(1, y + 0.9)).toArray(col, (i + j) * 3); } }
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), th = Math.atan2(z, x), t = Math.min(1, Math.max(0, (-y / 3 - 0.15) / 0.85)), k = (1 + 0.025 * Math.abs(Math.cos(th * 6))) * (1 - 0.3 * t * t); q.setXYZ(i, x * k, y * (1 + 0.16 * t), z * k); }
  g0.computeVertexNormals(); // faceted per gore: smooth it with the sphere normal
  const nn = g0.attributes.normal; for (let i = 0; i < q.count; i++) { const l = Math.hypot(q.getX(i), q.getY(i), q.getZ(i)); let x = nn.getX(i) * 0.25 + q.getX(i) / l, y = nn.getY(i) * 0.25 + q.getY(i) / l, z = nn.getZ(i) * 0.25 + q.getZ(i) / l; const m = Math.hypot(x, y, z); x /= m; y /= m; z /= m; nn.setXYZ(i, x, y, z); }
  g0.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const parts = [at(g0, 0, 5.8, 0), ...[-1, 1].flatMap(s => [
    at(paint(ear(2.2, 2.3, 1.2), a), s * 1.65, 7.8, 0, 0, 0, s * -0.42), at(paint(ear(1.3, 1.5, 0.4), ears), s * 1.65, 7.95, 0.52, 0, 0, s * -0.42),
    at(paint(ball(0.42, 14, 10), '#2a2130'), s * 1.02, 6.15, 2.72, 0, s * 0.35, 0, [1, 1.3, 0.35]), at(paint(ball(0.13, 7, 5), '#ffffff'), s * 1.02 - 0.1, 6.42, 2.9), at(paint(ball(0.4, 10, 6), '#ff9fae'), s * 1.75, 5.35, 2.35, 0, s * 0.6, 0, [1, 0.55, 0.2]),
    at(paint(new THREE.TorusGeometry(0.3, 0.06, 4, 7, Math.PI), '#2a2130'), s * 0.3, 5.42, 2.98, 0.12, 0, Math.PI),
    ...[0.12, -0.14].map(o => at(paint(box(1.1, 0.07, 0.05, 0.02, 1), '#ffffff'), s * 2.5, 5.72 + o, 1.95, 0, s * 0.8, s * o * 1.6))]),
    at(paint(ball(0.3, 12, 8), '#ff7f9a'), 0, 5.62, 3.02, 0, 0, 0, [1.2, 0.8, 0.5]),
    at(paint(new THREE.TorusGeometry(1.12, 0.12, 5, 14), '#fff3da'), 0, 2.6, 0, Math.PI / 2),
    at(paint(box(1.35, 1.0, 1.35, 0.25, 3), '#8f5c33', '#c98d55'), 0, 0.5, 0), at(paint(box(1.55, 0.24, 1.55, 0.11, 3), '#f0c98a'), 0, 1.02, 0)];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(at(paint(cyl(0.035, 0.035, 1.75, 4), '#e8d3ae'), x * 0.58, 1.0, z * 0.58, z * 0.09, 0, x * -0.09));
  return merge(parts);
}
/** A mountain of a yarn ball: strands wound in bundles round a core. Radius 1. */
export function yarnBall(c0: string, c1: string, seg = 40): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [paint(ball(0.93, 24, 16), new THREE.Color(c0).multiplyScalar(0.55))], a = new THREE.Color(c0), b = new THREE.Color(c1);
  const dirs: [number, number, number][] = [[0.3, 0.2, 1], [1, 0.4, 0.5], [-0.75, 0.75, 0.6], [0.2, 1, 0.35], [-0.6, -0.2, 1], [0.8, -0.6, 0.55]];
  dirs.forEach((d, k) => { const n = new THREE.Vector3(...d).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)); const m = 6;
    for (let i = 0; i < m; i++) { const t = ((i - (m - 1) / 2) / m) * 0.86, R = 0.95 + 0.012 * k, r = Math.sqrt(R * R - t * t), g = paint(new THREE.TorusGeometry(r, 0.075, 4, seg), a.clone().lerp(b, 0.25 + 0.5 * ((i + k) % 3) / 2)); parts.push(at(at(g, 0, 0, t), 0, 0, 0, e.x, e.y, e.z)); } });
  // AO toward the core and the ground
  const g = merge(parts), p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)), s = Math.min(1, Math.max(0.35, (l - 0.88) / 0.13)) * (0.72 + 0.28 * Math.min(1, p.getY(i) + 1)); c.setXYZ(i, c.getX(i) * s, c.getY(i) * s, c.getZ(i) * s); }
  return g;
}
/** A hill that is a sleeping cat: body, head on its paws, ears, curled tail. ≈ 34 wide, 11 tall, facing the camera. */
export function sleepingCat(l: { dark: string; light: string }, detail = 14): THREE.BufferGeometry {
  const f = (b: Blob[], d: number, floor = -3, bl = 0.18) => shadePuff(puff(b, { detail: d, blend: bl, floor, billow: 0.02, freq: 0.5 }), l.dark, l.light, 0.55);
  const parts = [
    f([[4, 2, 0, 7.6], [9, 1, 0, 6.4], [-1, 0.6, 0, 6.2], [12.5, -0.5, 1, 4.6]], detail, -3),
    f([[-9.5, 2.6, 4, 4.9], [-11.8, 1.6, 5, 3.4], [-7.4, 1.6, 5, 3.4]], detail, -3),
    ...[-1, 1].map(s => f([[-9.5 + s * 3.0, 6.0, 3.6, 1.7], [-9.5 + s * 3.5, 7.4, 3.5, 1.25], [-9.5 + s * 3.9, 8.6, 3.4, 0.8], [-9.5 + s * 4.1, 9.5, 3.3, 0.4]], Math.round(detail * 0.7), -9, 0.3)),
    f([[13, 0, 4, 2.1], [9.5, -0.2, 6.2, 2.1], [5.5, -0.3, 7.2, 2.0], [1.5, -0.2, 7.4, 1.9], [-1.5, 0.2, 7.6, 1.7]], detail, -3),
    f([[-6.5, -0.8, 7.5, 1.9], [-4, -1, 7.8, 1.8]], Math.round(detail * 0.6), -3)];
  // closed eyes, nose and cheeks: flower beds
  for (const s of [-1, 1]) parts.push(at(paint(new THREE.TorusGeometry(1.0, 0.2, 5, 8, Math.PI), '#3c6b2c'), -9.6 + s * 2.2, 3.7, 8.75 - 0.2 * Math.abs(s), -0.25, s * 0.35, Math.PI), at(paint(ball(0.9, 10, 7), '#ff9fb4', '#ffc2cc'), -9.6 + s * 3.3, 1.9, 8.2, 0, s * 0.5, 0, [1, 0.55, 0.3]));
  parts.push(at(paint(ball(0.62, 10, 7), '#ff7f9a'), -9.6, 2.7, 9.0, 0, 0, 0, [1.25, 0.8, 0.5]));
  return merge(parts);
}
