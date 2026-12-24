/** Hats. Authored around the crown of the head (origin = top of the skull between the ears, +z = forward); fitted per cat with HAT_FIT. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CatId, HatId } from '../core/types';
import { toy, rbox } from '../render/kit';
import type { CatUniforms } from './material';

const { sin, cos, PI, sqrt, abs, max, min, pow } = Math;
type Col = THREE.ColorRepresentation;
/** x, y, z, scale, tilt x, tilt z */
type Fit = [number, number, number, number, number?, number?];
export type HatFit = { base: Fit } & Partial<Record<HatId, Fit>>;
const TOP = 1.468;
/** Detail while modelling: 1, or less for the light version. */
let D = 1;
const seg = (n: number, lo = 3) => D === 1 ? n : max(lo, Math.round(n * D)), ring = (n: number) => D === 1 ? n : n >= 24 ? Math.ceil(n * D / 12) * 12 : seg(n, 6);
const fit = (y = 0, s = 1): HatFit => ({ base: [0, TOP + y, 0, s], party: [0.0, TOP - 0.022 + y, 0.03, s, 0.02, 0.10], crown: [0, TOP - 0.035 + y, 0.02, s, 0.04, 0.05], wizard: [0, TOP - 0.035 + y, 0.01, s, 0.03, 0.05], shades: [0, TOP, 0, 1] });
export const HAT_FIT: Record<CatId, HatFit> = {
  mochi: fit(), biscuit: fit(0, 1.03), miso: fit(), pepper: fit(), luna: fit(), pumpkin: fit(0, 1.025), oreo: fit(0, 1.01), duchess: fit(-0.006, 0.965),
};

