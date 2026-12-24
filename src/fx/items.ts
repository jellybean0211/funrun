/** The eight item props. Geometry is built once and shared; each createItemModel() call is a light set of meshes. */
import * as THREE from 'three';
import type { ItemId } from '../core/types';
import { at, rng, rbox } from '../render/kit';
import { TAU, ball, blob, bubbleMaterial, extrude, grad, join, lerp, loft, part, propMaterial, puffyStar, sat, smin, ss, tube, type ColorFn, type V3 } from './model';
import { fxTime } from './batch';

const lazy = <T>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
export const propMat = lazy(() => propMaterial());
const C = (h: string) => new THREE.Color(h);
const mix2 = (a: THREE.Color, b: THREE.Color, k: number, o: THREE.Color) => o.copy(a).lerp(b, sat(k));

/** Serrated catnip leaf lying in the xy plane, stem at the origin, tip at +y, gently cupped. */
export function leafGeo(len: number, wid: number, bend = 0.25, curl = 0.12, nv = 32, nu = 12): THREE.BufferGeometry {
  return loft(nv, nu, (v, t) => {
    const w = Math.pow(Math.sin(Math.PI * Math.pow(v * 0.985 + 0.004, 0.66)), 0.85) * wid * 0.5 * (1 + 0.15 * (((v * 8) % 1) < 0.76 ? 0.5 - ((v * 8) % 1) : -0.26) * ss(0.05, 0.2, v)), x = Math.cos(t) * w, y = v * len + Math.abs(x) * -0.12 - 0.09 * len * ss(0.16, 0, v) * Math.abs(x) / (wid * 0.5) * 3;
    const th = 0.022 * Math.sqrt(sat(Math.sin(Math.PI * v) * 1.6)) + 0.003; return [x, y, -Math.sin(t) * th + Math.abs(x) * 0.42 * (1 - v * 0.4) - bend * v * v * len + curl * Math.sin(v * 5) * 0.3];
  });
}
const leafCol = (lo: string, hi: string, wid: number, len: number): ColorFn => { const a = C(lo), b = C(hi), c = C('#eaffb0'); return (x, y, _z, _nx, _ny, _nz, o) => { const v = y / len, q = Math.abs(x) / wid; mix2(a, b, v * 0.7 + q * 0.9, o); const mid = 1 - ss(0.008, 0.035, Math.abs(x)), vein = (1 - ss(0.0, 0.3, Math.abs(((y - Math.abs(x) * 0.8) * 17) % 1.0 - 0.5))) * ss(0.02, 0.06, Math.abs(x)); o.lerp(c, Math.max(mid * 0.55, vein * 0.25)); }; };

const zoomies = lazy(() => {
  const ps: V3[] = [[0.002, -0.5, 0], [0.2, -0.495, 0], [0.36, -0.44, 0], [0.45, -0.29, 0], [0.455, -0.12, 0], [0.38, 0.05, 0], [0.24, 0.17, 0], [0.15, 0.235, 0], [0.16, 0.29, 0], [0.25, 0.36, 0], [0.315, 0.43, 0], [0.305, 0.455, 0], [0.24, 0.42, 0], [0.1, 0.33, 0], [0.002, 0.31, 0]], cv = new THREE.CatmullRomCurve3(ps.map(p => new THREE.Vector3(...p)));
  const fold = (v: number, t: number) => { const k = ss(0.28, 0.52, v), q = 0.02 * Math.sin(3 * t + 1) * (1 - k); return 1 + q + k * (0.12 * Math.cos(9 * t + Math.sin(t * 2) * 0.8) + 0.05 * Math.cos(5 * t + 2)) * (v > 0.62 ? 1.25 : 1); };
  const P = [...Array(45)].map((_, i) => cv.getPoint(i / 44));
  const body = loft(44, 45, (v, t) => { const p = P[Math.round(v * 44)], r = p.x * fold(v, t); return [Math.cos(t) * r, p.y + (v > 0.6 ? 0.03 * Math.cos(9 * t) * ss(0.6, 0.75, v) : 0) + (v < 0.1 ? 0 : 0.012 * Math.sin(4 * t)), -Math.sin(t) * r * 0.92]; });
  const lo = C('#c98f4e'), hi = C('#ffe6ae'), dk = C('#8a5a30');
  const g: THREE.BufferGeometry[] = [part(body, (x, y, z, _nx, ny, _nz, o) => { const r = Math.hypot(x, z / 0.92); mix2(lo, hi, ss(-0.55, -0.05, y) * 0.9 + 0.1, o); const t = Math.atan2(-z / 0.92, x), f = Math.cos(9 * t + Math.sin(t * 2) * 0.8); if (y > -0.05) o.lerp(dk, sat(0.32 - f * 0.4) * ss(-0.1, 0.15, y) * 0.75); if (y > 0.24 && ny > 0.2 && r < 0.2) o.lerp(dk, 0.6); }, { rough: 0.92, grain: 1 })];
  // tie
  const ropeA = C('#d1263f'), ropeB = C('#ff6a5c');
  const rope = (r: number, y: number, tl: number) => part(at(loft(44, 8, (v, t) => { const a = v * TAU, q = 0.036 ; return [Math.cos(a) * (r + Math.cos(t) * q), Math.sin(t) * q, -Math.sin(a) * (r + Math.cos(t) * q)]; }), 0, y, 0, tl, 0, 0), (x, y2, z, _a, _b, _c, o) => { const a = Math.atan2(z, x); mix2(ropeA, ropeB, 0.5 + 0.5 * Math.sin(a * 11 + y2 * 60), o); }, { rough: 0.6 });
  g.push(rope(0.165, 0.215, 0.06), rope(0.175, 0.265, -0.05));
  const red = grad('#d1263f', '#ff7262', 0.0, 0.3), loop = (s: number) => tube([[0, 0.24, 0.19], [s * 0.14, 0.34, 0.27], [s * 0.3, 0.33, 0.27], [s * 0.31, 0.2, 0.28], [s * 0.15, 0.18, 0.26], [0, 0.235, 0.2]], 0.036, 20, 7);
  g.push(part(loop(1), red), part(loop(-1), red), part(at(ball(0.062, 14), 0, 0.24, 0.21), '#ff5a55'));
  for (const s of [-1, 1]) { g.push(part(tube([[0, 0.23, 0.22], [s * 0.07, 0.12, 0.35], [s * 0.13, 0.02, 0.42]], 0.03, 8, 6), red), part(at(ball(0.052, 12), s * 0.135, 0.0, 0.425), '#ff7262')); }
  // sprig bursting from the neck
  const lf = (len: number, w: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, a: string, b: string) => g.push(at(part(leafGeo(len, w), leafCol(a, b, w, len), { rough: 0.6 }), x, y, z, rx, ry, rz));
  lf(0.56, 0.4, 0.0, 0.34, 0.02, -0.12, 0.1, 0.12, '#1f9a45', '#7fe04d'); lf(0.48, 0.34, 0.08, 0.33, 0.02, -0.05, -0.2, -0.95, '#188a44', '#66d24a'); lf(0.48, 0.34, -0.08, 0.33, 0.03, -0.05, 0.2, 1.05, '#188a44', '#70d94b'); lf(0.36, 0.26, 0.05, 0.36, -0.08, -0.3, 0, -0.5, '#127a40', '#4fc04a');
  // paw emblem
  { const c = grad('#1f9a45', '#5fd04a', -0.3, 0), dot = (x: number, y: number, r: number, k = 1) => g.push(part(at(ball(r, 14, [1, k, 0.42]), x, y, Math.sqrt(Math.max(0, 0.415 * 0.415 - x * x)) + 0.012, 0, x * 1.9, 0), c, { rough: 0.5 })); dot(0, -0.215, 0.092, 0.82); dot(-0.115, -0.115, 0.04, 1.15); dot(-0.042, -0.07, 0.045, 1.2); dot(0.042, -0.07, 0.045, 1.2); dot(0.115, -0.115, 0.04, 1.15); }
  // energy swirl
  const hel: V3[] = [...Array(22)].map((_, i) => { const k = i / 21, a = -1.1 + k * TAU * 1.32, r = 0.57 + 0.05 * Math.sin(k * Math.PI); return [Math.cos(a) * r, -0.52 + k * 0.62, Math.sin(a) * r * 0.95]; });
  const y0 = C('#ffb300'), y1 = C('#fff06a'); g.push(part(tube(hel, t => 0.038 * Math.sin(Math.PI * Math.pow(t, 0.7)) + 0.004, 52, 6), (_x, y, _z, _a, _b, _c, o) => mix2(y0, y1, ss(-0.5, 0.1, y), o), { rough: 0.3, glow: 0.95 }));
  const sp = (x: number, y: number, z: number, s: number) => g.push(at(part(puffyStar(4, 1, 0.26, 0.3, 24, 6, 2.6), '#fff27a', { glow: 1.1, rough: 0.3 }), x, y, z, 0, 0, 0.2, s)); sp(0.5, 0.34, 0.2, 0.13); sp(-0.55, -0.02, 0.24, 0.1); sp(-0.46, 0.4, 0.1, 0.075);
  return join(g);
});

