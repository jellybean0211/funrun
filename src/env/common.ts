/**
 * Shared base of the three worlds: context, aerial haze, sky, clouds, image-based light, sun rig, instanced parallax layers, ground sheets.
 *
 * Light units (all worlds): post.ts is 1:1 up to ≈0.76 and rolls off above, exposure ≈ 1. A mid albedo surface facing the sun should come out of the
 * scene at ≈ 1.0–1.2 × its albedo, in shadow at ≈ 0.4–0.5 ×. three divides by π, so: sun intensity ≈ 2.4–3, hemisphere ≈ 0.6–1, envMap (already scaled by
 * its `level`) adds ≈ 0.2–0.3. Emissive things that should bloom go to 1.5–4, never by raising `exposure`.
 *
 * Scenery materials come from envMat(): toy() + aerial haze (desaturates, then fades to the haze colour with depth) + valley mist by height + wind.
 * They also write "sharpness" to the alpha channel (1 = sharp, 0 = far background blur), which post.ts uses for its tilt-shift. Everything else writes 1
 * by itself, particles over a far hill stay crisp, and the play plane can never blur.
 */
import * as THREE from 'three';
import { disposeTree, rim, rng, toy, type ToyOpts } from '../render/kit';
import { setPropDetail } from './common-props';
import type { EnvView, Level, PostLook, Quality } from '../core/types';

export interface EnvOpts { quality: Quality; renderer: THREE.WebGLRenderer; length: number; level?: Level /* optional: the ground behind the track then follows its height */ }
type UpdateFn = (dt: number, time: number, focus: THREE.Vector3, camera: THREE.PerspectiveCamera) => void;

export interface EnvCtx {
  quality: Quality; renderer: THREE.WebGLRenderer; length: number; level?: Level;
  /** density factor for props: 1 / 0.7 / 0.4 */ k: number;
  low: boolean; high: boolean;
  root: THREE.Group;
  u: EnvUniforms;
  /** Smoothed track height at x: put the middle ground at about ground(x) − 0.5. 0 when no level was passed. */
  ground(x: number): number;
  /** The same, smoothed over ≈ 100 units: far hills and mountains sit on this so that the horizon keeps its place when the course climbs or dives. */
  base(x: number): number;
  onUpdate(f: UpdateFn): void;
  /** Registers something to dispose with the environment. */
  own<T extends { dispose(): void }>(t: T): T;
  /** Visible x range [min,max] between two depths, for the current camera. Valid inside onUpdate. */
  xRange(z0: number, z1: number, out: Range): void;
  updaters: UpdateFn[]; owned: { dispose(): void }[];
}
export interface Range { lo: number; hi: number }
export interface EnvUniforms {
  time: { value: number };
  /** xyz = wind direction × strength (units of bend at sway 1), w = gust speed */ wind: { value: THREE.Vector4 };
  hazeColor: { value: THREE.Color }; hazeSun: { value: THREE.Color }; hazeSunDir: { value: THREE.Vector3 };
  /** near, range (1/e distance), max amount, desaturation */ haze: { value: THREE.Vector4 };
  mistColor: { value: THREE.Color }; /** relative to ground(focus.x): y of full mist, y of none; then max amount, and the reference height (set by the context) */ mist: { value: THREE.Vector4 };
  /** depth where the far blur starts, where it is full, its max (0..1), unused */ blur: { value: THREE.Vector4 };
  focus: { value: THREE.Vector3 };
}

