/** GPU batches: a sprite pool (one draw call) and an immediate-mode strip batch for ribbons, threads, bolts and beams (one draw call). */
import * as THREE from 'three';
import { GRID } from './atlas';

export const fxTime = { value: 0 };
const PREMULT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } as const;
/** Tone-maps the colour first and multiplies by coverage after it, so that edges stay right with and without a post chain. */
const OUT = (rgb: string, a: string, add: string) => `gl_FragColor = vec4(${rgb}, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor = vec4(gl_FragColor.rgb * (${a}), (${a}) * (1.0 - (${add})));`;

/** Look and motion of one kind of particle. Immutable: shared by all of its particles. */
export interface Spec {
  cell: number; vary?: number;                       // vary: picks cell + [0, vary)
  life: number; lifeVar?: number; size: number; sizeVar?: number;
  grow?: number;                                     // end size / start size
  pop?: number;                                      // share of life spent popping in (with overshoot)
  shrink?: number;                                   // from this share of life on, shrink to nothing
  fade?: number;                                     // from this share of life on, fade out
  erode?: number;                                    // from this share of life on, dissolve
  aspect?: number; stretch?: number;                 // width / height; extra length per unit of speed (with align)
  align?: boolean; rot?: number; rotVar?: number; spin?: number; flip?: number; // flip: 3D tumbling rate
  g?: number; drag?: number; bounce?: number; sway?: number; follow?: boolean;  // follow: keeps its offset to its racer
  a: THREE.Color; b: THREE.Color; alpha?: number; add?: number; bias?: number;
}
export const col = (hex: string, k = 1) => new THREE.Color(hex).multiplyScalar(k);

const ST = 32, F = { x: 0, y: 1, z: 2, vx: 3, vy: 4, vz: 5, age: 6, life: 7, size: 8, rot: 9, spin: 10, cell: 11, ar: 12, floor: 16, slot: 17, ph: 18, flipR: 19 };
export const NO_FLOOR = -1e6;

