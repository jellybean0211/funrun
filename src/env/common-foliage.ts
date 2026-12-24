/** Organic shapes shared by the worlds: smooth "puffs" (clouds, canopies, bushes) from blended spheres, leaf shells on them, grass and flowers. */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../render/kit';
import { HAZE_GLSL, hazeUniforms, noise, scatter, smooth, type EnvCtx, type Item } from './common';

export type Blob = [x: number, y: number, z: number, r: number];

/**
 * One continuous surface round a cluster of balls (it must be roughly star-shaped seen from its centre), with optional billows. Triangles = 20·(detail+1)².
 * Returns the geometry (indexed, smooth normals) and baked ambient occlusion per vertex.
 */
export function puff(blobs: Blob[], o: { detail?: number; blend?: number; billow?: number; freq?: number; floor?: number; seed?: number; centre?: [number, number, number] } = {}): { geo: THREE.BufferGeometry; ao: Float32Array } {
  const { detail = 11, blend = 0.25, billow = 0, freq = 1, floor, seed = 1 } = o;
  let cx = 0, cy = 0, cz = 0, w = 0; for (const [x, y, z, r] of blobs) { const k = r * r; cx += x * k; cy += y * k; cz += z * k; w += k; } cx /= w; cy /= w; cz /= w;
  if (o.centre) [cx, cy, cz] = o.centre;
  let R = 0; for (const [x, y, z, r] of blobs) R = Math.max(R, Math.hypot(x - cx, y - cy, z - cz) + r);
  const size = blobs.reduce((s, b) => Math.max(s, b[3]), 0), K = blend * size;
  const sd = (x: number, y: number, z: number) => { let s = 0; for (const [a, b, c, r] of blobs) s += Math.exp(-(Math.hypot(x - a, y - b, z - c) - r) / K); return -K * Math.log(s + 1e-30); };
  const ico = new THREE.IcosahedronGeometry(1, detail); ico.deleteAttribute('normal'); ico.deleteAttribute('uv');
  const g = mergeVertices(ico, 1e-4), p = g.attributes.position as THREE.BufferAttribute;
  const cel = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i); let t = R * 1.05;
    for (let k = 0; k < 40; k++) { const s = sd(cx + dx * t, cy + dy * t, cz + dz * t); t -= s * 0.8; if (Math.abs(s) < 0.002 * R || t < 0.05 * R) break; }
    t = Math.max(t, 0.05 * R);
    if (billow) { cel[i] = cells((cx + dx * t) * freq, (cy + dy * t) * freq, (cz + dz * t) * freq, seed); t += billow * size * (cel[i] - 0.35); }
    let y = cy + dy * t; if (floor !== undefined && y < floor) y = floor + (y - floor) * 0.2;
    p.setXYZ(i, cx + dx * t, y, cz + dz * t);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal, ao = new Float32Array(p.count), h = size * 0.55, crease = Math.min(1, billow * 3);
  for (let i = 0; i < p.count; i++) ao[i] = Math.min(1, Math.max(0, sd(p.getX(i) + n.getX(i) * h, p.getY(i) + n.getY(i) * h, p.getZ(i) + n.getZ(i) * h) / h * 0.85 + 0.12)) * (crease ? 1 - crease * (1 - smooth(0.05, 0.75, cel[i])) : 1);
  return { geo: g, ao };
}
/** Rounded cells: 1 at a cell's centre, falling like a dome to the seams. */
function cells(x: number, y: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9;
  const h = (a: number, b: number, c: number, s: number) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + s * 19.19 + seed) * 43758.5453; return v - Math.floor(v); };
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (let c = k - 1; c <= k + 1; c++) { const dx = a + h(a, b, c, 1) - x, dy = b + h(a, b, c, 2) - y, dz = c + h(a, b, c, 3) - z; m = Math.min(m, dx * dx + dy * dy + dz * dz); }
  return Math.sqrt(Math.max(0, 1 - m));
}