/** Wound thread baked into colour + tangent-space normal maps (equirect), so that a cheap sphere looks like yarn. */
const yarnMaps = lazy(() => {
  const W = 768, H = 384, h = new Float32Array(W * H), lay = new Float32Array(W * H), th = new Float32Array(W * H), r = rng(11), B: number[][] = [];
  const NB = 15; for (let i = 0; i < NB; i++) { const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z); B.push([s * Math.cos(a), z, s * Math.sin(a), 0.2 + r() * 0.2, i]); }
  // the last band always faces the camera on a diagonal
  B.push([0.62, 0.74, 0.26, 0.24, NB], [-0.8, 0.5, 0.33, 0.2, NB + 1]);
  const T = 0.052, fz = [...Array(4096)].map(() => r());
  for (let y = 0; y < H; y++) { const p = ((y + 0.5) / H) * Math.PI, sy = Math.cos(p), sr = Math.sin(p); for (let x = 0; x < W; x++) {
    const a = ((x + 0.5) / W) * TAU, dx = -Math.cos(a) * sr, dz = Math.sin(a) * sr; let H0 = 0, L = -1, q = 0;
    for (const b of B) { const w = b[3], sd = dx * b[0] + sy * b[1] + dz * b[2]; if (sd < w && sd > -w) { const d = Math.asin(sd); if (Math.abs(d) >= w) continue; const n = Math.round((2 * w) / T), u = ((d + w) / (2 * w)) * n, f = u - Math.floor(u) - 0.5; H0 = Math.sqrt(Math.max(0, 1 - f * f * 4)) + 0.9 * (1 - (d / w) * (d / w)) + 0.5; L = b[4]; q = Math.floor(u) + b[4] * 37; const al = Math.atan2(dx * b[1] - sy * b[0], dz); H0 += 0.2 * Math.sin(al * 70 + f * 5 + q); } }
    if (L < 0) { const f = ((p * 19) % 1) - 0.5; H0 = Math.sqrt(1 - f * f * 4) * 0.8; q = Math.floor(p * 19) + 900; }
    h[y * W + x] = H0; lay[y * W + x] = L; th[y * W + x] = fz[(q * 7 + 4096) & 4095];
  } }
  const col = new Uint8Array(W * H * 4), nor = new Uint8Array(W * H * 4), lo = C('#b3154b'), mi = C('#ff4f7b'), hi = C('#ffa3b4'), c = new THREE.Color(), px = TAU / W;
  const enc = (v: number) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  for (let y = 0; y < H; y++) { const sr = Math.max(0.08, Math.sin(((y + 0.5) / H) * Math.PI)); for (let x = 0; x < W; x++) {
    const i = y * W + x, X = (d: number) => h[y * W + ((x + d + W) % W)], Y = (d: number) => h[Math.min(H - 1, Math.max(0, y + d)) * W + x];
    const k = 0.024, gx = ((X(1) - X(-1)) * k) / (2 * px * sr), gy = ((Y(-1) - Y(1)) * k) / (2 * px), l = Math.hypot(gx, gy, 1);
    nor[i * 4] = (-gx / l * 0.5 + 0.5) * 255; nor[i * 4 + 1] = (-gy / l * 0.5 + 0.5) * 255; nor[i * 4 + 2] = (0.5 / l + 0.5) * 255; nor[i * 4 + 3] = 255;
    const f = h[i], fr = f - Math.floor(f * 0.999), ao = Math.min(1, (Math.min(X(4), X(-4), Y(4), Y(-4)) - f + 1.5) / 1.5); c.copy(lo).lerp(mi, sat(ss(0.45, 1.15, Math.min(f, 2.4) * 0.62) * 0.9)).lerp(hi, sat(th[i] * 0.4 + (fr > 0.6 ? 0.12 : 0) - 0.05)); c.multiplyScalar(0.62 + 0.38 * sat(ao));
    col[i * 4] = enc(sat(c.r)); col[i * 4 + 1] = enc(sat(c.g)); col[i * 4 + 2] = enc(sat(c.b)); col[i * 4 + 3] = 255;
  } }
  // equirect rows run from the north pole down; textures from the bottom up
  const flip = (a: Uint8Array) => { const o = new Uint8Array(a.length); for (let y = 0; y < H; y++) o.set(a.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4); return o; };
  const T2 = (a: Uint8Array, s: boolean) => { const t = new THREE.DataTexture(flip(a), W, H, THREE.RGBAFormat); t.colorSpace = s ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return { map: T2(col, true), normalMap: T2(nor, false), h, W, H };
});
const yarnGeo = lazy(() => { const g = new THREE.SphereGeometry(0.47, 52, 34), p = g.attributes.position, uv = g.attributes.uv, { h, W, H } = yarnMaps(); for (let i = 0; i < p.count; i++) { const x = Math.floor(((uv.getX(i) % 1) + 1) % 1 * W) % W, y = Math.min(H - 1, Math.floor((1 - uv.getY(i)) * H)), k = 1 + (h[y * W + x] - 1.2) * 0.022; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } return g; });
const yarnMat = lazy(() => { const y = yarnMaps(), m = new THREE.MeshStandardMaterial({ map: y.map, normalMap: y.normalMap, roughness: 0.85, normalScale: new THREE.Vector2(1.1, 1.1) }); return m; });
const threadCol: ColorFn = (() => { const a = C('#d02a5c'), b = C('#ff86a0'); return (x: number, y: number, z: number, _a: number, _b: number, _c: number, o: THREE.Color) => { mix2(a, b, 0.5 + 0.5 * Math.sin((x * 1.3 + y - z) * 62), o); }; })();
const yarnTail = lazy(() => join([part(tube([[-0.28, -0.33, 0.24], [-0.36, -0.46, 0.26], [-0.2, -0.505, 0.36], [0.1, -0.5, 0.42], [0.3, -0.5, 0.38], [0.46, -0.49, 0.24], [0.56, -0.4, 0.24], [0.52, -0.3, 0.3], [0.43, -0.33, 0.33]], 0.034, 64, 7), threadCol, { rough: 0.85 })]));

