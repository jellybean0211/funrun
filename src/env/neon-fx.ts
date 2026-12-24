/** Shader pieces of Neon Alley: rain, splashes, steam, hologram, sky lanterns. */
import * as THREE from 'three';
import { rng } from '../render/kit';
import { HAZE_GLSL, hazeUniforms, scatter, type EnvCtx, type Item } from './common';
import { ADD } from './props-lib';

const OVER = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;

/** World-anchored streaks that wrap round the camera. */
export function rain(ctx: EnvCtx, color: string): void {
  const n = ctx.low ? 260 : 700, r = rng(4), P = new Float32Array(n * 4 * 3), S = new Float32Array(n * 4 * 2), I: number[] = [];
  for (let i = 0; i < n; i++) { const a = r(), b = r(), c = r(); for (let k = 0; k < 4; k++) { const q = (i * 4 + k) * 3; P[q] = a; P[q + 1] = b; P[q + 2] = c; S[(i * 4 + k) * 2] = k === 0 || k === 3 ? -1 : 1; S[(i * 4 + k) * 2 + 1] = k < 2 ? 0 : 1; } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('s', new THREE.BufferAttribute(S, 2)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, ...ADD, uniforms: { uT: ctx.u.time, uC: { value: new THREE.Color(color) } },
    vertexShader: `attribute vec2 s; uniform float uT; varying float a; varying float e;
      void main(){ float z = mix(-22.0, 11.0, position.z), d = max(4.0, cameraPosition.z - z), hw = d * 0.72 + 2.0, hh = d * 0.3 + 2.0, sp = 25.0 + position.x * 7.0, wind = -0.16;
        vec2 c = cameraPosition.xy - vec2(0.0, d * 0.12), box = vec2(hw, hh) * 2.0; vec2 q = position.xy * box + vec2(wind, -1.0) * sp * uT * vec2(1.0, 1.0); vec2 w = mod(q - c + box * 0.5, box) - box * 0.5 + c;
        float len = 0.55 + position.y * 0.6; w += vec2(-wind, 1.0) * len * s.y; w.x += s.x * 0.0011 * d * 0.55; e = s.x; a = (1.0 - s.y) * (0.35 + 0.65 * fract(position.x * 7.3)) * smoothstep(9.0, 16.0, d);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, z, 1.0); }`,
    fragmentShader: 'uniform vec3 uC; varying float a, e; void main(){ gl_FragColor = vec4(uC * a * (1.0 - 0.6 * abs(e)), 1.0); }' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 80; mesh.name = 'rain'; ctx.root.add(mesh);
}
const quadGeo = () => { const g = new THREE.PlaneGeometry(1, 1); return g; };
const IVERT = (body: string) => `varying vec2 vU; varying float vT; varying vec3 vW; varying float vS; uniform float uT; void main(){ vU = uv * 2.0 - 1.0; vec3 o = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz; float seed = fract(sin(dot(o.xz, vec2(12.9898, 78.233))) * 43758.5453); vS = seed; ${body} }`;
/** Rings and droplets where the rain meets the ground. */
export function splashes(ctx: EnvCtx, items: Item[], color: string): void {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...ADD, uniforms: { uT: ctx.u.time, uC: { value: new THREE.Color(color) } },
    vertexShader: IVERT('vT = fract(uT * 1.7 + seed * 7.0); vec3 p = o + vec3(position.x, 0.0, -position.y) * (0.1 + 0.5 * vT) + vec3(sin(seed * 80.0 + floor(uT * 1.7 + seed * 7.0) * 2.4) * 0.3, 0.02, 0.0); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);'),
    fragmentShader: 'uniform vec3 uC; varying vec2 vU; varying float vT; void main(){ float r = length(vU), a = smoothstep(0.55, 0.85, r) * smoothstep(1.0, 0.85, r) * (1.0 - vT); gl_FragColor = vec4(uC * a, 1.0); }' });
  const im = scatter(ctx, quadGeo(), m, items, { pad: 1, name: 'splashes' }); if (im) im.renderOrder = 62;
}
/** Soft columns of steam. */
export function steam(ctx: EnvCtx, items: Item[], color: string): void {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, ...OVER, uniforms: { uT: ctx.u.time, uC: { value: new THREE.Color(color) } },
    vertexShader: IVERT('vT = fract(uT * 0.16 + seed); float s = mix(0.5, 2.3, sqrt(vT)) * length(instanceMatrix[0].xyz); vec4 mv = viewMatrix * vec4(o + vec3(sin(uT * 0.5 + seed * 20.0) * 0.4 * vT - vT * 0.9, vT * 4.2, 0.0), 1.0); mv.xy += position.xy * s; vW = o; gl_Position = projectionMatrix * mv;'),
    fragmentShader: `uniform vec3 uC; uniform float uT; varying vec2 vU; varying float vT, vS; float h(vec2 a){ a = fract(a * vec2(123.34, 456.21)); a += dot(a, a + 45.32); return fract(a.x * a.y); } float n(vec2 a){ vec2 i = floor(a), f = fract(a); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ float d = 1.0 - length(vU); if (d <= 0.0) discard; float q = n(vU * 2.0 + vS * 40.0 + vec2(0.0, -uT * 0.5)) * 0.6 + n(vU * 4.5 + vS * 17.0) * 0.4; float a = smoothstep(0.0, 0.7, d) * smoothstep(0.25, 0.75, q + d * 0.3) * smoothstep(0.0, 0.12, vT) * (1.0 - vT) * 0.42; gl_FragColor = vec4(uC * (0.8 + 0.4 * q), a); }` });
  const im = scatter(ctx, quadGeo(), m, items, { pad: 3, name: 'steam' }); if (im) im.renderOrder = 63;
}
/** Projected cat that dances to the beat. */
export function holograms(ctx: EnvCtx, items: Item[]): void {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...ADD, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...hazeUniforms(ctx), uT: ctx.u.time },
    vertexShader: IVERT('vT = uT; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;'),
    fragmentShader: /* glsl */`varying vec2 vU; varying float vT, vS; varying vec3 vW;
      float cap(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)) - r; }
      float sm(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
      void main(){
        float t = vT * 1.0 + vS * 9.0, gl = step(0.93, fract(sin(floor(vT * 9.0) * 12.9) * 4375.5)); vec2 p = vU * vec2(1.0, 1.42); p.x += gl * 0.09 * sin(floor(p.y * 9.0) * 7.0);
        float bt = t * 7.4, s = sin(bt * 0.5), b = abs(cos(bt * 0.5)); vec2 hip = vec2(s * 0.16, -0.42 + b * 0.07), hd = vec2(-s * 0.1, 0.42 + b * 0.09); float tilt = s * 0.22;
        float d = cap(p, hip, hd - vec2(0.0, 0.34), 0.2);
        vec2 q = p - hd; q = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * q; float head = length(q * vec2(0.86, 1.0)) - 0.29; vec2 e = vec2(abs(q.x), q.y); head = min(head, max(max(dot(e - vec2(0.31, 0.2), vec2(0.94, 0.34)), -dot(e - vec2(0.06, 0.2), vec2(0.8, -0.36))), -(e.y - 0.05)));
        d = sm(d, head, 0.05); vec2 sh = mix(hip, hd, 0.52);
        d = sm(d, cap(p, sh, sh + vec2(0.36, 0.2 + 0.26 * s), 0.075), 0.06); d = sm(d, cap(p, sh, sh + vec2(-0.36, 0.2 - 0.26 * s), 0.075), 0.06);
        d = sm(d, cap(p, hip + vec2(0.1, -0.08), vec2(0.2 + max(0.0, s) * 0.12, -0.98 + max(0.0, s) * 0.22), 0.085), 0.06); d = sm(d, cap(p, hip + vec2(-0.1, -0.08), vec2(-0.2 + min(0.0, s) * 0.12, -0.98 - min(0.0, s) * 0.22), 0.085), 0.06);
        vec2 tl = hip + vec2(-0.16, -0.06); d = sm(d, min(cap(p, tl, tl + vec2(-0.26, 0.02), 0.05), cap(p, tl + vec2(-0.26, 0.02), tl + vec2(-0.4 - 0.05 * s, 0.34), 0.05)), 0.05);
        float eye = min(length((e - vec2(0.12, 0.01)) * vec2(1.0, 0.75)) - 0.04, 9.0);
        float fill = smoothstep(0.012, -0.012, d), line = smoothstep(0.035, 0.0, abs(d)), scan = 0.72 + 0.28 * sin(vU.y * 150.0 - vT * 9.0);
        vec3 A = vec3(0.1, 0.75, 1.0), B = vec3(1.0, 0.18, 0.62); vec3 c = mix(B, A, smoothstep(-1.1, 1.0, p.y + 0.25 * sin(vT)));
        vec3 o = c * (fill * 0.95 + line * 1.7) * (1.0 - smoothstep(0.02, -0.01, eye) * 0.9);
        float bar = step(p.y + 1.36, 0.42 * abs(sin(bt * 0.5 + floor((p.x + 1.0) * 7.0) * 1.7)) * 0.9) * step(0.18, fract((p.x + 1.0) * 7.0)) * step(abs(p.x), 0.93); o += mix(B, A, vU.x * 0.5 + 0.5) * bar * 0.32 * (1.0 - fill);
        vec2 fr = abs(vU); float ed = max(fr.x, fr.y); o += c * smoothstep(0.025, 0.0, abs(ed - 0.965)) * (step(0.72, min(fr.x, fr.y)) * 1.8 + 0.25); o += c * 0.055 * step(ed, 0.965) * (0.7 + 0.3 * sin(vU.y * 5.0 + vT * 1.4));
        o *= scan * (1.0 - 0.35 * gl); gl_FragColor = vec4(o, max(fill * 0.8, 0.42 * step(ed, 0.965))); }` });
  const im = scatter(ctx, quadGeo(), m, items, { pad: 4, name: 'holo' }); if (im) im.renderOrder = 61;
}
void HAZE_GLSL;
