/**
 * The image chain. HDR scene (half float, MSAA) → optional far blur → bloom → one composite: speed blur, exposure, tone curve, grade, pulses, vignette, sRGB, dither.
 *
 * Conventions: the scene is linear, a white thing in the sun ≈ 1.0–1.2. The tone curve is neutral: 1:1 up to ≈ 0.76, then a shoulder to white, hues kept.
 * The scene's alpha channel is a sharpness mask: the materials of src/env write < 1 for far scenery, everything else ends up at 1 (blending adds up to 1),
 * so the tilt-shift can never touch the cats, the track or particles in front of the hills. `low` = the scene target plus a single full-screen pass.
 */
import * as THREE from 'three';
import type { Post, PostLook, Quality } from '../core/types';

const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fs: string, uniforms: Record<string, { value: unknown }>, add = false) => new THREE.ShaderMaterial({
  vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false,
  ...(add ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true } : { blending: THREE.NoBlending }),
});

const DOWN = /* glsl */`varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform vec3 th; // threshold, knee, first
  vec3 s(float x, float y){ vec3 c = texture2D(t, v + vec2(x, y) * px).rgb; return th.z > 0.5 ? min(c, vec3(8.0)) : c; }
  vec3 kar(vec3 c){ return th.z > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b))) : c; }
  void main(){
    vec3 a = s(-2.,2.), b = s(0.,2.), c = s(2.,2.), d = s(-2.,0.), e = s(0.,0.), f = s(2.,0.), g = s(-2.,-2.), h = s(0.,-2.), i = s(2.,-2.), j = s(-1.,1.), k = s(1.,1.), l = s(-1.,-1.), m = s(1.,-1.);
    vec3 r = kar((j + k + l + m) * 0.25) * 0.5 + (kar((a + b + d + e) * 0.25) + kar((b + c + e + f) * 0.25) + kar((d + e + g + h) * 0.25) + kar((e + f + h + i) * 0.25)) * 0.125;
    if (th.z > 0.5) { r = r / max(1e-3, 1.0 - max(r.r, max(r.g, r.b))); float q = max(r.r, max(r.g, r.b)), n = clamp(q - th.x + th.y, 0.0, 2.0 * th.y); n = n * n / (4.0 * th.y + 1e-4); r *= max(n, q - th.x) / max(q, 1e-4); r = max(r, 0.0); }
    gl_FragColor = vec4(r, 1.0); }`;
const UP = /* glsl */`varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float k;
  void main(){ vec3 r = texture2D(t, v).rgb * 4.0; vec2 a = px;
    r += (texture2D(t, v + vec2(a.x, 0.)).rgb + texture2D(t, v - vec2(a.x, 0.)).rgb + texture2D(t, v + vec2(0., a.y)).rgb + texture2D(t, v - vec2(0., a.y)).rgb) * 2.0;
    r += texture2D(t, v + a).rgb + texture2D(t, v - a).rgb + texture2D(t, v + vec2(a.x, -a.y)).rgb + texture2D(t, v + vec2(-a.x, a.y)).rgb;
    gl_FragColor = vec4(r / 16.0 * k, 1.0); }`;
/** Far-blur source: colour × (1 − sharpness), so that sharp things never bleed into the blurred background. */
const FARPRE = /* glsl */`varying vec2 v; uniform sampler2D t; uniform vec2 px;
  vec4 s(vec2 o){ vec4 c = texture2D(t, v + o * px); float w = 1.0 - clamp(c.a, 0.0, 1.0); return vec4(min(c.rgb, 4.0) * w, w); }
  void main(){ gl_FragColor = 0.25 * (s(vec2(-.5,-.5)) + s(vec2(.5,-.5)) + s(vec2(-.5,.5)) + s(vec2(.5,.5))); }`;
const FARBLUR = /* glsl */`varying vec2 v; uniform sampler2D t; uniform vec2 d;
  void main(){ gl_FragColor = texture2D(t, v) * 0.2270 + (texture2D(t, v + d * 1.3846) + texture2D(t, v - d * 1.3846)) * 0.3162 + (texture2D(t, v + d * 3.2308) + texture2D(t, v - d * 3.2308)) * 0.0703; }`;

