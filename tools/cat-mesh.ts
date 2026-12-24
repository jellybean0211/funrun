/**
 * Bakes the cats: signed distance field → surface nets → quadric decimation → projection back onto the surface → weights, zones, AO → packed base64.
 *   node tools/cat-mesh.ts [ids,comma] [--fast]      writes src/cats/mesh-data.ts (keeps the other cats when only some are given)
 */
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { ARM_OUT, BONE, BONES, EYE, NOSE_Y } from '../src/cats/rig.ts';
import { buildCat, SHAPES, clamp, smooth, mix, type Cat } from './cat-sdf.ts';

const args = process.argv.slice(2), fast = args.includes('--fast'), H = fast ? 0.02 : 0.0125;
const HERO = 13000, LOW = 4600;
const ids = (args.find(a => !a.startsWith('--')) ?? Object.keys(SHAPES).join(',')).split(',');
const OUT = new URL('../src/cats/mesh-data.ts', import.meta.url).pathname;

// ───────── surface nets ─────────
function surfaceNets(c: Cat, lo: number[], hi: number[], h: number) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // coarse pass skips empty space
  const S = 4;
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const m = (S / 2) * h, d = c.dist(lo[0] + i * h + m, lo[1] + j * h + m, lo[2] + k * h + m), far = Math.abs(d) > S * h * 2.4;
    for (let c2 = k; c2 < Math.min(nz, k + S); c2++) for (let b = j; b < Math.min(ny, j + S); b++) for (let a = i; a < Math.min(nx, i + S); a++)
      F[id(a, b, c2)] = far ? d : c.dist(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
  }
  const vi = new Int32Array(nx * ny * nz).fill(-1), P: number[] = [], T: number[] = [];
  const cx = [0, 1, 0, 1, 0, 1, 0, 1], cy = [0, 0, 1, 1, 0, 0, 1, 1], cz = [0, 0, 0, 0, 1, 1, 1, 1];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { v[q] = F[id(i + cx[q], j + cy[q], k + cz[q])]; if (v[q] < 0) m++; }
    if (m === 0 || m === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += cx[a] + (cx[b] - cx[a]) * t; sy += cy[a] + (cy[b] - cy[a]) * t; sz += cz[a] + (cz[b] - cz[a]) * t; n++; }
    vi[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + sx / n) * h, lo[1] + (j + sy / n) * h, lo[2] + (k + sz / n) * h);
  }
  const quad = (a: number, b: number, c2: number, d: number, flip: boolean) => { if (flip) T.push(a, c2, b, a, d, c2); else T.push(a, b, c2, a, c2, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[id(i, j, k)] < 0;
    if (s !== F[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], !s);
    if (s !== F[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], !s);
    if (s !== F[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], !s);
  }
  return { P: Float64Array.from(P), T: Int32Array.from(T) };
}
const grad = (c: Cat, x: number, y: number, z: number, e = 0.0025): [number, number, number] => {
  const a = c.dist(x + e, y - e, z - e), b = c.dist(x - e, y - e, z + e), d = c.dist(x - e, y + e, z - e), f = c.dist(x + e, y + e, z + e);
  return [(a - b - d + f) / (4 * e), (-a - b + d + f) / (4 * e), (-a + b - d + f) / (4 * e)];
};
function project(c: Cat, P: Float64Array, n = 3, step = 0.012) {
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < n; k++) {
    const d = c.dist(P[i], P[i + 1], P[i + 2]); if (Math.abs(d) < 1e-5) break;
    const g = grad(c, P[i], P[i + 1], P[i + 2]), l2 = Math.max(0.15, g[0] * g[0] + g[1] * g[1] + g[2] * g[2]), s = clamp(d / l2, -step, step);
    P[i] -= g[0] * s; P[i + 1] -= g[1] * s; P[i + 2] -= g[2] * s;
  }
}
/** Keeps only the largest connected component. */
function largest(P: Float64Array, T: Int32Array) {
  const n = P.length / 3, par = Int32Array.from({ length: n }, (_, i) => i), find = (a: number) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  for (let i = 0; i < T.length; i += 3) { par[find(T[i])] = find(T[i + 1]); par[find(T[i + 1])] = find(T[i + 2]); }
  const cnt = new Map<number, number>(); for (let i = 0; i < n; i++) { const r = find(i); cnt.set(r, (cnt.get(r) ?? 0) + 1); }
  const best = [...cnt].sort((a, b) => b[1] - a[1])[0][0];
  if (cnt.size > 1) console.log('   components', [...cnt.values()].sort((a, b) => b - a).join(' '));
  return compact(P, T.filter((_, i) => find(T[i - (i % 3)]) === best));
}
function compact(P: Float64Array, T: Int32Array) {
  const map = new Int32Array(P.length / 3).fill(-1), Q: number[] = [], U = new Int32Array(T.length); let n = 0;
  for (let i = 0; i < T.length; i++) { const v = T[i]; if (map[v] < 0) { map[v] = n++; Q.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } U[i] = map[v]; }
  return { P: Float64Array.from(Q), T: U };
}

