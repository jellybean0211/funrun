/**
 * Scenery workshop shared by Fishbone Harbor and Neon Alley.
 * `Geo` collects bevelled parts into one compact buffer; `sceneryMaterial` draws whole chunks of it in a single call:
 * vertex colours × a texture array of tileable details (alpha = height, used as bump) and of sign faces (alpha = glow mask),
 * plus per-vertex glow, blinking, wind sway and hopping, so that a lit, animated street costs one draw call.
 */
import * as THREE from 'three';
import { toyPatch, rng } from '../render/kit';
import { hazePatch, type EnvCtx } from './common';
import type { Quality } from '../core/types';

export type V3 = [number, number, number];
export type P2 = [number, number];
/** c colour (bottom), t colour at the top, L texture layer, u texture repeats per unit, e glow, b blink code, w sway (< 0 = hop), r roughness, ao darkening at the foot. */
export interface St { c: string; t?: string; L?: number; u?: number; e?: number; b?: number; w?: number | [number, number]; r?: number; ao?: number; /** turn the texture a quarter: v runs along ±u */ q?: 1 | -1 }

const cache = new Map<string, V3>();
function lin(h: string): V3 {
  let v = cache.get(h);
  if (!v) { const c = new THREE.Color(h); v = [c.r, c.g, c.b]; cache.set(h, v); }
  return v;
}