const mouseBody = lazy(() => {
  const S = (x: number, y: number, z: number, cx: number, cy: number, r: number, kz = 1) => Math.hypot(x - cx, y - cy, z * kz) - r;
  const sdf = (x: number, y: number, z: number) => { let d = S(x, y, z, -0.16, 0.0, 0.33, 1.02); d = smin(d, S(x, y, z, 0.1, -0.03, 0.28), 0.2); d = smin(d, S(x, y, z, 0.32, -0.08, 0.17), 0.22); d = smin(d, S(x, y, z, 0.45, -0.1, 0.075), 0.14); return -smin(-d, y + 0.27, 0.08); };
  const a = C('#5f79c9'), b = C('#a9c0f7'), be = C('#fff0dc'), pk = C('#ff9db4');
  const g: THREE.BufferGeometry[] = [part(blob(sdf, [0, -0.04, 0], 0.9, 30, 42), (x, y, z, _nx, ny, _nz, o) => { mix2(a, b, ss(-0.2, 0.32, y) * 0.75 + ny * 0.2, o); o.lerp(be, ss(-0.09, -0.15, y + x * 0.12)); const ch = Math.hypot(x - 0.27, y + 0.06, Math.abs(z) - 0.19); o.lerp(pk, (1 - ss(0.03, 0.085, ch)) * 0.8); o.multiplyScalar(0.72 + 0.28 * ss(-0.28, -0.12, y)); }, { rough: 0.78, grain: 0.35 })];
  const ear = (s: number) => {
    const d = loft(16, 22, (v, t) => { const q = [[0.002, 0.012], [0.09, 0.006], [0.155, 0.022], [0.19, 0.045], [0.205, 0.03], [0.2, 0.0], [0.17, -0.03], [0.09, -0.05], [0.002, -0.055]], f = v * 8, i = Math.min(7, Math.floor(f)), k = f - i, r = lerp(q[i][0], q[i + 1][0], k), y = lerp(q[i][1], q[i + 1][1], k); return [Math.cos(t) * r, Math.sin(t) * r * 1.06, y]; });
    const c1 = C('#ff9fb8'), c2 = C('#ffc9d4'), c3 = C('#8aa3ea'); part(d, (x, y, z, _a, _b, nz, o) => { const r = Math.hypot(x, y); if (nz > 0.1 && r < 0.172) mix2(c1, c2, r / 0.17, o); else o.copy(c3); void z; }, { rough: 0.7, grain: 0.5 });
    return at(d, 0.12, 0.3, s * 0.2, -0.15 * s, s > 0 ? 0.62 : 2.0, 0.1 * -s);
  };
  g.push(ear(1), ear(-1));
  for (const s of [-1, 1]) {
    const ex = 0.3, ey = 0.045; let ez = 0.5; for (let i = 0; i < 40; i++) { const d = sdf(ex, ey, ez); if (d < 1e-3) break; ez -= d * 0.9; }
    g.push(part(at(ball(0.07, 18, [0.85, 1.2, 0.55]), ex, ey, s * (ez + 0.004), 0, s * 0.62, 0), '#1d1430', { rough: 0.08 }), part(at(ball(0.023, 8), ex + 0.012, ey + 0.042, s * (ez + 0.036)), '#ffffff', { glow: 0.7 }), part(at(ball(0.011, 6), ex - 0.02, ey - 0.03, s * (ez + 0.036)), '#ffffff', { glow: 0.5 }));
    for (const k of [-1, 0, 1]) g.push(part(tube([[0.43, -0.105 + k * 0.012, s * 0.07], [0.45, -0.1 + k * 0.05, s * 0.19], [0.42, -0.11 + k * 0.09, s * 0.3]], t => 0.008 * (1 - t * 0.7), 8, 5), '#fff6ea', { rough: 0.5 }));
  }
  g.push(part(at(ball(0.052, 16, [0.8, 0.85, 1.1]), 0.525, -0.075, 0), '#ff6f91', { rough: 0.2 }));
  g.push(part(tube([[-0.44, -0.08, 0], [-0.56, -0.12, 0.01], [-0.68, -0.04, 0.02], [-0.7, 0.12, 0.02], [-0.6, 0.2, 0], [-0.53, 0.13, -0.02], [-0.58, 0.06, -0.02]], t => 0.034 - 0.014 * t, 30, 7), '#ff94ad', { rough: 0.5 }));
  g.push(part(at(loft(10, 20, (v, t) => { const r = [0.002, 0.09, 0.1, 0.1, 0.085, 0.07, 0.066, 0.066, 0.06, 0.05, 0.002][Math.round(v * 10)], y = [0, 0, 0.01, 0.03, 0.04, 0.045, 0.06, 0.09, 0.1, 0.1, 0.1][Math.round(v * 10)]; return [Math.cos(t) * r, y, -Math.sin(t) * r]; }), -0.17, 0.305, 0, 0, 0, 0.03), '#ffb52e', { rough: 0.25, metal: 0.5 }));
  g.push(part(at(rbox(0.5, 0.06, 0.3, 0.03), -0.02, -0.27, 0), '#d8344f', { rough: 0.35 }));
  return join(g);
});
/** Butterfly key, axis = y, origin at its socket. */
const mouseKey = lazy(() => { const gold = { rough: 0.22, metal: 0.55 }, c = grad('#f08a12', '#ffd95a', 0, 0.42), g = [part(tube([[0, 0, 0], [0, 0.1, 0], [0, 0.17, 0]], 0.032, 6, 12), c, gold), part(at(ball(0.055, 16), 0, 0.17, 0), c, gold)]; for (const s of [-1, 1]) g.push(part(at(loft(24, 8, (v, t) => { const a = v * TAU, R = 0.1, q = 0.036; return [Math.cos(a) * (R * 1.12 + Math.cos(t) * q), Math.sin(a) * (R + Math.cos(t) * q), Math.sin(t) * q * 0.8]; }), s * 0.14, 0.25, 0, 0, 0, s * 0.35), c, gold)); return join(g); });
/** A pair of wheels on one axle, axis = z. */
const wheels = lazy(() => { const g: THREE.BufferGeometry[] = []; for (const s of [-1, 1]) { g.push(part(at(loft(36, 8, (v, t) => { const a = v * TAU, q = 0.052; const tr = 1 + 0.02 * Math.cos(a * 14 + 0.01) * (Math.cos(t) > 0.3 ? 1 : 0); return [Math.cos(a) * (0.115 * tr + Math.cos(t) * q), Math.sin(a) * (0.115 * tr + Math.cos(t) * q), Math.sin(t) * q * 0.95]; }), 0, 0, s * 0.27), '#3a3350', { rough: 0.75 }), part(at(ball(0.085, 16, [1, 1, 0.42]), 0, 0, s * 0.285), '#ffce3a', { rough: 0.28 }), part(at(ball(0.032, 12, [1, 1, 0.7]), 0, 0, s * 0.322), '#e8384f', { rough: 0.3 })); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.push(part(at(ball(0.016, 5, [1, 1, 0.5]), Math.cos(a) * 0.055, Math.sin(a) * 0.055, s * 0.314), '#b06a10', { rough: 0.5 })); } } g.push(part(at(tube([[0, 0, -0.27], [0, 0, 0], [0, 0, 0.27]], 0.025, 4, 8), 0, 0, 0), '#8c8fa8', { rough: 0.3, metal: 0.4 })); return join(g); });

