/**
 * Growable merged geometry for the one track material (see uber.ts): every vertex carries its own colour, baked AO, glow, roughness, metalness,
 * wind sway and texture layer, so that a whole 40-unit chunk of level is a single draw call.
 */
import * as THREE from 'three';

/** Texture-array layers, see textures.ts. */
export const L = { GRAIN: 0, WOOD: 1, TURF: 2, SOIL: 3, STONE: 4, BRICK: 5, ROOF: 6, SISAL: 7, METAL: 8, STRIPES: 9, CHECKER: 10, WINDOWS: 11, ICONS: 12 } as const;
export const LAYERS = 13;
/** Colour for layers that carry their own full colour (the shader brightens textures by 1.5 to keep neutral ones at the vertex colour). */
export const RAW = '#d5d5d5';

export interface Sty {
  c: string; c2?: string;            // colour; c2 = colour at the top (vertical gradient in object space)
  glow?: number;                     // 0..6 emissive, times the colour
  r?: number; m?: number; l?: number; s?: number;   // roughness, metalness, texture layer, units per texture tile (default 4)
  sway?: number;                     // 0..0.49 grass, 0.5..1 flag; weighted by height above the object origin for add()
  ao?: number;                       // constant occlusion
  flip?: boolean;                    // box(): texture u across instead of along the longest side
  jit?: number;                      // random lightness per object, ±
}

const lin = new Map<string, [number, number, number]>(), tc = new THREE.Color();
export function rgb(c: string): [number, number, number] { let v = lin.get(c); if (!v) { tc.set(c); lin.set(c, v = [tc.r, tc.g, tc.b]); } return v; }
export const mixc = (a: string, b: string, k: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
export const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** Fresh transform matrix (build time only). */
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}
const ID = new THREE.Matrix4();

// bevelled box topology: 24 corners (one per corner and face axis), quads for faces and edges, triangles for corners
const BB: { sx: number; sy: number; sz: number; ax: number }[] = [], BI: number[] = [], BF: number[] = [];
{
  const id = (sx: number, sy: number, sz: number, ax: number) => ((sx > 0 ? 1 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 4 : 0)) * 3 + ax;
  for (let i = 0; i < 8; i++) for (let ax = 0; ax < 3; ax++) BB.push({ sx: i & 1 ? 1 : -1, sy: i & 2 ? 1 : -1, sz: i & 4 ? 1 : -1, ax });
  const pos = (i: number) => { const b = BB[i]; return new THREE.Vector3(b.sx * (b.ax === 0 ? 1 : .8), b.sy * (b.ax === 1 ? 1 : .8), b.sz * (b.ax === 2 ? 1 : .8)); };
  const tri = (a: number, b: number, c: number) => {
    const A = pos(a), B = pos(b), C = pos(c), n = B.clone().sub(A).cross(C.clone().sub(A)); if (n.dot(A.clone().add(B).add(C)) < 0) BI.push(a, c, b); else BI.push(a, b, c);
  };
  const quad = (a: number, b: number, c: number, d: number) => { tri(a, b, c); tri(a, c, d); };
  for (const s of [-1, 1]) {
    quad(id(s, -1, -1, 0), id(s, 1, -1, 0), id(s, 1, 1, 0), id(s, -1, 1, 0));
    quad(id(-1, s, -1, 1), id(1, s, -1, 1), id(1, s, 1, 1), id(-1, s, 1, 1));
    quad(id(-1, -1, s, 2), id(1, -1, s, 2), id(1, 1, s, 2), id(-1, 1, s, 2)); BF.push(...BI.slice(-18));
    for (const t of [-1, 1]) {
      quad(id(s, t, -1, 0), id(s, t, 1, 0), id(s, t, 1, 1), id(s, t, -1, 1));
      quad(id(s, -1, t, 0), id(s, 1, t, 0), id(s, 1, t, 2), id(s, -1, t, 2));
      quad(id(-1, s, t, 1), id(1, s, t, 1), id(1, s, t, 2), id(-1, s, t, 2));
      for (const u of [-1, 1]) tri(id(s, t, u, 0), id(s, t, u, 1), id(s, t, u, 2));
    }
  }
}

export class Geo {
  /** Boxes thinner than this get no bevel (12 triangles instead of 44). Set per quality by createTrack. */
  static thin = .07;
  n = 0; ni = 0;
  p = new Float32Array(3 * 4096); nr = new Float32Array(3 * 4096); t = new Float32Array(2 * 4096); c = new Float32Array(4 * 4096);
  m = new Uint8Array(4 * 4096); l = new Uint8Array(4 * 4096); ix = new Uint32Array(3 * 8192);
  private rs = 7;
  rand(): number { this.rs = (Math.imul(this.rs, 1103515245) + 12345) >>> 0; return (this.rs >>> 8) / 16777216; }

