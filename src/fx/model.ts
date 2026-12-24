/** Modelling helpers for the item props: smooth lofts, melted blobs, per-vertex material (roughness, metal, glow, fabric grain). */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { rim, toyPatch } from '../render/kit';

export type V3 = [number, number, number];
export type ColorFn = (x: number, y: number, z: number, nx: number, ny: number, nz: number, out: THREE.Color) => void;
export const TAU = Math.PI * 2;
export const sat = (v: number) => Math.min(1, Math.max(0, v));
export const ss = (a: number, b: number, v: number) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Smooth closed-section surface: f(v 0..1, th 0..2π) → point. Welded seam, smooth normals. */
export function loft(nv: number, nu: number, f: (v: number, th: number) => V3): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nv; i++) for (let j = 0; j < nu; j++) pos.push(...f(i / nv, (j / nu) * TAU));
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * nu + j, b = i * nu + ((j + 1) % nu), c = a + nu, d = b + nu; idx.push(a, b, c, b, d, c); }
  // closed surfaces: a negative volume means that the parametrisation is inside out
  let vol = 0; for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3; vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) + pos[a + 1] * (pos[b + 2] * pos[c] - pos[b] * pos[c + 2]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]); }
  if (vol < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // poles: every vertex of a collapsed ring takes the ring's average normal
  const n = g.attributes.normal, p = g.attributes.position;
  for (const i of [0, nv]) { const s = i * nu; let r = 0; for (let j = 1; j < nu; j++) r = Math.max(r, Math.hypot(p.getX(s + j) - p.getX(s), p.getY(s + j) - p.getY(s), p.getZ(s + j) - p.getZ(s))); if (r < 0.01) { const v = new THREE.Vector3(), t = new THREE.Vector3(), o = i ? s - nu : s + nu; for (let j = 0; j < nu; j++) v.add(t.fromBufferAttribute(n, o + j)); v.normalize(); for (let j = 0; j < nu; j++) n.setXYZ(s + j, v.x, v.y, v.z); } }
  return g;
}
export const ball = (r: number, d = 20, s: V3 = [1, 1, 1]) => loft(Math.round(d * 0.7), d, (v, t) => { const a = v * Math.PI; return [Math.sin(a) * Math.cos(t) * r * s[0], -Math.cos(a) * r * s[1], -Math.sin(a) * Math.sin(t) * r * s[2]]; });
/** Tube along points with a radius per end. */
export function tube(pts: V3[], r: number | ((t: number) => number), seg = 24, rad = 8, closed = false): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), fr = c.computeFrenetFrames(seg, closed), rr = typeof r === 'number' ? () => r : r, p = new THREE.Vector3();
  const P = [...Array(seg + 1)].map((_, i) => c.getPointAt(i / seg));
  return loft(seg + (closed ? 0 : 2), rad, (v, th) => {
    let i = Math.round(v * (seg + (closed ? 0 : 2))), k = 1; if (!closed) { if (i === 0) { k = 0.001; } else if (i === seg + 2) { k = 0.001; i = seg; } else i -= 1; if (k !== 1) i = Math.min(i, seg); }
    const q = rr(i / seg) * k, N = fr.normals[i], B = fr.binormals[i], cs = Math.cos(-th), sn = Math.sin(-th); p.copy(P[i]).addScaledVector(N, cs * q).addScaledVector(B, sn * q); return [p.x, p.y, p.z];
  });
}
/** Puffy star with n rounded points, flat toward ±z. */
export const puffyStar = (n: number, ro: number, ri: number, h: number, nu = 40, nv = 12, sharp = 1.6) => loft(nv, nu, (v, t) => {
  const a = v * Math.PI, k = Math.pow(0.5 + 0.5 * Math.cos(n * t), sharp), R = ri + (ro - ri) * k, r = Math.pow(Math.sin(a), 0.8); return [Math.cos(t + Math.PI / 2) * R * r, Math.sin(t + Math.PI / 2) * R * r, -Math.cos(a) * h * (1 - 0.35 * k * r)];
});
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** A melted solid: a sphere grid shrink-wrapped on a distance field, seen from `c`. Normals from the gradient. */
export function blob(sdf: (x: number, y: number, z: number) => number, c: V3, R: number, nv = 36, nu = 52): THREE.BufferGeometry {
  const g = loft(nv, nu, (v, t) => { const a = v * Math.PI, dx = Math.sin(a) * Math.cos(t), dy = -Math.cos(a), dz = -Math.sin(a) * Math.sin(t); let q = R; for (let i = 0; i < 40; i++) { const d = sdf(c[0] + dx * q, c[1] + dy * q, c[2] + dz * q); if (d < 5e-4) break; q -= d * 0.85; if (q < 0.01) break; } return [c[0] + dx * q, c[1] + dy * q, c[2] + dz * q]; });
  const p = g.attributes.position, n = g.attributes.normal, e = 0.004;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = sdf(x + e, y, z) - sdf(x - e, y, z), b = sdf(x, y + e, z) - sdf(x, y - e, z), d = sdf(x, y, z + e) - sdf(x, y, z - e), l = Math.hypot(a, b, d) || 1; n.setXYZ(i, a / l, b / l, d / l); }
  return g;
}
export const extrude = (s: THREE.Shape, depth: number, bevel: number, seg = 3) => { const g = toCreasedNormals(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: seg, curveSegments: 10 }), 0.9); g.translate(0, 0, -depth / 2); return g; };