const cucumber = lazy(() => {
  const N = 95, w: [number, number, number, number][] = [], r = rng(5); for (let i = 0; i < N; i++) w.push([0.07 + 0.86 * ((i + 0.5) / N) + (r() - 0.5) * 0.012, (i * 2.39996 + (r() - 0.5) * 0.35) % TAU, 0.013 + r() * 0.009, 0.85 + r() * 0.5]);
  const R = 0.205, L = 1.16, cx = (v: number) => 0.13 * (1 - Math.pow(2 * v - 1, 2)) - 0.065;
  const rad = (v: number) => R * Math.pow(1 - Math.pow(Math.abs(2 * v - 1), 5), 0.5) * (0.97 + 0.05 * Math.sin(v * 9 + 1)) * lerp(1.04, 0.95, v);
  const bump = (v: number, t: number) => { let b = 0; for (const [a, q, h, s] of w) { let dt = Math.abs(t - q); if (dt > Math.PI) dt = TAU - dt; const du = (v - a) * L, dv = dt * R, d2 = (du * du + dv * dv) / (0.0007 * s); if (d2 < 9) b += h * Math.exp(-d2); } return b; };
  const dk = C('#1c7a2e'), md = C('#3fae3b'), lt = C('#a6e05a'), tip = C('#d9f58a');
  const body = loft(76, 46, (v, t) => { const q = v < 0.001 || v > 0.999 ? 0.0005 : rad(v) * (1 + 0.012 * Math.cos(t * 8)) + bump(v, t) * ss(0, 0.06, v) * ss(1, 0.94, v); return [cx(v) + Math.cos(t) * q, (v - 0.5) * L, -Math.sin(t) * q]; });
  const g: THREE.BufferGeometry[] = [part(body, (x, y, z, _a, _b, _c, o) => { const v = y / L + 0.5, X = x - cx(v); let t = Math.atan2(-z, X); if (t < 0) t += TAU; const st = 0.5 + 0.5 * Math.cos(t * 8 + Math.sin(v * 14) * 0.45), fade = ss(0.05, 0.5, v); mix2(md, dk, ss(0.35, 0.75, st) * (0.35 + 0.65 * fade) + 0.12 * fade, o); o.lerp(lt, (1 - ss(0.28, 0.55, st)) * 0.45 * (1 - fade * 0.4) + (1 - ss(0.02, 0.2, v)) * 0.65); o.lerp(tip, sat(bump(v, t) * 42) * 0.55); }, { rough: 0.2 })];
  g.push(part(tube([[-0.06, 0.55, 0], [-0.055, 0.62, 0.0], [-0.02, 0.69, 0.02], [0.04, 0.73, 0.03]], t => 0.05 - 0.014 * Math.sin(t * 3), 14, 10), grad('#4f9a34', '#a9b75a', 0.56, 0.72), { rough: 0.6 }));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; g.push(at(part(leafGeo(0.17, 0.085, 0.5, 0, 8, 8), leafCol('#2e8a34', '#79c04a', 0.085, 0.17), { rough: 0.5 }), -0.06 + Math.cos(a) * 0.02, 0.575, Math.sin(a) * 0.02, 1.35, 0, 0).applyMatrix4(new THREE.Matrix4().makeTranslation(-0.06, 0, 0).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(0.06, 0, 0)))); }
  g.push(part(at(ball(0.03, 10, [1, 0.6, 1]), -0.065, -0.575, 0), '#c79a4a', { rough: 0.8 }));
  // googly stickers: white rim, eyeball dome, loose pupils looking in different directions
  const eye = (x: number, y: number, s: number, px: number, py: number) => { const z = 0.195; g.push(part(at(ball(0.112, 22, [1, 1, 0.22]), x, y, z, 0.05, x * 1.2, 0, s), '#fffdf6', { rough: 0.3 }), part(at(loft(24, 6, (v, t) => { const a = v * TAU; return [Math.cos(a) * (0.108 + Math.cos(t) * 0.01), Math.sin(a) * (0.108 + Math.cos(t) * 0.01), Math.sin(t) * 0.012]; }), x, y, z, 0.05, x * 1.2, 0, s), '#2c3a5c', { rough: 0.4 }), part(at(ball(0.062, 20, [1, 1, 0.3]), x + px * s, y + py * s, z + 0.018, 0, x, 0, s), '#17122b', { rough: 0.1 }), part(at(ball(0.017, 10, [1, 1, 0.5]), x + (px - 0.022) * s, y + (py + 0.026) * s, z + 0.036, 0, 0, 0, s), '#ffffff', { glow: 0.8 })); };
  eye(-0.045, 0.2, 1.05, 0.03, -0.018); eye(0.158, 0.215, 0.86, -0.026, 0.02);
  g.push(part(tube([[0.0, 0.055, 0.262], [0.045, 0.028, 0.268], [0.1, 0.035, 0.262], [0.14, 0.07, 0.245]], t => 0.015 * Math.pow(Math.sin(Math.PI * (t * 0.9 + 0.05)), 0.4), 16, 8), '#14401f', { rough: 0.4 }));
  return join(g);
});