// ───────── quadric edge collapse ─────────
function decimate(P0: Float64Array, T0: Int32Array, targets: number[], weight: (x: number, y: number, z: number) => number) {
  const P = P0.slice(), T = T0.slice(), nv = P.length / 3, nt = T.length / 3, Q = new Float64Array(nv * 10), alive = new Uint8Array(nt).fill(1), ver = new Int32Array(nv), W = new Float64Array(nv);
  const adj: Set<number>[] = Array.from({ length: nv }, () => new Set());
  for (let i = 0; i < nv; i++) W[i] = weight(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  const nrm = (a: number, b: number, c: number, o: number[]) => {
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx; const l = Math.hypot(o[0], o[1], o[2]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; o[3] = l / 2;
  };
  const o = [0, 0, 0, 0], o2 = [0, 0, 0, 0];
  const add = (v: number, a: number, b: number, c: number, d: number, w: number) => { const q = v * 10; Q[q] += w * a * a; Q[q + 1] += w * a * b; Q[q + 2] += w * a * c; Q[q + 3] += w * a * d; Q[q + 4] += w * b * b; Q[q + 5] += w * b * c; Q[q + 6] += w * b * d; Q[q + 7] += w * c * c; Q[q + 8] += w * c * d; Q[q + 9] += w * d * d; };
  for (let t = 0; t < nt; t++) {
    const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2]; adj[a].add(t); adj[b].add(t); adj[c].add(t); nrm(a, b, c, o);
    const d = -(o[0] * P[a * 3] + o[1] * P[a * 3 + 1] + o[2] * P[a * 3 + 2]); for (const v of [a, b, c]) add(v, o[0], o[1], o[2], d, W[v]);
  }
  for (let v = 0; v < nv; v++) { const w = 0.004; add(v, 1, 0, 0, -P[v * 3], w); add(v, 0, 1, 0, -P[v * 3 + 1], w); add(v, 0, 0, 1, -P[v * 3 + 2], w); }
  const err = (q: number, r: number, x: number, y: number, z: number) => {
    const m = (i: number) => Q[q + i] + Q[r + i];
    return m(0) * x * x + 2 * m(1) * x * y + 2 * m(2) * x * z + 2 * m(3) * x + m(4) * y * y + 2 * m(5) * y * z + 2 * m(6) * y + m(7) * z * z + 2 * m(8) * z + m(9);
  };
  // binary heap of [cost, a, b, va, vb, tx, ty, tz]
  type E = { c: number; a: number; b: number; va: number; vb: number; x: number; y: number; z: number };
  const heap: E[] = [];
  const push = (e: E) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].c <= e.c) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const r = heap[0], e = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].c < heap[c].c) c++; if (heap[c].c >= e.c) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return r; };
  const edge = (a: number, b: number) => {
    const A = a * 3, B = b * 3; let bx = 0, by = 0, bz = 0, bc = Infinity;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) { const x = P[A] + (P[B] - P[A]) * t, y = P[A + 1] + (P[B + 1] - P[A + 1]) * t, z = P[A + 2] + (P[B + 2] - P[A + 2]) * t, e = err(a * 10, b * 10, x, y, z); if (e < bc) { bc = e; bx = x; by = y; bz = z; } }
    const l2 = (P[A] - P[B]) ** 2 + (P[A + 1] - P[B + 1]) ** 2 + (P[A + 2] - P[B + 2]) ** 2;
    push({ c: bc + l2 * l2 * 0.6 * Math.max(W[a], W[b]), a, b, va: ver[a], vb: ver[b], x: bx, y: by, z: bz });
  };
  for (let t = 0; t < nt; t++) for (let i = 0; i < 3; i++) { const a = T[t * 3 + i], b = T[t * 3 + (i + 1) % 3]; if (a < b) edge(a, b); }
  let left = nt; const res: { P: Float64Array; T: Int32Array }[] = [];
  for (const target of targets) {
    while (left > target && heap.length) {
      const e = pop(); if (ver[e.a] !== e.va || ver[e.b] !== e.vb) continue;
      const { a, b } = e; let shared = 0; for (const t of adj[a]) if (adj[b].has(t)) shared++;
      if (shared !== 2) continue;
      const na = new Set<number>(), nb = new Set<number>(); for (const t of adj[a]) for (let i = 0; i < 3; i++) na.add(T[t * 3 + i]); for (const t of adj[b]) for (let i = 0; i < 3; i++) nb.add(T[t * 3 + i]);
      let common = 0; for (const v of na) if (nb.has(v)) common++; if (common !== 4) continue; // a, b and the two opposite vertices
      let bad = false; const s = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2], P[b * 3], P[b * 3 + 1], P[b * 3 + 2]];
      for (const v of [a, b]) for (const t of adj[v]) {
        if (bad || (adj[a].has(t) && adj[b].has(t))) continue;
        nrm(T[t * 3], T[t * 3 + 1], T[t * 3 + 2], o); const k = v * 3, sx = P[k], sy = P[k + 1], sz = P[k + 2];
        P[k] = e.x; P[k + 1] = e.y; P[k + 2] = e.z; nrm(T[t * 3], T[t * 3 + 1], T[t * 3 + 2], o2); P[k] = sx; P[k + 1] = sy; P[k + 2] = sz;
        if (o[0] * o2[0] + o[1] * o2[1] + o[2] * o2[2] < 0.45 || o2[3] < 1e-9) bad = true;
      }
      void s; if (bad) continue;
      for (const t of [...adj[b]]) {
        if (adj[a].has(t)) { alive[t] = 0; left--; for (let i = 0; i < 3; i++) adj[T[t * 3 + i]].delete(t); }
        else { for (let i = 0; i < 3; i++) if (T[t * 3 + i] === b) T[t * 3 + i] = a; adj[a].add(t); }
      }
      adj[b].clear(); P[a * 3] = e.x; P[a * 3 + 1] = e.y; P[a * 3 + 2] = e.z; for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i]; W[a] = Math.max(W[a], W[b]); ver[a]++; ver[b]++;
      const nn = new Set<number>(); for (const t of adj[a]) for (let i = 0; i < 3; i++) if (T[t * 3 + i] !== a) nn.add(T[t * 3 + i]); for (const v of nn) edge(a, v);
    }
    const out: number[] = []; for (let t = 0; t < nt; t++) if (alive[t]) out.push(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]);
    res.push(compact(P, Int32Array.from(out)));
  }
  return res;
}
/** Tangential smoothing, then back onto the surface: evens out the triangles. */
function relax(c: Cat, P: Float64Array, T: Int32Array, it: number) {
  const n = P.length / 3;
  for (let q = 0; q < it; q++) {
    const S = new Float64Array(n * 3), C = new Float64Array(n);
    for (let i = 0; i < T.length; i++) { const a = T[i], b = T[i - (i % 3) + (i + 1) % 3]; for (const [u, v] of [[a, b], [b, a]]) { S[u * 3] += P[v * 3]; S[u * 3 + 1] += P[v * 3 + 1]; S[u * 3 + 2] += P[v * 3 + 2]; C[u]++; } }
    for (let i = 0; i < n; i++) {
      const k = i * 3, g = grad(c, P[k], P[k + 1], P[k + 2]), l = Math.hypot(...g) || 1; const dx = S[k] / C[i] - P[k], dy = S[k + 1] / C[i] - P[k + 1], dz = S[k + 2] / C[i] - P[k + 2], dn = (dx * g[0] + dy * g[1] + dz * g[2]) / (l * l);
      P[k] += 0.35 * (dx - dn * g[0]); P[k + 1] += 0.35 * (dy - dn * g[1]); P[k + 2] += 0.35 * (dz - dn * g[2]);
    }
    project(c, P, 2);
  }
}
/** Depth-first triangle order (good for the vertex cache and for packing), vertices by first use. */
function reorder(P: Float64Array, T: Int32Array) {
  const nt = T.length / 3, em = new Map<number, number[]>(), n = P.length / 3, key = (a: number, b: number) => a < b ? a * n + b : b * n + a;
  for (let t = 0; t < nt; t++) for (let i = 0; i < 3; i++) { const k = key(T[t * 3 + i], T[t * 3 + (i + 1) % 3]); (em.get(k) ?? em.set(k, []).get(k)!).push(t); }
  const seen = new Uint8Array(nt), order: number[] = [];
  for (let s = 0; s < nt; s++) { if (seen[s]) continue; let q = [s]; seen[s] = 1; while (q.length) { const nx: number[] = []; for (const t of q) { order.push(t); for (let i = 0; i < 3; i++) for (const u of em.get(key(T[t * 3 + i], T[t * 3 + (i + 1) % 3]))!) if (!seen[u]) { seen[u] = 1; nx.push(u); } } q = nx; } }
  const U = new Int32Array(T.length); order.forEach((t, i) => {
    // rotate so that the smallest-numbered old corner comes first is not needed: keep winding
    U[i * 3] = T[t * 3]; U[i * 3 + 1] = T[t * 3 + 1]; U[i * 3 + 2] = T[t * 3 + 2];
  });
  return compact(P, U);
}