// ───────── small modelling kit: colour and gloss live in vertex attributes, so that a whole hat is one draw call ─────────
const finishPart = (g: THREE.BufferGeometry, lo: Col, hi: Col = lo, gloss = 0): THREE.BufferGeometry => {
  const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = p.count, c = new Float32Array(n * 3), a = new THREE.Color(lo), b = new THREE.Color(hi), t = new THREE.Color(), gl = new Float32Array(n).fill(gloss);
  q.computeBoundingBox(); const y0 = q.boundingBox!.min.y, h = max(1e-6, q.boundingBox!.max.y - y0);
  for (let i = 0; i < n; i++) t.copy(a).lerp(b, (p.getY(i) - y0) / h).toArray(c, i * 3);
  q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.setAttribute('gloss', new THREE.BufferAttribute(gl, 1)); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color', 'gloss'].includes(k)) q.deleteAttribute(k);
  return q;
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const put = (g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
const surf = (f: (u: number, v: number) => [number, number, number], nu: number, nv: number): THREE.BufferGeometry => {
  nu = ring(nu); nv = seg(nv, 2);
  const p: number[] = [], ix: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  // weld the normals of the seam u = 0 / 1 when it is closed
  const N = g.attributes.normal, P = g.attributes.position; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; if (abs(P.getX(a) - P.getX(b)) + abs(P.getY(a) - P.getY(b)) + abs(P.getZ(a) - P.getZ(b)) < 1e-5) { const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } }
  return g;
};
const flip = (g: THREE.BufferGeometry) => { const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const b = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, b); } const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return g; };
/** Turns a (nearly) closed surface right side out, judged by its signed volume. */
const outward = (g: THREE.BufferGeometry) => { const p = g.attributes.position, ix = g.index!; let cx = 0, cy = 0, cz = 0, v = 0; for (let i = 0; i < p.count; i++) { cx += p.getX(i) / p.count; cy += p.getY(i) / p.count; cz += p.getZ(i) / p.count; } for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2), ax = p.getX(a) - cx, ay = p.getY(a) - cy, az = p.getZ(a) - cz, bx = p.getX(b) - cx, by = p.getY(b) - cy, bz = p.getZ(b) - cz, dx = p.getX(c) - cx, dy = p.getY(c) - cy, dz = p.getZ(c) - cz; v += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx); } return v < 0 ? flip(g) : g; };
/** Turns a sheet so that it faces up (or down). */
const facing = (g: THREE.BufferGeometry, up: number) => { const n = g.attributes.normal; let y = 0; for (let i = 0; i < n.count; i++) y += n.getY(i); return y * up < 0 ? flip(g) : g; };
/** Point on the skull: polar angle a from the top, azimuth b (0 = forward), pushed out by off. Relative to the hat origin. */
const skull = (a: number, b: number, off: number): [number, number, number] => [(0.468 + off) * sin(a) * sin(b), 1.115 - TOP + (0.355 + off) * cos(a), -0.01 + (0.392 + off) * sin(a) * cos(b)];
const ball = (r: number, n = 20) => { n = seg(n, 6); return new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)); };
const lathe = (pts: [number, number][], n = 36) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(D === 1 ? pts.length * 3 : pts.length + 1), ring(n));
const starShape = (r: number, r2 = r * 0.5, n = 5) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = PI / 2 + i * PI / n, q = i % 2 ? r2 : r; if (i) s.lineTo(cos(a) * q, sin(a) * q); else s.moveTo(cos(a) * q, sin(a) * q); } s.closePath(); return s; };
const extr = (s: THREE.Shape, d: number, b: number, bv = 3) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: D === 1 ? bv : 1, curveSegments: seg(20, 4) }); g.translate(0, 0, -d / 2); return g; };
const tube = (pts: [number, number, number][], r: number, n = 40, m = 10, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), seg(n, 5), r, seg(m, 4), closed);
/** Fluffy ball: a sphere with soft lumps. */
const pom = (r: number) => { const g = new THREE.IcosahedronGeometry(r, D === 1 ? 7 : 3), p = g.attributes.position, n = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, d = 1 + 0.055 * (sin(x * 13 + y * 5) * sin(y * 14 + z * 6) * sin(z * 12 + x * 4)) + 0.03 * sin(x * 31) * sin(y * 29) * sin(z * 33); p.setXYZ(i, x * r * d, y * r * d, z * r * d); n.set([x, y, z], i * 3); } g.computeVertexNormals(); const N = g.attributes.normal; void N; const w = weldNormals(g); return w; };
const weldNormals = (g: THREE.BufferGeometry) => { const p = g.attributes.position, n = g.attributes.normal, m = new Map<string, number[]>(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; (m.get(k) ?? m.set(k, []).get(k)!).push(i); } for (const a of m.values()) { let x = 0, y = 0, z = 0; for (const i of a) { x += n.getX(i); y += n.getY(i); z += n.getZ(i); } const l = Math.hypot(x, y, z) || 1; for (const i of a) n.setXYZ(i, x / l, y / l, z / l); } return g; };

