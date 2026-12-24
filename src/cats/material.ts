/** Shaders of the cats. Coats, mouth and eyes are drawn analytically in rest-pose space, so they stay crisp at any zoom. */
import * as THREE from 'three';
import { toyPatch, rng } from '../render/kit';
import { ARM_OUT, EYE, NOSE_Y } from './rig';
import type { Coat } from './coats';

export interface CatUniforms { [k: string]: { value: any } }

let fur: THREE.DataTexture | null = null;
/** Tiling noise: r = soft clouds, g = fine fur grain, b = medium cells. Mip-mapped, so distant fur turns into plain tone instead of shimmer. */
function furTexture(): THREE.DataTexture {
  if (fur) return fur;
  const N = 128, d = new Uint8Array(N * N * 4), r = rng(77);
  const layer = (n: number) => { const g = Float32Array.from({ length: n * n }, () => r()); return (x: number, y: number) => { const X = x / N * n, Y = y / N * n, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), G = (a: number, b: number) => g[(a % n) + n * (b % n)]; return (G(i, j) * (1 - s) + G(i + 1, j) * s) * (1 - t) + (G(i, j + 1) * (1 - s) + G(i + 1, j + 1) * s) * t; }; };
  const a = layer(4), b = layer(8), c = layer(16), e = layer(64), f = layer(32);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = 255 * (a(x, y) * 0.5 + b(x, y) * 0.32 + c(x, y) * 0.18); d[o + 1] = 255 * (e(x, y) * 0.65 + f(x, y) * 0.35); d[o + 2] = 255 * (c(x, y) * 0.5 + f(x, y) * 0.5); d[o + 3] = 255; }
  fur = new THREE.DataTexture(d, N, N); fur.wrapS = fur.wrapT = THREE.RepeatWrapping; fur.magFilter = THREE.LinearFilter; fur.minFilter = THREE.LinearMipmapLinearFilter; fur.generateMipmaps = true; fur.anisotropy = 4; fur.needsUpdate = true;
  return fur;
}

export function createUniforms(): CatUniforms {
  const c = () => ({ value: new THREE.Color() });
  return {
    uFur: { value: furTexture() }, uBase: c(), uMark: c(), uThird: c(), uLight: c(), uEar: c(), uPad: c(), uNose: c(), uSheen: c(), uIrisT: c(), uIrisL: c(), uLiner: c(), uWhisk: c(), uLidC: c(),
    uBlush: { value: 0.5 }, uTime: { value: 0 }, uStar: { value: 0 }, uFlash: { value: 0 },
    uMouth: { value: new THREE.Vector4(0, 0.6, 0, 0) },   // open, smile, tongue, width
    uLid: { value: new THREE.Vector4(0, 0, 0, 0) },       // left upper, right upper, lower (happy), tilt
    uGaze: { value: new THREE.Vector4(0, 0, 1, 0) },      // x, y, pupil size, dizzy
    uSway: { value: new THREE.Vector2() },                // whisker follow-through
  };
}
export function applyCoat(u: CatUniforms, c: Coat): void {
  const s: [string, string][] = [['uBase', c.base], ['uMark', c.mark], ['uThird', c.third], ['uLight', c.light], ['uEar', c.ear], ['uPad', c.pad], ['uNose', c.nose], ['uSheen', c.sheen], ['uIrisT', c.irisTop], ['uIrisL', c.irisLow], ['uLiner', c.liner], ['uWhisk', c.whisker], ['uLidC', c.lid]];
  for (const [k, v] of s) u[k].value.set(v);
  u.uBlush.value = c.blush;
}

const f = (x: number) => x.toFixed(4);
const COMMON = /* glsl */`
uniform sampler2D uFur; uniform vec3 uBase, uMark, uThird, uLight, uEar, uPad, uNose, uSheen, uIrisT, uIrisL, uLiner, uWhisk, uLidC;
uniform float uBlush, uTime, uStar, uFlash; uniform vec4 uMouth, uLid, uGaze;
vec3 rainbow(float t){ return 0.55 + 0.45 * cos(6.2832 * (t + vec3(0.0, 0.33, 0.67))); }
`;
const STAR = /* glsl */`
  { float nv = saturate(dot(normalize(vViewPosition), normal)), fr = pow(1.0 - nv, 2.0);
    vec3 rb = rainbow(vRest.y * 0.9 + vRest.z * 0.5 + vRest.x * 0.35 - uTime * 1.5);
    outgoingLight = mix(outgoingLight, outgoingLight * 0.45 + rb * (0.32 + 0.55 * fr) + vec3(1.0, 0.95, 0.8) * pow(0.5 + 0.5 * sin((vRest.x * 0.7 + vRest.y + vRest.z) * 7.0 - uTime * 9.0), 24.0) * 0.5, uStar * 0.8);
    outgoingLight = mix(outgoingLight, vec3(1.0, 0.98, 0.95) * (0.75 + 0.5 * fr), uFlash); }
`;