// ───────── attributes ─────────
const NB = BONES.length;
/** Which bones may share a vertex: neighbours in the tree, or anything inside the trunk. Keeps the hand from dragging the flank it happens to hang next to. */
const PAR = BONES.map(b => b.parent ? BONE[b.parent] : -1), TRUNK = ['hips', 'spine', 'chest', 'belly'].map(n => BONE[n]);
const near = BONES.map((_, a) => BONES.map((_, b) => a === b || PAR[a] === b || PAR[b] === a || (TRUNK.includes(a) && TRUNK.includes(b)) || (PAR[a] === PAR[b] && PAR[a] === BONE.head) || PAR[PAR[a]] === b || PAR[PAR[b]] === a && !/fore|shin/.test(BONES[b].name) ));
for (const l of ['L', 'R']) for (const t of TRUNK) for (const n of ['fore', 'hand', 'shin', 'foot']) near[BONE[n + l]][t] = near[t][BONE[n + l]] = false;
function attributes(c: Cat, P: Float64Array, T: Int32Array) {
  const n = P.length / 3, N = new Float64Array(n * 3), W = new Float64Array(n * NB), Z = new Float64Array(n * 4), PW = new Float64Array(n * 4), adj: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < T.length; i++) { const a = T[i], b = T[i - (i % 3) + (i + 1) % 3]; adj[a].push(b); }
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], g = grad(c, x, y, z), l = Math.hypot(...g) || 1, nx = g[0] / l, ny = g[1] / l, nz = g[2] / l;
    N[i * 3] = nx; N[i * 3 + 1] = ny; N[i * 3 + 2] = nz;
    const ds = c.prims.map(p => p.f(x, y, z)), dm = Math.min(...ds), b0 = c.prims[ds.indexOf(dm)].bone; let limb = 0, lw = 0, tail = 0, tw = 0;
    c.prims.forEach((p, k) => {
      if (!near[b0][p.bone]) return;
      const w = Math.max(0, 1 - (ds[k] - dm) / p.blend); if (w <= 0) return; const q = w * w;
      W[i * NB + p.bone] = Math.max(W[i * NB + p.bone], q);
      lw += q; if (p.limb) { const a = BONES[p.bone].p, ch = BONES.find(b => b.parent === BONES[p.bone].name)?.p; let t = 0.5; if (ch) { const vx = ch[0] - a[0], vy = ch[1] - a[1], vz = ch[2] - a[2]; t = clamp(((x - a[0]) * vx + (y - a[1]) * vy + (z - a[2]) * vz) / (vx * vx + vy * vy + vz * vz), 0, 1); } else t = p.limb[0] > 0.9 ? 1 : 0.6; limb += q * mix(p.limb[0], p.limb[1], t); }
      if (p.tail) { tail += q * p.tail(x, y, z); tw += q; }
    });
    Z[i * 4 + 1] = lw ? limb / lw : 0; Z[i * 4 + 2] = tw / Math.max(lw, 1e-6) > 0.02 ? tail / Math.max(tw, 1e-6) * smooth(0, 0.5, tw / lw) : 0;
    Z[i * 4] = c.earInner(x, y, z);
    // ambient occlusion: five taps along the normal
    let ao = 0, f = 1; for (const h of [0.02, 0.05, 0.1, 0.17, 0.26]) { ao += f * Math.max(0, h - c.dist(x + nx * h, y + ny * h, z + nz * h)) / h; f *= 0.8; }
    Z[i * 4 + 3] = clamp(1 - ao * 0.34, 0, 1);
    // paw-pad frame: u across, v toward the toes, w = how much this faces out of the sole
    const s = x > 0 ? 1 : -1; PW[i * 4 + 1] = -1;
    if (y < 0.2 && Math.abs(z) < 0.3) { PW[i * 4] = (x - 0.152 * s) / 0.2; PW[i * 4 + 1] = (z - 0.06) / 0.25; PW[i * 4 + 2] = smooth(0.35, 0.8, -ny) * smooth(0.05, 0.02, y); }
    else if (Z[i * 4 + 1] > 0.35 && y > 0.3) { // palm: turned back and in
      const ca = Math.cos(ARM_OUT), sa = Math.sin(ARM_OUT) * s, u = x - 0.165 * s, v = y - 0.665, X = 0.165 * s + u * ca + v * sa, Y = 0.665 - u * sa + v * ca, mx = nx * ca + ny * sa, my = -nx * sa + ny * ca;
      const ax = 0.627 * s, ay = -0.779, px = X - 0.375 * s, py = Y - 0.428, pz = z - 0.062, ex = -0.62 * s, ey = -0.5, ez = -0.6, el = Math.hypot(ex, ey, ez);
      PW[i * 4] = pz * 0.0 + ((px * -ay + py * ax) * 0.0 + pz) / 0.2; PW[i * 4 + 1] = (px * ax + py * ay) / 0.2 * 1.25 - 0.16; PW[i * 4 + 2] = smooth(0.1, 0.6, (mx * -0.779 * s + my * -0.627)); void el; void ez;
    }
  }
  for (let it = 0; it < 2; it++) { const S = Z.slice(); for (let i = 0; i < n; i++) { let m = 0; for (const j of adj[i]) m += S[j * 4]; Z[i * 4] = S[i * 4] * 0.4 + 0.6 * m / adj[i].length; } }
  // smooth the weights over the surface
  for (let it = 0; it < 6; it++) { const S = W.slice(); for (let i = 0; i < n; i++) { const a = adj[i]; for (let b = 0; b < NB; b++) { let m = 0; for (const j of a) m += S[j * NB + b]; W[i * NB + b] = S[i * NB + b] * 0.5 + 0.5 * m / a.length; } } }
  const SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const r = Array.from({ length: NB }, (_, b) => [W[i * NB + b], b]).sort((a, b) => b[0] - a[0]).slice(0, 4), t = r.reduce((a, b) => a + b[0], 0); let left = 255;
    for (let k = 3; k >= 0; k--) { const q = k ? Math.round(255 * r[k][0] / t) : left; left -= k ? q : 0; SI[i * 4 + k] = q ? r[k][1] : 0; SW[i * 4 + k] = q; }
  }
  return { N, SI, SW, Z, PW };
}

