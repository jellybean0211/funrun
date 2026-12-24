/** The cats as signed distance fields. Every primitive belongs to a bone, so skin weights and material zones come for free. */
import { ARM_OUT, BONE, EYE, TAIL } from '../src/cats/rig.ts';

export type V = [number, number, number];
export interface Shape {
  headW: number; headH: number; headD: number; cheek: number; jowl: number; muzzle: number;
  ear: number; earH: number; earSpread: number; earTilt: number; earFold: number;
  chest: number; belly: number; hip: number; thigh: number; arm: number; paw: number;
  tail: number; tailTip: number; ruff: number; tuft: number; cheekTuft: number; chestTuft: number; tailFluff: number;
}
export const BASE: Shape = {
  headW: 1, headH: 1, headD: 1, cheek: 1, jowl: 1, muzzle: 1, ear: 1, earH: 1, earSpread: 0, earTilt: 0, earFold: 0,
  chest: 1, belly: 1, hip: 1, thigh: 1, arm: 1, paw: 1, tail: 1, tailTip: 1, ruff: 0, tuft: 1, cheekTuft: 1, chestTuft: 0, tailFluff: 0,
};
export const SHAPES: Record<string, Partial<Shape>> = {
  mochi: { cheek: 1.08, headW: 1.02, tail: 1.06 },
  biscuit: { headW: 1.04, cheek: 1.16, jowl: 1.18, chest: 1.2, belly: 1.34, hip: 1.2, thigh: 1.16, arm: 1.14, paw: 1.06, tail: 1.12, ear: 0.92, earH: 0.9, earSpread: 0.03, muzzle: 1.08, cheekTuft: 0.7 },
  miso: { tuft: 0.9, earTilt: 0.03 },
  pepper: { ear: 1.04, earH: 1.05, cheekTuft: 1.2, tuft: 1.2 },
  luna: { ear: 1.06, earH: 1.1, chest: 0.96, belly: 0.94, tail: 0.94, cheekTuft: 1.05, tuft: 0.8 },
  pumpkin: { headW: 1.03, cheek: 1.08, ruff: 1, tuft: 1.35, cheekTuft: 1.6, tail: 1.2, tailFluff: 1, belly: 1.08, chest: 1.08, ear: 0.96, thigh: 1.06 },
  oreo: { headW: 1.02, cheek: 1.1, ear: 1.0, belly: 1.06, tuft: 1.0, cheekTuft: 0.8 },
  duchess: { headW: 0.955, headH: 0.98, cheek: 0.94, jowl: 0.92, ear: 1.14, earH: 1.14, earSpread: 0.02, chest: 0.9, belly: 0.86, hip: 0.92, thigh: 0.9, arm: 0.9, paw: 0.94, tail: 0.8, tailTip: 0.9, muzzle: 0.95, tuft: 0.4, cheekTuft: 0.6 },
};

const { min, max, abs, sqrt, exp, sin, cos, hypot } = Math;
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a: number, b: number, k: number) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

export interface Prim { bone: number; k: number; f: (x: number, y: number, z: number) => number; limb?: [number, number]; tail?: (x: number, y: number, z: number) => number; blend: number; skip?: boolean }
interface Group { prims: Prim[]; k: number; lo: V; hi: V; post?: (d: number, x: number, y: number, z: number) => number }