// ───────────────────────── Context ─────────────────────────
export function makeCtx(o: EnvOpts): EnvCtx {
  const u: EnvUniforms = {
    time: { value: 0 }, wind: { value: new THREE.Vector4(0.35, 0, 0.12, 1) },
    hazeColor: { value: new THREE.Color('#bfe4f2') }, hazeSun: { value: new THREE.Color('#bfe4f2') }, hazeSunDir: { value: new THREE.Vector3(0, 0, -1) },
    haze: { value: new THREE.Vector4(26, 150, 0.95, 0.5) },
    mistColor: { value: new THREE.Color('#bfe4f2') }, mist: { value: new THREE.Vector4(-20, -5, 0.9, 0) },
    blur: { value: new THREE.Vector4(48, 130, 1, 0) }, focus: { value: new THREE.Vector3() },
  };
  const updaters: UpdateFn[] = [], owned: { dispose(): void }[] = [];
  const v = { x: 0, z: 21, l: -0.4, r: 0.4 }; // camera and the slopes dx/dz of its left and right edges
  const [ground, base] = heightProfile(o.length, o.level);
  const ctx: EnvCtx = {
    quality: o.quality, renderer: o.renderer, length: o.length, level: o.level, k: o.quality === 'high' ? 1 : o.quality === 'medium' ? 0.7 : 0.4,
    low: o.quality === 'low', high: o.quality === 'high', root: new THREE.Group(), u, ground, base, updaters, owned,
    onUpdate: f => { updaters.push(f); }, own: t => { owned.push(t); return t; },
    xRange(z0, z1, out) {
      const a = Math.max(0, v.z - z0), b = Math.max(0, v.z - z1);
      out.lo = v.x + Math.min(a * v.l, b * v.l); out.hi = v.x + Math.max(a * v.r, b * v.r);
    },
  };
  ctx.root.name = 'env'; setPropDetail(ctx.low ? 0.6 : 1);
  updaters.push((_dt, time, focus, cam) => {
    u.time.value = time; u.focus.value.copy(focus); u.mist.value.w = ground(focus.x);
    const e = cam.matrixWorld.elements, th = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.aspect;
    // forward = −z column, right = x column; edge directions f ± r·th
    const fx = -e[8], fz = -e[10], rx = e[0], rz = e[2];
    const lz = -(fz - rz * th), rrz = -(fz + rz * th);
    v.x = e[12]; v.z = e[14];
    v.l = lz > 0.08 ? (fx - rx * th) / lz : -3; v.r = rrz > 0.08 ? (fx + rx * th) / rrz : 3;
    if (v.l > v.r) { const t = v.l; v.l = v.r; v.r = t; }
  });
  return ctx;
}

export function finishEnv(ctx: EnvCtx, o: { sun: THREE.DirectionalLight; look: PostLook; envMap: THREE.Texture | null; fog: THREE.Fog | THREE.FogExp2 | null; background?: THREE.Color | null }): EnvView {
  // the rim uniforms are global: the environment that is being shown re-asserts its own (the menu and a race can both be alive)
  const rc = rim.color.value.clone(), rs = rim.strength.value, rp = rim.power.value;
  return {
    root: ctx.root, background: o.background ?? ctx.u.hazeColor.value.clone(), fog: o.fog, envMap: o.envMap, sun: o.sun, look: o.look,
    update(dt, time, focus, camera) {
      rim.color.value.copy(rc); rim.strength.value = rs; rim.power.value = rp; camera.updateMatrixWorld();
      for (let i = 0; i < ctx.updaters.length; i++) ctx.updaters[i](dt, time, focus, camera); },
    dispose() { ctx.root.traverse(n => { if ((n as THREE.InstancedMesh).isInstancedMesh) (n as THREE.InstancedMesh).dispose(); }); o.sun.dispose(); disposeTree(ctx.root); for (const d of ctx.owned) d.dispose(); ctx.root.removeFromParent(); },
  };
}