export interface PartMat { rough?: number; metal?: number; glow?: number; grain?: number }
/** Colours a part and stores its material in the vertices. */
export function part(g: THREE.BufferGeometry, color: string | ColorFn, m: PartMat = {}): THREE.BufferGeometry {
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), t = new Float32Array(p.count * 4), c = new THREE.Color(), fixed = typeof color === 'string' ? new THREE.Color(color) : null;
  for (let i = 0; i < p.count; i++) { if (fixed) c.copy(fixed); else (color as ColorFn)(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), c); c.toArray(a, i * 3); t.set([m.rough ?? 0.55, m.metal ?? 0, m.glow ?? 0, m.grain ?? 0], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(t, 4)); return g;
}
export function join(parts: THREE.BufferGeometry[], uv = false): THREE.BufferGeometry {
  const keep = ['position', 'normal', 'color', 'aMat', ...(uv ? ['uv'] : [])];
  const gs = parts.map(g => { for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k); if (uv && !g.userData.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(0.998), 2)); g.morphAttributes = {}; return g.index ? g : mergeVertices(g); });
  return mergeGeometries(gs, false)!;
}
/** Vertical gradient helper. */
export const grad = (lo: string, hi: string, y0: number, y1: number): ColorFn => { const a = new THREE.Color(lo), b = new THREE.Color(hi); return (_x, y, _z, _a, _b, _c, o) => o.copy(a).lerp(b, ss(y0, y1, y)); };

/**
 * One material for every prop: toy() surface with roughness, metalness, glow and fabric grain per vertex,
 * plus a small painted studio reflection so that gold and glaze gleam even without an environment map.
 */