const ell = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, rotX = 0, rotZ = 0) => {
  const cX = cos(rotX), sX = sin(rotX), cZ = cos(rotZ), sZ = sin(rotZ);
  return (x: number, y: number, z: number) => {
    x -= cx; y -= cy; z -= cz;
    if (rotZ) { const t = x * cZ + y * sZ; y = -x * sZ + y * cZ; x = t; }
    if (rotX) { const t = y * cX + z * sX; z = -y * sX + z * cX; y = t; }
    const a = x / rx, b = y / ry, c = z / rz, k0 = hypot(a, b, c), k1 = hypot(a / rx, b / ry, c / rz);
    return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  };
};
/** Round cone from a (radius r1) to b (radius r2). */
const cone = (a: V, b: V, r1: number, r2: number) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x: number, y: number, z: number) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], yy = px * bx + py * by + pz * bz, zz = yy - l2;
    const qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy, x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
};
/** A leaf-shaped lock of fur: bends and tapers to a soft point. */
const lock = (a: V, m: V, b: V, r: number, rTip: number, flat = 1, nrm: V = [0, 0, 1]) => {
  const c1 = cone(a, m, r, r * 0.72), c2 = cone(m, b, r * 0.72, rTip);
  return (x: number, y: number, z: number) => {
    if (flat !== 1) { const h = ((x - a[0]) * nrm[0] + (y - a[1]) * nrm[1] + (z - a[2]) * nrm[2]) * (1 / flat - 1); x += h * nrm[0]; y += h * nrm[1]; z += h * nrm[2]; const d = smin(c1(x, y, z), c2(x, y, z), 0.02); return d * mix(flat, 1, 0.3); }
    return smin(c1(x, y, z), c2(x, y, z), 0.02);
  };
};

export interface Cat {
  dist(x: number, y: number, z: number): number;
  prims: Prim[];
  earInner(x: number, y: number, z: number): number; fluff(x: number, y: number, z: number): number;
  s: Shape;
}

