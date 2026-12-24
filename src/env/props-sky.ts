/** Painted sky for the harbor and neon worlds: colour ramp by elevation, a sun or a cat-faced moon, two drifting banks of puffy lit clouds. */
import * as THREE from 'three';
import { rng } from '../render/kit';
import { HAZE_GLSL, hazeUniforms, type EnvCtx } from './common';

/** Wrapping panorama of cumulus: r = light, g = thickness, b = coverage. Every puff is shaded as a sphere, so the banks read as solid volumes. */
export function cloudTexture(W: number, H: number, seed: number, light: [number, number], o: { banks: number; size: [number, number]; base: [number, number]; flat?: number }): THREE.DataTexture {
  const r = rng(seed), L = new Float32Array(W * H), T = new Float32Array(W * H), A = new Float32Array(W * H), ll = Math.hypot(light[0], light[1], 0.55), lx = light[0] / ll, ly = light[1] / ll, lz = 0.55 / ll;
  const puff = (cx: number, cy: number, R: number, shade: number, foot: number) => {
    const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
    for (let y = y0; y <= y1; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const dx = (x - cx) / R, dy = (y - cy) / R, d = dx * dx + dy * dy; if (d >= 1) continue;
      const z = Math.sqrt(1 - d), i = y * W + (((x % W) + W) % W), k = Math.min(1, z * 1.9), a = k * k * (3 - 2 * k) * Math.min(1, Math.max(0, (y - foot) / 9 + 0.5));
      const li = Math.max(0, (dx * lx + dy * ly + z * lz) * 0.8 + 0.2) * shade, ed = a * 0.92;
      L[i] += (li - L[i]) * ed; T[i] += ((0.35 + 0.65 * z) * Math.min(1, R / 26 + 0.3) - T[i]) * ed * 0.8; A[i] = A[i] + (1 - A[i]) * a;
    }
  };
  for (let b = 0; b < o.banks; b++) {
    const f = b / o.banks, cx = (b + r() * 0.8) * (W / o.banks) * 1.618, S = (o.size[0] + (o.size[1] - o.size[0]) * r()) * H, base = (o.base[0] + (o.base[1] - o.base[0]) * f) * H, wide = S * (1.6 + r() * 2.2), n = 34;
    for (let i = 0; i < n; i++) { // back to front, tall ones in the middle first
      const q = i / n, u = (r() * 2 - 1), env = Math.pow(1 - u * u, 1.2) * (0.55 + 0.45 * Math.sin(u * 5 + b)), R = S * (0.2 + 0.2 * r()) * (1 - q * 0.35) * (0.55 + 0.45 * env);
      puff(cx + u * wide, base + (1 - q) * env * S * 0.75 + R * 0.35, R, 0.66 + 0.34 * (1 - q) + (r() - 0.5) * 0.12, base);
    }
  }
  const D = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) { D[i * 4] = 255 * Math.min(1, L[i]); D[i * 4 + 1] = 255 * T[i]; D[i * 4 + 2] = 255 * A[i]; D[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(D, W, H); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export interface PaintedSky {
  /** [slope above the horizon, colour] from the horizon up; the lens sees about 0 … 0.15. */ ramp: [number, string][];
  sun: { x: number; y: number /* slopes */; r: number; color: string; power: number; glow: number; moon?: boolean };
  clouds: THREE.Texture; lit: string; shade: string; edge: string; edgePower: number; cover: number; /** slope spanned by the texture height */ rise: number; stars?: number;
}
export function paintedSky(ctx: EnvCtx, o: PaintedSky): THREE.Mesh {
  const c = (x: string) => new THREE.Color(x), n = 5, rs = Array.from({ length: n }, (_, i) => o.ramp[Math.min(i, o.ramp.length - 1)]);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      ...hazeUniforms(ctx), uTime: ctx.u.time, uRy: { value: rs.map(q => q[0]) }, uRc: { value: rs.map(q => c(q[1])) }, uSun: { value: new THREE.Vector4(o.sun.x, o.sun.y, o.sun.r, o.sun.power) }, uSunC: { value: c(o.sun.color) },
      uGlow: { value: o.sun.glow }, uCl: { value: o.clouds }, uLit: { value: c(o.lit) }, uSh: { value: c(o.shade) }, uEd: { value: c(o.edge).multiplyScalar(o.edgePower) }, uCv: { value: new THREE.Vector4(o.cover, 1 / o.rise, o.stars ?? 0, 0) },
    },
    defines: o.sun.moon ? { MOON: 1 } : {},
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 100.0, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      varying vec3 d; uniform float uTime, uGlow, uRy[${n}]; uniform vec3 uRc[${n}], uSunC, uLit, uSh, uEd; uniform vec4 uSun, uCv; uniform sampler2D uCl;
      ${HAZE_GLSL}
      float h2(vec2 a){ a = fract(a * vec2(123.34, 456.21)); a += dot(a, a + 45.32); return fract(a.x * a.y); }
      vec4 bank(vec2 p, float sc, float sp, float par, float up){ return texture2D(uCl, vec2(p.x * sc + uTime * sp + cameraPosition.x * par, (p.y - up) * uCv.y)); }
      void main(){
        vec3 v = normalize(d); float iz = 1.0 / max(0.05, -v.z); vec2 p = vec2(v.x, v.y) * iz; float y = p.y;
        float sharp = 0.0; vec3 c = uRc[0]; for (int i = 1; i < ${n}; i++) c = mix(c, uRc[i], smoothstep(uRy[i - 1], uRy[i] + 0.0001 * float(i), y));
        vec2 q = p - uSun.xy; float l = length(q), g = exp(-l * 7.0) * 0.6 + exp(-l * 22.0);
        vec3 glow = uSunC * g * uGlow; c += glow;
        ${o.stars ? /* glsl */`{ vec2 k = p * 90.0, i = floor(k); float r = h2(i); vec2 f = fract(k) - 0.5 - (vec2(h2(i + 3.1), h2(i + 7.7)) - 0.5) * 0.7; c += uCv.z * step(0.8, r) * smoothstep(0.1 * r, 0.0, length(f)) * (0.6 + 0.4 * sin(uTime * 2.0 + r * 90.0)) * smoothstep(0.02, 0.12, y); }` : ''}
        #ifdef MOON
        { vec2 k = q / uSun.z; float r = length(k), disc = smoothstep(1.0, 0.975, r);
          // seas laid out as a sleepy cat face: ears, eyes, muzzle, a few craters
          float a = 0.0; vec2 s = vec2(abs(k.x), k.y);
          a += 0.7 * smoothstep(0.035, 0.0, abs(length(s - vec2(0.33, 0.13)) - 0.16)) * step(s.y, 0.13) ; a += 0.7 * smoothstep(0.09, 0.05, length((s - vec2(0.0, -0.13)) * vec2(1.0, 1.4)));
          a += 0.6 * smoothstep(0.03, 0.0, abs(length(s - vec2(0.09, -0.24)) - 0.09)) * step(s.y, -0.24); for (int i = 0; i < 3; i++) { float w = float(i) - 1.0; a += 0.45 * smoothstep(0.022, 0.0, abs(s.y + 0.16 - w * 0.09 - (s.x - 0.45) * w * 0.25)) * smoothstep(0.42, 0.46, s.x) * smoothstep(0.76, 0.7, s.x); }
          a += 0.35 * smoothstep(0.12, 0.09, length(k - vec2(-0.55, 0.5))) + 0.3 * smoothstep(0.09, 0.06, length(k - vec2(0.62, -0.5))) + 0.3 * smoothstep(0.07, 0.05, length(k - vec2(0.2, 0.68))) + 0.25 * smoothstep(0.1, 0.07, length(k - vec2(-0.3, -0.66)));
          float sh = 0.82 + 0.18 * sqrt(max(0.0, 1.0 - r * r)); c = mix(c, mix(uSunC, vec3(0.42, 0.44, 0.78), min(1.0, a) * 0.62) * uSun.w * sh, disc); sharp = disc * 0.75; }
        #else
        c = mix(c, uSunC * uSun.w, smoothstep(uSun.z, uSun.z * 0.94, l));
        #endif
        float near = exp(-l * 5.5);
        for (int i = 0; i < 2; i++) {
          vec4 t = i == 0 ? bank(p, 0.46, 0.0006, 0.00012, 0.0) : bank(p + vec2(0.37, 0.0), 0.3, 0.0011, 0.0002, 0.012);
          float a = t.b * uCv.x * smoothstep(uSun.z * 0.7, uSun.z * 2.4, l + (t.g - 0.5) * 0.02); vec3 k = mix(uSh, uLit, smoothstep(0.18, 0.95, t.r)); k = mix(k, uRc[0], (i == 0 ? 0.45 : 0.18) * (1.0 - smoothstep(0.0, 0.09, y)));
          k += uEd * pow(1.0 - t.g, 2.2) * (0.12 + 1.5 * near); k += glow * 0.55; c = mix(c, k, a); sharp *= 1.0 - a;
        }
        vec3 hz = mix(uHzC, uHzS, pow(max(0.0, dot(v, uHzD)), 6.0)); c = mix(hz, c, smoothstep(-0.004, 0.02, y));
        gl_FragColor = vec4(c, sharp);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), m); mesh.frustumCulled = false; mesh.renderOrder = 50; mesh.name = 'sky'; ctx.root.add(mesh); ctx.own(o.clouds); return mesh;
}