/** Vertex colours for a puff: dark → light with height, dimmed by its AO. */
export function shadePuff(q: { geo: THREE.BufferGeometry; ao: Float32Array }, dark: THREE.ColorRepresentation, light: THREE.ColorRepresentation, aoMin = 0.45): THREE.BufferGeometry {
  const p = q.geo.attributes.position, a = new THREE.Color(dark), b = new THREE.Color(light), c = new THREE.Color(), C = new Float32Array(p.count * 3);
  q.geo.computeBoundingBox(); const { min, max } = q.geo.boundingBox!;
  for (let i = 0; i < p.count; i++) { const k = (p.getY(i) - min.y) / (max.y - min.y); c.copy(a).lerp(b, k * k * (3 - 2 * k)).multiplyScalar(aoMin + (1 - aoMin) * q.ao[i]).toArray(C, i * 3); }
  q.geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return q.geo;
}

const LEAF = [[0, 0, 0.8], [0.42, 0.28, 0.95], [-0.42, 0.28, 0.98], [0.4, 0.68, 1.06], [-0.4, 0.68, 1.08], [0, 1, 1.14]], LEAF_TRI = [[0, 1, 2], [1, 3, 2], [2, 3, 4], [3, 5, 4]];
/**
 * Chunky foliage: the puff as a dark core plus `leaves` small folded leaves standing off its surface (real geometry: crisp silhouettes, no alpha test).
 * Lit with the smooth volume normal so that it shades like one soft form. 4 triangles per leaf.
 */
export function foliage(blobs: Blob[], o: { leaves: number; leaf: number; dark: THREE.ColorRepresentation; light: THREE.ColorRepresentation; tip?: THREE.ColorRepresentation; detail?: number; blend?: number; billow?: number; freq?: number; seed?: number; aspect?: number; spread?: number; floor?: number }): THREE.BufferGeometry {
  const { leaves, leaf, seed = 1, aspect = 0.62, spread = 0.55 } = o, r = rng(seed * 977 + 5);
  const q = puff(blobs, { detail: o.detail ?? 5, blend: o.blend ?? 0.12, billow: o.billow ?? 0.12, freq: o.freq ?? 1.2, seed, floor: o.floor });
  const g = shadePuff(q, o.dark, o.light, 0.4), P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index!;
  const n = I.count / 3, cum = new Float32Array(n), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let sum = 0;
  for (let i = 0; i < n; i++) { a.fromBufferAttribute(P, I.getX(i * 3)); b.fromBufferAttribute(P, I.getX(i * 3 + 1)); c.fromBufferAttribute(P, I.getX(i * 3 + 2)); sum += b.sub(a).cross(c.sub(a)).length(); cum[i] = sum; }
  const pos: number[] = [], nor: number[] = [], col: number[] = [], nn = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), o3 = new THREE.Vector3(), cc = new THREE.Color(), tip = o.tip !== undefined ? new THREE.Color(o.tip) : null, v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < I.count; i++) { const k = I.getX(i); pos.push(P.getX(k), P.getY(k), P.getZ(k)); nor.push(N.getX(k), N.getY(k), N.getZ(k)); col.push(C.getX(k) * 0.78, C.getY(k) * 0.78, C.getZ(k) * 0.8); }
  for (let i = 0; i < leaves; i++) {
    const f = ((i + r()) / leaves) * sum; let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < f) lo = m + 1; else hi = m; }
    let u = r(), w = r(); if (u + w > 1) { u = 1 - u; w = 1 - w; } const k = [I.getX(lo * 3), I.getX(lo * 3 + 1), I.getX(lo * 3 + 2)], bw = [1 - u - w, u, w];
    o3.set(0, 0, 0); nn.set(0, 0, 0); cc.setRGB(0, 0, 0);
    for (let j = 0; j < 3; j++) { o3.x += P.getX(k[j]) * bw[j]; o3.y += P.getY(k[j]) * bw[j]; o3.z += P.getZ(k[j]) * bw[j]; nn.x += N.getX(k[j]) * bw[j]; nn.y += N.getY(k[j]) * bw[j]; nn.z += N.getZ(k[j]) * bw[j]; cc.r += C.getX(k[j]) * bw[j]; cc.g += C.getY(k[j]) * bw[j]; cc.b += C.getZ(k[j]) * bw[j]; }
    nn.normalize();
    // the leaf points down and outward like shingles, a random twist breaks the rows
    t.set(r() - 0.5, r() * 0.5 - 0.85, r() - 0.5).addScaledVector(nn, -t.dot(nn)).normalize().addScaledVector(nn, spread * (0.5 + r())).normalize();
    s.crossVectors(t, nn).normalize(); const L = leaf * (0.75 + r() * 0.55), W = L * aspect;
    cc.multiplyScalar(0.92 + r() * 0.18); if (tip) cc.lerp(tip, 0.32 * r() * r());
    const lift = L * 0.12; o3.addScaledVector(nn, lift).addScaledVector(t, -L * 0.3);
    // a rounded leaf: root, two shoulders, two upper corners, tip; slightly cupped
    const V = LEAF.map(([x, y, , ]) => o3.clone().addScaledVector(t, L * y).addScaledVector(s, W * x).addScaledVector(nn, -L * (0.10 * y * y + 0.5 * x * x)));
    const flip = v.copy(V[5]).sub(V[0]).cross(a.copy(V[2]).sub(V[0])).dot(nn) > 0;
    a.copy(nn).lerp(up, 0.12).addScaledVector(s, (r() - 0.5) * 0.35).normalize();
    for (const [i0, i1, i2] of LEAF_TRI) for (const j of flip ? [i0, i1, i2] : [i0, i2, i1]) { const q3 = V[j], sh = LEAF[j][2]; pos.push(q3.x, q3.y, q3.z); nor.push(a.x, a.y, a.z); col.push(cc.r * sh, cc.g * sh, cc.b * sh); }
  }
  g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