export function buildCat(partial: Partial<Shape>): Cat {
  const s: Shape = { ...BASE, ...partial };
  const groups: Group[] = [], all: Prim[] = [];
  const G = (k: number, lo: V, hi: V, prims: Prim[], post?: Group['post']) => { groups.push({ k, lo, hi, prims, post }); all.push(...prims); };
  const P = (bone: string, k: number, f: Prim['f'], o: Partial<Prim> = {}): Prim => ({ bone: BONE[bone], k, f, blend: 0.07, ...o });
  const both = (fn: (sd: 1 | -1, n: 'L' | 'R') => Prim[]) => [...fn(1, 'L'), ...fn(-1, 'R')];

  // ── torso: a plump pear
  G(0.07, [-0.45, 0.1, -0.42], [0.45, 0.95, 0.42], [
    P('bust', 0.1, ell(0, 0.665, -0.012, 0.19 * s.chest, 0.2, 0.18 * s.chest)),
    P('spine', 0.14, ell(0, 0.5, 0.0, 0.278 * mix(1, s.belly, 0.7), 0.2, 0.238 * mix(1, s.belly, 0.7)), { blend: 0.11 }),
    P('belly', 0.12, ell(0, 0.415, 0.045 * s.belly, 0.288 * s.belly, 0.2, 0.242 * s.belly), { blend: 0.09 }),
    P('hips', 0.12, ell(0, 0.335, -0.035, 0.290 * s.hip, 0.185, 0.24 * s.hip), { blend: 0.1 }),
    ...(s.chestTuft ? [ // a little bib of fur
      P('bust', 0.05, lock([0, 0.7, 0.13], [0, 0.61, 0.2 * s.chest], [0, 0.52 - 0.02 * s.chestTuft, 0.25 * s.chest + 0.02], 0.085 * s.chestTuft, 0.014)),
      ...both((d) => [P('bust', 0.03, lock([0.07 * d, 0.7, 0.12], [0.085 * d, 0.63, 0.185 * s.chest], [0.09 * d, 0.565, 0.222 * s.chest], 0.06 * s.chestTuft, 0.012))]),
    ] : []),
    ...(s.ruff ? both((d) => [ // long hair: a full mane that falls in soft points over the chest and shoulders
      P('bust', 0.05, ell(0.09 * d, 0.735, 0.03, 0.17, 0.10, 0.17)),
      ...(d > 0 ? [P('bust', 0.07, lock([0, 0.72, 0.1], [0, 0.64, 0.2], [0, 0.535, 0.275], 0.13, 0.02))] : []),
      P('bust', 0.03, lock([0.12 * d, 0.76, -0.08], [0.17 * d, 0.67, -0.15], [0.19 * d, 0.57, -0.2], 0.09, 0.016)),
      P('bust', 0.03, lock([0.04 * d, 0.76, -0.1], [0.05 * d, 0.66, -0.2], [0.055 * d, 0.55, -0.25], 0.09, 0.016)),
      P('hips', 0.04, lock([0.17 * d, 0.36, -0.10], [0.225 * d, 0.29, -0.13], [0.255 * d, 0.205, -0.15], 0.08, 0.016)),
      P('hips', 0.04, lock([0.08 * d, 0.35, -0.17], [0.11 * d, 0.27, -0.215], [0.125 * d, 0.18, -0.235], 0.08, 0.016)),
    ]) : []),
  ]);

  // ── legs and arms
  for (const [d, n] of [[1, 'L'], [-1, 'R']] as const) {
    const t = s.thigh, w = s.paw;
    G(0.045, d > 0 ? [0, -0.03, -0.25] : [-0.4, -0.03, -0.25], d > 0 ? [0.4, 0.48, 0.32] : [0, 0.48, 0.32], [
      P('leg' + n, 0.05, ell(0.14 * d, 0.255, 0.012, 0.118 * t, 0.145, 0.145 * t), { limb: [0.05, 0.4] }),
      P('shin' + n, 0.05, cone([0.145 * d, 0.2, 0.02], [0.15 * d, 0.1, 0.012], 0.095 * mix(1, t, 0.6), 0.082 * w), { limb: [0.35, 0.7] }),
      P('foot' + n, 0.05, ell(0.152 * d, 0.078, 0.06, 0.1 * w, 0.078, 0.135 * w), { limb: [0.72, 1] }),
      ...[-1, 0, 1].map(i => P('foot' + n, 0.012, ell(0.152 * d + i * 0.062 * w, 0.064 + (i ? 0 : 0.008), (i ? 0.15 : 0.172) * w, 0.042 * w, 0.052, 0.052 * w), { limb: [0.95, 1] })),
    ], (q, _x, y) => smax(q, -y, 0.03)); // flat soles

    const a = s.arm;
    const ca = cos(ARM_OUT), sa = sin(ARM_OUT) * d, R = (p: Prim): Prim => { const f = p.f; return { ...p, f: (x, y, z) => { const u = x - 0.165 * d, v = y - 0.665; return f(0.165 * d + u * ca + v * sa, 0.665 - u * sa + v * ca, z); } }; };
    G(0.028, d > 0 ? [0, 0.3, -0.2] : [-0.68, 0.3, -0.2], d > 0 ? [0.68, 0.85, 0.3] : [0, 0.85, 0.3], [
      P('arm' + n, 0.06, cone([0.155 * d, 0.67, -0.005], [0.265 * d, 0.56, 0.018], 0.08 * a, 0.074 * a), { limb: [0.05, 0.4] }),
      P('fore' + n, 0.05, cone([0.265 * d, 0.56, 0.018], [0.342 * d, 0.468, 0.046], 0.074 * a, 0.074 * a), { limb: [0.35, 0.75] }),
      P('hand' + n, 0.05, ell(0.375 * d, 0.428, 0.062, 0.082 * w, 0.092 * w, 0.082 * w, 0.2, 0.68 * d), { limb: [0.78, 1] }),
      ...[-1, 0, 1].map(i => P('hand' + n, 0.02, ell(0.4 * d + (i ? -0.004 : 0.008) * d, 0.384 - (i ? 0 : 0.01), 0.066 + i * 0.048 * w, 0.04 * w, 0.046 * w, 0.036 * w, 0, 0.68 * d), { limb: [0.95, 1] })),
      P('hand' + n, 0.02, ell(0.335 * d, 0.415, 0.115, 0.03 * w, 0.036 * w, 0.03 * w), { limb: [0.9, 1] }), // thumb
    ].map(R));
  }

  // ── tail: fat, round tipped
  {
    const r0 = [0.078, 0.088, 0.1, 0.111, 0.116, 0.112, 0.094], fl = s.tailFluff, r = r0.map((v, i) => v * s.tail * mix(1, s.tailTip, i / 6) + fl * [0, 0.012, 0.03, 0.045, 0.05, 0.04, 0.012][i]);
    const pr: Prim[] = [];
    const cr = (p: number[], i: number, t: number) => { const a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(6, i + 2)]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
    const ys = TAIL.map(v => v[1]), zs = TAIL.map(v => v[2]), SUB = 6;
    for (let i = 0; i < 6; i++) { // a Catmull-Rom tube, one piece per bone
      const A = TAIL[i], B = TAIL[i + 1], dx = B[1] - A[1], dz = B[2] - A[2], l2 = dx * dx + dz * dz, cs = Array.from({ length: SUB }, (_, j) => { const u = j / SUB, v = (j + 1) / SUB; return cone([0, cr(ys, i, u), cr(zs, i, u)], [0, cr(ys, i, v), cr(zs, i, v)], cr(r, i, u), cr(r, i, v)); });
      pr.push(P('tail' + i, 0.004, (x, y, z) => { let d = cs[0](x, y, z); for (let j = 1; j < SUB; j++) d = min(d, cs[j](x, y, z)); return d; }, { blend: 0.06, tail: (_x, y, z) => (i + clamp(((y - A[1]) * dx + (z - A[2]) * dz) / l2, 0, i === 5 ? 1.6 : 1)) / 6.6 }));
    }
    if (fl) for (const [i, a, sgn] of [[2, 0.1, 1], [3, 0.12, 1], [4, 0.12, 1], [5, 0.1, 1], [3, 0.1, -1], [4, 0.11, -1], [5, 0.09, -1]] as const) { // locks along the plume
      const A = TAIL[i], B = TAIL[i + 1], l = hypot(B[1] - A[1], B[2] - A[2]), uy = (B[1] - A[1]) / l, uz = (B[2] - A[2]) / l, ny = -uz * sgn, nz = uy * sgn; // outward in the yz plane
      pr.push(P('tail' + i, 0.035, lock([0, A[1], A[2]], [0, A[1] + uy * 0.1 - ny * a * 0.7, A[2] + uz * 0.1 - nz * a * 0.7], [0, A[1] + uy * 0.2 - ny * a * 1.25, A[2] + uz * 0.2 - nz * a * 1.25], 0.075, 0.014), { tail: () => (i + 0.7) / 6.6 }));
    }
    G(0.05, [-0.27, 0.08, -0.9], [0.27, 1.08, -0.1], pr);
  }

  // ── head: a wide steamed bun with full, low cheeks
  const w = s.headW, h = s.headH, D = s.headD, ck = s.cheek, jw = s.jowl, mz = s.muzzle;
  const eyeDip = (x: number, y: number) => { const ex = (abs(x) - EYE.x) / (EYE.rx * 1.25), ey = (y - EYE.y) / (EYE.ry * 1.18); return exp(-Math.pow(ex * ex + ey * ey, 1.6) * 0.9); };
  G(0.03, [-0.75, 0.6, -0.55], [0.75, 1.7, 0.65], [
    P('head', 0.1, ell(0, 1.115, -0.01, 0.468 * w, 0.355 * h, 0.392 * D), { blend: 0.05 }),
    P('head', 0.1, ell(0, 0.975, 0.02, 0.44 * w * mix(1, jw, 0.5), 0.245, 0.355 * D), { blend: 0.05 }),
    ...both((d, n) => [
      P('cheek' + n, 0.11, ell(0.292 * d * w, 0.955, 0.105, 0.212 * ck, 0.182 * ck, 0.215 * ck), { blend: 0.14 }),
      // cheek fluff: soft little points at the side of the face
      ...(s.cheekTuft ? [
        ...([[0.36, 0.975, 0.510, 0.915, 0.105], [0.30, 0.89, 0.430, 0.815, 0.105]] as const).map(([ax, ay, tx, ty, r]) => {
          const g = mix(1, ck, 0.5) * w, e = 1 + 0.22 * (s.cheekTuft - 1), X = ax * g, TX = mix(ax, tx, e) * g, TY = mix(ay, ty, e);
          return P('cheek' + n, 0.075, lock([X * d, ay, 0.0], [mix(X, TX, 0.6) * d, mix(ay, TY, 0.45), 0.005], [TX * d, TY, -0.045], r, 0.030), { blend: 0.12 });
        }),
      ] : []),
      ...(s.ruff ? [
        P('head', 0.045, lock([0.3 * d, 0.88, 0.0], [0.39 * d, 0.83, -0.02], [0.435 * d, 0.765, -0.04], 0.11, 0.024), { blend: 0.08 }),
        P('head', 0.045, lock([0.2 * d, 0.86, 0.1], [0.25 * d, 0.80, 0.11], [0.285 * d, 0.745, 0.11], 0.10, 0.026), { blend: 0.08 }),
        P('head', 0.045, lock([0.3 * d, 0.95, -0.12], [0.41 * d, 0.89, -0.18], [0.47 * d, 0.81, -0.23], 0.1, 0.015), { blend: 0.08 }),
        P('head', 0.045, lock([0.12 * d, 0.9, -0.25], [0.17 * d, 0.8, -0.34], [0.2 * d, 0.7, -0.37], 0.1, 0.015), { blend: 0.08 }),
      ] : []),
      // muzzle
      P('head', 0.055, ell(0.054 * d * mz, 0.917, 0.372 * D, 0.076 * mz, 0.060 * mz, 0.082), { blend: 0.05 }),
    ]),
    P('head', 0.06, ell(0, 0.966, 0.368 * D, 0.058, 0.046, 0.066), { blend: 0.05 }),
    P('jaw', 0.05, ell(0, 0.86, 0.342 * D, 0.076 * mz, 0.048, 0.07), { blend: 0.05 }),
    // a cowlick on the crown: one swoosh and two followers
    ...(s.tuft ? ([[-0.03, 0.06, 0.025, 0.09, 0.082, 0.155, 0.08, 0.085, 0.07], [-0.03, 0.03, -0.035, 0.0, 0.05, 0.03, 0.082, -0.10, 0.058]] as const).map(([x, z, mx, mz, mup, tx, up, tz, r]) => {
      const y0 = 1.436 * mix(1, h, 0.9);
      return P('tuft', 0.035, lock([x, y0, z], [mx, y0 + 0.018 + mup * s.tuft, mz], [tx, y0 + 0.015 + up * s.tuft, tz], r, 0.014), { blend: 0.04 });
    }) : []),
  ], (q, x, y, z) => z > 0 ? q + 0.017 * eyeDip(x, y) * smooth(0.12, 0.28, z) : q);

  // ── ears: thick petals with a hollow and a rolled rim
  const fluff: ((x: number, y: number, z: number) => number)[] = [];
  const earFns: ((x: number, y: number, z: number) => number)[] = [];
  for (const [d, n] of [[1, 'L'], [-1, 'R']] as const) {
    const bx = (0.278 + s.earSpread) * d * w, by = 1.345 * mix(1, h, 0.8), bz = -0.02, rz = -(0.36 + s.earTilt) * d, ry = 0.1 * d, S = s.ear, H = 0.258 * mix(1, s.earH, 0.8) * s.ear;
    const cz = cos(rz), sz = sin(rz), cy = cos(ry), sy = sin(ry), flat = 0.46;
    const outer = cone([0, 0, 0], [0.012 * d, H, 0], 0.186 * S, 0.046), inner = cone([0, 0.02, 0.05 / 0.6], [0.011 * d, H * 0.88, 0.014 / 0.6], 0.140 * S, 0.024);
    // into the ear frame: rotate about y (turn out), then about z (tilt); y runs up the ear, z out of the opening; a gentle cup
    const loc = (x: number, y: number, z: number, o: V) => {
      x -= bx; y -= by; z -= bz;
      const x1 = x * cy - z * sy, z1 = x * sy + z * cy; let X = x1 * cz + y * sz, Y = -x1 * sz + y * cz, Z = z1;
      Z += X * X * 0.9; // cupped
      o[0] = X; o[1] = Y; o[2] = Z;
    };
    const o: V = [0, 0, 0];
    // folded ear: a low mound and a soft flap that falls forward
    const mound = cone([0, -0.03, 0], [0, 0.1, 0.01], 0.15 * S, 0.1 * S), flap = cone([0, 0.1, 0.05], [0.015 * d, -0.045, 0.135], 0.118 * S, 0.03), fl = hypot(0.145, 0.085), fy = 0.085 / fl, fz = 0.145 / fl;
    const folded = (x: number, y: number, z: number) => {
      loc(x, y, z, o); const m = mound(o[0], o[1], o[2] / 0.6) * 0.7, h = (o[1] - 0.1) * fy + (o[2] - 0.05) * fz, q = h * (1 / 0.36 - 1);
      return smin(m, flap(o[0], o[1] + q * fy, o[2] + q * fz) * 0.5, 0.012);
    };
    const shell = s.earFold ? folded : (x: number, y: number, z: number) => { loc(x, y, z, o); return outer(o[0], o[1], o[2] / flat) * mix(flat, 1, 0.35); };
    const hollow = s.earFold ? () => 1 : (x: number, y: number, z: number) => { loc(x, y, z, o); return inner(o[0], o[1], o[2] / 0.6) * 0.8; };
    earFns.push((x, y, z) => { const a = shell(x, y, z), b = hollow(x, y, z); return smooth(-0.014, 0.006, -b - Math.max(a, -0.05)) * smooth(0.03, 0.0, b); });
    const full = (x: number, y: number, z: number) => smax(shell(x, y, z), -hollow(x, y, z), 0.022);
    const local = (yy: number) => (x: number, y: number, z: number) => { loc(x, y, z, o); return max(full(x, y, z), (yy > 0 ? H * 0.42 - o[1] : o[1] - H * 0.62) * 0.9); };
    // a little fan of fluff growing up from the inner corner of the ear
    const wo = (X: number, Y: number, Z: number): V => { const x1 = X * d * S * cz - Y * S * sz, y = X * d * S * sz + Y * S * cz; return [bx + x1 * cy + Z * sy, by + y, bz - x1 * sy + Z * cy]; };
    const tufts = ([[-0.088, 0.020, -0.088, 0.085, -0.066, 0.158, 0.040], [-0.050, 0.004, -0.042, 0.066, -0.016, 0.136, 0.042], [-0.008, -0.006, 0.008, 0.044, 0.034, 0.100, 0.038]] as const).map(([ax, ay, mx, my, tx, ty, r]) => lock(wo(ax, ay, 0.048), wo(mx, my, 0.066), wo(tx, ty, 0.058), r, 0.012));
    fluff.push((x, y, z) => min(tufts[0](x, y, z), tufts[1](x, y, z), tufts[2](x, y, z)));
    G(0.05, [d > 0 ? 0 : -0.75, 1.1, -0.35], [d > 0 ? 0.75 : 0, 1.95, 0.35], [
      { bone: BONE['ear' + n], k: 0.0001, f: full, blend: 0.1 },
      { bone: BONE['tip' + n], k: 0.0001, f: local(1), blend: 0.12 },
      ...tufts.map(f => P('ear' + n, 0.016, f, { blend: 0.02 })),
    ]);
  }

  const dist = (x: number, y: number, z: number) => {
    let d = 1e9;
    for (let g = 0; g < groups.length; g++) {
      const q = groups[g], l = q.lo, u = q.hi;
      const ox = max(l[0] - x, 0, x - u[0]), oy = max(l[1] - y, 0, y - u[1]), oz = max(l[2] - z, 0, z - u[2]);
      if (ox || oy || oz) { const b = hypot(ox, oy, oz) + 0.03; if (b > d + q.k || b > 0.12) { if (b < d) d = b; continue; } }
      const ps = q.prims; let e = ps[0].f(x, y, z);
      for (let i = 1; i < ps.length; i++) { const p = ps[i], v = p.f(x, y, z); e = v - e > p.k ? e : smin(e, v, p.k); }
      if (q.post) e = q.post(e, x, y, z);
      d = d > 1e8 ? e : smin(d, e, q.k);
    }
    return d;
  };
  return { dist, prims: all, s, fluff: (x, y, z) => smooth(0.010, 0.001, min(fluff[0](x, y, z), fluff[1](x, y, z))), earInner: (x, y, z) => max(earFns[0](x, y, z), earFns[1](x, y, z)) };
}