export class Geo {
  private P: number[] = []; private N: number[] = []; private C: number[] = []; private U: number[] = []; private F: number[] = []; private I: number[] = [];
  private m = new THREE.Matrix4(); private n = new THREE.Matrix3(); private stack: THREE.Matrix4[] = [];
  private q = new THREE.Quaternion(); private eu = new THREE.Euler(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private t = new THREE.Matrix4();
  // scratch for the part being built
  private p: number[] = []; private nn: number[] = []; private uv: number[] = []; private ix: number[] = [];
  /** seg: multiplier for round segments; fine: draw tertiary details. */
  constructor(readonly seg = 1, readonly fine = true, seed = 1) { this.rand = rng(seed); }
  rand: () => number;
  r(a: number, b: number) { return a + (b - a) * this.rand(); }
  pick<T>(l: readonly T[]): T { return l[Math.floor(this.rand() * l.length)]; }
  get tris() { return this.I.length / 3; }

  /** Runs f in a local frame. */
  in(x: number, y: number, z: number, f: () => void, ry = 0, s: number | V3 = 1, rx = 0, rz = 0): this {
    this.stack.push(this.m.clone());
    this.eu.set(rx, ry, rz); this.q.setFromEuler(this.eu); this.a.set(x, y, z);
    if (typeof s === 'number') this.b.setScalar(s); else this.b.set(...s);
    this.m.multiply(this.t.compose(this.a, this.q, this.b)); this.n.getNormalMatrix(this.m);
    f();
    this.m.copy(this.stack.pop()!); this.n.getNormalMatrix(this.m);
    return this;
  }
  private v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    this.p.push(x, y, z); this.nn.push(nx, ny, nz); this.uv.push(u, v); return this.p.length / 3 - 1;
  }
  private emit(s: St, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    const { p, nn, uv, ix } = this, n = p.length / 3, base = this.P.length / 3;
    const c0 = lin(s.c), c1 = s.t ? lin(s.t) : c0, ao = s.ao ?? 0, L = s.L ?? 0, e = s.e ?? 0, bl = s.b ?? 0, ro = s.r ?? 0.62;
    const w0 = typeof s.w === 'object' ? s.w[0] : s.w ?? 0, w1 = typeof s.w === 'object' ? s.w[1] : w0;
    let lo = Infinity, hi = -Infinity;
    for (let i = 1; i < p.length; i += 3) { const v = p[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const inv = 1 / Math.max(1e-6, hi - lo), moved = x || y || z || rx || ry || rz;
    let M = this.m, NM = this.n;
    if (moved) {
      this.eu.set(rx, ry, rz); this.q.setFromEuler(this.eu); this.a.set(x, y, z); this.b.setScalar(1);
      M = tmpM.copy(this.m).multiply(this.t.compose(this.a, this.q, this.b)); NM = tmpN.getNormalMatrix(M);
    }
    const e0 = M.elements, k = NM.elements;
    for (let i = 0; i < n; i++) {
      const X = p[i * 3], Y = p[i * 3 + 1], Z = p[i * 3 + 2], a = nn[i * 3], b = nn[i * 3 + 1], c = nn[i * 3 + 2], h = (Y - lo) * inv;
      this.P.push(e0[0] * X + e0[4] * Y + e0[8] * Z + e0[12], e0[1] * X + e0[5] * Y + e0[9] * Z + e0[13], e0[2] * X + e0[6] * Y + e0[10] * Z + e0[14]);
      let nx = k[0] * a + k[3] * b + k[6] * c, ny = k[1] * a + k[4] * b + k[7] * c, nz = k[2] * a + k[5] * b + k[8] * c;
      let l = Math.hypot(nx, ny, nz); if (l < 1e-9) { ny = 1; l = 1; } this.N.push(nx / l, ny / l, nz / l);
      const d = 1 - ao * (1 - h) * (1 - h);
      this.C.push((c0[0] + (c1[0] - c0[0]) * h) * d, (c0[1] + (c1[1] - c0[1]) * h) * d, (c0[2] + (c1[2] - c0[2]) * h) * d, ro);
      if (s.q) this.U.push(uv[i * 2 + 1], uv[i * 2] * s.q); else this.U.push(uv[i * 2], uv[i * 2 + 1]);
      this.F.push(L, e, bl, w0 + (w1 - w0) * h);
    }
    for (let i = 0; i < ix.length; i++) this.I.push(ix[i] + base);
    p.length = nn.length = uv.length = ix.length = 0;
    return this;
  }

  /** Box with rounded-looking edges (44 triangles). x, y, z = centre of the base; rotations turn about that point. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, s: St, bv = 0.06, ry = 0, rz = 0, rx = 0): this { return this.bx(x, y, z, w, h, d, s, bv, rx, ry, rz, h / 2); }
  /** The same, positioned and turned about its centre. */
  boxc(x: number, y: number, z: number, w: number, h: number, d: number, s: St, bv = 0.06, ry = 0, rz = 0, rx = 0): this { return this.bx(x, y, z, w, h, d, s, bv, rx, ry, rz, 0); }
  private bx(x: number, y: number, z: number, w: number, h: number, d: number, s: St, bv: number, rx: number, ry: number, rz: number, oy: number): this {
    const X = w / 2, Y = h / 2, Z = d / 2, b = Math.min(bv, X * 0.95, Y * 0.95, Z * 0.95), u = s.u ?? 0.5, o1 = s.L ? this.rand() : 0, o2 = s.L ? this.rand() : 0;
    // 24 vertices: corner index c = (sx,sy,sz bits), 3 per corner: on the x, y and z face
    const id: number[] = [];
    if (b < 0.004 || Math.min(w, h, d) < 0.125) { // too thin for a bevel to be seen: plain box, 12 triangles
      const f = (nx: number, ny: number, nz: number, a: V3, r: V3, t: V3, uu: number, vv: number) => { // centre, half right, half up
        const k = this.p.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.v(a[0] + r[0] * i + t[0] * j, a[1] + r[1] * i + t[1] * j + oy, a[2] + r[2] * i + t[2] * j, nx, ny, nz, i * uu * u + o1, j * vv * u + o2); this.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      f(0, 0, 1, [0, 0, Z], [X, 0, 0], [0, Y, 0], X, Y); f(0, 0, -1, [0, 0, -Z], [-X, 0, 0], [0, Y, 0], X, Y); f(1, 0, 0, [X, 0, 0], [0, 0, -Z], [0, Y, 0], Z, Y); f(-1, 0, 0, [-X, 0, 0], [0, 0, Z], [0, Y, 0], Z, Y);
      f(0, 1, 0, [0, Y, 0], [X, 0, 0], [0, 0, -Z], X, Z); f(0, -1, 0, [0, -Y, 0], [X, 0, 0], [0, 0, Z], X, Z); return this.emit(s, x, y, z, rx, ry, rz);
    }
    for (let c = 0; c < 8; c++) {
      const sx = c & 1 ? 1 : -1, sy = c & 2 ? 1 : -1, sz = c & 4 ? 1 : -1;
      const ax = sx * X, ay = sy * Y, az = sz * Z, bx = sx * (X - b), by = sy * (Y - b), bz = sz * (Z - b);
      id.push(this.v(ax, by + oy, bz, sx, 0, 0, bz * u + o1, by * u + o2), this.v(bx, ay + oy, bz, 0, sy, 0, bx * u + o1, bz * u + o2), this.v(bx, by + oy, az, 0, 0, sz, bx * u + o1, by * u + o2));
    }
    const I = this.ix, tri = (a: number, b2: number, c: number, f: boolean) => { if (f) I.push(a, b2, c); else I.push(a, c, b2); };
    const quad = (a: number, b2: number, c: number, e: number, f: boolean) => { tri(a, b2, c, f); tri(a, c, e, f); };
    const V = (c: number, f: number) => id[c * 3 + f];
    quad(V(1, 0), V(3, 0), V(7, 0), V(5, 0), true); quad(V(0, 0), V(2, 0), V(6, 0), V(4, 0), false);
    quad(V(2, 1), V(6, 1), V(7, 1), V(3, 1), true); quad(V(0, 1), V(4, 1), V(5, 1), V(1, 1), false);
    quad(V(4, 2), V(5, 2), V(7, 2), V(6, 2), true); quad(V(0, 2), V(1, 2), V(3, 2), V(2, 2), false);
    for (let k = 0; k < 4; k++) {
      const p = k & 1, q = k >> 1;
      { const a = p * 2 + q * 4, f = (p ^ q) === 1; quad(V(a, 1), V(a, 2), V(a + 1, 2), V(a + 1, 1), !f); }      // along x: y|z faces
      { const a = p + q * 4, f = (p ^ q) === 1; quad(V(a, 0), V(a, 2), V(a + 2, 2), V(a + 2, 0), f); }                                // along y: x|z
      { const a = p + q * 2, f = (p ^ q) === 1; quad(V(a, 0), V(a, 1), V(a + 4, 1), V(a + 4, 0), !f); }                                // along z: x|y
    }
    for (let c = 0; c < 8; c++) { const f = ((c & 1) ^ ((c >> 1) & 1) ^ (c >> 2)) === 1; tri(V(c, 0), V(c, 1), V(c, 2), f); }
    return this.emit(s, x, y, z, rx, ry, rz);
  }

  /** Surface of revolution about y. Normals are smoothed across joints below ~55°, weighted by segment length (so small bevels shade round). */
  lathe(x: number, y: number, z: number, pr: P2[], s: St, seg = 12, rx = 0, ry = 0, rz = 0, sc: V3 = [1, 1, 1], arc = Math.PI * 2): this {
    const S = Math.max(5, Math.round(seg * this.seg)), u = s.u ?? 0.5, n = pr.length;
    const sn: P2[] = [], sl: number[] = [];
    for (let i = 0; i < n - 1; i++) { const dr = pr[i + 1][0] - pr[i][0], dy = pr[i + 1][1] - pr[i][1], l = Math.hypot(dr, dy) || 1e-6; sn.push([dy / l, -dr / l]); sl.push(l); }
    let maxR = 0; for (const q of pr) maxR = Math.max(maxR, q[0]);
    const uk = Math.max(1, Math.round(arc * maxR * u)), o = s.L ? this.rand() : 0; let len = 0;
    const nrm = (i: number, j: number): P2 => { // normal at point j seen from segment i
      const k = j === i ? i - 1 : i + 1; const a = sn[i];
      if (k < 0 || k >= n - 1) return a; const b = sn[k];
      if (a[0] * b[0] + a[1] * b[1] < 0.55) return a;
      const X = a[0] * sl[i] + b[0] * sl[k], Y = a[1] * sl[i] + b[1] * sl[k], l = Math.hypot(X, Y) || 1; return [X / l, Y / l];
    };
    for (let i = 0; i < n - 1; i++) {
      const A = nrm(i, i), B = nrm(i, i + 1), base = this.p.length / 3, [r0, y0] = pr[i], [r1, y1] = pr[i + 1];
      for (let j = 0; j <= S; j++) {
        const t = (j / S) * arc, c = Math.cos(t), q = Math.sin(t), U = (j / S) * uk + o;
        this.v(c * r0 * sc[0], y0 * sc[1], -q * r0 * sc[2], (c * A[0]) / sc[0], A[1] / sc[1], (-q * A[0]) / sc[2], U, len * u);
        this.v(c * r1 * sc[0], y1 * sc[1], -q * r1 * sc[2], (c * B[0]) / sc[0], B[1] / sc[1], (-q * B[0]) / sc[2], U, (len + sl[i]) * u);
      }
      for (let j = 0; j < S; j++) { const a = base + j * 2; if (r0 > 1e-5) this.ix.push(a, a + 2, a + 1); if (r1 > 1e-5) this.ix.push(a + 1, a + 2, a + 3); }
      len += sl[i];
    }
    return this.emit(s, x, y, z, rx, ry, rz);
  }
  /** Bevelled cylinder or cone, base at x, y, z. */
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, s: St, seg = 12, bv = 0.04, rx = 0, ry = 0, rz = 0): this {
    const b = Math.min(bv, h * 0.45), b0 = Math.min(b, r0 * 0.6), b1 = Math.min(b, r1 * 0.6);
    const pr: P2[] = b <= 0.001 ? [[r0, 0], [r1, h], [0, h]] : [[0, 0], [r0 - b0, 0], [r0, b], [r1, h - b], [r1 - b1, h], [0, h]];
    if (r1 < 0.02) pr.splice(pr.length - 2, 1);
    return this.lathe(x, y, z, pr, s, seg, rx, ry, rz);
  }
  /** Open thin tube without caps or bevels: poles, pipes. */
  rod(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, s: St, seg = 6): this {
    const d = this.b.set(x1 - x0, y1 - y0, z1 - z0), l = d.length(); d.divideScalar(l || 1);
    const rx = Math.acos(THREE.MathUtils.clamp(d.y, -1, 1)), ry = Math.atan2(d.x, d.z);
    this.eu.set(rx, ry, 0, 'YXZ'); this.q.setFromEuler(this.eu); this.eu.setFromQuaternion(this.q, 'XYZ');
    const { x, y, z } = this.eu; this.eu.order = 'XYZ';
    return this.lathe(x0, y0, z0, [[r, 0], [r, l]], s, seg, x, y, z);
  }
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, s: St, seg = 12, rows = 0, rotZ = 0, rotY = 0, rotX = 0): this {
    const R = Math.max(4, Math.round((rows || seg * 0.6) * this.seg)), pr: P2[] = [];
    for (let i = 0; i <= R; i++) { const t = -Math.PI / 2 + (i / R) * Math.PI; pr.push([Math.max(0, Math.cos(t)), Math.sin(t)]); }
    pr[0][0] = pr[R][0] = 0;
    return this.lathe(x, y, z, pr, s, seg, rotX, rotY, rotZ, [rx, ry, rz]);
  }
  torus(x: number, y: number, z: number, R: number, r: number, s: St, seg = 16, tube = 6, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2): this {
    const S = Math.max(6, Math.round(seg * this.seg)), T = tube, u = s.u ?? 1, base = this.p.length / 3;
    for (let i = 0; i <= S; i++) for (let j = 0; j <= T; j++) {
      const a = (i / S) * arc, b = (j / T) * Math.PI * 2, c = Math.cos(b);
      this.v(Math.cos(a) * (R + r * c), Math.sin(a) * (R + r * c), r * Math.sin(b), Math.cos(a) * c, Math.sin(a) * c, Math.sin(b), a * R * u, b * r * u);
    }
    for (let i = 0; i < S; i++) for (let j = 0; j < T; j++) { const a = base + i * (T + 1) + j, b = a + T + 1; this.ix.push(a, b, a + 1, a + 1, b, b + 1); }
    return this.emit(s, x, y, z, rx, ry, rz);
  }
  /** Tube along a polyline: ropes, cables, neon glass, bones. */
  tube(pts: V3[], r: number, s: St, sides = 5, closed = false, x = 0, y = 0, z = 0): this {
    const n = pts.length, base = this.p.length / 3; let len = 0; const T = sides, u = s.u ?? 1;
    let bx = 0, by = 0, bz = 1;
    for (let i = 0; i < n + (closed ? 1 : 0); i++) {
      const c = pts[i % n], a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      const dt = bx * tx + by * ty + bz * tz; bx -= tx * dt; by -= ty * dt; bz -= tz * dt; let bl = Math.hypot(bx, by, bz);
      if (bl < 0.05) { bx = 1; by = 0; bz = 0; bl = 1; } bx /= bl; by /= bl; bz /= bl;
      const nx = by * tz - bz * ty, ny = bz * tx - bx * tz, nz = bx * ty - by * tx;
      if (i) { const q = pts[(i - 1) % n]; len += Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]); }
      for (let j = 0; j <= T; j++) { const t = (j / T) * Math.PI * 2, C = Math.cos(t), S = Math.sin(t), X = nx * C + bx * S, Y = ny * C + by * S, Z = nz * C + bz * S; this.v(c[0] + X * r, c[1] + Y * r, c[2] + Z * r, X, Y, Z, len * u, j / T); }
    }
    const m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) for (let j = 0; j < T; j++) { const a = base + i * (T + 1) + j, b = a + T + 1; this.ix.push(a, a + 1, b, a + 1, b + 1, b); }
    return this.emit(s, x, y, z);
  }
  /** Sagging line between two points. */
  rope(a: V3, b: V3, sag: number, r: number, s: St, n = 8, sides = 4): this { return this.tube(catenary(a, b, sag, n), r, s, sides); }

  /** Bevelled extrusion of a closed 2D outline (counter-clockwise), centred on z. */
  slab(out: P2[], depth: number, s: St, bv = 0.05, x = 0, y = 0, z = 0, ry = 0, rz = 0, rx = 0, back = false): this {
    const n = out.length, u = s.u ?? 0.5, D = depth / 2, b = Math.min(bv, D * 0.9);
    let area = 0; for (let i = 0; i < n; i++) { const a = out[i], c = out[(i + 1) % n]; area += a[0] * c[1] - c[0] * a[1]; }
    if (area < 0) out = out.slice().reverse();
    const en: P2[] = out.map((a, i) => { const c = out[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
    const inner: P2[] = out.map((a, i) => { const p = en[(i - 1 + n) % n], q = en[i]; let X = p[0] + q[0], Y = p[1] + q[1]; const l = Math.hypot(X, Y) || 1; X /= l; Y /= l; const k = b / Math.max(0.5, X * q[0] + Y * q[1]); return [a[0] - X * k, a[1] - Y * k]; });
    const tr = THREE.ShapeUtils.triangulateShape(inner.map(q => new THREE.Vector2(q[0], q[1])), []);
    for (const side of back ? [1, -1] : [1]) {
      const base = this.p.length / 3; for (const q of inner) this.v(q[0], q[1], D * side, 0, 0, side, q[0] * u, q[1] * u);
      for (const t of tr) if (side > 0) this.ix.push(base + t[0], base + t[1], base + t[2]); else this.ix.push(base + t[0], base + t[2], base + t[1]);
    }
    let len = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, e = en[i], p = en[(i - 1 + n) % n], q = en[j], a = out[i], c = out[j], ia = inner[i], ic = inner[j], l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const mix = (f: P2, g: P2): P2 => { if (f[0] * g[0] + f[1] * g[1] < 0.6) return f; const X = f[0] + g[0], Y = f[1] + g[1], h = Math.hypot(X, Y) || 1; return [X / h, Y / h]; };
      const A = mix(e, p), C = mix(e, q), U = len * u, W = (len + l) * u; len += l;
      const k = this.p.length / 3;
      this.v(ia[0], ia[1], D, 0, 0, 1, U, 0); this.v(ic[0], ic[1], D, 0, 0, 1, W, 0);
      this.v(a[0], a[1], D - b, A[0], A[1], 0, U, b * u); this.v(c[0], c[1], D - b, C[0], C[1], 0, W, b * u);
      this.v(a[0], a[1], -D, A[0], A[1], 0, U, depth * u); this.v(c[0], c[1], -D, C[0], C[1], 0, W, depth * u);
      this.ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3, k + 2, k + 4, k + 3, k + 3, k + 4, k + 5);
    }
    return this.emit(s, x, y, z, rx, ry, rz);
  }
  /** Flat face toward +z showing the texture layer over uv rect [u0, v0, u1, v1] (v up). */
  face(x: number, y: number, z: number, w: number, h: number, s: St, r: [number, number, number, number] = [0, 0, 1, 1], ry = 0, rz = 0, rx = 0, nx = 1): this {
    for (let i = 0; i <= nx; i++) { const k = i / nx; this.v((k - 0.5) * w, -h / 2, 0, 0, 0, 1, r[0] + (r[2] - r[0]) * k, r[1]); this.v((k - 0.5) * w, h / 2, 0, 0, 0, 1, r[0] + (r[2] - r[0]) * k, r[3]); }
    for (let i = 0; i < nx; i++) { const a = i * 2; this.ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    return this.emit(s, x, y, z, rx, ry, rz);
  }
  /** Free grid surface, f(u, v) → [x, y, z]; normals from differences. */
  sheet(f: (u: number, v: number) => V3, nu: number, nv: number, s: St, us = 1, vs = 1, flip = false): this {
    const e = 0.01, sg = flip ? -1 : 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v), a = f(Math.min(1, u + e), v), a0 = f(Math.max(0, u - e), v), b = f(u, Math.min(1, v + e)), b0 = f(u, Math.max(0, v - e));
      const ax = a[0] - a0[0], ay = a[1] - a0[1], az = a[2] - a0[2], bx = b[0] - b0[0], by = b[1] - b0[1], bz = b[2] - b0[2];
      const X = ay * bz - az * by, Y = az * bx - ax * bz, Z = ax * by - ay * bx, l = Math.hypot(X, Y, Z) || 1;
      this.v(p[0], p[1], p[2], (sg * X) / l, (sg * Y) / l, (sg * Z) / l, u * us, v * vs);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; if (flip) this.ix.push(a, b, a + 1, a + 1, b, b + 1); else this.ix.push(a, a + 1, b, a + 1, b + 1, b); }
    return this.emit(s);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = this.P.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    const N = new Int8Array(n * 4), C = new Uint16Array(n * 4), F = new Float32Array(this.F);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(this.N[i * 3 + k] * 127);
    for (let i = 0; i < n * 4; i++) C[i] = Math.min(65535, Math.round(this.C[i] * 65535));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.U), 2)); g.setAttribute('aFx', new THREE.BufferAttribute(F, 4));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.I), 1) : new THREE.BufferAttribute(new Uint16Array(this.I), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    this.P = []; this.N = []; this.C = []; this.U = []; this.F = []; this.I = [];
    return g;
  }
}
const tmpM = new THREE.Matrix4(), tmpN = new THREE.Matrix3();
export function catenary(a: V3, b: V3, sag: number, n: number): V3[] {
  const o: V3[] = []; for (let i = 0; i <= n; i++) { const k = i / n; o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k]); } return o;
}