const BODY = /* glsl */`
varying vec3 vRest, vRestN; varying vec4 vZone, vPaw;
vec3 tri(vec3 p, vec3 w){ return texture2D(uFur, p.zy).rgb * w.x + texture2D(uFur, p.xz).rgb * w.y + texture2D(uFur, p.xy).rgb * w.z; }
float edge(float d, float soft){ float w = max(fwidth(d), soft); return clamp(d / w + 0.5, 0.0, 1.0); }           // d > 0 is inside
float ball(vec3 p, vec3 c, vec3 r){ return 1.0 - length((p - c) / r); }
// tapered stroke from a (half width w) to b (0)
float stroke(vec2 p, vec2 a, vec2 b, float w){ vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return w * sqrt(max(0.0, 1.0 - t * t)) * smoothstep(-0.25, 0.25, t) - length(p - a - d * t); }
`;

/** Per coat: sets col (linear rgb). p = rest position, wob = noise in −0.5..0.5, limb / tail coordinates. */
const TABBY = /* glsl */`
  float st = -1.0;
  if (tail > 0.02) { st = sin(tail * 34.0 + wob * 1.2) - 0.15; st = max(st, (tail - 0.9) * 12.0); }
  else if (limb > 0.3) { st = sin((limb - 0.42) * 24.0 + wob * 1.5) - 0.45 - 6.0 * max(0.0, limb - 0.74) - 0.9 * smoothstep(-0.02, 0.1, p.z * step(p.y, 0.3)); }
  else if (p.y < 0.8 && limb < 0.3) { // flanks: bands that run out to points toward the belly
    float side = atan(abs(p.x), -(p.z + 0.02)) / PI; // 0 = spine, 1 = belly
    st = sin(p.y * 46.0 + side * 3.2 + wob * 2.0) - mix(-0.35, 1.25, smoothstep(0.05, 0.62, side));
    st = max(st, (0.028 - abs(p.x + wob * 0.03)) * 24.0 * step(p.z, -0.05));
  } else {
    vec2 q = vec2(abs(p.x), p.y);
    float m = -1.0;
    if (p.z > -0.05) { // the M on the forehead and two cheek stripes
      m = stroke(q, vec2(0.0, 1.46), vec2(0.0, 1.20), 0.030);
      m = max(m, stroke(q, vec2(0.088, 1.45), vec2(0.078, 1.225), 0.030));
      m = max(m, stroke(q, vec2(0.185, 1.42), vec2(0.158, 1.255), 0.028));
      m = max(m, stroke(vec2(abs(p.x) - p.z * 0.35, p.y), vec2(0.50, 1.065), vec2(0.295, 1.045), 0.026));
      m = max(m, stroke(vec2(abs(p.x) - p.z * 0.35, p.y), vec2(0.50, 0.965), vec2(0.30, 0.955), 0.026));
    }
    float bk = -1.0;
    if (p.z < 0.12) { float a = abs(p.x); // over the crown and down the back of the head
      bk = max(max(0.032 - a, 0.030 - abs(a - 0.098)), 0.028 - abs(a - 0.198)) - 0.03 * smoothstep(1.05, 0.88, p.y);
      bk = min(bk, (0.12 - p.z) * 0.5);
      bk = min(bk, p.y - 0.9); }
    st = max(m, bk) * 40.0 + wob * 0.5;
    st = p.y > 1.38 && abs(p.x) > 0.2 + (p.y - 1.38) * 0.2 ? max(-1.0, (p.y - 1.60) * 9.0 + wob) : st;
  }
  col = mix(col, uMark, edge(st, 0.22) * TABBYK);
`;
const COATS_GLSL = [
  /* 0 cream patches */ `
  { float e = ball(p, vec3(-0.34, 1.52, -0.04), vec3(0.30, 0.34, 0.36)); e = max(e, ball(p, vec3(0.38, 1.60, -0.04), vec3(0.20, 0.24, 0.3)));
    e = max(e, ball(p, vec3(0.20, 0.50, -0.26), vec3(0.24, 0.2, 0.24))); if (tail > 0.02) e = max(e, (tail - 0.52) * 3.0);
    col = mix(col, uMark, edge(e + wob * 0.16, 0.07) * 0.92); }`,
  /* 1 tabby */ `
  #define TABBYK 0.95
  ${TABBY}
  { float l = ball(p, vec3(0.0, 0.915, 0.36), vec3(0.185, 0.115, 0.2)); l = max(l, ball(p, vec3(0.0, 0.46, 0.28), vec3(0.19, 0.27, 0.25)) - 3.0 * step(0.4, limb)); l = max(l, (limb - 0.80) * 3.0);
    l = max(l, 0.6 * ball(vec3(abs(p.x), p.yz), vec3(0.2, 0.86, 0.26), vec3(0.2, 0.1, 0.2)));
    col = mix(col, uLight, edge(l + wob * 0.13, 0.12)); }`,
  /* 2 calico */ `
  { float o = ball(p, vec3(-0.33, 1.36, 0.08), vec3(0.34, 0.36, 0.44)); o = max(o, ball(p, vec3(0.24, 0.40, -0.1), vec3(0.20, 0.24, 0.24))); o = max(o, ball(p, vec3(-0.32, 0.46, 0.05), vec3(0.10, 0.09, 0.2)));
    float k = ball(p, vec3(0.36, 1.44, -0.02), vec3(0.30, 0.36, 0.40)); k = max(k, ball(p, vec3(-0.20, 0.56, -0.2), vec3(0.22, 0.2, 0.24))); k = max(k, ball(p, vec3(0.16, 0.03, 0.12), vec3(0.16, 0.11, 0.2)));
    if (tail > 0.02) { o = max(o, 0.5 - abs(tail - 0.36) * 4.0); k = max(k, (tail - 0.62) * 3.0); }
    col = mix(col, uMark, edge(o + wob * 0.24, 0.055)); col = mix(col, uThird, edge(k + wob * 0.24, 0.055)); }`,
  /* 3 midnight, crescent on the chest */ `
  col = mix(col, uThird, smoothstep(0.1, 0.9, limb) * 0.6 + smoothstep(0.3, 0.9, tail) * 0.5);
  col = mix(col, uLight, 0.55 * smoothstep(-0.1, 0.5, ball(p, vec3(0.0, 0.92, 0.37), vec3(0.17, 0.11, 0.2))));
  if (p.y < 0.72 && p.z > 0.0 && limb < 0.5) { vec2 q = p.xy - vec2(0.0, 0.60); float mo = min(0.062 - length(q), length(q - vec2(0.03, 0.022)) - 0.052); col = mix(col, uMark, edge(mo + wob * 0.004, 0.004)); moon = edge(mo, 0.004); }`,
  /* 4 ginger longhair */ `
  #define TABBYK 0.62
  ${TABBY}
  { float l = ball(p, vec3(0.0, 0.915, 0.36), vec3(0.19, 0.12, 0.2)); l = max(l, ball(p, vec3(0.0, 0.52, 0.28), vec3(0.24, 0.34, 0.27)) - 3.0 * step(0.4, limb)); l = max(l, (limb - 0.80) * 3.0);
    l = max(l, ball(vec3(abs(p.x), p.yz), vec3(0.40, 0.80, 0.0), vec3(0.24, 0.13, 0.3)) * 0.9);
    col = mix(col, mix(uThird, uLight, smoothstep(0.0, 0.3, l)), edge(l + wob * 0.2, 0.22)); if (tail > 0.02) col = mix(col, uLight, edge(tail - 0.80 + wob * 0.12, 0.10)); }`,
  /* 5 tuxedo */ `
  { float l = ball(p, vec3(0.0, 0.905, 0.36), vec3(0.205, 0.13, 0.22)); l = max(l, (0.052 - abs(p.x) - 0.17 * (p.y - 1.06)) * 9.0 - 3.0 * (1.0 - step(0.05, p.z) * step(0.9, p.y)));
    l = max(l, ball(p, vec3(0.0, 0.54, 0.25), vec3(0.185, 0.35, 0.26)) - 3.0 * step(0.45, limb)); l = max(l, (limb - (p.y > 0.3 ? 0.80 : 0.66)) * 4.0); if (tail > 0.02) l = max(l, (tail - 0.86) * 5.0);
    col = mix(col, uLight, edge(l + wob * 0.09, 0.05)); }`,
  /* 6 siamese points */ `
  { float d = smoothstep(-0.25, 0.62, ball(p, vec3(0.0, 0.985, 0.38), vec3(0.33, 0.29, 0.36)) + wob * 0.18); float e = smoothstep(1.40, 1.56, p.y + 0.35 * max(0.0, abs(p.x) - 0.24) + wob * 0.05) * step(0.17, abs(p.x));
    d = max(d, e); d = max(d, smoothstep(0.45, 0.86, limb + wob * 0.12)); d = max(d, smoothstep(0.12, 0.55, tail + wob * 0.12));
    col = mix(col, uThird, smoothstep(0.0, 0.55, d)); col = mix(col, uMark, smoothstep(0.35, 1.0, d)); col = mix(col, uLight, 0.6 * smoothstep(0.0, 0.5, ball(p, vec3(0.0, 0.5, 0.25), vec3(0.2, 0.3, 0.2)))); }`,
];