const cloud = lazy(() => {
  const S: [number, number, number, number][] = [[0, 0.02, 0, 0.3], [-0.29, -0.03, 0.02, 0.215], [0.3, -0.04, 0.0, 0.225], [-0.16, 0.2, -0.02, 0.215], [0.13, 0.25, -0.02, 0.235], [0.02, -0.06, 0.12, 0.25], [-0.43, -0.1, 0, 0.125], [0.45, -0.11, 0, 0.13], [0.33, 0.13, -0.04, 0.15], [0.0, 0.1, -0.14, 0.25], [-0.2, -0.13, 0.08, 0.15], [0.21, -0.14, 0.08, 0.155]];
  const sdf = (x: number, y: number, z: number) => { let d = 9; for (const [a, b, c, r] of S) d = smin(d, Math.hypot(x - a, y - b, z - c) - r, 0.055); return -smin(-d, y + 0.235, 0.1); };
  const lo = C('#6d6fb4'), mi = C('#aab0e8'), hi = C('#f3f4ff'), pk = C('#ff9cc0');
  const g: THREE.BufferGeometry[] = [part(blob(sdf, [0, 0, 0], 0.95, 44, 60), (x, y, z, nx, ny, nz, o) => { const h = 0.07, ao = sat(sdf(x + nx * h, y + ny * h, z + nz * h) / h), up = ss(-0.28, 0.35, y) * 0.65 + ny * 0.35; if (up < 0.45) mix2(lo, mi, up / 0.45, o); else mix2(mi, hi, (up - 0.45) / 0.4, o); o.lerp(lo, (1 - ao) * 0.7); for (const s of [-0.235, 0.265]) { const d = Math.hypot(x - s, (y + 0.065) * 1.3); if (z > 0.1) o.lerp(pk, (1 - ss(0.02, 0.1, d)) * 0.8); } }, { rough: 0.85 })];
  const zf = (x: number, y: number) => { let q = 0.6; for (let i = 0; i < 40; i++) { const d = sdf(x, y, q); if (d < 1e-3) break; q -= d * 0.9; } return q; };
  for (const s of [-1, 1]) {
    const x = 0.02 + s * 0.13, y = 0.05, z = zf(x, y);
    g.push(part(at(ball(0.082, 24, [0.92, 1.02, 0.4]), x, y, z - 0.004, 0, s * 0.25, 0), '#ffffff', { rough: 0.15 }), part(at(ball(0.045, 18, [1, 1.1, 0.4]), x - s * 0.018, y - 0.016, z + 0.022, 0, s * 0.2, 0), '#231a44', { rough: 0.08 }), part(at(ball(0.013, 8), x - s * 0.018 - 0.014, y + 0.008, z + 0.042), '#ffffff', { glow: 0.8 }));
    // heavy lid slanting to the middle, and a fat brow
    g.push(part(at(loft(14, 24, (v, t) => { const a = v * Math.PI, X = Math.sin(a) * Math.cos(t), Y = -Math.cos(a), Z = -Math.sin(a) * Math.sin(t); return [X * 0.092, Math.max(Y, -0.12) * 0.1, Z * 0.052]; }), x, y + 0.036, z - 0.002, 0, s * 0.25, s * 0.42), grad('#8f94d6', '#c3c8f4', y, y + 0.12), { rough: 0.8 }));
    g.push(part(tube([[x - s * 0.095, y + 0.075, z + 0.068], [x, y + 0.113, z + 0.072], [x + s * 0.1, y + 0.165, z + 0.05]], t => 0.031 * Math.pow(Math.sin(Math.PI * (t * 0.8 + 0.12)), 0.5), 14, 10), '#352c6e', { rough: 0.6 }));
  }
  { const y = -0.085, p: V3[] = [-0.075, -0.04, 0.02, 0.08, 0.115].map((q, i) => [q, y + [-0.035, 0.0, 0.012, 0.0, -0.035][i], zf(q, y) + 0.016]); g.push(part(tube(p, 0.018, 14, 7), '#3d3578', { rough: 0.5 })); }
  const bolt = (k: number) => { const s = new THREE.Shape(); ([[0.05, 0.16], [-0.12, -0.05], [-0.025, -0.045], [-0.085, -0.27], [0.115, 0.02], [0.015, 0.015], [0.125, 0.16]] as const).forEach(([x, y], i) => (i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k))); return extrude(s, 0.05 * k, 0.026 * k, 3); };
  const yel = grad('#ff9d0a', '#fff066', -0.5, -0.15); g.push(part(at(bolt(1.35), 0.04, -0.28, 0.1, 0, -0.1, 0.05), yel, { rough: 0.22, glow: 0.55 }), part(at(bolt(0.8), -0.27, -0.26, 0.05, 0, 0.1, 0.25), yel, { rough: 0.22, glow: 0.55 }), part(at(bolt(0.72), 0.33, -0.27, 0.04, 0, 0.1, -0.2), yel, { rough: 0.22, glow: 0.55 }));
  return join(g);
});