// ───────────── outlines ─────────────
export function catHead(r = 1, n = 28, ear = 0.62): P2[] {
  const o: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = -Math.PI / 2 + (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); let k = 1;
    const d = Math.abs(Math.abs(Math.atan2(c, s)) - 0.72); if (s > 0) k += ear * Math.max(0, 1 - d / 0.36);
    o.push([c * r * 1.12 * k, s * r * 0.92 * k]);
  }
  return o;
}
export function fishShape(l = 1, n = 8): P2[] {
  const o: P2[] = [];
  for (let i = 0; i <= n; i++) { const k = i / n; o.push([(-0.5 + k * 0.74) * l, -Math.sin(Math.pow(k, 0.75) * Math.PI) * 0.2 * l - 0.035 * l * k]); }
  o.push([0.36 * l, -0.12 * l], [0.5 * l, -0.2 * l], [0.44 * l, 0], [0.5 * l, 0.2 * l], [0.36 * l, 0.12 * l]);
  for (let i = n - 1; i > 0; i--) { const k = i / n; o.push([(-0.5 + k * 0.74) * l, Math.sin(Math.pow(k, 0.75) * Math.PI) * 0.2 * l + 0.035 * l * k]); }
  return o;
}
export const disc = (r: number, n = 16, rx = r, cx = 0, cy = 0): P2[] => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * 6.2832) * rx, cy + Math.sin((i / n) * 6.2832) * r] as P2);
export function rrect(w: number, h: number, r: number, n = 4): P2[] {
  const o: P2[] = []; r = Math.min(r, w / 2, h / 2);
  for (let c = 0; c < 4; c++) for (let i = 0; i <= n; i++) { const t = (c + i / n) * Math.PI / 2, sx = c === 0 || c === 3 ? 1 : -1, sy = c < 2 ? 1 : -1; o.push([sx * (w / 2 - r) + Math.cos(t) * r, sy * (h / 2 - r) + Math.sin(t) * r]); }
  return o;
}