const FACEDRAW = /* glsl */`
  if (p.z > 0.12 && p.y > 0.74 && p.y < 1.4) {
    float ax = abs(p.x), sx = sign(p.x);
    // blush
    vec2 bq = (vec2(ax, p.y) - vec2(0.338, 0.885)) / vec2(0.092, 0.055); col = mix(col, vec3(1.0, 0.33, 0.36), uBlush * 0.62 * exp(-dot(bq, bq) * 1.1));
    // eyeliner: a dark rim, heavier above, with a small wing
    vec2 eq = vec2(ax - ${f(EYE.x)}, p.y - ${f(EYE.y)}); float ct = cos(${f(EYE.tilt)}), sn = sin(${f(EYE.tilt)}); eq = vec2(eq.x * ct + eq.y * sn, -eq.x * sn + eq.y * ct);
    vec2 en = vec2(eq.x / ${f(EYE.rx)}, eq.y / (${f(EYE.ry)} * (1.0 - 0.06 * eq.y / ${f(EYE.ry)}))); float el = length(en), up = en.y / max(el, 0.001);
    float ln = (1.045 + 0.10 * smoothstep(-0.3, 0.8, up) - el) * 0.11; ln = max(ln, stroke(eq, vec2(0.098, 0.075), vec2(0.146, 0.118), 0.018));
    col = mix(col, mix(uLight, col, 0.55), LINERLIGHT * smoothstep(1.55, 1.15, el));
    col = mix(col, uLiner, edge(ln, 0.006));
    // mouth: a "w" under the nose; opens downward with the jaw
    float y0 = ${f(NOSE_Y - 0.050)}, wd = 0.039 + 0.006 * uMouth.w, sm = uMouth.y, op = uMouth.x;
    float arc = y0 - 0.026 * sm * sqrt(max(0.0, 1.0 - pow((ax - wd) / wd, 2.0))) ;
    float lw = max(0.0062, fwidth(p.y) * 0.75);
    vec2 aq = vec2(ax - wd, p.y - y0); aq.y /= mix(0.35, 0.72, sm); float ra = abs(length(aq) - wd * 0.98) * mix(0.6, 0.85, sm); float line = lw - (aq.y < 0.0 ? ra : length(vec2(abs(aq.x) - wd * 0.98, aq.y)));
    line = max(line, lw * 0.9 - max(ax, max(y0 - 0.002 - p.y, p.y - ${f(NOSE_Y - 0.02)})));
    if (op > 0.01) {
      float hw = wd * (1.55 + 0.25 * uMouth.w), t = clamp(ax / hw, 0.0, 1.0), lo = arc - 0.002 - 0.125 * op * sqrt(max(0.0, 1.0 - pow(t, 2.4))), l0 = y0 - 0.014 * sm - 0.125 * op;
      float in1 = min(min(arc - p.y, p.y - lo), (hw - ax) * 0.8);
      vec3 mc = mix(vec3(0.30, 0.03, 0.06), vec3(0.09, 0.005, 0.02), smoothstep(l0, arc, p.y));
      float tg = 0.052 - length((vec2(p.x, p.y) - vec2(0.0, l0 + 0.012)) * vec2(1.0, 1.15)); mc = mix(mc, vec3(0.95, 0.25, 0.30) * (0.75 + 0.25 * smoothstep(0.0, 0.02, abs(p.x))), edge(tg, 0.004));
      float fang = 0.016 - (arc - p.y) * 0.75 - abs(ax - 0.048) * 1.5; mc = mix(mc, vec3(0.98, 0.96, 0.92), edge(fang, 0.003) * smoothstep(0.15, 0.4, op));
      float o2 = edge(in1, 0.003); col = mix(col, uLiner, edge(in1 + 0.007, 0.004)); col = mix(col, mc, o2); mouthIn = o2;
    }
    col = mix(col, uLiner, edge(line, 0.003) * 0.92);
  }
`;

