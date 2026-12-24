/** Stylised golden-hour sea: scrolling wave normals, sky reflection, sun glitter, foam webs. One quad, two texture reads per layer: cheap on phones. */
import * as THREE from 'three';
import { rng } from '../render/kit';
import { HAZE_GLSL, hazeUniforms, type EnvCtx } from './common';

/** Tileable: rg = wave slope, b = foam web (distance to cell borders), a = sparkle seeds. */
function waveTexture(n = 256): THREE.DataTexture {
  const r = rng(11), hgt = new Float32Array(n * n), D = new Uint8Array(n * n * 4);
  const waves = Array.from({ length: 26 }, () => { const kx = Math.round((r() - 0.5) * 9), ky = Math.round(1 + r() * 9); return [kx, ky, r() * 6.283, 1 / Math.pow(Math.hypot(kx, ky), 1.15)]; });
  const cells = 7, pts = Array.from({ length: cells * cells }, () => [r(), r()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let h = 0; for (const [a, b, p, w] of waves) { const s = Math.sin(((a * x + b * y) / n) * 6.28318 + p); h += w * (1 - Math.abs(s)) * 1.3; } hgt[y * n + x] = h; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = hgt[y * n + ((x + 1) % n)] - hgt[y * n + ((x + n - 1) % n)], dy = hgt[((y + 1) % n) * n + x] - hgt[((y + n - 1) % n) * n + x];
    const u = (x / n) * cells, v = (y / n) * cells, cx = Math.floor(u), cy = Math.floor(v); let a = 9, b = 9;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const q = pts[((cy + j + cells) % cells) * cells + ((cx + k + cells) % cells)], d = Math.hypot(cx + k + q[0] - u, cy + j + q[1] - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    D[i * 4] = 128 + Math.max(-127, Math.min(127, dx * 420)); D[i * 4 + 1] = 128 + Math.max(-127, Math.min(127, dy * 420)); D[i * 4 + 2] = 255 * Math.min(1, (b - a) * 2.2); D[i * 4 + 3] = r() * 255;
  }
  const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export interface WaterOpts { y: number; deep: string; shallow: string; horizon: string; sky: string; sun: { x: number; color: string }; foam: string }
export function water(ctx: EnvCtx, o: WaterOpts): THREE.Mesh {
  const c = (x: string) => ({ value: new THREE.Color(x) }), tex = ctx.own(waveTexture());
  const m = new THREE.ShaderMaterial({
    fog: false, defines: ctx.low ? { LOW: 1 } : {},
    uniforms: { ...hazeUniforms(ctx), uTime: ctx.u.time, uW: { value: tex }, uDeep: c(o.deep), uSha: c(o.shallow), uHor: c(o.horizon), uSky: c(o.sky), uSun: c(o.sun.color), uFoam: c(o.foam), uSx: { value: o.sun.x } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */`
      varying vec3 w; uniform float uTime, uSx; uniform sampler2D uW; uniform vec3 uDeep, uSha, uHor, uSky, uSun, uFoam;
      ${HAZE_GLSL}
      void main(){
        vec3 to = w - cameraPosition; float dist = length(to), depth = -to.z; vec3 v = to / dist; vec2 p = w.xz; float t = uTime;
        vec4 a = texture2D(uW, p * vec2(0.034, 0.06) + vec2(t * 0.012, t * 0.02)), b = texture2D(uW, p * vec2(0.083, 0.13) + vec2(-t * 0.021, t * 0.026));
        vec2 s = (a.rg - 0.5) * 1.25 + (b.rg - 0.5) * 0.9;
        #ifndef LOW
        s += (texture2D(uW, p * vec2(0.012, 0.022) - vec2(t * 0.004, 0.0)).rg - 0.5) * 1.1;
        #endif
        float calm = 1.0 / (1.0 + dist * 0.012); vec3 n = normalize(vec3(s.x * 0.5 * calm, 1.0, s.y * 0.62 * calm));
        float fr = pow(1.0 - max(0.0, dot(-v, n)), 4.0); vec3 rf = reflect(v, n);
        vec3 sk = mix(uHor, uSky, smoothstep(0.02, 0.38, rf.y));
        float big = a.b * 0.55 + b.r * 0.6; vec3 c = mix(uDeep, uSha, smoothstep(0.3, 1.0, big) * 0.75 + 0.18 * smoothstep(-5.0, -60.0, w.z));
        c = mix(c, sk, 0.1 + 0.5 * fr);
        // sun path: a wedge toward the sun's azimuth, broken up by the waves
        float ax = to.x / max(1.0, depth) - uSx, wide = 0.035 + 0.055 * (1.0 - smoothstep(40.0, 260.0, depth)) , path = exp(-ax * ax / (wide * wide) * 0.55);
        float gl = s.y * 0.9 + b.a * 0.0 + s.x * sign(ax) * 0.35, spark = smoothstep(0.17 - 0.12 * path, 0.4 - 0.12 * path, gl) * mix(0.45, 1.0, smoothstep(24.0, 90.0, depth));
        c += uSun * path * (0.1 + spark * 2.2 * (0.5 + 0.5 * path)); c += uSun * spark * 0.1 * exp(-ax * ax * 14.0);
        // foam webs near by, crests further out
        float web = 1.0 - smoothstep(0.0, 0.16, texture2D(uW, p * 0.05 + s * 0.045 + vec2(t * 0.008, 0.0)).b); web *= smoothstep(0.42, 0.75, big) * (1.0 - smoothstep(50.0, 130.0, depth));
        c = mix(c, uFoam, web * 0.5);
        gl_FragColor = vec4(aerial(c, w, depth * 0.62), 1.0 - smoothstep(uBlur.x, uBlur.y, depth) * uBlur.z);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.PlaneGeometry(1200, 460); g.rotateX(-Math.PI / 2); const mesh = new THREE.Mesh(g, m); mesh.position.set(0, o.y, 30 - 230); mesh.frustumCulled = false; mesh.renderOrder = 40; mesh.name = 'sea'; ctx.root.add(mesh);
  ctx.onUpdate((_d, _t, _f, cam) => { mesh.position.x = Math.round(cam.position.x); });
  return mesh;
}