// ───────── face: conformal eye domes, nose, whiskers (rigid on the head) ─────────
const front = (c: Cat, x: number, y: number) => { let z = 0.7; for (let i = 0; i < 200; i++) { const d = c.dist(x, y, z); if (d < 2e-5) break; z -= d * 0.7; } return z; };
function face(c: Cat, seg: number) {
  const P: number[] = [], N: number[] = [], A: number[] = [], T: number[] = []; // A: u, v, part, extra
  for (const s of [1, -1]) {
    const rings = Math.round(seg / 3), base = P.length / 3, cx = EYE.x * s, cy = EYE.y, ct = Math.cos(EYE.tilt * s), st = Math.sin(EYE.tilt * s);
    // the socket surface, smoothed by sampling the rim: a dome over the rim plane
    const pos = (u: number, v: number): [number, number, number] => {
      const X = u * EYE.rx, Y = v * EYE.ry * (1 - 0.06 * v), x = cx + X * ct - Y * st, y = cy + X * st + Y * ct, r2 = Math.min(1, u * u + v * v), g = grad(c, x, y, front(c, x, y), 0.03), l = Math.hypot(...g), h = 0.046 * (Math.sqrt(1.12 - r2) - Math.sqrt(0.12)) / (Math.sqrt(1.12) - Math.sqrt(0.12)) - 0.0035;
      return [x + g[0] / l * h, y + g[1] / l * h, front(c, x, y) + g[2] / l * h];
    };
    const add = (r: number, a: number) => {
      const u = r * Math.cos(a), v = r * Math.sin(a), p = pos(u, v), e = 0.02, du = pos(u + e, v), dv = pos(u, v + e), ux = du[0] - p[0], uy = du[1] - p[1], uz = du[2] - p[2], vx = dv[0] - p[0], vy = dv[1] - p[1], vz = dv[2] - p[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); P.push(...p); N.push(nx / l, ny / l, nz / l); A.push(u, v, s > 0 ? 0 : 1, 0);
    };
    add(0, 0); for (let i = 1; i <= rings; i++) for (let j = 0; j < seg; j++) add(Math.sin(i / rings * Math.PI / 2 * 0.98) / Math.sin(Math.PI / 2 * 0.98), j / seg * Math.PI * 2);
    for (let j = 0; j < seg; j++) T.push(base, base + 1 + j, base + 1 + (j + 1) % seg);
    for (let i = 1; i < rings; i++) for (let j = 0; j < seg; j++) { const a = base + 1 + (i - 1) * seg + j, b = base + 1 + (i - 1) * seg + (j + 1) % seg; T.push(a, a + seg, b, b, a + seg, b + seg); }
  }
  { // nose: a soft triangle with a bevel, a hair proud of the muzzle
    const base = P.length / 3, m = seg, r = Math.round(seg / 3), z0 = front(c, 0, NOSE_Y), g = grad(c, 0, NOSE_Y, z0, 0.02), tilt = Math.atan2(-g[1], g[2]);
    const f = (a: number, b: number): [number, number, number] => { // a: polar 0..π, b: azimuth
      const q = Math.sin(a), ux = q * Math.cos(b), uy = q * Math.sin(b), uz = Math.cos(a), t = (uy + 1) / 2, wide = mix(0.4, 1.06, smooth(-0.05, 0.95, t)), dip = uy > 0 ? 0.13 * Math.exp(-ux * ux * 9) * uy : 0;
      const x = ux * 0.05 * wide, y = (uy * (uy > 0 ? 0.8 : 1.0) - dip) * 0.035, z = uz * 0.026; return [x, NOSE_Y + y * Math.cos(tilt) - z * Math.sin(tilt) * 0.6, z0 + 0.004 + z + y * Math.sin(tilt)];
    };
    for (let i = 0; i <= r; i++) for (let j = 0; j <= m; j++) {
      const a = 0.001 + i / r * 1.9, b = j / m * Math.PI * 2, p = f(a, b), e = 0.01, d1 = f(a + e, b), d2 = f(a, b + e), ux = d1[0] - p[0], uy = d1[1] - p[1], uz = d1[2] - p[2], vx = d2[0] - p[0], vy = d2[1] - p[1], vz = d2[2] - p[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (i === 0 || l < 1e-9) { nx = 0; ny = 0; nz = 1; } else { nx /= l; ny /= l; nz /= l; }
      P.push(...p); N.push(nx, ny, nz); A.push(Math.cos(b) * i / r, Math.sin(b) * i / r, 2, 0);
    }
    for (let i = 0; i < r; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j; T.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); }
  }
  // whiskers: three each side, tapered three-sided wires that curve down and back
  for (const s of [1, -1]) for (let w = 0; w < 3; w++) {
    const x0 = 0.262 - w * 0.012, y0 = 0.918 - w * 0.026, z0 = front(c, x0, y0), base = P.length / 3, L = [0.27, 0.29, 0.25][w], ang = [0.26, 0.05, -0.2][w], M = 7;
    for (let i = 0; i <= M; i++) {
      const t = i / M, r = 0.0058 * (1 - t * 0.88), x = x0 - 0.01 + L * t, y = y0 + L * (Math.sin(ang) * t - 0.13 * t * t + 0.05 * t), z = z0 - 0.012 + 0.02 * t - 0.12 * t * t;
      for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2, ny = Math.cos(a), nz = Math.sin(a); P.push(x * s, y + ny * r, z + nz * r); N.push(0, ny, nz); A.push(t, w / 2, s > 0 ? 3 : 4, t); }
    }
    for (let i = 0; i < M; i++) for (let k = 0; k < 3; k++) { const a = base + i * 3 + k, b = base + i * 3 + (k + 1) % 3; if (s > 0) T.push(a, b, a + 3, b, b + 3, a + 3); else T.push(a, a + 3, b, b, a + 3, b + 3); }
  }
  return { P: Float64Array.from(P), N: Float64Array.from(N), A, T: Int32Array.from(T) };
}