export function bodyMaterial(u: CatUniforms, coat: Coat, hi: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0 });
  toyPatch(m, 0.9);
  const prev = m.onBeforeCompile, pat = coat.pattern, dark = pat === 3 ? 1 : pat === 5 ? 0.55 : pat === 6 ? 0.6 : 0.25;
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aZone, aPaw; varying vec3 vRest, vRestN; varying vec4 vZone, vPaw;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vRestN = normal; vZone = aZone; vPaw = aPaw;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#define LINERLIGHT ' + f(dark) + '\n' + COMMON + BODY)
      .replace('#include <color_fragment>', /* glsl */`
  vec3 p = vRest, tw = pow(abs(normalize(vRestN)), vec3(3.0)); tw /= tw.x + tw.y + tw.z;
  if (p.y > 0.3 && vZone.y > 0.02) { float s = sign(p.x), a = ${f(ARM_OUT)} * smoothstep(0.02, 0.35, vZone.y); vec2 q = p.xy - vec2(0.165 * s, 0.665); p.xy = vec2(0.165 * s, 0.665) + vec2(q.x * cos(a) + q.y * sin(a) * s, -q.x * sin(a) * s + q.y * cos(a)); } // coats are drawn on hanging arms
  vec3 nz = tri(p * 1.7, tw), fz = tri(p * vec3(6.0, 2.6, 6.0), tw); // fur grain is drawn out along the body
  float wob = (nz.b - 0.5) + (fz.g - 0.5) * 0.35, limb = vZone.y, tail = vZone.z, moon = 0.0, mouthIn = 0.0; vec3 col = uBase;
  ${COATS_GLSL[pat]}
  // inner ears, toe beans
  col = mix(col, uEar, smoothstep(0.3, 0.62, vZone.x)); col = mix(col, mix(uLight, uEar, 0.12), smoothstep(0.25, 0.7, vPaw.w));
  if (vPaw.z > 0.05) { vec2 q = vPaw.xy; float b = 0.26 - length((q - vec2(0.0, -0.12)) * vec2(0.95, 1.25)); b = max(b, 0.105 - length((q - vec2(0.0, 0.36)) * vec2(1.0, 0.85))); b = max(b, 0.10 - length((vec2(abs(q.x), q.y) - vec2(0.27, 0.25)) * vec2(1.0, 0.85))); col = mix(col, uPad, edge(b, 0.03) * smoothstep(0.3, 0.6, vPaw.z)); }
  // creases between the toes
  { float c = 1.0; if (limb > 0.9 && p.y < 0.25) { float a = abs(abs(p.x) - 0.152); c = smoothstep(0.0, 0.0075, abs(a - 0.031)) ; c = mix(1.0, c, smoothstep(0.12, 0.165, p.z) * smoothstep(0.105, 0.08, p.y)); }
    else if (limb > 0.9) { float a = abs(p.z - 0.066); c = mix(1.0, smoothstep(0.0, 0.007, abs(a - 0.025)), smoothstep(0.405, 0.385, p.y) * smoothstep(0.35, 0.39, abs(p.x))); }
    col *= mix(vec3(0.62, 0.50, 0.48), vec3(1.0), c); }
  ${FACEDRAW}
  float grain = (fz.g - 0.5) * 0.17 + (nz.r - 0.5) * 0.14;
  col *= 1.0 + grain * (1.0 - mouthIn);
  float ao = mix(0.55, 1.0, smoothstep(0.05, 0.9, vZone.w)); col *= mix(vec3(ao), vec3(1.0), 0.0) + (1.0 - ao) * vec3(0.10, 0.02, 0.0); // warm occlusion
  diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', hi ? /* glsl */`#include <normal_fragment_maps>
  { float h = fz.g * 0.0022; vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); // view position is negated twice: sign cancels
    vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal + g * (1.0 - mouthIn)); }` : '#include <normal_fragment_maps>')
      .replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
  { float nv = saturate(dot(normal, normalize(vViewPosition))), vel = pow(1.0 - nv, 2.6);
    // light creeps around the terminator and through the plush, and the pile catches it at grazing angles
    #if NUM_DIR_LIGHTS > 0
      float nl = dot(normal, directionalLights[0].direction); vec3 lc = directionalLights[0].color;
      float wrap = saturate((nl + 0.55) / 1.55) - saturate(nl); reflectedLight.directDiffuse += lc * wrap * 0.24 * diffuseColor.rgb * mix(vec3(1.0, 0.80, 0.72), vec3(1.0), 0.35);
      reflectedLight.directDiffuse += lc * uSheen * vel * saturate(nl * 0.6 + 0.5) * 0.115 * vZone.w;
    #endif
    reflectedLight.indirectDiffuse += uSheen * vel * 0.10 * vZone.w * mix(diffuseColor.rgb, vec3(1.0), 0.35); }`)
      .replace('#include <opaque_fragment>', `outgoingLight += uMark * moon * 0.35;${STAR}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `cat-body-${pat}-${hi ? 1 : 0}`;
  return m;
}

export function faceMaterial(u: CatUniforms): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFace; uniform vec2 uSway; varying vec3 vFace, vRest;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vFace = aFace; vRest = position;
  if (aFace.z > 2.5) { float t = aFace.x * aFace.x; transformed.y += uSway.y * t; transformed.z += uSway.x * t;
    float dz = -(modelViewMatrix * vec4(transformed, 1.0)).z; transformed += normal * max(0.0, dz * 0.0011 / projectionMatrix[1][1] - 0.0058 * (1.0 - aFace.x * 0.88)); } // never thinner than about a pixel`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFace, vRest; float eGlow, eLid; vec3 eCol;\n' + COMMON)
      .replace('#include <color_fragment>', /* glsl */`
  eGlow = 0.0; eLid = 0.0; eCol = vec3(0.0);
  if (vFace.z < 1.5) {
    float sd = vFace.z < 0.5 ? 1.0 : -1.0, aw; vec2 q = vFace.xy, look = uGaze.xy; float r = length(q);
    vec3 V = normalize(vViewPosition), Nn = normalize(vNormal);
    // iris: dark above, glowing below, set back a little behind the cornea
    vec2 c = look * vec2(0.20, 0.17), w = q - c; float ri = length(w);
    float g = smoothstep(0.75, -0.8, w.y); vec3 iris = mix(uIrisT, uIrisL, pow(g, 1.15));
    float an = atan(w.y, w.x); iris *= 0.92 + 0.08 * sin(an * 23.0) * smoothstep(0.4, 0.8, ri);
    iris += uIrisL * 0.55 * smoothstep(0.42, 0.0, length((w - vec2(0.0, -0.60)) * vec2(0.72, 1.35)));
    vec3 deep = mix(vec3(0.012, 0.008, 0.02), uIrisT * 0.2, 0.4); vec3 e = iris;
    e = mix(e, deep, smoothstep(0.76, 0.97, ri)); // limbal ring
    float ps = uGaze.z, pr = length(w / (vec2(0.545, 0.665) * ps)); aw = max(fwidth(pr), 0.05); e = mix(e, deep, 1.0 - smoothstep(1.0 - aw, 1.0 + aw, pr));
    e = mix(e, e + uIrisT * 0.5, smoothstep(0.3, -0.75, w.y) * (1.0 - smoothstep(0.0, 1.0, pr)) * 0.55);
    if (uGaze.w > 0.001) { float a2 = atan(q.y, q.x) * sd, sp = sin(r * 21.0 - a2 - uTime * 11.0); aw = max(fwidth(r) * 21.0, 0.3); vec3 dz = mix(vec3(0.97, 0.96, 0.93), uLiner, smoothstep(-aw, aw, sp)); dz = mix(dz, uLiner, smoothstep(0.86, 0.95, r)); e = mix(e, dz, uGaze.w); }
    float hk = 1.0 - uGaze.w;
    // highlights: a big window, a small spark, a soft kick below
    vec2 h1 = (q - c * 0.35 - vec2(-0.27, 0.40)) * vec2(1.0, 0.86); float hr = length(h1), hw = max(fwidth(hr), 0.018), H = 1.0 - smoothstep(0.275 - hw, 0.275 + hw, hr);
    vec2 h2 = q - c * 0.35 - vec2(0.33, -0.30); hr = length(h2); H = max(H, 0.95 * (1.0 - smoothstep(0.118 - hw, 0.118 + hw, hr)));
    H = max(H, 0.30 * smoothstep(0.17, 0.06, abs(length(q - vec2(0.0, 0.05)) - 0.80)) * smoothstep(-0.3, -0.75, q.y + abs(q.x) * 0.35));
    e = mix(e, vec3(1.0), H * hk); eGlow = 0.42 + 0.58 * H * hk;
    e *= mix(0.62, 1.0, smoothstep(0.98, 0.30, q.y)); // shade of the upper lid
    // lids
    float lid = sd > 0.0 ? uLid.x : uLid.y, hp = uLid.z, uu = 1.0 - min(1.0, q.x * q.x);
    float yU = mix(1.32, -0.80, lid) + uu * mix(0.0, 0.10, lid) * (1.0 - lid) - uu * 0.22 * smoothstep(0.75, 1.0, lid) + 0.32 * smoothstep(0.75, 1.0, lid) + uLid.w * q.x * sd * 0.55 * (1.0 - lid);
    float yD = mix(-1.35, -0.32, hp) + 0.72 * uu * hp;
    yU = mix(yU, yD - 0.02, smoothstep(0.45, 0.95, hp)); // a joyful squint closes completely: ^ ^
    float lt = 0.055 + 0.05 * smoothstep(0.2, 0.9, lid) + 0.05 * hp, fy = fwidth(q.y);
    float sU = q.y - yU, sD = yD - q.y; float ld = max(sU, sD);
    float shut = smoothstep(-fy, fy, ld); eLid = shut;
    vec3 lc = uLidC * (0.86 + 0.14 * smoothstep(1.0, 0.2, r)); lc = mix(lc, uLiner, smoothstep(0.90, 1.0, r) * 0.0);
    e = mix(e, lc, shut);
    float gap = max(yU - yD, 0.0); // when the lids meet, one thick lash line stays
    float line = max(smoothstep(lt + fy, lt - fy, abs(sU)) * step(0.02, lid), smoothstep(lt * 1.5 + fy, lt * 1.5 - fy, abs(sD + 0.02)) * smoothstep(0.35, 0.75, hp));
    if (yU < yD) line = smoothstep(lt * 1.5 + fy, lt * 1.5 - fy, abs(q.y - yD)) * smoothstep(0.98, 0.9, r); 
    line *= smoothstep(1.0, 0.94, r) ; line = max(line, smoothstep(0.93, 1.0, r) * (1.0 - shut * 0.75)); void(gap);
    e = mix(e, uLiner, line); eGlow *= (1.0 - shut) * (1.0 - line); eLid = max(eLid, line);
    eCol = e; diffuseColor.rgb = e * mix(0.75, 1.0, eLid);
  } else if (vFace.z < 2.5) { diffuseColor.rgb = uNose * (0.82 + 0.28 * vFace.y); eLid = 0.28; }
  else { diffuseColor.rgb = uWhisk; eLid = 0.7; eGlow = 0.35; eCol = uWhisk; }`.replace('void(gap);', ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.85, eLid);')
      .replace('#include <opaque_fragment>', `outgoingLight += eCol * eGlow * 0.75;${STAR.replace('uStar * 0.8', 'uStar * 0.25').replace('uFlash)', 'uFlash * 0.4)')}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'cat-face';
  return m;
}