const FINAL = /* glsl */`varying vec2 v; uniform sampler2D t;
#ifdef BLOOM
uniform sampler2D tB; uniform float uBloom;
#endif
#ifdef FAR
uniform sampler2D tF;
#endif
uniform vec2 px; uniform float uT, uAspect, uSpeed; uniform vec4 uP; /* boost hit star storm */ uniform vec4 uL; /* exposure saturation contrast vignette */ uniform vec3 uLift, uGain;
float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
vec3 neutral(vec3 c){ const float S = 0.76, D = 0.15; float x = min(c.r, min(c.g, c.b)), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < S) return c;
  const float d = 1.0 - S; float n = 1.0 - d * d / (p + d - S); c *= n / p; float g = 1.0 - 1.0 / (D * (p - n) + 1.0); return mix(c, vec3(n), g); }
vec3 oetf(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 hue(float h){ return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
vec3 grab(vec2 u){
  vec4 c = texture2D(t, u);
  #ifdef FAR
    vec4 f = texture2D(tF, u); float w = 1.0 - clamp(c.a, 0.0, 1.0); c.rgb = mix(c.rgb, f.rgb / max(f.a, 1e-3), w * smoothstep(0.0, 0.05, f.a));
  #endif
  return c.rgb; }
#ifdef FXAA
float lu(vec3 c){ c = c / (1.0 + c); return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 fxaa(vec2 u){
  vec3 m = texture2D(t, u).rgb; float M = lu(m), a = lu(texture2D(t, u + vec2(-1., -1.) * px).rgb), b = lu(texture2D(t, u + vec2(1., -1.) * px).rgb), c = lu(texture2D(t, u + vec2(-1., 1.) * px).rgb), d = lu(texture2D(t, u + px).rgb);
  float lo = min(M, min(min(a, b), min(c, d))), hi = max(M, max(max(a, b), max(c, d)));
  if (hi - lo < max(0.02, hi * 0.1)) return m;
  vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float r = max((a + b + c + d) * 0.03125, 0.0078125);
  g = clamp(g / (min(abs(g.x), abs(g.y)) + r), -8.0, 8.0) * px;
  vec3 A = 0.5 * (texture2D(t, u - g / 6.0).rgb + texture2D(t, u + g / 6.0).rgb), B = A * 0.5 + 0.25 * (texture2D(t, u - g * 0.5).rgb + texture2D(t, u + g * 0.5).rgb); float L = lu(B);
  return L < lo || L > hi ? A : B; }
#endif
void main(){
  vec2 q = v - vec2(0.45, 0.46), e = q * vec2(uAspect, 1.0) / max(1.0, uAspect * 0.62); float r2 = dot(e, e), edge = smoothstep(0.12, 0.62, r2); vec3 c;
  #ifdef FXAA
    c = fxaa(v);
  #else
    float amt = (uSpeed * 0.022 + uP.x * 0.03) * edge * (1.0 - 0.75 * smoothstep(0.0, 0.3, q.x)); // the right side stays sharp: that is where the next obstacle appears
    if (amt > 0.0008) { float j = hash(gl_FragCoord.xy + uT) - 0.5; c = vec3(0.0); float ca = uP.x * 0.5;
      for (int i = 0; i < 7; i++) { float k = (float(i) + 0.5 + j) / 7.0; vec3 s = grab(v - q * k * amt); vec3 w = mix(vec3(1.0), vec3(1.6 - 1.2 * k, 1.0, 0.4 + 1.2 * k), ca); c += s * w; }
      c /= 7.0;
    } else c = grab(v);
  #endif
  #ifdef BLOOM
    c += texture2D(tB, v).rgb * uBloom;
  #endif
  c = neutral(max(c, 0.0) * uL.x);
  c = oetf(c);
  // grade in display space
  c = uLift * (1.0 - c) * 0.5 + c * uGain;
  c = mix(c, c * c * (3.0 - 2.0 * c), clamp((uL.z - 1.0) * 2.0, -0.5, 1.0));
  float l = dot(c, vec3(0.299, 0.587, 0.114)); c = l + (c - l) * uL.y;
  // speed lines: thin light streaks that only live at the rim of the picture
  float lines = uSpeed + uP.x * 0.6;
  if (lines > 0.01) { float a = atan(e.y, e.x) * 26.0, f = floor(uT * 18.0), n = hash(vec2(floor(a), f)), w = abs(fract(a) - 0.5) * 2.0, reach = 0.30 + 0.34 * hash(vec2(f, floor(a) + 3.0));
    float s = step(0.62, n) * smoothstep(0.75, 0.1, w / (0.35 + r2)) * smoothstep(reach, reach + 0.45, sqrt(r2)); c += s * 0.34 * min(1.0, lines) * (1.0 - c * 0.5); }
  // pulses
  if (uP.y > 0.002) { float g = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(c, vec3(g), uP.y * 0.35); c = mix(c, vec3(0.95, 0.16, 0.12) * (0.35 + 0.65 * g) + 0.12, uP.y * (0.06 + 0.42 * edge)); }
  if (uP.z > 0.002) { float b = smoothstep(0.62, 1.02, max(abs(v.x - 0.5), abs(v.y - 0.5)) * 2.0), a = atan(e.y, e.x) / 6.2832; vec3 h = hue(a * 2.0 - uT * 0.7); c = 1.0 - (1.0 - c) * (1.0 - h * b * min(1.0, uP.z * 4.0) * (0.42 + 0.25 * sin(uT * 14.0 + a * 40.0))); }
  if (uP.w > 0.002) { float fl = smoothstep(0.72, 1.0, uP.w), dk = smoothstep(0.0, 0.6, uP.w); float g = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(c, vec3(0.25, 0.32, 0.62) * (0.25 + g), dk * 0.62); c = mix(c, vec3(1.0, 1.0, 0.98), fl * 0.85); }
  float vg = smoothstep(0.16, 0.95, r2); c *= 1.0 - uL.w * vg;
  c += (hash(gl_FragCoord.xy * 0.71 + fract(uT)) + hash(gl_FragCoord.yx * 0.57 + fract(uT) + 0.37) - 1.0) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, quality: Quality): Post {
  const low = quality === 'low', high = quality === 'high', levels = low ? 0 : high ? 6 : 5;
  const H = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false } as const;
  const main = new THREE.WebGLRenderTarget(4, 4, { ...H, depthBuffer: true, samples: high ? 4 : low ? 0 : 2 });
  const mips = Array.from({ length: levels }, () => new THREE.WebGLRenderTarget(2, 2, H));
  const far = high ? [new THREE.WebGLRenderTarget(2, 2, H), new THREE.WebGLRenderTarget(2, 2, H)] : null;

  const th = new THREE.Vector3(1, 0.4, 1), dpx = new THREE.Vector2(), upx = new THREE.Vector2(), bd = new THREE.Vector2(), fpx = new THREE.Vector2(), px = new THREE.Vector2();
  const down = low ? null : pass(DOWN, { t: { value: null }, px: { value: dpx }, th: { value: th } });
  const up = low ? null : pass(UP, { t: { value: null }, px: { value: upx }, k: { value: 1 } }, true);
  const pre = far ? pass(FARPRE, { t: { value: main.texture }, px: { value: fpx } }) : null;
  const blur = far ? pass(FARBLUR, { t: { value: null }, d: { value: bd } }) : null;
  const P = new THREE.Vector4(0, 0, 0, 0), L = new THREE.Vector4(1, 1, 1, 0.2);
  const fin = pass(FINAL, {
    t: { value: main.texture }, tB: { value: mips[0]?.texture ?? null }, tF: { value: far?.[0].texture ?? null }, uBloom: { value: 0.5 }, px: { value: px }, uT: { value: 0 }, uAspect: { value: 1.78 }, uSpeed: { value: 0 },
    uP: { value: P }, uL: { value: L }, uLift: { value: new THREE.Color(0, 0, 0) }, uGain: { value: new THREE.Color(1, 1, 1) },
  });
  fin.defines = { ...(low ? { FXAA: '' } : { BLOOM: '' }), ...(far ? { FAR: '' } : {}) };

  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(tri, fin); quad.frustumCulled = false;
  const qs = new THREE.Scene(), qc = new THREE.Camera(); qs.add(quad); qs.matrixWorldAutoUpdate = false;
  const blit = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); };

  const setPx = (w: number, h: number) => {
    w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h));
    main.setSize(w, h); px.set(1 / w, 1 / h); fin.uniforms.uAspect.value = w / h;
    let a = w, b = h; for (const m of mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); }
    if (far) for (const f of far) f.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
    fpx.set(1 / w, 1 / h);
  };
  const s0 = renderer.getDrawingBufferSize(new THREE.Vector2()); setPx(s0.x, s0.y);
  const rate = { boost: 2.2, hit: 2.6, star: 0.19, storm: 1.5 }, idx = { boost: 'x', hit: 'y', star: 'z', storm: 'w' } as const;
  let bloom = 0.5;

  return {
    render(dt) {
      const auto = renderer.autoClear; renderer.autoClear = true;
      fin.uniforms.uT.value = (fin.uniforms.uT.value + dt) % 512;
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      renderer.autoClear = false; // every pass below covers its whole target
      if (far && pre && blur) {
        blit(pre, far[0]);
        const w = far[0].width, h = far[0].height, k = h / 540; // same softness at every resolution
        for (let i = 0; i < 2; i++) { const s = (0.75 + i * 0.75) * k; blur.uniforms.t.value = far[0].texture; bd.set(s / w, 0); blit(blur, far[1]); blur.uniforms.t.value = far[1].texture; bd.set(0, s / h); blit(blur, far[0]); }
      }
      if (down && up && bloom > 0) {
        let src = main;
        for (let i = 0; i < mips.length; i++) { th.z = i === 0 ? 1 : 0; down.uniforms.t.value = src.texture; dpx.set(1 / src.width, 1 / src.height); blit(down, mips[i]); src = mips[i]; }
        for (let i = mips.length - 1; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.k.value = 0.9; upx.set(1 / mips[i].width, 1 / mips[i].height); blit(up, mips[i - 1]); }
      }
      blit(fin, null);
      renderer.autoClear = auto;
      P.x = Math.max(0, P.x - dt * rate.boost); P.y = Math.max(0, P.y - dt * rate.hit); P.z = Math.max(0, P.z - dt * rate.star); P.w = Math.max(0, P.w - dt * rate.storm);
    },
    setLook(l: PostLook) {
      L.set(l.exposure, l.saturation, l.contrast, l.vignette); th.x = l.bloomThreshold; th.y = Math.max(0.05, l.bloomThreshold * 0.35);
      bloom = l.bloom; fin.uniforms.uBloom.value = l.bloom / 2.6;   // the pyramid adds up; keeps `bloom` ≈ "share of the glow that comes back"
      // lift and gain are given in display (sRGB) values: '#000000' and '#ffffff' are neutral
      (fin.uniforms.uLift.value as THREE.Color).set(l.lift).convertLinearToSRGB(); (fin.uniforms.uGain.value as THREE.Color).set(l.gain).convertLinearToSRGB();
    },
    setSize(w, h, pr) { setPx(w * pr, h * pr); },
    pulse(kind, strength = 1) { const k = idx[kind]; P[k] = Math.max(P[k], Math.min(1, strength)); },
    calm() { P.set(0, 0, 0, 0); },
    setSpeed(k) { fin.uniforms.uSpeed.value = Math.min(1, Math.max(0, k)); },
    dispose() { main.dispose(); mips.forEach(m => m.dispose()); far?.forEach(f => f.dispose()); for (const m of [down, up, pre, blur, fin]) m?.dispose(); tri.dispose(); },
  };
}