// ───────── packing ─────────
const LO = [-0.8, -0.1, -0.95], SPAN = 2.1;
class Bytes { b: number[] = []; u8(v: number) { this.b.push(v & 255); } u16(v: number) { this.b.push(v & 255, (v >> 8) & 255); } u32(v: number) { this.u16(v & 65535); this.u16(v >>> 16); } }
const delta8 = (o: Bytes, a: ArrayLike<number>, stride: number) => { for (let k = 0; k < stride; k++) { let p = 0; for (let i = k; i < a.length; i += stride) { const v = a[i] & 255; o.u8(v - p); p = v; } } };
const delta16 = (o: Bytes, a: ArrayLike<number>, stride: number) => { const lo: number[] = [], hi: number[] = []; for (let k = 0; k < stride; k++) { let p = 0; for (let i = k; i < a.length; i += stride) { let d = (a[i] - p) & 65535; if (d > 32767) d -= 65536; const z = ((d << 1) ^ (d >> 31)) & 65535; lo.push(z & 255); hi.push(z >> 8); p = a[i]; } } for (const v of lo) o.u8(v); for (const v of hi) o.u8(v); };
const qpos = (P: Float64Array) => Uint16Array.from(P, (v, i) => clamp(Math.round((v - LO[i % 3]) / SPAN * 65535 / 16) * 16, 0, 65535)); // 12 bits ≈ 0.5 mm
const s8 = (a: ArrayLike<number>) => Int8Array.from(a, v => Math.round(clamp(v, -1, 1) * 127)), u8 = (a: ArrayLike<number>) => Uint8Array.from(a, v => Math.round(clamp(v, 0, 1) * 255));
function indices(o: Bytes, T: Int32Array) { const lo: number[] = [], hi: number[] = []; let top = 0; for (const v of T) { const d = top - v; if (v === top) top++; lo.push(d & 255); hi.push(d >> 8); } for (const v of lo) o.u8(v); for (const v of hi) o.u8(v); }