type Part = THREE.BufferGeometry;
const HATTERS: Record<Exclude<HatId, 'none'>, () => Part[]> = {
  bow() {
    const parts: Part[] = [], red = '#ff4f7d', deep = '#d92e62', lite = '#ff86a6', o: Part[] = [];
    for (const s of [1, -1]) {
      // a puffy loop: pinched at the knot, flared outside, with soft gathers
      const loop = outward(surf((u, v) => { const a = u * PI * 2, t = v, w = sin(min(1, t * 1.06) * PI * 0.5), x = 0.018 + 0.185 * pow(t, 0.9), open = 0.030 + 0.096 * pow(w, 1.25), end = t > 0.8 ? sqrt(max(0, 1 - pow((t - 0.8) / 0.2, 2))) : 1, fold = 1 + 0.13 * (1 - t) * cos(a * 5); return [s * (x - (1 - end) * 0.0), sin(a) * open * end * fold * 1.02, cos(a) * (0.030 + 0.034 * w) * end * fold - 0.045 * t * t]; }, 40, 22));
      o.push(finishPart(loop, deep, lite, 0.35));
      const tl = new THREE.Shape(); tl.moveTo(-0.022, 0); tl.quadraticCurveTo(-0.045, -0.09, -0.052, -0.165); tl.lineTo(-0.004, -0.13); tl.lineTo(0.048, -0.165); tl.quadraticCurveTo(0.04, -0.08, 0.022, 0); tl.closePath();
      o.push(finishPart(put(extr(tl, 0.012, 0.008), s * 0.035, -0.015, -0.012, -0.12, s * 0.2, s * 0.52), deep, red, 0.3));
    }
    o.push(finishPart(put(rbox(0.075, 0.088, 0.075, 0.032, seg(5, 2)), 0, 0, 0.012), red, lite, 0.35));
    for (const g of o) parts.push(put(g, -0.165, 0.045, 0.125, -0.42, -0.42, 0.42, 1.06));
    return parts;
  },
  cap() {
    const parts: Part[] = [], A0 = 1.0, red = '#f23b3b', dark = '#c81f2c', white = '#fff8ec';
    const dome = outward(surf((u, v) => { const b = u * PI * 2, seam = pow(abs(sin(b * 3)), 0.25); const q = skull(v * A0, b, 0.022 + 0.045 * (1 - v * v) + 0.006 * seam * min(1, v * 6)); return q; }, 96, 24));
    const d = finishPart(dome, dark, red, 0.12), p = d.attributes.position, c = d.attributes.color, w = new THREE.Color(white); // white front panels
    for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; if (abs(Math.atan2(x / 0.468, (z + 0.01) / 0.392)) < PI / 6) for (let k = 0; k < 3; k++) c.setXYZ(i + k, w.r, w.g, w.b); }
    parts.push(d);
    parts.push(finishPart(tube(Array.from({ length: 36 }, (_, i) => skull(A0, i / 36 * PI * 2, 0.024)), 0.013, 96, 8, true), dark, red, 0.12));
    parts.push(finishPart(put(ball(0.028), 0, 0.048, -0.01, 0, 0, 0, 1, 0.55, 1), dark, red, 0.3));
    // the bill: a curved, thick visor
    const bill = (off: number, dir: number) => surf((u, v) => { const b = (u - 0.5) * 2 * 0.98, rim = pow(max(0, 1 - pow(abs(b) / 0.98, 2.1)), 0.72), [x, y, z] = skull(A0 - 0.03, b * 1.05, 0.016), ex = 0.24 * v * rim; return [x * (1 + 0.10 * v), y - 0.055 * v * v - 0.02 * v - 0.055 * pow(x / 0.32, 2) * v + off * sqrt(max(0, 1 - pow(v, 8))) * (1 - pow(abs(b) / 0.98, 10)), z + ex * dir / dir]; }, 40, 14);
    parts.push(finishPart(facing(bill(0.013, 1), 1), red, '#ff5a50', 0.25), finishPart(facing(bill(-0.012, 1), -1), dark, dark, 0.1));
    // paw badge
    const [bx, by, bz] = skull(0.60, 0, 0.056); const pw: Part[] = [finishPart(put(ball(0.036), 0, -0.012, 0, 0, 0, 0, 1.15, 0.9, 0.4), red, red, 0.3), ...[[-0.044, 0.018], [-0.016, 0.040], [0.016, 0.040], [0.044, 0.018]].map(([x, y]) => finishPart(put(ball(0.0155), x, y, 0, 0, 0, 0, 1, 1.2, 0.5), red, red, 0.3))];
    for (const g of pw) parts.push(put(g, bx, by, bz, -0.86, 0, 0, 1.15)); return parts;
  },
  beanie() {
    const parts: Part[] = [], A0 = 1.02, n = 34, teal = '#1fb8b4', dk = '#0f8d93', cream = '#fff3dc';
    const rib = (b: number) => D === 1 ? pow(abs(sin(b * n / 2)), 0.6) : 0.8;
    const K = 24, cols = ring(n * 4), rows = seg(K, 2), dome = finishPart(outward(surf((u, v) => { const b = u * PI * 2; return skull(v * A0, b, 0.022 + 0.085 * pow(1 - v * v, 0.9) + 0.011 * rib(b) * min(1, v * 3)); }, n * 4, K)), teal, teal, 0), p = dome.attributes.position, c = dome.attributes.color, dc = new THREE.Color(dk), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const row = (Math.floor(Math.floor(i / 6) / cols) + 0.5) / rows * K, b = Math.atan2(p.getX(i), p.getZ(i)); t.set(row >= 12 && row < 16 ? cream : (row >= 10 && row < 11.5) || (row >= 16.5 && row < 18) ? '#ff8f5a' : teal); t.lerp(dc, (1 - (0.55 + 0.45 * rib(b))) * (row >= 12 && row < 16 ? 0.25 : 0.9)); c.setXYZ(i, t.r, t.g, t.b); }
    parts.push(dome);
    // the rolled cuff, ribbed
    parts.push(finishPart(outward(surf((u, v) => { const b = u * PI * 2, a = v * PI * 2, k = 0.036 + 0.008 * rib(b), q = skull(A0 - 0.03 + 0.135 * Math.sign(cos(a)) * pow(abs(cos(a)), 0.7), b, 0.020 + k * (0.55 + 0.75 * sin(a) * 0.9)); return q; }, n * 4, 9)), dk, teal, 0));
    parts.push(finishPart(put(pom(0.098), 0.01, 0.15, -0.02), '#f3dfc0', '#ffffff', 0)); return parts;
  },
  crown() {
    const parts: Part[] = [], N = 5, gold = '#ffbf1f', deep = '#e08a00', lite = '#ffe26a', R = 0.158, H = 0.075;
    const top = (b: number) => H + 0.095 * pow(0.5 + 0.5 * cos(b * N), 1.5);
    const wall = (o: number) => (u: number, v: number): [number, number, number] => { const b = u * PI * 2, y = v * top(b), r = R + o + y * 0.24; return [sin(b) * r, y, cos(b) * r]; };
    parts.push(finishPart(surf((u, v) => wall(0.013)(u, v), 80, 5), deep, lite, 0.85), finishPart(surf((u, v) => wall(-0.011)(1 - u, v), 80, 4), deep, gold, 0.6));
    parts.push(finishPart(tube(Array.from({ length: 120 }, (_, i) => wall(0.001)(i / 120, 1)), 0.0125, 110, 7, true), gold, lite, 0.85));
    parts.push(finishPart(put(new THREE.TorusGeometry(R + 0.008, 0.021, seg(10, 5), ring(44)), 0, 0.012, 0, PI / 2), deep, gold, 0.85), finishPart(put(new THREE.TorusGeometry(R + 0.027, 0.0095, seg(7, 5), ring(44)), 0, 0.055, 0, PI / 2), gold, lite, 0.85));
    parts.push(finishPart(put(ball(R - 0.004, 24), 0, 0.02, 0, 0, 0, 0, 1, 0.62, 1), '#a3123d', '#f0386a', 0.05));
    for (let i = 0; i < N; i++) { const b = i / N * PI * 2, [x, y, z] = wall(0.002)(i / N, 1); parts.push(finishPart(put(ball(0.0235, 12), x, y + 0.012, z), deep, lite, 0.95)); const m = b + PI / N * 0, r = R + 0.026; const g = new THREE.OctahedronGeometry(0.024, D === 1 ? 2 : 1); parts.push(finishPart(put(g, sin(m) * (r + 0.004), 0.082, cos(m) * (r + 0.004), 0, m, 0, 1, 1.15, 0.6), i % 2 ? '#0f8fd8' : '#e01f5a', i % 2 ? '#7fe4ff' : '#ff8fb0', 1)); }
    return parts;
  },
  flower() {
    const parts: Part[] = [], W = 15, at = (b: number, o: number, a = 0.93) => skull(a + 0.05 * cos(b), b, o);
    parts.push(finishPart(tube(Array.from({ length: 30 }, (_, i) => at(i / 30 * PI * 2, 0.012)), 0.0145, 90, 8, true), '#3f8a34', '#69b545', 0));
    const daisy = (petal: Col, tip: Col, eye: Col, n: number, r: number, pw: number) => { const o: Part[] = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2; const g = new THREE.SphereGeometry(1, D === 1 ? 8 : 6, D === 1 ? 5 : 2); put(g, 0, 0.62 * r, 0, 0, 0, 0, pw * r, 0.52 * r, 0.13 * r); const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) + 0.30 * p.getY(k) * p.getY(k) / r); g.computeVertexNormals(); const q = finishPart(g, petal, tip, 0.1); o.push(put(q, 0, 0, 0, 0, 0, a)); } o.push(finishPart(put(ball(0.36 * r, 14), 0, 0, 0.05 * r, 0, 0, 0, 1, 1, 0.62), eye, eye, 0.1)); return o; };
    const v = new THREE.Vector3(), c0 = new THREE.Vector3(0, 1.0 - TOP, -0.01);
    for (let i = 0; i < W; i++) {
      const b = i / W * PI * 2 + 0.0, k = i % 3, [x, y, z] = at(b, 0.024); v.set(x, y, z).sub(c0).normalize(); const ry = Math.atan2(v.x, v.z), rx = -Math.asin(v.y);
      const fl = k === 0 ? daisy('#fff2f2', '#ffffff', '#ffc21f', 10, 0.082, 0.24) : k === 1 ? daisy('#ff7fa6', '#ffb3c8', '#fff0a8', 5, 0.056, 0.44) : daisy('#ffc93c', '#ffe88a', '#ff8a3a', 6, 0.050, 0.38);
      for (const g of fl) parts.push(put(g, x, y, z, rx, ry, i * 1.3));
      const lb = b + 0.2, [lx, ly, lz] = at(lb, 0.018, i % 2 ? 0.865 : 1.0); const leaf = new THREE.SphereGeometry(1, seg(10, 5), seg(6, 3)); put(leaf, 0, 0, 0, 0, 0, 0, 0.022, 0.050, 0.008); v.set(lx, ly, lz).sub(c0).normalize(); parts.push(put(finishPart(leaf, '#3f9a3a', '#8fd05a', 0.1), lx, ly, lz, -Math.asin(v.y), Math.atan2(v.x, v.z), i % 2 ? 0.7 : 2.3));
    }
    return parts;
  },
  party() {
    const parts: Part[] = [], h = 0.36, R = 0.148, cols = ['#2fc4e8', '#ff5f8f', '#ffd23f', '#7ddc5a'];
    const g = surf((u, v) => { const b = (u - v * h * 2.6) * PI * 2, r = R * (1 - v) + 0.012 * sin(v * PI) + 0.010 * v; return [sin(-b) * r * -1, v * h, cos(b) * r]; }, 64, 36), d = finishPart(g, '#ffffff', '#ffffff', 0.4), p = d.attributes.position, c = d.attributes.color, t = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, s = (Math.atan2(x, z) / (PI * 2) + 2 + y * 2.6) * 4; t.set(cols[Math.floor(s) % 4]); for (let k = 0; k < 3; k++) c.setXYZ(i + k, t.r, t.g, t.b); }
    parts.push(d);
    // ruffle
    const ruf = (dy: number) => surf((u, v) => { const b = u * PI * 2, w = sin(b * 12), r = R - 0.014 + 0.062 * v; return [sin(b) * r, dy + 0.012 + 0.020 * w * v - 0.030 * v * v, cos(b) * r]; }, 96, 4);
    parts.push(finishPart(facing(ruf(0.006), 1), '#f2e6ff', '#ffffff', 0.1), finishPart(facing(ruf(-0.006), -1), '#d9c8ee', '#d9c8ee', 0.1));
    parts.push(finishPart(put(pom(0.052), 0, h + 0.022, 0), '#ffd23f', '#fff0a0', 0)); return parts;
  },
  wizard() {
    const parts: Part[] = [], P1 = '#4a35b8', P2 = '#7a5cf0', gold = '#ffcf3a';
    const prof = (t: number): [number, number, number, number] => { const r = 0.178 * pow(1 - t, 0.92) + 0.010 + 0.010 * sin(t * PI * 5) * (1 - t); const bend = pow(t, 2.2); return [r, 0.02 + 0.50 * t - 0.16 * bend * t, -0.05 * t - 0.17 * bend, 0.20 * bend]; };
    parts.push(finishPart(surf((u, v) => { const b = u * PI * 2, [r, y, z, x] = prof(v), tilt = 1.3 * v * v; return [sin(b) * r - x * 0.55, y + cos(b) * r * sin(tilt) * 0.8, z + cos(b) * r * cos(tilt)]; }, 48, 48), P1, P2, 0.05));
    const brim = (o: number, f: number) => surf((u, v) => { const b = f * u * PI * 2, r = 0.155 + 0.205 * v, e = sqrt(max(0, 1 - pow(v, 10))); return [sin(b) * r * 1.02, 0.022 - 0.075 * v * v * (0.7 + 0.3 * cos(b * 2)) + 0.022 * sin(b * 3 + 0.6) * v + o * e, cos(b) * r]; }, 60, 9);
    parts.push(finishPart(brim(0.010, 1), P1, P2, 0.05), finishPart(brim(-0.010, -1), '#35248f', '#35248f', 0.05));
    parts.push(finishPart(outward(surf((u, v) => { const b = u * PI * 2, a = (v - 0.5) * PI * 0.98, r = 0.184 - 0.016 * v + 0.013 * cos(a); return [sin(b) * r, 0.026 + v * 0.055, cos(b) * r]; }, 56, 8)), '#e89a1c', gold, 0.5));
    { const s = new THREE.Shape(); s.absarc(0, 0, 0.036, 0, PI * 2, false); const hole = new THREE.Path(); hole.absarc(0, 0, 0.020, 0, PI * 2, true); s.holes.push(hole); parts.push(finishPart(put(extr(s, 0.008, 0.006), 0, 0.055, 0.200, -0.16), '#ffb31a', '#ffef9a', 0.9)); }
    for (const [v, b, s] of [[0.30, 0.45, 1], [0.42, -0.62, 0.8], [0.26, -1.35, 1.1], [0.55, 0.25, 0.65], [0.34, 1.7, 1], [0.30, 2.9, 1.1]] as const) { const [r, y, z, x] = prof(v), tilt = 1.3 * v * v; parts.push(finishPart(put(extr(starShape(0.030 * s, 0.015 * s), 0.004, 0.004, 2), sin(b) * (r + 0.004) - x * 0.55, y + cos(b) * r * sin(tilt) * 0.8, z + cos(b) * (r + 0.004) * cos(tilt), -0.34 - tilt * cos(b), b, 0.2), '#ffd23f', '#fff0a0', 0.5)); }
    const [r, y, z, x] = prof(1); void r; parts.push(finishPart(put(extr(starShape(0.045, 0.023), 0.012, 0.009), -x * 0.55, y - 0.02, z - 0.035, 0, 0.5, 0.3), '#ffc21f', '#fff0a0', 0.8)); return parts;
  },
  shades() {
    const parts: Part[] = [], ey = 1.030 - TOP, black = '#1d1b2c', lite = '#4a4668';
    for (const s of [1, -1]) {
      const f = (g: number) => { const w = 0.150 + g, h = 0.112 + g, q = new THREE.Shape(), r = 0.060 + g * 0.6; // soft wayfarer: wider on top, winged outside
        const X = (x: number) => x * s; q.moveTo(X(-w + r), h); q.lineTo(X(w - r * 0.3), h + 0.022); q.quadraticCurveTo(X(w + 0.022), h + 0.018, X(w + 0.006), h - r * 0.7); q.lineTo(X(w - 0.022), -h + r * 1.3); q.quadraticCurveTo(X(w - 0.036), -h, X(w - 0.036 - r * 1.2), -h); q.lineTo(X(-w + r * 1.25), -h); q.quadraticCurveTo(X(-w + 0.012), -h, X(-w + 0.004), -h + r * 1.2); q.lineTo(X(-w - 0.002), h - r * 0.7); q.quadraticCurveTo(X(-w), h, X(-w + r), h); return q; };
      const outer = f(0.012); const hp = new THREE.Path(f(-0.012).getPoints(12).reverse()); outer.holes.push(hp);
      const bendIt = (g: THREE.BufferGeometry) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * s; p.setZ(i, p.getZ(i) - 0.9 * max(0, x) * max(0, x)); } g.computeVertexNormals(); return g; };
      const place = (g: THREE.BufferGeometry) => put(g, s * 0.206, ey + 0.004, 0.458, 0, s * 0.33, 0);
      parts.push(place(finishPart(bendIt(extr(outer, 0.026, 0.011)), black, lite, 0.85)));
      const lens = extr(f(-0.010), 0.004, 0.006), L = finishPart(bendIt(lens), '#ff4fa0', '#5a2ee0', 1), p = L.attributes.position, c = L.attributes.color, t = new THREE.Color(), a = new THREE.Color('#ff5c9a'), b = new THREE.Color('#3d2bd0'), m = new THREE.Color('#ff9a4a'), w = new THREE.Color('#ffffff');
      void w; for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + 0.11) / 0.23; t.copy(m).lerp(a, min(1, max(0, v * 2.2))).lerp(b, min(1, max(0, (v - 0.35) * 1.7))); c.setXYZ(i, t.r, t.g, t.b); } parts.push(place(L));
      const gl = (x: number, w2: number, h2: number) => { const q = new THREE.Shape(); q.moveTo(x, h2); q.lineTo(x + w2, h2); q.lineTo(x + w2 - 0.045, -h2); q.lineTo(x - 0.045, -h2); q.closePath(); return new THREE.ExtrudeGeometry(q, { depth: 0.001, bevelEnabled: false }); };
      for (const [x, w2] of [[-0.055, 0.034], [0.0, 0.013]]) { const g = gl(x, w2, 0.062); g.translate(0, 0.012, 0.0095); parts.push(place(finishPart(bendIt(g), '#ffc4e6', '#d9d4ff', 1))); }
      parts.push(finishPart(tube([[s * 0.35, ey + 0.09, 0.392], [s * 0.447, ey + 0.095, 0.28], [s * 0.492, ey + 0.10, 0.08], [s * 0.48, ey + 0.10, -0.06]], 0.017, 24, 10), black, lite, 0.85));
    }
    parts.push(finishPart(tube([[-0.074, ey + 0.052, 0.484], [0, ey + 0.066, 0.500], [0.074, ey + 0.052, 0.484]], 0.016, 14, 10), black, lite, 0.85)); return parts;
  },
  headphones() {
    const parts: Part[] = [], y0 = 1.125 - TOP, z0 = -0.105, dark = '#2c2a44', cy = '#24d3e6', white = '#f7f4ff';
    const arc = (o: number, a: number): [number, number, number] => [(0.480 + o) * sin(a), 1.12 - TOP + (0.380 + o) * cos(a), z0 - 0.055 * cos(a)];
    // padded band: a rounded strap over the crown, behind the ears
    const strap = (o: number, wz: number, ty: number, a0: number, n: number) => surf((u, v) => { const a = (v - 0.5) * 2 * a0, b = -u * PI * 2, c = cos(b), s = sin(b), [x, y, z] = arc(o + ty * Math.sign(s) * pow(abs(s), 0.6), a); return [x, y, z + wz * Math.sign(c) * pow(abs(c), 0.6)]; }, 16, n);
    parts.push(finishPart(strap(0.022, 0.043, 0.017, 1.42, 60), '#e3dcf5', white, 0.55), finishPart(strap(0.002, 0.036, 0.015, 0.85, 40), dark, '#4d4a70', 0.05));
    for (const s of [1, -1]) {
      const c = (g: THREE.BufferGeometry) => put(put(g, 0, 0, 0, 0, 0, -PI / 2), s > 0 ? 0 : 0, 0, 0, 0, s > 0 ? 0 : PI, 0), at = (g: THREE.BufferGeometry, x: number) => put(g, s * x, y0, z0 + 0.02, 0, s * 0.10, s * -0.06);
      parts.push(at(finishPart(c(lathe([[0, 0.0], [0.09, 0.0], [0.134, 0.012], [0.140, 0.032], [0.132, 0.052], [0.09, 0.058], [0, 0.058]])), dark, '#55507c', 0.05), 0.444));
      parts.push(at(finishPart(c(lathe([[0.03, 0.0], [0.116, 0.0], [0.128, 0.014], [0.127, 0.040], [0.112, 0.058], [0.085, 0.062], [0, 0.063]])), '#d9d0f2', white, 0.7), 0.494));
      parts.push(at(finishPart(c(put(new THREE.TorusGeometry(0.090, 0.0095, seg(8, 5), ring(36)), 0, 0.061, 0, PI / 2)), cy, '#8ff6ff', 0.9), 0.494));
      const paw: Part[] = [finishPart(put(ball(0.030, 14), 0, -0.014, 0, 0, 0, 0, 1.15, 0.9, 0.35), cy, '#7af0fb', 0.8), ...[[-0.038, 0.016], [-0.014, 0.036], [0.014, 0.036], [0.038, 0.016]].map(([x, y]) => finishPart(put(ball(0.0135, 10), x, y, 0, 0, 0, 0, 1, 1.2, 0.5), cy, '#7af0fb', 0.8))];
      for (const g of paw) parts.push(at(put(g, 0, 0, 0, 0, s * PI / 2, 0), 0.494 + 0.063));
      parts.push(finishPart(tube([arc(0.022, s * 1.30), arc(0.034, s * 1.42), [s * 0.531, y0 + 0.02, z0 + 0.01]], 0.022, 12, 10), dark, '#55507c', 0.6));
    }
    return parts;
  },
};