/** Lower envelope of the track as two cheap lookups: smoothed over ≈ 12 and ≈ 100 units. */
function heightProfile(length: number, level?: Level): [(x: number) => number, (x: number) => number] {
  if (!level) return [() => 0, () => 0];
  const x0 = -200, n = Math.ceil(length + 500), raw = new Float32Array(n).fill(NaN);
  for (const t of level.terrain) for (let i = 0; i + 1 < t.points.length; i++) {
    const [ax, ay] = t.points[i], [bx, by] = t.points[i + 1];
    for (let j = Math.max(0, Math.ceil(ax - x0)); j <= bx - x0 && j < n; j++) { const y = ay + (by - ay) * ((j + x0 - ax) / Math.max(1e-6, bx - ax)); raw[j] = Number.isNaN(raw[j]) ? y : Math.min(raw[j], y); }
  }
  let last = 0; for (let j = 0; j < n; j++) if (!Number.isNaN(raw[j])) { last = raw[j]; break; }
  for (let j = 0; j < n; j++) { if (Number.isNaN(raw[j])) raw[j] = last; last = raw[j]; }
  const get = (a: Float32Array, j: number) => a[Math.min(n - 1, Math.max(0, j))];
  const lo = raw.map((_, j) => { let m = 1e9; for (let k = -4; k <= 4; k++) m = Math.min(m, get(raw, j + k)); return m; });
  const blur = (a: Float32Array, R: number, s: number) => a.map((_, j) => { let t = 0, w = 0; for (let k = -R; k <= R; k++) { const g = Math.exp(-(k * k) / (2 * s * s)); t += g * get(a, j + k); w += g; } return t / w; });
  const look = (a: Float32Array) => (x: number) => { const f = Math.min(n - 1.001, Math.max(0, x - x0)), i = Math.floor(f); return a[i] + (a[i + 1] - a[i]) * (f - i); };
  return [look(blur(lo, 15, 5)), look(blur(lo, 110, 42))];
}