// ───────────── texture array ─────────────
type C2 = CanvasRenderingContext2D;
/** Tile layers draw albedo and height (white = high); sign layers draw a picture whose glow mask is the second canvas (white = lit). */
export interface Layer { sign?: boolean; draw: (c: C2, h: C2, s: number, r: () => number) => void }
export function layerArray(layers: Layer[], size: number): { tex: THREE.DataArrayTexture; redraw(): void } {
  const data = new Uint8Array(size * size * 4 * layers.length), mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c.getContext('2d', { willReadFrequently: true })!; };
  const a = mk(), b = mk();
  const one = (i: number) => {
    const l = layers[i]; for (const c of [a, b]) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = c === a ? '#fff' : l.sign ? '#000' : '#808080'; c.fillRect(0, 0, size, size); c.save(); }
    l.draw(a, b, size, rng(i * 77 + 5)); a.restore(); b.restore();
    const A = a.getImageData(0, 0, size, size).data, B = b.getImageData(0, 0, size, size).data, row = size * 4, o = i * size * row;
    for (let y = 0; y < size; y++) { const src = (size - 1 - y) * row, dst = o + y * row; for (let x = 0; x < row; x += 4) { data[dst + x] = A[src + x]; data[dst + x + 1] = A[src + x + 1]; data[dst + x + 2] = A[src + x + 2]; data[dst + x + 3] = B[src + x]; } }
  };
  layers.forEach((_, i) => one(i));
  const tex = new THREE.DataArrayTexture(data, size, size, layers.length);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return { tex, redraw() { layers.forEach((l, i) => { if (l.sign) one(i); }); tex.needsUpdate = true; } };
}
/** Both canvases at once: grey for the picture, grey for the height. */
export function both(c: C2, h: C2, col: string, hi: string, f: (k: C2) => void): void { c.fillStyle = c.strokeStyle = col; f(c); h.fillStyle = h.strokeStyle = hi; f(h); }
export function speckle(c: C2, s: number, r: () => number, n: number, a: number, lo = 0.5, hi = 2.5): void {
  for (let i = 0; i < n; i++) { const v = r() > 0.5 ? 255 : 90; c.fillStyle = `rgba(${v},${v},${v},${a * r()})`; const w = (lo + r() * hi) * s / 256; const x = r() * s, y = r() * s; c.beginPath(); c.arc(x, y, w, 0, 7); c.fill(); }
}
export const TILES = {
  plain: { draw: (c, _h, s, r) => { c.fillStyle = '#fbfbfb'; c.fillRect(0, 0, s, s); speckle(c, s, r, 260, 0.05, 4, 22); } },
  planks: { draw: (c, h, s, r) => { // 4 boards per tile, along u
    for (let i = 0; i < 4; i++) {
      const y = i * s / 4, g = 214 + r() * 41; c.fillStyle = `rgb(${g},${g - 4},${g - 10})`; c.fillRect(0, y, s, s / 4); h.fillStyle = '#b0b0b0'; h.fillRect(0, y, s, s / 4);
      for (let k = 0; k < 9; k++) { const yy = y + r() * s / 4, w = 1 + r() * 2; c.strokeStyle = `rgba(90,60,40,${0.08 + r() * 0.16})`; c.lineWidth = w; c.beginPath(); c.moveTo(0, yy); c.bezierCurveTo(s * 0.3, yy + (r() - 0.5) * s * 0.05, s * 0.7, yy + (r() - 0.5) * s * 0.05, s, yy); c.stroke(); h.strokeStyle = 'rgba(80,80,80,.35)'; h.lineWidth = w; h.stroke(); }
      const jx = r() * s; both(c, h, 'rgba(60,35,25,.75)', '#202020', k => { k.fillRect(0, y, s, s * 0.012); k.fillRect(jx, y, s * 0.012, s / 4); });
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, y + s * 0.014, s, s * 0.01);
      for (const dx of [-0.03, 0.035]) both(c, h, 'rgba(50,40,40,.7)', '#404040', k => { for (const fy of [0.06, 0.19]) { k.beginPath(); k.arc((jx + dx * s + s) % s, y + fy * s, s * 0.008, 0, 7); k.fill(); } });
    } } },
  plaster: { draw: (c, h, s, r) => { c.fillStyle = '#f6f4f1'; c.fillRect(0, 0, s, s); speckle(c, s, r, 500, 0.1, 2, 14); speckle(h, s, r, 900, 0.35, 1, 5); for (let i = 0; i < 5; i++) { const x = r() * s, y = r() * s; both(c, h, 'rgba(120,90,80,.28)', '#606060', k => { k.lineWidth = s / 256; k.beginPath(); k.moveTo(x, y); k.lineTo(x + s * 0.05, y + s * 0.06); k.lineTo(x + s * 0.04, y + s * 0.13); k.stroke(); }); } } },
  brick: { draw: (c, h, s, r) => { c.fillStyle = '#c9beb8'; c.fillRect(0, 0, s, s); h.fillStyle = '#303030'; h.fillRect(0, 0, s, s); const R = 8, K = 4, bh = s / R, bw = s / K, g = s * 0.012; for (let j = 0; j < R; j++) for (let i = -1; i < K; i++) { const x = i * bw + (j % 2) * bw / 2 + g, y = j * bh + g, v = 205 + r() * 50, col = `rgb(${v},${v - 6},${v - 8})`; const d = (k: C2) => { k.beginPath(); k.roundRect(x, y, bw - 2 * g, bh - 2 * g, s * 0.014); k.fill(); }; both(c, h, col, `rgb(${v - 40},${v - 40},${v - 40})`, d); if (i === -1) { c.translate(s, 0); h.translate(s, 0); both(c, h, col, `rgb(${v - 40},${v - 40},${v - 40})`, d); c.translate(-s, 0); h.translate(-s, 0); } } speckle(c, s, r, 300, 0.09, 1, 5); } },
  corr: { draw: (c, h, s, r) => { const n = 8; for (let x = 0; x < s; x++) { const k = (x / s * n) % 1, t = Math.min(1, Math.max(0, Math.min(k / 0.18, (0.68 - k) / 0.18))); const v = 190 + 62 * t - (k > 0.68 ? 14 : 0); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x, 0, 1, s); const g = 40 + 190 * t; h.fillStyle = `rgb(${g},${g},${g})`; h.fillRect(x, 0, 1, s); } for (let i = 0; i < 16; i++) { const x = r() * s, w = s * (0.004 + r() * 0.012), y = r() * s, l = s * (0.1 + r() * 0.4); c.fillStyle = `rgba(120,60,30,${0.06 + r() * 0.12})`; c.fillRect(x, y, w, l); } speckle(c, s, r, 90, 0.12, 1, 4); } },
  shingle: { draw: (c, h, s, r) => { c.fillStyle = '#9a9296'; c.fillRect(0, 0, s, s); h.fillStyle = '#000'; h.fillRect(0, 0, s, s); const R = 6, K = 6, bw = s / K, bh = s / R; for (let j = 0; j <= R; j++) for (let i = -1; i <= K; i++) { const x = i * bw + (j % 2) * bw / 2, y = j * bh - bh * 0.35, q = ((i + K) % K) * 13 + (j % R) * 7, v = 208 + ((q * 37) % 47); const gr = h.createLinearGradient(0, y, 0, y + bh * 1.35); gr.addColorStop(0, '#202020'); gr.addColorStop(1, '#f0f0f0'); const sh = c.createLinearGradient(0, y, 0, y + bh * 1.3); sh.addColorStop(0.15, `rgb(${v * 0.62},${v * 0.6},${v * 0.64})`); sh.addColorStop(0.55, `rgb(${v},${v},${v})`); sh.addColorStop(1, `rgb(${Math.min(255, v + 25)},${Math.min(255, v + 22)},${Math.min(255, v + 18)})`); const d = (k: C2) => { k.beginPath(); k.roundRect(x + 1, y, bw - 2, bh * 1.3, [0, 0, bw * 0.42, bw * 0.42]); k.fill(); }; c.fillStyle = sh; d(c); h.fillStyle = gr; d(h); } speckle(c, s, r, 120, 0.08, 1, 4); } },
  stripes: { draw: (c, h, s) => { c.fillStyle = '#fff'; c.fillRect(0, 0, s, s); for (let y = 0; y < s; y += 2) { h.fillStyle = y % 4 ? '#888' : '#787878'; h.fillRect(0, y, s, 2); } } },
  metal: { draw: (c, h, s, r) => { c.fillStyle = '#ececec'; c.fillRect(0, 0, s, s); speckle(c, s, r, 160, 0.1, 2, 16); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = i * s / 2, y = j * s / 2, m = s * 0.02; both(c, h, 'rgba(40,40,50,.45)', '#303030', k => { k.lineWidth = s * 0.008; k.strokeRect(x + m / 2, y + m / 2, s / 2 - m, s / 2 - m); }); for (const [a, b] of [[0.09, 0.09], [0.41, 0.09], [0.09, 0.41], [0.41, 0.41]]) both(c, h, 'rgba(255,255,255,.7)', '#fff', k => { k.beginPath(); k.arc(x + a * s, y + b * s, s * 0.011, 0, 7); k.fill(); }); } for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(70,45,40,${r() * 0.12})`; c.fillRect(r() * s, r() * s, s * 0.01, s * (0.05 + r() * 0.3)); } } },
  net: { sign: true, draw: (c, h, s) => { c.fillStyle = '#d8d0c0'; c.fillRect(0, 0, s, s); h.strokeStyle = '#fff'; h.lineWidth = s * 0.03; for (let i = -4; i <= 8; i++) { h.beginPath(); h.moveTo(i * s / 4, 0); h.lineTo(i * s / 4 + s, s); h.stroke(); h.beginPath(); h.moveTo(i * s / 4 + s, 0); h.lineTo(i * s / 4, s); h.stroke(); } } },
  concrete: { draw: (c, h, s, r) => { c.fillStyle = '#eceae8'; c.fillRect(0, 0, s, s); speckle(c, s, r, 1100, 0.13, 0.5, 5); speckle(h, s, r, 700, 0.4, 0.5, 3); both(c, h, 'rgba(60,55,65,.4)', '#202020', k => { k.fillRect(0, 0, s, s * 0.01); k.fillRect(0, 0, s * 0.01, s); }); for (let i = 0; i < 4; i++) { const x = r() * s, y = r() * s; both(c, h, 'rgba(60,55,65,.3)', '#404040', k => { k.lineWidth = s / 200; k.beginPath(); k.moveTo(x, y); for (let q = 0; q < 5; q++) k.lineTo(x + (r() - 0.3) * s * 0.05 * q, y + q * s * 0.03); k.stroke(); }); } } },
} satisfies Record<string, Layer>;

// ───────────── materials ─────────────
const VERT_PARS = /* glsl */`
attribute vec4 aFx; uniform float uT; flat varying vec3 vFx; varying vec2 vTuv;`;
const VERT_MOVE = /* glsl */`
vFx = aFx.xyz; vTuv = uv; vec3 wp0 = (modelMatrix * vec4(position, 1.0)).xyz;
if (aFx.w > 0.0) { float ph = dot(wp0, vec3(0.31, 0.12, 0.5)); transformed.x += sin(uT * 1.7 + ph) * aFx.w; transformed.z += cos(uT * 1.33 + ph * 1.7) * aFx.w * 0.6; transformed.y += sin(uT * 2.3 + ph * 2.0) * aFx.w * 0.12; }
else if (aFx.w < 0.0) { float s = abs(sin(uT * (3.4 + fract(aFx.z * 7.0) * 1.6) + aFx.z * 6.283)); transformed.y += s * -aFx.w; vFx.z = 0.0; }`;
export const BLINK_GLSL = /* glsl */`
float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }
float blink(float b, float t) {            // 0 steady · 0..1 neon buzz · 1..2 slow pulse · 2..3 chase · 3..4 two frames
  if (b <= 0.001) return 1.0; float p = fract(b);
  if (b < 1.0) { float s = floor(t * 14.0 + p * 60.0), c = floor(t * 0.31 + p * 9.0); return h1(c + p * 13.0) > 0.72 && h1(s) > 0.55 && fract(t * 0.31 + p * 9.0) < 0.3 ? 0.25 : 1.0; }
  if (b < 2.0) return 0.62 + 0.38 * sin(t * 2.4 + p * 6.283);
  if (b < 3.0) return fract(p - t * 0.9) < 0.42 ? 1.15 : 0.16;
  return step(0.5, fract(t * 0.85 + floor(p * 2.0) * 0.5)) * 0.97 + 0.03;
}`;
export interface SceneryOpts { bump?: number; signFrom?: number; /** layer whose alpha cuts holes (nets, gratings) */ cut?: number; env?: number; side?: THREE.Side; rim?: number; haze?: number; wet?: number; vert?: string; frag?: string; decl?: string; uniforms?: Record<string, { value: unknown }> }
export function sceneryMaterial(ctx: EnvCtx, tiles: THREE.DataArrayTexture, o: SceneryOpts = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: o.side ?? THREE.FrontSide, envMapIntensity: o.env ?? 1 });
  m.fog = false;
  m.defines = { ...(m.defines ?? {}), SIGN_FROM: (o.signFrom ?? 99).toFixed(1), ...(o.bump ? { BUMP: o.bump.toFixed(3) } : {}), ...(o.cut ? { CUT: o.cut.toFixed(1) } : {}), ...(o.wet ? { WET: o.wet.toFixed(3) } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: ctx.u.time, uTiles: { value: tiles } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MOVE);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uTiles; uniform float uT; flat varying vec3 vFx; varying vec2 vTuv;\n${BLINK_GLSL}`)
      .replace('#include <color_fragment>', `
        diffuseColor.rgb *= vColor.rgb; vec4 tx = vec4(1.0); float glow = vFx.y * blink(vFx.z, uT); float wetK = 0.0;
        if (vFx.x > 0.5) { tx = texture(uTiles, vec3(vTuv, vFx.x));
          #ifdef CUT
          if (abs(vFx.x - CUT) < 0.1) { if (tx.a < 0.45) discard; tx.a = 1.0; }
          #endif
          diffuseColor.rgb *= tx.rgb; if (vFx.x > SIGN_FROM - 0.5) glow *= tx.a; }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(vColor.a, 0.04, 1.0);
        #ifdef WET
        { vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix); float pd = smoothstep(-0.35, 0.5, sin(vWP.x * 0.9 + sin(vWP.z * 1.7) * 1.4) + sin(vWP.z * 1.1 + vWP.x * 0.37));
          wetK = WET * smoothstep(0.6, 0.98, wn.y) * (0.35 + 0.65 * pd); roughnessFactor = mix(roughnessFactor, 0.1, wetK); diffuseColor.rgb *= 1.0 - 0.4 * wetK; }
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef BUMP
        if (vFx.x > 0.5 && vFx.x < SIGN_FROM - 0.5) {
          vec2 dx = dFdx(vTuv), dy = dFdy(vTuv); vec2 dH = vec2(texture(uTiles, vec3(vTuv + dx, vFx.x)).a, texture(uTiles, vec3(vTuv + dy, vFx.x)).a) - tx.a;
          dH *= BUMP * (1.0 - 0.8 * wetK); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          vec3 bn = abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2); float bl = length(bn); if (bl > 1e-12) normal = bn / bl;
        }
        #endif`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * glow;');
  };
  m.customProgramCacheKey = () => 'scenery' + JSON.stringify(m.defines);
  toyPatch(m, o.rim ?? 0.8);
  hazePatch(ctx, m, { haze: o.haze ?? 1, vert: o.vert, frag: o.frag, decl: o.decl, uniforms: o.uniforms });
  return m;
}