  private room(v: number, i: number): void {
    if ((this.n + v) * 3 > this.p.length) {
      const k = Math.max(this.p.length * 2 / 3, this.n + v) | 0, g = (a: Float32Array, s: number) => { const b = new Float32Array(k * s); b.set(a); return b; };
      this.p = g(this.p, 3); this.nr = g(this.nr, 3); this.t = g(this.t, 2); this.c = g(this.c, 4);
      const m = new Uint8Array(k * 4); m.set(this.m); this.m = m; const l = new Uint8Array(k * 4); l.set(this.l); this.l = l;
    }
    if (this.ni + i > this.ix.length) { const b = new Uint32Array(Math.max(this.ix.length * 2, this.ni + i)); b.set(this.ix); this.ix = b; }
  }
  private put(px: number, py: number, pz: number, nx: number, ny: number, nz: number, u: number, v: number, r: number, g: number, b: number, a: number, s: Sty, sway: number): void {
    const n = this.n++, i = n * 3, j = n * 4;
    this.p[i] = px; this.p[i + 1] = py; this.p[i + 2] = pz; this.nr[i] = nx; this.nr[i + 1] = ny; this.nr[i + 2] = nz; this.t[n * 2] = u; this.t[n * 2 + 1] = v;
    this.c[j] = r; this.c[j + 1] = g; this.c[j + 2] = b; this.c[j + 3] = a;
    this.m[j] = clamp((s.glow ?? 0) / 6) * 255; this.m[j + 1] = clamp(s.r ?? .6) * 255; this.m[j + 2] = clamp(s.m ?? 0) * 255; this.m[j + 3] = clamp(sway) * 255; this.l[j] = s.l ?? 0;
  }