// ───────────────────────── Materials ─────────────────────────
export interface EnvMatOpts extends ToyOpts {
  /** Bend at local height `swayH` (default 1), in units; grows with height^1.6. */ sway?: number; swayH?: number;
  /** Scales the depth used for haze: < 1 clears it, > 1 thickens it. */ haze?: number;
  /** Extra GLSL run on `wp` (vec4 world position) before the view transform. Has: ip (vec3 instance origin), seed (0..1 per instance), uTime, uWind, uFocus, transformed (local). */ vert?: string;
  /** GLSL declarations for `vert` / `frag`. */ decl?: string;
  /** Extra GLSL run on `diffuseColor` after the vertex colour. Has: vWP (vec3 world), uTime. */ frag?: string;
  /** Extra uniforms for either. */ uniforms?: Record<string, { value: unknown }>;
  /** 1 = always sharp (skip the far blur). */ sharp?: number;
  /** Self-light × albedo: 0.1–0.2 opens up the shadow side of foliage (light shining through), 0.5+ for thin petals. */ glow?: number;
}
let matId = 0;
export function envMat(ctx: EnvCtx, o: EnvMatOpts = {}): THREE.MeshStandardMaterial {
  const { sway = 0, swayH = 1, haze = 1, vert = '', frag = '', decl = '', uniforms, sharp = 0, glow = 0, ...t } = o;
  const m = toy({ vertexColors: true, roughness: 0.82, ...t });
  m.fog = false;
  hazePatch(ctx, m, { sway, swayH, haze, vert, frag, decl, uniforms, sharp, glow });
  return m;
}
/** The haze/wind part alone, for a material of your own (MeshStandard/Physical/Basic/Lambert). Set material.fog = false. */
export function hazePatch(ctx: EnvCtx, m: THREE.Material, o: { sway?: number; swayH?: number; haze?: number; vert?: string; frag?: string; decl?: string; uniforms?: Record<string, { value: unknown }>; sharp?: number; glow?: number } = {}): void {
  const { sway = 0, swayH = 1, haze = 1, vert = '', frag = '', decl = '', uniforms, sharp = 0, glow = 0 } = o;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m), id = vert || frag || decl ? ++matId : 0, solid = !m.transparent;
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r);
    Object.assign(s.uniforms, hazeUniforms(ctx), uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying float vWD; uniform float uTime; uniform vec4 uWind; uniform vec3 uFocus;\n${decl}`)
      .replace('#include <project_vertex>', /* glsl */`
        vec4 wp = vec4(transformed, 1.0); vec3 ip = modelMatrix[3].xyz;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp; ip = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
        #endif
        wp = modelMatrix * wp; float seed = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
        ${sway ? `{ float k = pow(max(transformed.y, 0.0) / ${swayH.toFixed(3)}, 1.6) * ${sway.toFixed(3)};
          float g = sin(uTime * uWind.w * 1.3 - wp.x * 0.22 - wp.z * 0.13) * 0.5 + sin(uTime * uWind.w * 2.9 + wp.x * 0.9 + wp.z * 0.7) * 0.22 + 0.45;
          wp.xyz += uWind.xyz * (g * k); }` : ''}
        ${vert}
        vWP = wp.xyz;
        vec4 mvPosition = viewMatrix * wp; vWD = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${HAZE_GLSL}\nvarying vec3 vWP; varying float vWD; uniform float uTime;\n${decl}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${frag}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow ? `totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(3)};` : ''}`)
      .replace('#include <tonemapping_fragment>', `gl_FragColor.rgb = aerial(gl_FragColor.rgb, vWP, vWD * ${haze.toFixed(3)});\n${solid ? `gl_FragColor.a = max(${sharp.toFixed(2)}, 1.0 - smoothstep(uBlur.x, uBlur.y, vWD) * uBlur.z);` : ''}\n#include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => (key ? key() : '') + `|env${sway},${swayH},${haze},${id},${sharp},${glow},${solid}`;
}
export function hazeUniforms(ctx: EnvCtx): Record<string, { value: unknown }> {
  const u = ctx.u;
  return { uTime: u.time, uWind: u.wind, uFocus: u.focus, uHzC: u.hazeColor, uHzS: u.hazeSun, uHzD: u.hazeSunDir, uHz: u.haze, uMsC: u.mistColor, uMs: u.mist, uBlur: u.blur };
}
/** aerial(rgb, worldPos, depth). For custom ShaderMaterials: include this and pass hazeUniforms(ctx). */
export const HAZE_GLSL = /* glsl */`
uniform vec3 uHzC, uHzS, uHzD, uMsC; uniform vec4 uHz, uMs, uBlur;
vec3 aerial(vec3 c, vec3 wpos, float depth) {
  float k = uHz.z * (1.0 - exp(-max(0.0, depth - uHz.x) / uHz.y));
  float l = dot(c, vec3(0.25, 0.65, 0.1));
  c = mix(c, vec3(l), min(1.0, k * uHz.w));
  float s = pow(max(0.0, dot(normalize(wpos - cameraPosition), uHzD)), 6.0);
  c = mix(c, mix(uHzC, uHzS, s), k);
  float m = (1.0 - smoothstep(uMs.x, uMs.y, wpos.y - uMs.w)) * uMs.z;
  return mix(c, uMsC, m);
}`;