// ───────────── glows ─────────────
/** Additive soft light: camera-facing halos and flat beams or cones, one draw call per chunk. */
export class Glow {
  private P: number[] = []; private K: number[] = []; private C: number[] = []; private U: number[] = []; private I: number[] = [];
  get count() { return this.I.length / 3; }
  private quad(p: V3[], k: number[][], c: string, a: number, kind: number, bl: number, uv: P2[]) {
    const b = this.P.length / 3, l = lin(c);
    for (let i = 0; i < 4; i++) { this.P.push(...p[i]); this.K.push(k[i][0], k[i][1], kind, bl); this.C.push(l[0] * a, l[1] * a, l[2] * a); this.U.push(...uv[i]); }
    this.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  halo(x: number, y: number, z: number, r: number, c: string, a = 0.5, bl = 0, ry = r): this { const q = [[-r, -ry], [r, -ry], [r, ry], [-r, ry]]; const p: V3 = [x, y, z]; this.quad([p, p, p, p], q, c, a, 0, bl, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); return this; }
  /** Beam from a (width w0) to b (width w1) in the xy plane, fading along and across. */
  beam(a: V3, b: V3, w0: number, w1: number, c: string, al = 0.35, bl = 0): this {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, z = [[0, 0], [0, 0], [0, 0], [0, 0]];
    this.quad([[a[0] - nx * w0, a[1] - ny * w0, a[2]], [b[0] - nx * w1, b[1] - ny * w1, b[2]], [b[0] + nx * w1, b[1] + ny * w1, b[2]], [a[0] + nx * w0, a[1] + ny * w0, a[2]]], z, c, al, 1, bl, [[-1, 0], [-1, 1], [1, 1], [1, 0]]); return this;
  }
  /** Pool of light lying on a floor. */
  pool(x: number, y: number, z: number, rx: number, rz: number, c: string, a = 0.4, bl = 0): this { const z0 = [[0, 0], [0, 0], [0, 0], [0, 0]]; this.quad([[x - rx, y, z + rz], [x + rx, y, z + rz], [x + rx, y, z - rz], [x - rx, y, z - rz]], z0, c, a, 0, bl, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); return this; }
  build(): THREE.BufferGeometry | null {
    if (!this.I.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(this.K), 4));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.C), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.U), 2)); g.setIndex(this.I); g.computeBoundingSphere(); g.boundingSphere!.radius += 4;
    return g;
  }
}
/** Additive on colour only: the alpha channel carries the sharpness for post.ts. */
export const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
export function glowMaterial(ctx: EnvCtx, fogScale = 0.006): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, ...ADD, side: THREE.DoubleSide, fog: false, uniforms: { uT: ctx.u.time, uF: { value: fogScale } },
    vertexShader: `attribute vec4 aK; attribute vec3 color; uniform float uT, uF; varying vec2 vU; varying vec3 vC; flat varying float vk; ${BLINK_GLSL}
      void main() { vU = uv; vk = aK.z; vec4 mv = modelViewMatrix * vec4(position, 1.0); mv.xy += aK.xy; if (aK.z < 0.5 && dot(aK.xy, aK.xy) > 0.0) mv.z += 0.4; vC = color * blink(aK.w, uT) * exp(-max(0.0, -mv.z - 24.0) * uF); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; flat varying float vk;
      void main() { float a; if (vk < 0.5) { float d = 1.0 - min(1.0, length(vU)); a = d * d * (0.35 + 0.65 * d); } else { float s = 1.0 - abs(vU.x); a = s * s * (3.0 - 2.0 * s) * (1.0 - vU.y) * (1.0 - vU.y); } gl_FragColor = vec4(vC * a, 1.0); }`,
  });
}