const files: Record<string, string> = {};
if (existsSync(OUT)) for (const m of readFileSync(OUT, 'utf8').matchAll(/^  (\w+): '([^']+)',$/gm)) files[m[1]] = m[2];
for (const id of ids) {
  const t0 = performance.now(), c = buildCat(SHAPES[id]), raw = surfaceNets(c, [-0.8, -0.05, -0.9], [0.8, 1.95, 0.65], H), big = largest(raw.P, raw.T); project(c, big.P, 3);
  const faceW = (x: number, y: number, z: number) => (z > 0.15 && y > 0.82 && y < 1.25 ? 3 : 1) * (y > 1.38 && Math.abs(x) > 0.15 ? 2 : 1);
  const lods = decimate(big.P, big.T, [HERO, LOW], faceW), o = new Bytes(); o.u8(2);
  const parts: string[] = [];
  lods.forEach((m, li) => {
    relax(c, m.P, m.T, 3); project(c, m.P, 4); const r = reorder(m.P, m.T), at = attributes(c, r.P, r.T), n = r.P.length / 3, f = face(c, li ? 18 : 30), fn = f.P.length / 3;
    o.u16(n); o.u32(r.T.length); o.u16(fn); o.u32(f.T.length);
    delta16(o, qpos(r.P), 3); delta8(o, s8(at.N), 3); delta8(o, at.SI, 4); delta8(o, at.SW, 4); delta8(o, u8(at.Z), 4); delta8(o, s8(at.PW), 4); indices(o, r.T);
    delta16(o, qpos(f.P), 3); delta8(o, s8(f.N), 3); delta8(o, Int8Array.from(f.A, (v, i) => i % 4 < 2 ? Math.round(clamp(v, -1, 1) * 127) : i % 4 === 2 ? v : Math.round(v * 127)), 4); indices(o, f.T);
    parts.push(`${n}v ${r.T.length / 3}t`);
  });
  const z = deflateRawSync(Uint8Array.from(o.b), { level: 9 }); files[id] = z.toString('base64');
  console.log(id, `raw ${raw.T.length / 3}t`, parts.join(' | '), (files[id].length / 1024).toFixed(0) + ' kB b64', ((performance.now() - t0) / 1000).toFixed(1) + ' s');
}
writeFileSync(OUT, `/** Generated by tools/cat-mesh.ts: do not edit. Deflated, quantised cat meshes. */\nexport const MESH: Record<string, string> = {\n${Object.keys(SHAPES).filter(k => files[k]).map(k => `  ${k}: '${files[k]}',`).join('\n')}\n};\n`);
console.log('total', (Object.values(files).reduce((a, b) => a + b.length, 0) / 1024).toFixed(0), 'kB');