  /** Bevelled box centred on the transform's origin; faces stay flat, the bevel shades as a soft round edge. Texture u runs along the longest side. */
  box(w: number, h: number, d: number, b: number, mt: THREE.Matrix4, s: Sty): this {
    const T = Math.min(w, h, d) < Geo.thin ? BF : BI; this.room(24, T.length); b = T === BF ? 0 : Math.min(b, w * .49, h * .49, d * .49);
    const e = mt.elements, hx = w / 2, hy = h / 2, hz = d / 2, base = this.n, k = 1 / (s.s ?? 4), ou = this.rand(), ov = this.rand();
    const c1 = rgb(s.c), c2 = s.c2 ? rgb(s.c2) : c1, j = 1 + (s.jit ? (this.rand() * 2 - 1) * s.jit : 0), ao = s.ao ?? 1;
    const long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
    const det = mt.determinant() < 0 ? -1 : 1;
    for (let i = 0; i < 24; i++) {
      const q = BB[i], x = q.sx * (q.ax === 0 ? hx : hx - b), y = q.sy * (q.ax === 1 ? hy : hy - b), z = q.sz * (q.ax === 2 ? hz : hz - b);
      let nx = q.ax === 0 ? q.sx : 0, ny = q.ax === 1 ? q.sy : 0, nz = q.ax === 2 ? q.sz : 0;
      const X = e[0] * nx + e[4] * ny + e[8] * nz, Y = e[1] * nx + e[5] * ny + e[9] * nz, Z = e[2] * nx + e[6] * ny + e[10] * nz, q1 = 1 / Math.hypot(X, Y, Z); nx = X * q1; ny = Y * q1; nz = Z * q1;
      const L3 = long === 0 ? x : long === 1 ? y : z;   // along the grain
      const o = long === 0 ? (q.ax === 1 ? z : y) : long === 1 ? (q.ax === 0 ? z : x) : (q.ax === 1 ? x : y);
      const o2 = (long === q.ax) ? (long === 0 ? z : x) : L3;
      const g = (y + hy) / h;
      this.put(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], nx, ny, nz,
        s.flip ? ou + o * k : ou + o2 * k, s.flip ? ov + o2 * k : ov + o * k, lerp(c1[0], c2[0], g) * j, lerp(c1[1], c2[1], g) * j, lerp(c1[2], c2[2], g) * j, ao, s, s.sway ?? 0);
    }
    for (let i = 0; i < T.length; i += 3) { this.ix[this.ni++] = base + T[i]; this.ix[this.ni++] = base + T[det < 0 ? i + 2 : i + 1]; this.ix[this.ni++] = base + T[det < 0 ? i + 1 : i + 2]; }
    return this;
  }

  /** Any three.js geometry. Box-projected texture coordinates unless keepUv. */
  add(g: THREE.BufferGeometry, mt: THREE.Matrix4, s: Sty, keepUv = false): this {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, n = P.count, I = g.index, cnt = I ? I.count : n; this.room(n, cnt);
    if (!g.boundingBox) g.computeBoundingBox(); const y0 = g.boundingBox!.min.y, hh = Math.max(1e-5, g.boundingBox!.max.y - y0);
    const e = mt.elements, base = this.n, k = 1 / (s.s ?? 4), ou = this.rand(), ov = this.rand(), c1 = rgb(s.c), c2 = s.c2 ? rgb(s.c2) : c1, j = 1 + (s.jit ? (this.rand() * 2 - 1) * s.jit : 0), ao = s.ao ?? 1;
    const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]), sw = s.sway ?? 0;
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), c = N.getZ(i);
      const p = a / (sx * sx), q = b / (sy * sy), r = c / (sz * sz);
      let nx = e[0] * p + e[4] * q + e[8] * r, ny = e[1] * p + e[5] * q + e[9] * r, nz = e[2] * p + e[6] * q + e[10] * r; const h = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= h; ny *= h; nz *= h;
      let u: number, v: number;
      if (keepUv) { u = U.getX(i); v = U.getY(i); }
      else { const aa = Math.abs(a), ab = Math.abs(b), ac = Math.abs(c); if (ac >= aa && ac >= ab) { u = x * sx; v = y * sy; } else if (aa >= ab) { u = z * sz; v = y * sy; } else { u = x * sx; v = z * sz; } u = u * k + ou; v = v * k + ov; }
      const t = (y - y0) / hh;
      this.put(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], nx, ny, nz, u, v, lerp(c1[0], c2[0], t) * j, lerp(c1[1], c2[1], t) * j, lerp(c1[2], c2[2], t) * j, ao, s, sw >= .5 ? .5 + (sw - .5) * t : sw * t);
    }
    const flip = mt.determinant() < 0;
    for (let i = 0; i < cnt; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2; this.ix[this.ni++] = base + a; this.ix[this.ni++] = base + (flip ? c : b); this.ix[this.ni++] = base + (flip ? b : c); }
    return this;
  }

  /** Cylinder/cone/vase along +y from a profile of [radius, y] pairs; area-weighted normals keep chamfers crisp. */
  lathe(prof: [number, number][], seg: number, mt: THREE.Matrix4, s: Sty): this {
    const g = grid(seg + 1, prof.length, (i, j, o) => { const a = (i / seg) * Math.PI * 2, r = prof[j][0]; o.x = Math.sin(a) * r; o.y = prof[j][1]; o.z = Math.cos(a) * r; }, true);
    let rm = .05; for (const q of prof) rm = Math.max(rm, q[0]);
    return this.addGrid(g, mt, s, (i, j) => { const a = (i / seg) * Math.max(1, Math.round(Math.PI * 2 * rm / (s.s ?? 4) * 8)) / 8, b = arc(prof, j) / (s.s ?? 4); return s.l === L.WOOD ? [b, a] : [a, b]; });
  }
  cyl(r: number, h: number, seg: number, mt: THREE.Matrix4, s: Sty, r2 = r, b = Math.min(r, r2, h) * .25): this { return this.lathe([[0, 0], [r - b, 0], [r, b], [r2, h - b], [r2 - b, h], [0, h]], seg, mt, s); }
  /** Tube through points. */
  tube(pts: [number, number, number][], r: number | ((k: number) => number), seg: number, mt: THREE.Matrix4, s: Sty): this {
    const n = pts.length, T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1), fr: THREE.Vector3[][] = [];
    let len = 0; const ls: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (i === 0) { if (Math.abs(T.z) > .9) up.set(0, 1, 0); } A.crossVectors(up, T).normalize(); B.crossVectors(T, A).normalize(); up.copy(B); fr.push([A.clone(), B.clone()]);
      if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); ls.push(len);
    }
    const g = grid(seg + 1, n, (i, j, o) => { const a = (i / seg) * Math.PI * 2, R = typeof r === 'number' ? r : r(j / (n - 1)), c = Math.cos(a) * R, d = Math.sin(a) * R, f = fr[j]; o.x = pts[j][0] + f[0].x * c + f[1].x * d; o.y = pts[j][1] + f[0].y * c + f[1].y * d; o.z = pts[j][2] + f[0].z * c + f[1].z * d; }, true);
    return this.addGrid(g, mt, s, (i, j) => s.l === L.WOOD ? [ls[j] / (s.s ?? 4), i / seg * .25] : [i / seg * .5, ls[j] / (s.s ?? 4)]);
  }
  /** A grid built by grid(); optional per-vertex uv and tint. Only columns i0..i1. */
  addGrid(g: Grid, mt: THREE.Matrix4 | null, s: Sty, uv?: (i: number, j: number) => [number, number], tint?: (i: number, j: number, out: Tint) => void, i0 = 0, i1 = g.nu - 1): this {
    const { nv, p, n } = g, w = i1 - i0 + 1; this.room(w * nv, (w - 1) * (nv - 1) * 6);
    const e = (mt ?? ID).elements, base = this.n, k = 1 / (s.s ?? 4), o: Tint = { r: 1, g: 1, b: 1, ao: 1, s }, C = rgb(s.c), C2 = s.c2 ? rgb(s.c2) : null, jj = 1 + (s.jit ? (this.rand() * 2 - 1) * s.jit : 0);
    let y0 = 0, hh = 1; if (C2) { let a = 1e9, b = -1e9; for (let q = 1; q < p.length; q += 3) { a = Math.min(a, p[q]); b = Math.max(b, p[q]); } y0 = a; hh = Math.max(1e-5, b - a); }
    for (let i = i0; i <= i1; i++) for (let j = 0; j < nv; j++) {
      const q = (i * nv + j) * 3, x = p[q], y = p[q + 1], z = p[q + 2], a = n[q], b = n[q + 1], c = n[q + 2];
      const kk = C2 ? (y - y0) / hh : 0; o.r = (C2 ? lerp(C[0], C2[0], kk) : C[0]) * jj; o.g = (C2 ? lerp(C[1], C2[1], kk) : C[1]) * jj; o.b = (C2 ? lerp(C[2], C2[2], kk) : C[2]) * jj; o.ao = s.ao ?? 1; o.s = s; tint?.(i, j, o);
      const X = e[0] * a + e[4] * b + e[8] * c, Y = e[1] * a + e[5] * b + e[9] * c, Z = e[2] * a + e[6] * b + e[10] * c, h = 1 / (Math.hypot(X, Y, Z) || 1);
      const t = uv ? uv(i, j) : [x * k, y * k];
      this.put(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], X * h, Y * h, Z * h, t[0], t[1], o.r, o.g, o.b, o.ao, o.s, o.s.sway ?? 0);
    }
    for (let i = 0; i < w - 1; i++) for (let j = 0; j < nv - 1; j++) {
      const a = base + i * nv + j, b = a + nv; const I = this.ix; I[this.ni++] = a; I[this.ni++] = b; I[this.ni++] = b + 1; I[this.ni++] = a; I[this.ni++] = b + 1; I[this.ni++] = a + 1;
    }
    return this;
  }
  addG(g: Grid, s: Sty, uv?: (i: number, j: number) => [number, number], tint?: (i: number, j: number, out: Tint) => void): this { return this.addGrid(g, null, s, uv, tint); }
  /** One quad with explicit corners (counter-clockwise) and texture rectangle. */
  quad(a: number[], b: number[], c: number[], d: number[], s: Sty, uv: [number, number, number, number] = [0, 0, 1, 1]): this {
    this.room(4, 6); const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const h = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= h; ny *= h; nz *= h;
    const C = rgb(s.c), D = s.c2 ? rgb(s.c2) : C, B = this.n, ao = s.ao ?? 1, w = s.sway ?? 0;
    this.put(a[0], a[1], a[2], nx, ny, nz, uv[0], uv[1], C[0], C[1], C[2], ao, s, w); this.put(b[0], b[1], b[2], nx, ny, nz, uv[2], uv[1], C[0], C[1], C[2], ao, s, w);
    this.put(c[0], c[1], c[2], nx, ny, nz, uv[2], uv[3], D[0], D[1], D[2], ao, s, w); this.put(d[0], d[1], d[2], nx, ny, nz, uv[0], uv[3], D[0], D[1], D[2], ao, s, w);
    for (const q of [0, 1, 2, 0, 2, 3]) this.ix[this.ni++] = B + q;
    return this;
  }
  /** Copies another Geo in, e.g. a prop stamped many times. Shares wind sway and glow. */
  stamp(o: Geo, mt: THREE.Matrix4, tint = 1, r = 1, g = 1, b = 1): this {
    this.room(o.n, o.ni); const e = mt.elements, base = this.n, k = this.n;
    this.c.set(o.c.subarray(0, o.n * 4), k * 4); this.m.set(o.m.subarray(0, o.n * 4), k * 4); this.l.set(o.l.subarray(0, o.n * 4), k * 4); this.t.set(o.t.subarray(0, o.n * 2), k * 2);
    const s2x = 1 / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]), s2y = 1 / (e[4] * e[4] + e[5] * e[5] + e[6] * e[6]), s2z = 1 / (e[8] * e[8] + e[9] * e[9] + e[10] * e[10]);
    for (let i = 0; i < o.n; i++) {
      const q = i * 3, w = (k + i) * 3, x = o.p[q], y = o.p[q + 1], z = o.p[q + 2], a = o.nr[q] * s2x, bb = o.nr[q + 1] * s2y, c = o.nr[q + 2] * s2z;
      this.p[w] = e[0] * x + e[4] * y + e[8] * z + e[12]; this.p[w + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; this.p[w + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const X = e[0] * a + e[4] * bb + e[8] * c, Y = e[1] * a + e[5] * bb + e[9] * c, Z = e[2] * a + e[6] * bb + e[10] * c, h = 1 / (Math.hypot(X, Y, Z) || 1); this.nr[w] = X * h; this.nr[w + 1] = Y * h; this.nr[w + 2] = Z * h;
      if (tint !== 1 || r !== 1 || g !== 1 || b !== 1) { const j = (k + i) * 4; this.c[j] *= tint * r; this.c[j + 1] *= tint * g; this.c[j + 2] *= tint * b; }
    }
    this.n += o.n; const f = mt.determinant() < 0;
    for (let i = 0; i < o.ni; i += 3) { this.ix[this.ni++] = base + o.ix[i]; this.ix[this.ni++] = base + o.ix[f ? i + 2 : i + 1]; this.ix[this.ni++] = base + o.ix[f ? i + 1 : i + 2]; }
    return this;
  }
  /** Moves vertices from index `from` on vertically (terrain shear) and multiplies AO. */
  warp(from: number, dy: ((x: number, z: number) => number) | null, ao?: (x: number, y: number, z: number) => number): this {
    for (let i = from; i < this.n; i++) { const x = this.p[i * 3], z = this.p[i * 3 + 2]; if (ao) this.c[i * 4 + 3] *= ao(x, this.p[i * 3 + 1], z); if (dy) this.p[i * 3 + 1] += dy(x, z); }
    return this;
  }
  get tris(): number { return this.ni / 3; }

  build(): THREE.BufferGeometry {
    const n = this.n, g = new THREE.BufferGeometry(), nr = new Int16Array(n * 4), c = new Uint16Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { if (k < 3) nr[i * 4 + k] = this.nr[i * 3 + k] * 32767; c[i * 4 + k] = clamp(this.c[i * 4 + k]) * 65535; }
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.t.slice(0, n * 2), 2));
    g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(this.m.slice(0, n * 4), 4, true)); g.setAttribute('aLay', new THREE.BufferAttribute(this.l.slice(0, n * 4), 4, false));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.ix.subarray(0, this.ni)) : this.ix.slice(0, this.ni), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