export function propMaterial(map?: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, map: map ?? null });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; varying vec4 vMat; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat; vObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMat; varying vec3 vObj;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vMat.w > 0.0) { vec3 q = vObj * 78.0; float wv = sin(q.x + q.z * 0.6) * sin(q.y) ; float ln = sin((q.x + q.y) * 0.31) * sin((q.y - q.z) * 0.23); diffuseColor.rgb *= 1.0 + vMat.w * (wv * 0.16 + ln * 0.05); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vMat.z;')
      .replace('#include <opaque_fragment>', `{
        vec3 V = normalize(vViewPosition), R = reflect(-V, normal); float gl = (1.0 - vMat.x) * (1.0 - vMat.x);
        float sky = smoothstep(-0.05, 0.75, R.y), ground = smoothstep(0.0, -0.8, R.y), box1 = smoothstep(0.86, 0.93, dot(R, normalize(vec3(-0.45, 0.62, 0.64)))), box2 = smoothstep(0.93, 0.96, dot(R, normalize(vec3(0.6, 0.25, 0.75))));
        vec3 refl = vec3(0.75, 0.86, 1.0) * sky * 0.75 + vec3(0.55, 0.4, 0.3) * ground * 0.5 + vec3(1.0, 0.97, 0.9) * (box1 * 2.1 + box2 * 0.7);
        float fr = 0.05 + 0.95 * pow(1.0 - saturate(dot(V, normal)), 5.0); vec3 tint = mix(vec3(fr + box1 * 0.18), diffuseColor.rgb, vMat.y);
        outgoingLight += refl * tint * gl; }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fxprop' + (map ? 'm' : '');
  toyPatch(m); return m;
}

/** Soap film: fresnel rim, slow interference colours, window glints. Used by the shield (instanced) and by the bubble item. */
export function bubbleMaterial(instanced: boolean, time: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    defines: instanced ? { INST: '' } : {}, uniforms: { uT: time, uRim: rim.color },
    vertexShader: `uniform float uT; varying vec3 vN, vV, vO; varying float vK;
    #ifdef INST
      attribute vec4 aS; // phase, wobble, opacity, –
    #else
      const vec4 aS = vec4(0.0, 0.035, 1.0, 0.0);
    #endif
      void main(){ vec3 p = position, n = normal; float t = uT * 5.0 + aS.x;
        float w = sin(p.y * 3.2 + t) * 0.6 + sin(p.x * 3.9 - t * 1.3) * 0.5 + sin(p.z * 3.1 + t * 0.8) * 0.4; vO = p; vK = aS.z;
        p += n * w * aS.y; n = normalize(n + aS.y * 1.8 * vec3(cos(p.x * 3.9 - t * 1.3), cos(p.y * 3.2 + t), cos(p.z * 3.1 + t * 0.8)));
      #ifdef INST
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0); vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * n);
      #else
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * n);
      #endif
        vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT; uniform vec3 uRim; varying vec3 vN, vV, vO; varying float vK;
      void main(){ vec3 N = normalize(vN), V = normalize(vV); float c = clamp(dot(N, V), 0.0, 1.0), f = pow(1.0 - c, 2.4);
        float sw = sin(vO.y * 3.0 + sin(vO.x * 2.6 + uT * 0.9) * 1.4 + uT * 0.7) * 0.5 + sin(vO.x * 4.0 - uT * 0.5 + vO.z * 3.0) * 0.3; float th = (1.0 - c) * 2.2 + sw * 0.55;
        vec3 film = 0.5 + 0.5 * cos(6.2832 * (th * vec3(1.0, 1.12, 1.28) + vec3(0.0, 0.33, 0.62)));
        vec3 col = mix(vec3(0.5, 0.85, 1.0), film, 0.78) * (0.55 + f * 0.95); col = mix(vec3(dot(col, vec3(0.333))), col, 1.45); float a = 0.13 + f * 0.8;
        float rimL = smoothstep(0.16, 0.05, c); col += vec3(1.0) * rimL * 0.7; a += rimL * 0.35;
        vec3 R = reflect(-V, N); float g1 = smoothstep(0.9, 0.935, dot(R, normalize(vec3(-0.62, 0.62, 0.48)))), g2 = smoothstep(0.965, 0.98, dot(R, normalize(vec3(0.62, -0.55, 0.5)))), cut = smoothstep(0.012, 0.03, abs(R.x + 0.60)) * smoothstep(0.012, 0.03, abs(R.y - 0.60));
        g1 *= mix(1.0, cut, 0.8); col += vec3(1.5) * g1 + vec3(0.9, 0.95, 1.2) * g2 * 0.8; a = clamp(a + g1 * 0.8 + g2 * 0.4, 0.0, 1.0) * vK;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.75); }`,
  });
}