// ───────────────────────── Sky ─────────────────────────
export interface SkyOpts {
  top: THREE.ColorRepresentation; mid: THREE.ColorRepresentation; horizon: THREE.ColorRepresentation; below?: THREE.ColorRepresentation;
  sunDir: THREE.Vector3; sunColor: THREE.ColorRepresentation; /** disc radius in degrees, 0 = none */ sunSize?: number; /** disc brightness */ sunPower?: number; /** halo strength */ glow?: number;
  /** soft painted cloud cover 0..1 */ clouds?: number; cloudLit?: THREE.ColorRepresentation; cloudShade?: THREE.ColorRepresentation;
  /** height (sin of elevation) at which mid and top are reached */ midAt?: number; topAt?: number; stars?: number;
}
export function sky(ctx: EnvCtx, o: SkyOpts): THREE.Mesh {
  const c = (x: THREE.ColorRepresentation) => ({ value: new THREE.Color(x) });
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTime: ctx.u.time, top: c(o.top), mid: c(o.mid), hor: c(o.horizon), bel: c(o.below ?? o.horizon), sunC: c(o.sunColor), lit: c(o.cloudLit ?? '#ffffff'), sha: c(o.cloudShade ?? o.mid),
      sunD: { value: o.sunDir.clone().normalize() }, p: { value: new THREE.Vector4(o.midAt ?? 0.16, o.topAt ?? 0.6, Math.cos(THREE.MathUtils.degToRad(o.sunSize ?? 2.2)), o.sunPower ?? 4) },
      q: { value: new THREE.Vector4(o.glow ?? 0.5, o.clouds ?? 0.4, o.stars ?? 0, o.sunSize === 0 ? 0 : 1) },
    },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 100.0, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      varying vec3 d; uniform vec3 top, mid, hor, bel, sunC, lit, sha, sunD; uniform vec4 p, q; uniform float uTime;
      float h2(vec2 a){ a = fract(a * vec2(123.34, 456.21)); a += dot(a, a + 45.32); return fract(a.x * a.y); }
      float n2(vec2 a){ vec2 i = floor(a), f = fract(a); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      float fb(vec2 a){ float s = 0.0, w = 0.5; for (int i = 0; i < 4; i++) { s += w * n2(a); a = a * 2.03 + 17.1; w *= 0.5; } return s; }
      void main(){
        vec3 v = normalize(d); float y = v.y;
        vec3 c = mix(hor, mid, smoothstep(0.0, p.x, y)); c = mix(c, top, smoothstep(p.x * 0.6, p.y, y)); c = mix(c, bel, smoothstep(0.0, -0.12, y));
        float s = max(0.0, dot(v, sunD));
        c += sunC * (q.x * (0.35 * pow(s, 6.0) + 0.5 * pow(s, 60.0)));
        if (q.y > 0.0 && y > 0.005) {
          vec2 a = v.xz / (y + 0.12) * 1.1 + vec2(uTime * 0.006, 0.0); a.x *= 0.7;
          float w = fb(a * 1.4 + fb(a * 2.3) * 0.8), k = smoothstep(0.56 - q.y * 0.18, 0.82, w) * q.y * smoothstep(0.01, 0.12, y);
          c = mix(c, mix(sha, lit, smoothstep(0.45, 0.8, w)), k);
        }
        if (q.z > 0.0 && y > 0.0) { vec2 g = vec2(atan(v.x, v.z) * 60.0, y * 90.0), i = floor(g); float r = h2(i); vec2 f = fract(g) - 0.5 - (vec2(h2(i + 3.1), h2(i + 7.7)) - 0.5) * 0.7;
          c += q.z * step(0.86, r) * smoothstep(0.09 * r, 0.0, length(f)) * (0.6 + 0.4 * sin(uTime * 2.0 + r * 90.0)) * smoothstep(0.02, 0.2, y); }
        c += sunC * (q.w * p.w * smoothstep(p.z, mix(p.z, 1.0, 0.25), s));
        gl_FragColor = vec4(c, 0.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), m);
  mesh.frustumCulled = false; mesh.renderOrder = 50; mesh.name = 'sky';   // after the opaque scenery: only pays for visible sky
  ctx.root.add(mesh);
  return mesh;
}