export interface Tint { r: number; g: number; b: number; ao: number; s: Sty }
export interface Grid { nu: number; nv: number; p: Float32Array; n: Float32Array }
const arc = (p: [number, number][], j: number) => { let a = 0; for (let i = 1; i <= j; i++) a += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return a; };

/** Position grid with area-weighted normals. Repeated rows or columns make creases. Front side: du × dv. */
export function grid(nu: number, nv: number, f: (i: number, j: number, o: { x: number; y: number; z: number }) => void, wrap = false): Grid {
  const p = new Float32Array(nu * nv * 3), n = new Float32Array(nu * nv * 3), o = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { f(i, j, o); const q = (i * nv + j) * 3; p[q] = o.x; p[q + 1] = o.y; p[q + 2] = o.z; }
  const acc = (a: number, b: number, c: number) => {
    a *= 3; b *= 3; c *= 3; const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
  };
  for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = i * nv + j, b = a + nv; acc(a, b, b + 1); acc(a, b + 1, a + 1); }
  if (wrap) for (let j = 0; j < nv; j++) for (let k = 0; k < 3; k++) { const a = j * 3 + k, b = ((nu - 1) * nv + j) * 3 + k, s = n[a] + n[b]; n[a] = n[b] = s; }
  for (let q = 0; q < n.length; q += 3) { const h = Math.hypot(n[q], n[q + 1], n[q + 2]); if (h > 1e-9) { n[q] /= h; n[q + 1] /= h; n[q + 2] /= h; } else n[q + 1] = 1; }
  return { nu, nv, p, n };
}