const bell = lazy(() => {
  const gold: ColorFn = (() => { const a = C('#e07a08'), b = C('#ffb81c'), c = C('#ffe98a'); return (_x: number, y: number, _z: number, _a: number, ny: number, _c: number, o: THREE.Color) => { const k = y * 0.9 + 0.42 + ny * 0.22; if (k < 0.5) mix2(a, b, k * 2, o); else mix2(b, c, k * 2 - 1, o); }; })(), G = { rough: 0.16, metal: 0.5 }, R = 0.4, cy = -0.07;
  const prof = (v: number) => { const a = v * Math.PI, y = -Math.cos(a), r = Math.sin(a), d = y - 0.06; return [r * R * (1 + 0.075 * (ss(0.13, 0.1, Math.abs(d))) - 0.045 * ss(0.035, 0.015, Math.abs(d))), y * R * 0.98 + cy]; };
  const RV = [...Array(35)].map((_, i) => i <= 11 ? (i / 11) * 0.462 : i >= 23 ? 0.576 + ((i - 23) / 11) * 0.424 : 0.462 + ((i - 11) / 12) * 0.114);
  const g: THREE.BufferGeometry[] = [part(loft(RV.length - 1, 44, (v, t) => { const [r, y] = prof(RV[Math.round(v * (RV.length - 1))]); return [Math.cos(t) * r, y, -Math.sin(t) * r]; }), gold, G)];
  // sound holes and slit, wrapped on the shell, with a rolled lip
  const on = (lon: number, lat: number, r: number): V3 => [Math.sin(lon) * Math.cos(lat) * r, Math.sin(lat) * r * 0.98 + cy, Math.cos(lon) * Math.cos(lat) * r];
  const L0 = 0.16, dark = '#4a1d08', slit = (w: number, r: number) => tube([...Array(9)].map((_, i) => on(L0, -0.36 - i * 0.16, r)), w, 18, 8);
  g.push(part(slit(0.036, R - 0.012), dark, { rough: 0.7 }));
  const n0 = new THREE.Vector3(...on(L0, -0.36, 1)).sub(new THREE.Vector3(0, cy, 0)), q0 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n0.normalize()), put = (x: THREE.BufferGeometry, p: V3) => { x.applyQuaternion(q0); return x.translate(...p); };
  g.push(put(part(ball(0.082, 24, [1, 1, 0.28]), dark, { rough: 0.7 }), on(L0, -0.36, R - 0.006)));
  for (const s of [-1, 1]) g.push(part(tube([...Array(9)].map((_, i) => on(L0 + (s * 0.125) / Math.cos(0.5 + i * 0.12), -0.56 - i * 0.11, R + 0.002)), t => 0.017 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * t)), 0.4), 16, 6), gold, G));
  g.push(put(part(loft(28, 8, (v, t) => { const a = v * TAU; return [Math.cos(a) * (0.092 + Math.cos(t) * 0.02), Math.sin(a) * (0.092 + Math.cos(t) * 0.02), Math.sin(t) * 0.02]; }), gold, G), on(L0, -0.36, R + 0.004)));
  // ribbon bow
  const rd = C('#c81e46'), rl = C('#ff6b78'), silk = (cxx: number): ColorFn => (x, y, z, _nx, ny, nz, o) => { const r = Math.abs(x - cxx); mix2(rd, rl, 0.35 + ny * 0.35 + nz * 0.15 + 0.15 * Math.sin(r * 40) + ss(0.05, 0.3, r) * 0.2, o); void y; void z; }, S = { rough: 0.38 };
  const bow = (s: number) => loft(20, 20, (v, t) => { const w = 0.045 + 0.155 * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.62 + 0.06)), 1.3) * (v > 0.86 ? Math.sqrt(sat((1 - v) / 0.14)) : 1), th = (0.05 + 0.055 * Math.sin(Math.PI * v)) * (v > 0.86 ? Math.sqrt(sat((1 - v) / 0.14)) : 1), c = Math.cos(t), sn = Math.sin(t), crease = 1 - 0.3 * Math.exp(-Math.pow(c / 0.28, 2)) * (1 - v); return [s * (0.03 + v * 0.3), 0.38 + 0.07 * Math.sin(v * 2.4) + c * w * 0.82, 0.1 + sn * th * crease * (s > 0 ? -1 : 1) + 0.05 * v]; });
  g.push(part(bow(1), silk(0), S), part(bow(-1), silk(0), S));
  for (const s of [-1, 1]) g.push(part(loft(16, 10, (v, t) => { const w = lerp(0.045, 0.1, v), th = 0.018, X = Math.cos(t) * w, notch = v > 0.8 ? -Math.abs(1 - Math.abs(X) / w) * 0.07 * ((v - 0.8) / 0.2) : 0; const a = v * 0.36 + notch; return [s * (0.04 + a * 0.95 + 0.02 * Math.sin(v * 7)) + X * 0.7, 0.38 - a * 0.85 - Math.abs(X) * 0.1, 0.2 + 0.19 * Math.sin(v * 1.7) * 1 + Math.sin(t) * -th + 0.018 * Math.sin(v * 9)]; }), silk(0), S));
  g.push(part(at(ball(0.082, 22, [1, 1.05, 0.85]), 0, 0.4, 0.14), silk(0), S), part(at(loft(20, 8, (v, t) => { const a = v * TAU; return [Math.cos(a) * (0.085 + Math.cos(t) * 0.027), Math.sin(a) * (0.085 + Math.cos(t) * 0.027), Math.sin(t) * 0.027]; }), 0, 0.37, -0.02), gold, G));
  const sp = (x: number, y: number, z: number, s: number) => g.push(at(part(puffyStar(4, 1, 0.26, 0.3, 24, 6, 2.6), '#fffbd0', { glow: 1.4, rough: 0.3 }), x, y, z, 0, 0, 0.12, s)); sp(0.47, 0.16, 0.16, 0.15); sp(-0.47, -0.3, 0.16, 0.11); sp(-0.38, 0.12, 0.3, 0.07);
  return join(g);
});