/** Image-based light from a tiny studio: sky gradient, coloured floor, a bright key panel, a wide soft top panel for toy-like highlights. Already scaled by `level`. */
export function skyEnvMap(ctx: EnvCtx, o: { top: THREE.ColorRepresentation; horizon: THREE.ColorRepresentation; floor: THREE.ColorRepresentation; sunDir: THREE.Vector3; sunColor: THREE.ColorRepresentation; level?: number; key?: number; panels?: { dir: [number, number, number]; size: number; color: THREE.ColorRepresentation; power: number }[] }): THREE.Texture {
  const s = new THREE.Scene(), lv = o.level ?? 0.32, col = (x: THREE.ColorRepresentation, k: number) => new THREE.Color(x).multiplyScalar(k);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    uniforms: { a: { value: col(o.top, lv) }, b: { value: col(o.horizon, lv) }, c: { value: col(o.floor, lv) } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 d; uniform vec3 a, b, c; void main(){ float y = normalize(d).y; gl_FragColor = vec4(y > 0.0 ? mix(b, a, smoothstep(0.0, 0.7, y)) : mix(b, c, smoothstep(0.0, -0.25, y)), 1.0); }' }));
  s.add(dome);
  const panel = (dir: THREE.Vector3, size: number, color: THREE.ColorRepresentation, k: number) => { const p = new THREE.Mesh(new THREE.CircleGeometry(size, 32), new THREE.MeshBasicMaterial({ color: col(color, k), side: THREE.DoubleSide })); p.position.copy(dir).normalize().multiplyScalar(8); p.lookAt(0, 0, 0); s.add(p); };
  panel(o.sunDir, 1.5, o.sunColor, o.key ?? 5);
  for (const p of o.panels ?? []) panel(new THREE.Vector3(...p.dir), p.size, p.color, p.power);
  const g = new THREE.PMREMGenerator(ctx.renderer), rt = g.fromScene(s, 0.03, 0.1, 30);
  g.dispose(); disposeTree(s); ctx.own(rt);
  return rt.texture;
}

// ───────────────────────── Sun ─────────────────────────
export interface SunOpts { /** from the scene toward the sun */ dir: THREE.Vector3; color: THREE.ColorRepresentation; intensity: number; sky: THREE.ColorRepresentation; floor: THREE.ColorRepresentation; fill: number; /** shadow softness in texels */ soft?: number; /** half height of the shadow frustum */ half?: number }
/** Directional key with a tight texel-snapped shadow frustum round the focus, plus the hemisphere fill. */
export function sunRig(ctx: EnvCtx, o: SunOpts): THREE.DirectionalLight {
  const sun = new THREE.DirectionalLight(o.color, o.intensity), hemi = new THREE.HemisphereLight(o.sky, o.floor, o.fill);
  const z = o.dir.clone().normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), size = ctx.low ? 1024 : 2048;
  const hy = o.half ?? 10.5, c = new THREE.Vector3();
  sun.castShadow = true; sun.shadow.mapSize.set(size, size);
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 110; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = o.soft ?? 2.2;
  let hx = 0;
  const T = 0.2679;
  ctx.root.add(sun, sun.target, hemi);
  ctx.onUpdate((_dt, _t, focus, cam) => {
    const want = Math.min(26, Math.max(13, Math.ceil(28 * T * cam.aspect + 2.5)));
    if (want !== hx) { hx = want; const s = sun.shadow.camera; s.left = -hx; s.right = hx; s.top = hy; s.bottom = -hy; s.updateProjectionMatrix(); }
    c.set(focus.x + Math.min(6, Math.max(-6, cam.position.x - focus.x)), focus.y - 0.4, -1.6);
    const tx = (2 * hx) / size, ty = (2 * hy) / size;
    const a = Math.round(c.dot(x) / tx) * tx, b = Math.round(c.dot(y) / ty) * ty, d = c.dot(z);
    sun.target.position.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, d);
    sun.position.copy(sun.target.position).addScaledVector(z, 55);
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  });
  return sun;
}
export function setRim(color: THREE.ColorRepresentation, strength: number, power = 2.6): void { rim.color.value.set(color); rim.strength.value = strength; rim.power.value = power; }

// ───────────────────────── Instanced layers ─────────────────────────
export interface Item { x: number; y: number; z: number; rx?: number; ry?: number; rz?: number; s?: number | [number, number, number]; tint?: THREE.ColorRepresentation }

/**
 * One prop type of a layer: ONE draw call however long the level is. Items are sorted by x and only the ones in view are uploaded (when the set changes).
 * `pad` = how far a prop reaches past its origin (default: from the geometry). Set `cast` only for things within z > −13, where the shadow map reaches.
 */