// ───────────── strips of chunks ─────────────
export interface Strip { meshes: THREE.Mesh[]; len: number; z: number; near: number }
/** Repeats a few chunk geometries along x; `cull` shows only those in front of the camera. */
export class Strips {
  private list: Strip[] = [];
  constructor(private root: THREE.Object3D) {}
  /** z = nearest depth of the chunk (narrowest view), far = farthest. Geometry spans x ∈ [0, len]. */
  add(geos: (THREE.BufferGeometry | null)[], mat: THREE.Material, len: number, from: number, to: number, far: number, o: { cast?: boolean; receive?: boolean; order?: number; name?: string; parent?: THREE.Object3D; seq?: number[] } = {}): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = []; const n = Math.ceil((to - from) / len), seq = o.seq ?? geos.map((_, i) => i);
    for (let i = 0; i < n; i++) {
      const g = geos[seq[i % seq.length]]; if (!g) continue;
      const m = new THREE.Mesh(g, mat); m.name = o.name ?? 'strip'; m.position.x = from + i * len; m.matrixAutoUpdate = false; m.updateMatrix(); m.castShadow = !!o.cast; m.receiveShadow = !!o.receive; m.renderOrder = o.order ?? 0;
      (o.parent ?? this.root).add(m); meshes.push(m);
    }
    this.list.push({ meshes, len, z: far, near: 0 }); return meshes;
  }
  cull(cam: THREE.PerspectiveCamera): void {
    const k = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect, x = cam.position.x;
    for (const s of this.list) {
      const h = (cam.position.z - s.z) * k * 1.03 + 1.5;
      for (const m of s.meshes) { const a = m.position.x; m.visible = a < x + h && a + s.len > x - h; }
    }
  }
}
export const lodOf = (q: Quality) => (q === 'high' ? { seg: 1, fine: true, tex: 512 } : q === 'medium' ? { seg: 0.75, fine: true, tex: 512 } : { seg: 0.5, fine: false, tex: 256 });
/** Height for a chunk [x, x + len] of the walk behind the track: the mean ground, but never far above the lowest ground in it, in half-unit steps. */
export function tier(ctx: EnvCtx, x: number, len: number): number { let s = 0, lo = Infinity; for (let i = 0; i <= 6; i++) { const y = ctx.ground(x + (i / 6) * len); s += y / 7; lo = Math.min(lo, y); } return Math.round(Math.min(s, lo + 1.6) * 2) / 2; }
/** World height that sits `k` (0 = bottom edge, 1 = top edge) up the frame at depth z, for whatever the camera does. */
export function frameY(cam: THREE.PerspectiveCamera, z: number, k: number): number { const e = cam.matrixWorld.elements, t = (k * 2 - 1) * Math.tan((cam.fov * Math.PI) / 360), dy = -e[9] + e[5] * t, dz = -e[10] + e[6] * t; return e[13] + (dy / Math.min(-1e-3, dz)) * (z - e[14]); }