/** A tuft of curved blades facing the camera (+z), roots at y 0. ≈ 3 triangles per blade. Use with envMat({ sway }). */
export function grassTuft(o: { blades: number; h: number; w?: number; r?: number; root: THREE.ColorRepresentation; tip: THREE.ColorRepresentation; seed?: number; lean?: number }): THREE.BufferGeometry {
  const r = rng((o.seed ?? 1) * 131 + 7), pos: number[] = [], nor: number[] = [], col: number[] = [], a = new THREE.Color(o.root), b = new THREE.Color(o.tip), c = new THREE.Color(), n = new THREE.Vector3();
  const { w = 0.09, r: R = 0.3, lean = 0.45 } = o;
  for (let i = 0; i < o.blades; i++) {
    const an = r() * 6.283, d = Math.sqrt(r()) * R, x = Math.cos(an) * d, z = Math.sin(an) * d * 0.6, h = o.h * (0.6 + 0.55 * r()) * (1 - 0.35 * d / R), yaw = (r() - 0.5) * 1.5, dx = Math.cos(yaw), dz = -Math.sin(yaw), k = (x / R) * lean * h + (r() - 0.5) * lean * h, kz = r() * 0.25 * h, W = w * (0.8 + 0.5 * r()), v = 0.88 + 0.24 * r();
    const P = [0, 0.55, 1].map(t => [x + k * t * t, h * t * (1 - 0.12 * t * Math.abs(k) / h), z + kz * t * t, W * (t === 0 ? 0.75 : t < 1 ? 1 : 0)]);
    const V = [[P[0], -1, 0], [P[0], 1, 0], [P[1], -1, 0.55], [P[1], 1, 0.55], [P[2], 0, 1]] as [number[], number, number][];
    n.set(dz * 0.4 + k * 0.4, 1.0, 0.55 * Math.max(0.3, dx)).normalize();
    for (const j of [0, 1, 3, 0, 3, 2, 2, 3, 4]) { const [q, s, t] = V[j]; pos.push(q[0] + dx * q[3] * s * 0.5, q[1], q[2] + dz * q[3] * s * 0.5); nor.push(n.x, n.y, n.z); c.copy(a).lerp(b, Math.pow(t, 0.8)).multiplyScalar(v).toArray(col, col.length); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// ───────────────────────── Clouds ─────────────────────────
/** Cumulus shapes ≈ 10 units wide, flat-bottomed, origin at the base. variant 0..2. */
export function cumulus(variant: number, detail = 13): THREE.BufferGeometry {
  const V: Blob[][] = [
    [[0, 1.5, 0, 2.3], [-2.5, 0.8, 0.2, 1.7], [2.6, 0.9, -0.1, 1.8], [0.9, 2.7, -0.2, 1.7], [-1.2, 2.3, 0.3, 1.5], [-4.1, 0.4, 0, 1.1], [4.2, 0.4, 0.1, 1.15], [1.4, 0.8, 1.2, 1.5], [-1.0, 0.6, 1.3, 1.4]],
    [[-0.8, 1.7, 0, 2.2], [-1.6, 3.2, -0.1, 1.6], [0.8, 2.6, 0.1, 1.7], [2.2, 1.0, 0, 1.7], [-3.2, 0.8, 0.1, 1.5], [3.9, 0.4, 0, 1.0], [0.3, 0.6, 1.4, 1.4], [-0.6, 4.3, 0, 1.1]],
    [[0, 0.8, 0, 1.5], [-2.0, 0.6, 0, 1.2], [2.0, 0.7, 0.1, 1.3], [0.8, 1.5, 0, 1.2], [-3.6, 0.3, 0, 0.8], [3.7, 0.3, 0, 0.8], [-0.9, 1.2, 0.3, 1.0]],
  ];
  const { geo, ao } = puff(V[variant % 3], { detail, blend: 0.1, billow: 0.26, freq: 0.8, floor: 0, seed: variant * 7 + 2, centre: [0, 0.7, 0] });
  geo.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  return geo;
}
/** Puffy lit clouds, one draw call per shape. They drift slowly with the wind. Origin of an item = its flat base; scale 1 ≈ 10 units wide. */
export function clouds(ctx: EnvCtx, items: (Item & { variant?: number })[], o: { lit: THREE.ColorRepresentation; shade: THREE.ColorRepresentation; under?: THREE.ColorRepresentation; sunDir: THREE.Vector3; rimColor?: THREE.ColorRepresentation; rimPower?: number; haze?: number; drift?: number; detail?: number }): THREE.ShaderMaterial {
  const col = (c: THREE.ColorRepresentation) => ({ value: new THREE.Color(c) });
  const m = new THREE.ShaderMaterial({
    uniforms: { ...hazeUniforms(ctx), cL: col(o.lit), cS: col(o.shade), cU: col(o.under ?? o.shade), cR: col(o.rimColor ?? o.lit), sD: { value: o.sunDir.clone().normalize() }, P: { value: new THREE.Vector3(o.haze ?? 0.5, o.drift ?? 0.25, o.rimPower ?? 0.25) } },
    vertexShader: /* glsl */`attribute float ao; varying vec3 vN, vWP; varying float vA, vY, vWD; uniform float uTime; uniform vec3 P;
      void main(){ vec4 wp = vec4(position, 1.0); vec3 n = normal;
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp; n = mat3(instanceMatrix) * (n / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
      #endif
      wp = modelMatrix * wp; wp.x += uTime * P.y; vN = normalize(n); vA = ao; vY = position.y; vWP = wp.xyz; vec4 mv = viewMatrix * wp; vWD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec3 vN, vWP; varying float vA, vY, vWD; uniform vec3 cL, cS, cU, cR, sD, P;\n${HAZE_GLSL}
      void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vWP);
        float d = smoothstep(-0.45, 0.85, dot(n, sD)) * (0.2 + 0.8 * vA);
        vec3 c = mix(cS, cL, d); c = mix(cU, c, smoothstep(-0.7, 1.3, vY + n.y * 0.8));
        float f = pow(1.0 - max(0.0, dot(n, v)), 2.5); c += cR * f * P.z * (0.4 + 0.6 * d);
        c = aerial(c, vWP, vWD * P.x); gl_FragColor = vec4(c, 0.55);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const V = ctx.low ? 2 : 3; // phones: two shapes
  for (let v = 0; v < V; v++) { const it = items.filter((c, i) => (c.variant ?? i) % 3 % V === v); if (it.length) scatter(ctx, cumulus(v, o.detail ?? (ctx.low ? 5 : ctx.high ? 9 : 8)), m, it, { pad: 8 * Math.max(...it.map(c => typeof c.s === 'number' ? c.s : Math.max(...(c.s ?? [1])))) + 30, name: 'clouds' }); }
  return m;
}

/** 0..1 hash of a position, for tints. */
export const vary = (x: number, z: number) => noise(x * 7.31, z * 5.17);