export function scatter(ctx: EnvCtx, geo: THREE.BufferGeometry, mat: THREE.Material, items: Item[], o: { cast?: boolean; receive?: boolean; pad?: number; parent?: THREE.Object3D; name?: string } = {}): THREE.InstancedMesh | null {
  if (!items.length) { geo.dispose(); return null; }
  items = items.slice().sort((a, b) => a.x - b.x);
  const n = items.length, xs = new Float32Array(n), M = new Float32Array(n * 16), C = new Float32Array(n * 3), tinted = items.some(i => i.tint !== undefined);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  let z0 = Infinity, z1 = -Infinity, smax = 0;
  items.forEach((it, i) => {
    const s = it.s ?? 1; typeof s === 'number' ? sc.set(s, s, s) : sc.set(...s);
    m.compose(p.set(it.x, it.y, it.z), q.setFromEuler(e.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0)), sc).toArray(M, i * 16);
    col.set(it.tint ?? '#ffffff').toArray(C, i * 3);
    xs[i] = it.x; z0 = Math.min(z0, it.z); z1 = Math.max(z1, it.z); smax = Math.max(smax, sc.x, sc.y, sc.z);
  });
  geo.computeBoundingSphere();
  const pad = (o.pad ?? (geo.boundingSphere!.radius + geo.boundingSphere!.center.length()) * smax) + 1.5;
  const span = Math.max(30, 2 * (21 - z0) * 0.2679 * 2.35) + 2 * pad + 6; // widest phone, plus slack
  let cap = 1; for (let i = 0, j = 0; i < n; i++) { while (j < n && xs[j] - xs[i] <= span) j++; cap = Math.max(cap, j - i); }
  const mesh = new THREE.InstancedMesh(geo, mat, cap), A = mesh.instanceMatrix.array as Float32Array;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let B: Float32Array | null = null;
  if (tinted) { mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage); B = mesh.instanceColor.array as Float32Array; }
  mesh.frustumCulled = false; mesh.castShadow = !!o.cast; mesh.receiveShadow = !!o.receive; mesh.name = o.name ?? 'props'; mesh.count = 0;
  let lo = -1, hi = -1; const r: Range = { lo: 0, hi: 0 };
  ctx.onUpdate(() => {
    ctx.xRange(z0, z1, r);
    const a = Math.floor((r.lo - pad) / 2) * 2, b = Math.ceil((r.hi + pad) / 2) * 2;
    let i = lower(xs, a), j = lower(xs, b); if (j - i > cap) { const c = (i + j) >> 1; i = Math.max(0, c - (cap >> 1)); j = Math.min(n, i + cap); }
    if (i === lo && j === hi) return;
    lo = i; hi = j;
    for (let k = i * 16, w = 0, end = j * 16; k < end; k++, w++) A[w] = M[k];
    if (B) { for (let k = i * 3, w = 0, end = j * 3; k < end; k++, w++) B[w] = C[k]; mesh.instanceColor!.needsUpdate = true; }
    mesh.count = j - i; mesh.visible = j > i; mesh.instanceMatrix.needsUpdate = true;
  });
  (o.parent ?? ctx.root).add(mesh);
  return mesh;
}
function lower(a: Float32Array, v: number): number { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; } return lo; }

/** Extent of a layer at depth z so that its ends never show: 60 units past the level plus the half width of the widest view at that depth. */
export function margin(z: number): number { return 60 + (21 - z) * 0.2679 * 2.3; }

/** Walks along x with random gaps (already divided by the quality density when `dense`) and calls f with a random z in the range. */
export function along(ctx: EnvCtx, o: { seed: number; z: [number, number]; gap: [number, number]; dense?: boolean; from?: number; to?: number }, f: (x: number, z: number, r: () => number, i: number) => void): void {
  const r = rng(o.seed), m = margin(Math.min(o.z[0], o.z[1])), k = o.dense ? 1 / ctx.k : 1, end = o.to ?? ctx.length + m;
  let i = 0;
  for (let x = (o.from ?? -m) + r() * o.gap[1]; x < end; x += (o.gap[0] + r() * (o.gap[1] - o.gap[0])) * k) f(x, o.z[0] + r() * (o.z[1] - o.z[0]), r, i++);
}