/** 1024×512 sheet: left = printed front, right = plain board with a corrugated strip and a white patch in the last corner. */
const cardTex = lazy(() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!, r = rng(3);
  g.fillStyle = '#d9a266'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? `rgba(120,72,30,${0.03 + r() * 0.06})` : `rgba(255,226,170,${0.03 + r() * 0.08})`; g.fillRect(r() * 1024, r() * 512, 20 + r() * 120, 1 + r() * 2); }
  for (let x = 0; x < 1024; x += 13) { g.fillStyle = 'rgba(110,64,24,.045)'; g.fillRect(x, 0, 5, 512); }
  // print
  g.fillStyle = '#7b3f22'; g.save(); g.translate(256, 292); const e = (x: number, y: number, a: number, b: number, q = 0) => { g.beginPath(); g.ellipse(x, y, a, b, q, 0, 7); g.fill(); };
  g.beginPath(); g.moveTo(0, -30); g.bezierCurveTo(58, -30, 96, 40, 82, 78); g.bezierCurveTo(68, 106, 30, 84, 0, 84); g.bezierCurveTo(-30, 84, -68, 106, -82, 78); g.bezierCurveTo(-96, 40, -58, -30, 0, -30); g.fill();
  e(-104, -30, 27, 38, -0.45); e(-42, -92, 29, 42, -0.12); e(42, -92, 29, 42, 0.12); e(104, -30, 27, 38, 0.45); g.restore();
  g.strokeStyle = '#7b3f22'; g.lineWidth = 9; g.lineJoin = 'round'; g.lineCap = 'round';
  for (const x of [420, 468]) { g.beginPath(); g.moveTo(x, 470); g.lineTo(x, 412); g.moveTo(x - 15, 429); g.lineTo(x, 410); g.lineTo(x + 15, 429); g.stroke(); } g.beginPath(); g.moveTo(400, 488); g.lineTo(488, 488); g.stroke();
  g.lineWidth = 6; g.strokeRect(34, 416, 76, 62); g.beginPath(); g.moveTo(50, 448); g.quadraticCurveTo(72, 420, 94, 448); g.quadraticCurveTo(72, 476, 50, 448); g.stroke();
  // corrugation (u 0.52…0.72 , v bottom)
  g.fillStyle = '#c98f52'; g.fillRect(532, 432, 208, 80); g.strokeStyle = '#8c5a2c'; g.lineWidth = 6; g.beginPath(); for (let x = 532; x <= 740; x += 2) { const y = 472 + Math.sin((x - 532) * 0.24) * 22; x === 532 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); g.fillStyle = '#f0c288'; g.fillRect(532, 432, 208, 14); g.fillRect(532, 498, 208, 14);
  g.fillStyle = '#fff'; g.fillRect(1000, 0, 24, 24); // white patch, top right = uv (0.99, 0.99)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
});
const cardMat = lazy(() => propMaterial(cardTex()));
/** A sheet of board w×h (thickness in z) with print, plain and corrugated faces mapped, then placed. */
function board(w: number, h: number, front: boolean, shade: ColorFn | string = '#ffffff', t = 0.045): THREE.BufferGeometry {
  const g = rbox(w, h, t, 0.016, 2), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w + 0.5, y = p.getY(i) / h + 0.5, nz = n.getZ(i); if (nz > 0.7 && front) uv.setXY(i, 0.005 + x * 0.49, y); else if (Math.abs(nz) > 0.7) uv.setXY(i, 0.52 + x * 0.44, 0.2 + y * 0.72); else { const lon = Math.abs(n.getY(i)) > 0.7 ? x * w : y * h; uv.setXY(i, 0.522 + (lon % 1) * 0.195, 0.01 + (p.getZ(i) / t + 0.5) * 0.135); } }
  g.userData.uv = true; return part(g, shade, { rough: 0.82 });
}
const tapeCol = grad('#f2c94a', '#ffe28a', -0.5, 0.5), innerShade = grad('#a8744a', '#ffffff', -0.35, 0.2);
/** Peeking cat (dark head, bright eyes) around the origin. */
function peeker(eyes = 1): THREE.BufferGeometry[] {
  const sd = (x: number, y: number, z: number) => { let d = Math.hypot(x, y * 1.12, z * 1.1) - 0.29; for (const s of [-1, 1]) { const X = x - s * 0.17, Y = y - 0.28, q = Math.hypot(X, Y * 0.62 + (Math.abs(X) * 0.6), z * 1.6) - 0.115; d = smin(d, q, 0.06); } return d; };
  const g = [part(blob(sd, [0, 0, 0], 0.7, 26, 36), grad('#2a1c44', '#5a4386', -0.1, 0.45), { rough: 0.8, grain: 0.4 })];
  for (const s of [-1, 1]) {
    g.push(part(at(ball(0.098 * eyes, 18, [1, 1.12, 0.4]), s * 0.13, 0.03, 0.235, -0.05, s * 0.42, 0), grad('#8fe04a', '#f7ff8c', -0.1, 0.12), { rough: 0.1, glow: 0.75 }), part(at(ball(0.052 * eyes, 20, [0.82, 1.5, 0.5]), s * 0.122, 0.03, 0.266, -0.05, s * 0.36, 0), '#140c26', { rough: 0.05 }), part(at(ball(0.024, 10), s * 0.122 - 0.026, 0.075, 0.294), '#ffffff', { glow: 0.9 }));
    const ie = at(part(ball(0.06, 14, [0.8, 1.15, 0.35]), '#ff9dbb', { rough: 0.7 }), s * 0.172, 0.28, 0.078, -0.15, 0, -s * 0.12); g.push(ie);
  }
  g.push(part(at(ball(0.026, 10, [1.2, 0.8, 0.7]), 0, -0.05, 0.268), '#ff8fae', { rough: 0.3 }));
  return g;
}
const openBox = lazy(() => {
  const W = 0.92, H = 0.6, D = 0.66, y = -0.2, g: THREE.BufferGeometry[] = [];
  const outer: ColorFn = (_x, py, _z, _a, _b, _c, o) => { o.setScalar(lerp(0.74, 1.04, ss(-0.32, 0.25, py))); };
  g.push(at(board(W, H, true, outer), 0, y, D / 2), at(board(W, H, false, innerShade), 0, y, -D / 2), at(board(D, H, false, outer), W / 2 - 0.02, y, 0, 0, Math.PI / 2), at(board(D, H, false, outer), -W / 2 + 0.02, y, 0, 0, -Math.PI / 2), at(board(W, D, false, '#6a4530'), 0, y - H / 2 + 0.02, 0, -Math.PI / 2));
  g.push(part(at(ball(0.4, 14, [1.05, 0.5, 0.72]), 0, -0.24, 0), '#24183a', { rough: 1 }));
  const flap = (w: number, h: number, m: THREE.Matrix4) => { const b = board(w, h, false); b.translate(0, h / 2, 0); b.applyMatrix4(m); g.push(b); }, M = (x: number, yy: number, z: number, rx: number, ry: number, rz: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, yy, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
  const top = y + H / 2 - 0.01;
  flap(D - 0.06, 0.3, M(W / 2 - 0.01, top, 0, 0.95, Math.PI / 2, 0)); flap(D - 0.06, 0.3, M(-W / 2 + 0.01, top, 0, 1.15, -Math.PI / 2, 0)); flap(W - 0.06, 0.26, M(0, top, -D / 2, -0.35, 0, 0)); flap(W - 0.06, 0.2, M(0, top, D / 2, 2.55, 0, 0));
  g.push(part(at(rbox(0.012, 0.17, 0.4, 0.005, 1), W / 2 + 0.006, -0.2, 0), tapeCol, { rough: 0.25 }));
  for (const q of peeker(1)) g.push(at(q, 0.0, 0.245, 0.02, 0, 0.0, 0));
  for (const s of [-1, 1]) { g.push(part(at(ball(0.082, 18, [1.05, 0.8, 0.85]), s * 0.33, 0.115, D / 2 + 0.02), grad('#4a3674', '#75589f', 0.05, 0.18), { rough: 0.75 })); for (const k of [-1, 0, 1]) g.push(part(at(ball(0.033, 10, [1, 1.15, 1]), s * 0.33 + k * 0.044, 0.085, D / 2 + 0.078), '#7d62ab', { rough: 0.75 })); }
  return join(g, true);
});
/** Swap gag: the box put over a cat, opening down, eyes in the hand slot. Origin at the bottom centre, ≈ 1 wide. */
const lidBox = lazy(() => {
  const W = 1, H = 0.8, D = 0.8, y = H / 2 + 0.06, g: THREE.BufferGeometry[] = [], o: ColorFn = (_x, py, _z, _a, _b, _c, q) => { q.setScalar(lerp(0.8, 1.05, ss(-0.4, 0.4, py))); };
  g.push(at(board(W, H, true, o), 0, y, D / 2), at(board(W, H, false, o), 0, y, -D / 2), at(board(D, H, false, o), W / 2 - 0.02, y, 0, 0, Math.PI / 2), at(board(D, H, false, o), -W / 2 + 0.02, y, 0, 0, -Math.PI / 2), at(board(W, D, false), 0, y + H / 2 - 0.01, 0, -Math.PI / 2));
  g.push(part(at(rbox(0.2, 0.014, D + 0.03, 0.006, 1), 0, y + H / 2 + 0.014, 0), tapeCol, { rough: 0.25 }), part(at(rbox(0.2, 0.2, 0.014, 0.006, 1), 0, y + H / 2 - 0.09, D / 2 + 0.026), tapeCol, { rough: 0.25 }));
  for (const [x, z, ry, w] of [[0, D / 2, 0, W], [W / 2, 0, Math.PI / 2, D], [-W / 2, 0, -Math.PI / 2, D], [0, -D / 2, Math.PI, W]] as const) { const b = board(w - 0.05, 0.2, false); b.translate(0, -0.1, 0); b.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.08, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1))); g.push(b); }
  g.push(part(at(tube([[-0.19, 0, 0], [0, 0, 0], [0.19, 0, 0]], 0.105, 6, 20), 0.2, y + 0.16, D / 2 + 0.0, 0, 0, 0, [1, 1, 0.33]), '#1c1230', { rough: 0.9 }));
  for (const s of [-1, 1]) g.push(part(at(ball(0.078, 22, [1, 1.1, 0.35]), 0.2 + s * 0.105, y + 0.16, D / 2 + 0.028), grad('#8fe04a', '#f7ff8c', y + 0.08, y + 0.24), { glow: 0.8, rough: 0.1 }), part(at(ball(0.04, 16, [0.85, 1.4, 0.4]), 0.2 + s * 0.095, y + 0.16, D / 2 + 0.05), '#140c26', { rough: 0.05 }), part(at(ball(0.016, 8), 0.2 + s * 0.095 - 0.018, y + 0.195, D / 2 + 0.066), '#fff', { glow: 0.9 }));
  return join(g, true);
});