export class Sprites {
  readonly mesh: THREE.Mesh; private d: Float32Array; private spec: Spec[]; private n = 0; private buf: THREE.InstancedInterleavedBuffer; private out: Float32Array; private m = 0;
  private geo = new THREE.InstancedBufferGeometry(); private mat: THREE.ShaderMaterial;
  /** Set before emit(): ground height for bouncing particles, colours and the racer to follow. */
  floor = NO_FLOOR; /** Added to the x speed of new particles, so that a burst travels with the runner. */
  slot = -1; carry = 0; tint: THREE.Color | null = null; tintB: THREE.Color | null = null;
  constructor(private cap: number, tex: THREE.Texture, private rnd: () => number, full = false, private immediate = 160) {
    this.d = new Float32Array(cap * ST); this.spec = new Array(cap); this.out = new Float32Array((cap + immediate) * 16);
    this.buf = new THREE.InstancedInterleavedBuffer(this.out, 16, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    ['iPos', 'iShape', 'iA', 'iB'].forEach((k, i) => this.geo.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    this.geo.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      ...PREMULT, side: THREE.DoubleSide, defines: full ? { FULL: '' } : {}, uniforms: { uMap: { value: tex } },
      vertexShader: `attribute vec4 iPos, iShape, iA, iB; varying vec2 vUv; varying vec4 vA, vB; varying float vEr;
      void main(){
        float s = sin(iPos.w), c = cos(iPos.w); vec2 q = position.xy * iShape.xy; q = vec2(c*q.x - s*q.y, s*q.x + c*q.y);
        vec4 mv = viewMatrix * vec4(iPos.xyz, 1.0); mv.xy += q; gl_Position = projectionMatrix * mv;
        float bias = min(abs(iB.w) - floor(abs(iB.w)), 0.99) * 4.0; vec4 nb = projectionMatrix * vec4(mv.xy, mv.z + bias, 1.0); gl_Position.z = nb.z / nb.w * gl_Position.w;
        float id = floor(iShape.z);
      #ifdef FULL
        vUv = (vec2(mod(id, 2.0), 3.0 - floor(id / 2.0)) + (position.xy * 0.5 + 0.5)) / vec2(2.0, 4.0);
      #else
        vUv = (vec2(mod(id, ${GRID}.0), floor(id / ${GRID}.0)) + clamp(position.xy * 0.5 + 0.5, 0.008, 0.992)) / ${GRID}.0;
      #endif
        vEr = iShape.w; vA = iA; vB = vec4(iB.rgb, floor(abs(iB.w)) / 100.0);
      }`,
      fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying vec4 vA, vB; varying float vEr;
      void main(){ vec4 t = texture2D(uMap, vUv);
      #ifdef FULL
        vec3 c = t.rgb * vA.rgb; float a = t.a * vA.a;
      #else
        float a = t.a * vA.a * (vEr > 0.0 ? smoothstep(vEr - 0.05, vEr + 0.05, t.b) : 1.0);
        vec3 c = mix(vB.rgb, vA.rgb, t.r); c = mix(c, vec3(max(max(vA.r, vA.g), max(vA.b, 1.0))), t.g);
      #endif
        if (a < 0.004) discard; ${OUT('c', 'a', 'vB.a')} }`,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  get live() { return this.n; }
  emit(s: Spec, x: number, y: number, z: number, vx = 0, vy = 0, vz = 0, k = 1): void {
    if (this.n >= this.cap) return;
    const d = this.d, o = this.n * ST, r = this.rnd; this.spec[this.n++] = s;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx + (s.follow ? 0 : this.carry); d[o + 4] = vy; d[o + 5] = vz; d[o + F.age] = 0;
    d[o + F.life] = s.life * (1 + (r() * 2 - 1) * (s.lifeVar ?? 0.25)); d[o + F.size] = s.size * k * (1 + (r() * 2 - 1) * (s.sizeVar ?? 0.25));
    d[o + F.rot] = (s.rot ?? 0) + (r() * 2 - 1) * (s.rotVar ?? (s.align ? 0 : Math.PI)); d[o + F.spin] = (s.spin ?? 0) * (r() < 0.5 ? -1 : 1) * (0.5 + r()); d[o + F.cell] = s.cell + (s.vary ? Math.floor(r() * s.vary) : 0);
    const a = this.tint ?? s.a, b = this.tintB ?? s.b; d[o + 20] = a.r; d[o + 21] = a.g; d[o + 22] = a.b; d[o + 23] = b.r; d[o + 24] = b.g; d[o + 25] = b.b;
    d[o + F.floor] = this.floor; d[o + F.slot] = s.follow ? this.slot : -1; d[o + F.ph] = r() * 6.283; d[o + F.flipR] = (s.flip ?? 0) * (0.6 + 0.8 * r());
  }
  begin(): void { this.m = 0; }
  /** One frame only, no simulation. */
  draw(cell: number, x: number, y: number, z: number, sx: number, sy: number, rot: number, a: THREE.Color, b: THREE.Color, alpha = 1, add = 0, bias = 0.1, erode = 0): void {
    if (this.m >= this.cap + this.immediate || alpha <= 0.003) return;
    const q = this.out, o = this.m++ * 16;
    q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = rot; q[o + 4] = sx; q[o + 5] = sy; q[o + 6] = cell + 0.5; q[o + 7] = erode;
    q[o + 8] = a.r; q[o + 9] = a.g; q[o + 10] = a.b; q[o + 11] = alpha; q[o + 12] = b.r; q[o + 13] = b.g; q[o + 14] = b.b; q[o + 15] = Math.round(add * 100) + Math.min(0.98, bias / 4);
  }
  step(dt: number, sx: Float32Array, sy: Float32Array): void {
    const d = this.d, q = this.out; let w = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * ST, s = this.spec[i], age = d[o + F.age] + dt, life = d[o + F.life]; if (age >= life) continue;
      const p = w * ST; if (w !== i) { d.copyWithin(p, o, o + ST); this.spec[w] = s; } w++;
      d[p + F.age] = age; const dr = s.drag ? Math.exp(-s.drag * dt) : 1;
      d[p + 3] *= dr; d[p + 4] = d[p + 4] * dr - (s.g ?? 0) * dt; d[p + 5] *= dr;
      const sl = d[p + F.slot]; if (sl >= 0) { d[p] += sx[sl]; d[p + 1] += sy[sl]; }
      d[p] += (d[p + 3] + (s.sway ? Math.sin(age * 5 + d[p + F.ph]) * s.sway : 0)) * dt; d[p + 1] += d[p + 4] * dt; d[p + 2] += d[p + 5] * dt;
      let fl = d[p + F.flipR];
      if (s.bounce !== undefined && d[p + 1] < d[p + F.floor] && d[p + F.floor] - d[p + 1] < 1.2) { d[p + 1] = d[p + F.floor]; d[p + 4] = Math.abs(d[p + 4]) * s.bounce; d[p + 3] *= 0.6; d[p + F.spin] *= 0.5; if (d[p + 4] < 0.8) { d[p + 4] = 0; fl = d[p + F.flipR] = 0; } }
      d[p + F.rot] += d[p + F.spin] * dt;
      if (this.m >= this.cap + this.immediate) continue;
      const t = age / life; let k = 1 + ((s.grow ?? 1) - 1) * (1 - (1 - t) * (1 - t));
      if (s.pop && t < s.pop) { const u = t / s.pop - 1; k *= 1 + 2.7 * u * u * u + 1.7 * u * u; }
      if (s.shrink !== undefined && t > s.shrink) { const u = (t - s.shrink) / (1 - s.shrink); k *= 1 - u * u; }
      const al = (s.alpha ?? 1) * (s.fade !== undefined && t > s.fade ? 1 - (t - s.fade) / (1 - s.fade) : 1), size = d[p + F.size] * k * 0.5;
      const e = this.m++ * 16; q[e] = d[p]; q[e + 1] = d[p + 1]; q[e + 2] = d[p + 2];
      const vx = d[p + 3], vy = d[p + 4]; q[e + 3] = s.align ? Math.atan2(vy, vx) + d[p + F.rot] : d[p + F.rot];
      const len = s.stretch ? 1 + s.stretch * Math.sqrt(vx * vx + vy * vy) : 1;
      q[e + 4] = size * (s.aspect ?? 1) * len; q[e + 5] = size * (fl ? Math.cos(age * fl + d[p + F.ph]) : 1); q[e + 6] = d[p + F.cell] + 0.5;
      q[e + 7] = s.erode !== undefined && t > s.erode ? 0.05 + ((t - s.erode) / (1 - s.erode)) * 1.0 : 0;
      q[e + 8] = d[p + 20]; q[e + 9] = d[p + 21]; q[e + 10] = d[p + 22]; q[e + 11] = al; q[e + 12] = d[p + 23]; q[e + 13] = d[p + 24]; q[e + 14] = d[p + 25];
      q[e + 15] = Math.round((s.add ?? 0) * 100) + Math.min(0.98, (s.bias ?? 0.35) / 4);
    }
    this.n = w;
  }
  end(): void { this.geo.instanceCount = this.m; this.mesh.visible = this.m > 0; this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.m * 16); this.buf.needsUpdate = true; }
  clear(): void { this.n = 0; }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}

export const STYLE = { flame: 0, rainbow: 1, streak: 2, thread: 3, bolt: 4, beam: 5 } as const;
const VS = 14;
export class Strips {
  readonly mesh: THREE.Mesh; private v: Float32Array; private buf: THREE.InterleavedBuffer; private q = 0; private geo = new THREE.BufferGeometry(); private mat: THREE.ShaderMaterial;
  private px = new Float32Array(64); private py = new Float32Array(64); private pz = new Float32Array(64); private pw = new Float32Array(64); private pa = new Float32Array(64); private pu = new Float32Array(64); private np = 0;
  constructor(private cap: number) {
    this.v = new Float32Array(cap * 4 * VS); this.buf = new THREE.InterleavedBuffer(this.v, VS); this.buf.setUsage(THREE.DynamicDrawUsage);
    const at = (k: string, n: number, o: number) => this.geo.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, n, o));
    at('position', 3, 0); at('aUv', 3, 3); at('aA', 4, 6); at('aB', 4, 10);
    const ix = new Uint16Array(cap * 6); for (let i = 0; i < cap; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    this.geo.setIndex(new THREE.BufferAttribute(ix, 1));
    this.mat = new THREE.ShaderMaterial({
      ...PREMULT, side: THREE.DoubleSide, uniforms: { uT: fxTime },
      vertexShader: `attribute vec3 aUv; attribute vec4 aA, aB; varying vec3 vU; varying vec4 vA, vB; void main(){ vU = aUv; vA = aA; vB = aB; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uT; varying vec3 vU; varying vec4 vA, vB;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      vec3 hue(float x){ return clamp(abs(fract(x + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
      void main(){
        float u = vU.x, v = vU.y, av = abs(v), st = vB.a; vec3 c = vA.rgb; float a = vA.a, add = 0.0;
        if (st < 0.5) { // flame: licks that tear off toward the tail
          float w = n(vec2(u * 7.0 + uT * 10.0, v * 1.5 + 3.0)), w2 = n(vec2(u * 17.0 + uT * 17.0, v * 3.2 + 9.0)); float e = 1.0 - av * (1.0 + 0.25 * smoothstep(0.12, 0.0, u)) - u * 0.66 - (w * 1.2 + w2 * 0.6 - 0.42) * (0.3 + 0.7 * smoothstep(0.0, 0.35, u));
          a *= smoothstep(0.0, 0.05, e); float k = smoothstep(0.0, 0.6, e); c = mix(vB.rgb, vA.rgb, smoothstep(0.16, 0.24, e)); c = mix(c, vec3(1.35, 1.22, 0.6), smoothstep(0.62, 0.7, e)); add = 0.08 + 0.12 * k;
        } else if (st < 1.5) { // rainbow with toon bands
          float b = (v * 0.5 + 0.5) * 6.0 + sin(u * 9.0 - uT * 12.0) * 0.22; float q = floor(b), f = fract(b); c = hue(q / 6.0) * 1.0 + 0.16; c = mix(c, vec3(1.35), smoothstep(0.42, 0.5, abs(f - 0.5)) * 0.35);
          c *= 1.05 + 0.35 * sin(u * 16.0 - uT * 20.0); a *= smoothstep(1.0, 0.9, av) * smoothstep(1.0, 0.35, u + n(vec2(u * 6.0 + uT * 5.0, v * 5.0)) * 0.3); add = 0.2;
        } else if (st < 2.5) { a *= pow(1.0 - av, 1.6); c = mix(vB.rgb, vA.rgb, a); add = 0.75;
        } else if (st < 3.5) { // yarn thread: two twisted plies
          float tw = sin(vU.z * 26.0 + v * 2.2); float sh = sqrt(max(0.0, 1.0 - v * v)); c = mix(vB.rgb, vA.rgb, clamp(sh * 0.75 + v * 0.35 + tw * 0.28, 0.0, 1.0)); a *= smoothstep(1.0, 0.8, av);
        } else if (st < 4.5) { float core = smoothstep(0.3, 0.16, av), g = pow(1.0 - av, 2.2); c = mix(vA.rgb, vec3(3.2, 3.3, 3.6), core); a *= max(core, g * 0.75); add = 0.6 - 0.5 * core;
        } else { float s = n(vec2(v * 7.0, uT * 1.5)) * 0.6 + n(vec2(v * 17.0 + 4.0, uT * 2.5)) * 0.4; a *= pow(1.0 - av * av, 1.5) * (0.35 + s) * smoothstep(1.0, 0.1, u); c = mix(vA.rgb, vB.rgb, u); add = 0.7; }
        if (a < 0.004) discard; ${OUT('c', 'a', 'add')} }`,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 18;
  }
  begin(): void { this.q = 0; }
  start(): void { this.np = 0; }
  /** Path point: position, half width, opacity, u (0 head … 1 tail). */
  pt(x: number, y: number, z: number, w: number, a: number, u: number): void { const i = this.np; if (i >= 64) return; this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.pw[i] = w; this.pa[i] = a; this.pu[i] = u; this.np++; }
  finish(style: number, A: THREE.Color, B: THREE.Color): void {
    const n = this.np, { px, py, pz, pw, pa, pu, v } = this; if (n < 2) return; let len = 0, lx = 0, ly = 0, len0 = 0;
    for (let i = 0; i < n; i++) {
      const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1); let dx = px[q] - px[p], dy = py[q] - py[p]; const l = Math.sqrt(dx * dx + dy * dy) || 1; dx /= l; dy /= l; const nx = -dy * pw[i], ny = dx * pw[i];
      if (i) { const ex = px[i] - px[i - 1], ey = py[i] - py[i - 1]; len0 = len; len += Math.sqrt(ex * ex + ey * ey); }
      if (i && this.q < this.cap) {
        let o = this.q++ * 4 * VS; const j = i - 1;
        for (let k = 0; k < 4; k++) {
          const e = k < 2 ? j : i, s = k % 2 ? 1 : -1, ox = k < 2 ? lx : nx, oy = k < 2 ? ly : ny;
          v[o++] = px[e] + ox * s; v[o++] = py[e] + oy * s; v[o++] = pz[e]; v[o++] = pu[e]; v[o++] = s; v[o++] = k < 2 ? len0 : len;
          v[o++] = A.r; v[o++] = A.g; v[o++] = A.b; v[o++] = pa[e]; v[o++] = B.r; v[o++] = B.g; v[o++] = B.b; v[o++] = style;
        }
      }
      lx = nx; ly = ny;
    }
  }
  end(): void { this.geo.setDrawRange(0, this.q * 6); this.mesh.visible = this.q > 0; this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.q * 4 * VS); this.buf.needsUpdate = true; }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}