// ───────────────────────── Ground sheets ─────────────────────────
/**
 * Height-field strip along the whole level in frustum-culled chunks. `rows` = z values from near to far (at the front a duplicate z with another `drop` makes a cliff face:
 * pass [z, drop] pairs, the drop is subtracted from the height). Normals come from `h` itself so chunks are seamless. `color` writes linear RGB.
 */
export function sheet(ctx: EnvCtx, mat: THREE.Material, o: {
  rows: (number | [number, number])[]; dx: number; chunk?: number; h: (x: number, z: number) => number; color: (x: number, z: number, y: number, out: THREE.Color, drop: number) => void; receive?: boolean; cast?: boolean; name?: string; from?: number; to?: number;
}): THREE.Group {
  const rows = o.rows.map(r => (typeof r === 'number' ? [r, 0] : r) as [number, number]), zMin = Math.min(...rows.map(r => r[0])), m = margin(zMin);
  const x0 = o.from ?? -m, x1 = o.to ?? ctx.length + m, L = o.chunk ?? 48, nx = Math.max(2, Math.round(L / o.dx)), nz = rows.length, g = new THREE.Group(), c = new THREE.Color();
  const e = 0.05;
  for (let cx = x0; cx < x1; cx += L) {
    const P = new Float32Array((nx + 1) * nz * 3), N = new Float32Array(P.length), C = new Float32Array(P.length), idx: number[] = [];
    let w = 0;
    for (let i = 0; i <= nx; i++) for (let j = 0; j < nz; j++, w += 3) {
      const x = cx + (i / nx) * L, [z, d] = rows[j], y = o.h(x, z);
      P[w] = x; P[w + 1] = y - d; P[w + 2] = z;
      let nX = -(o.h(x + e, z) - o.h(x - e, z)) / (2 * e), nY = 1, nZ = -(o.h(x, z + e) - o.h(x, z - e)) / (2 * e);
      if (d > 0) { const jn = Math.min(nz - 1, j + 1), jp = Math.max(0, j - 1), dz = rows[jp][0] - rows[jn][0], dy = rows[jp][1] - rows[jn][1]; nY = Math.abs(dz) + 1e-3; nZ = Math.abs(dy) + 1e-3; nX = 0; }
      const l = Math.hypot(nX, nY, nZ); N[w] = nX / l; N[w + 1] = nY / l; N[w + 2] = nZ / l;
      o.color(x, z, y - d, c, d); c.toArray(C, w);
      if (i < nx && j < nz - 1) { const a = i * nz + j, b = a + nz; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.BufferAttribute(N, 3)); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); q.setIndex(idx);
    const me = new THREE.Mesh(q, mat); me.receiveShadow = !!o.receive; me.castShadow = !!o.cast; me.name = o.name ?? 'sheet'; g.add(me);
  }
  ctx.root.add(g);
  return g;
}

// ───────────────────────── Noise ─────────────────────────
const PERM = new Uint8Array(512), VAL = new Float32Array(256);
{ const r = rng(1234); for (let i = 0; i < 256; i++) { PERM[i] = i; VAL[i] = r(); } for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = PERM[i]; PERM[i] = PERM[j]; PERM[j] = t; } for (let i = 0; i < 256; i++) PERM[i + 256] = PERM[i]; }
const h3 = (x: number, y: number, z: number) => VAL[PERM[PERM[PERM[x & 255] + (y & 255)] + (z & 255)]];
/** Smooth value noise 0..1. */
export function noise(x: number, y = 0, z = 0): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), L = (a: number, b: number, t: number) => a + (b - a) * t;
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w);
}
export function fbm(x: number, y = 0, z = 0, oct = 3): number { let s = 0, w = 0.5, t = 0; for (let i = 0; i < oct; i++) { s += w * noise(x, y, z); t += w; w *= 0.5; x = x * 2.03 + 9.7; y = y * 2.03 + 3.1; z = z * 2.03 + 5.3; } return s / t; }
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