const bubbleGeo = lazy(() => new THREE.SphereGeometry(1, 40, 28));
const bubbleMat = lazy(() => bubbleMaterial(false, fxTime));
export const shieldGeo = bubbleGeo;
export const starGeo = lazy(() => join([part(puffyStar(5, 1, 0.52, 0.42, 40, 12, 1.4), grad('#ffa21a', '#fff07a', -0.8, 0.8), { rough: 0.25, glow: 0.35 })]));

function mesh(g: THREE.BufferGeometry, m: THREE.Material, shadow = true): THREE.Mesh { const o = new THREE.Mesh(g, m); o.castShadow = shadow; return o; }

/**
 * ≈ 1 unit, centred on the origin, seen from +z. Moving parts are in `userData`:
 * mouse: { key, wheels: [front, rear] } (key turns about y, wheels about z); yarn: { ball }.
 */
export function createItemModel(id: ItemId): THREE.Object3D {
  const o = new THREE.Group(); o.name = 'item-' + id;
  switch (id) {
    case 'zoomies': { const m = mesh(zoomies(), propMat()); m.scale.setScalar(0.86); m.position.y = -0.09; o.add(m); break; }
    case 'yarn': { const b = mesh(yarnGeo(), yarnMat()); b.rotation.set(0.2, -0.5, 0.1); o.add(b, mesh(yarnTail(), propMat())); o.userData = { ball: b, tail: o.children[1] }; o.children[1].position.z = 0; break; }
    case 'mouse': { const g = new THREE.Group(), k = mesh(mouseKey(), propMat()), f = mesh(wheels(), propMat()), r = mesh(wheels(), propMat()); k.position.set(-0.17, 0.39, 0); f.position.set(0.17, -0.31, 0); f.scale.setScalar(0.82); r.position.set(-0.21, -0.29, 0); g.add(mesh(mouseBody(), propMat()), k, f, r); g.position.set(0.05, 0, 0); g.scale.setScalar(0.88); o.add(g); o.userData = { key: k, wheels: [f, r] }; break; }
    case 'cucumber': { const m = mesh(cucumber(), propMat()); m.scale.setScalar(0.88); m.position.y = -0.04; o.add(m); break; }
    case 'bubble': { const a = mesh(bubbleGeo(), bubbleMat(), false), b = mesh(bubbleGeo(), bubbleMat(), false), c = mesh(bubbleGeo(), bubbleMat(), false); a.scale.setScalar(0.44); b.scale.setScalar(0.13); b.position.set(0.42, 0.34, 0.1); c.scale.setScalar(0.085); c.position.set(-0.4, -0.38, 0.15); o.add(a, b, c); break; }
    case 'storm': { const m = mesh(cloud(), propMat()); m.position.y = 0.1; m.scale.setScalar(0.92); o.add(m); break; }
    case 'star': { const m = mesh(bell(), propMat()); m.scale.setScalar(0.95); m.rotation.z = -0.1; o.add(m); break; }
    case 'box': { const m = mesh(openBox(), cardMat()); m.scale.setScalar(0.88); m.rotation.y = -0.22; o.add(m); break; }
  }
  // every prop fills the same unit box, whatever sticks out of it
  const f = (fit[id] ??= (() => { const b = new THREE.Box3().setFromObject(o, true), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); return { k: 1.08 / Math.max(s.x, s.y), x: c.x, y: id === 'yarn' ? 0 : c.y }; })());
  if (id === 'yarn') f.k = 0.98, f.x = 0; for (const c of o.children) { c.position.x = (c.position.x - f.x) * f.k; c.position.y = (c.position.y - f.y) * f.k; c.position.z *= f.k; c.scale.multiplyScalar(f.k); }
  return o;
}
const fit: Partial<Record<ItemId, { k: number; x: number; y: number }>> = {};
/** Origin at the bottom centre, ≈ 1 wide and 0.95 tall. */
export const createLidBox = () => mesh(lidBox(), cardMat());

/** Icon poses that read best as small silhouettes. */
export function poseForIcon(id: ItemId, o: THREE.Object3D): void {
  if (id === 'cucumber') o.rotation.set(0.12, -0.12, -0.5); else if (id === 'mouse') { o.rotation.set(0.22, -0.55, 0); (o.userData.key as THREE.Object3D).rotation.y = 0.35; } else if (id === 'box') o.rotation.set(0.2, 0.0, 0); else if (id === 'storm') o.rotation.set(0.05, -0.18, 0); else if (id === 'star') o.rotation.set(0.12, -0.1, 0.06); else if (id === 'zoomies') o.rotation.set(0.12, -0.2, 0.05);
}