const cache = new Map<string, THREE.BufferGeometry>();
/** Shared geometry: do not dispose it. lod 1 is the light version for phones. */
export function hatGeometry(id: HatId, lod: 0 | 1 = 0): { geometry: THREE.BufferGeometry } | null {
  if (id === 'none') return null;
  let g = cache.get(id + lod); if (!g) { D = lod ? 0.36 : 1; g = mergeGeometries(HATTERS[id](), false)!; D = 1; g.computeBoundingSphere(); cache.set(id + lod, g); }
  return { geometry: g };
}
let mat: THREE.MeshStandardMaterial | null = null;
export function hatMaterial(_u: CatUniforms): THREE.MeshStandardMaterial {
  if (mat) return mat;
  mat = toy({ vertexColors: true, roughness: 0.8, rim: 0.8 }); const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => { prev.call(mat!, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float gloss; varying float vGloss;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGloss = gloss;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGloss;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.88, 0.16, vGloss);')
      // a painted studio reflection, so that gold and lacquer read without an environment map
      .replace('#include <opaque_fragment>', `{ vec3 rf = reflect(-normalize(vViewPosition), normal); float sky = smoothstep(0.15, 0.75, rf.y) * 0.5 + smoothstep(0.88, 0.97, dot(rf, normalize(vec3(-0.45, 0.6, 0.65)))) * 0.9; outgoingLight += (diffuseColor.rgb * 0.7 + 0.3) * sky * vGloss * vGloss * 0.45; }\n#include <opaque_fragment>`); };
  mat.customProgramCacheKey = () => 'cat-hat'; return mat;
}
