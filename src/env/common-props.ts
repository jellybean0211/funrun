/** Small modelled props that more than one world can use: canvases, critters, bunting, soft foreground sprites, drifting petals, birds. */
import * as THREE from 'three';
import { at, merge, paint, rbox, rng } from '../render/kit';
import { envMat, scatter, type EnvCtx, type Item } from './common';

let D = 1;
/** Scales the segment counts of ball() and lathe(); makeCtx sets it from the quality before a world is built. */
export const setPropDetail = (k: number): void => { D = k; };
export const lowProps = (): boolean => D < 0.75;
export const ball = (r: number, w = 14, h = 10) => new THREE.SphereGeometry(r, Math.max(5, Math.round(w * D)), Math.max(3, Math.round(h * D)));
/** Lathe from [radius, y] pairs, bottom to top. */
export const lathe = (p: [number, number][], seg = 18) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), Math.max(5, Math.round(seg * D)));
/** A rounded cat ear, base at y 0, pointing up, flat side to +z. */
export function ear(w: number, h: number, d: number, seg = 10): THREE.BufferGeometry {
  const g = lathe([[0.5, 0], [0.47, 0.18], [0.38, 0.42], [0.26, 0.66], [0.14, 0.86], [0.06, 0.96], [0, 1]], seg);
  return at(g, 0, 0, 0, 0, 0, 0, [w, h, d]);
}
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = false, repeat = true): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/** Tileable grey texture of short brush strokes, mean ≈ 0.5: grass, thatch, fur. */
export function strokesTex(size = 512, seed = 3, len = 26, n = 5200): THREE.CanvasTexture {
  return canvasTex(size, size, c => {
    const r = rng(seed); c.fillStyle = '#7a7a7a'; c.fillRect(0, 0, size, size); c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = r() * size, y = r() * size, a = -Math.PI / 2 + (r() - 0.5) * 1.5, l = len * (0.4 + r()), v = Math.round(70 + 130 * (i / n) + (r() - 0.5) * 60); c.strokeStyle = `rgba(${v},${v},${v},.75)`; c.lineWidth = 1.5 + r() * 3.2;
      for (const ox of [0, -size, size]) for (const oy of [0, -size, size]) { const X = x + ox, Y = y + oy; if (X < -40 || X > size + 40 || Y < -40 || Y > size + 40) continue; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + Math.cos(a) * l * 0.5 + 3, Y + Math.sin(a) * l * 0.5, X + Math.cos(a) * l, Y + Math.sin(a) * l); c.stroke(); }
    }
  });
}

/** Cheering round bird, ≈ 0.75 tall, faces +z. Body white-ish: tint it per instance. */
export function birdGeo(): THREE.BufferGeometry {
  return merge([
    at(paint(ball(0.33, 14, 10), '#d9d4cc', '#ffffff'), 0, 0.36, 0, 0, 0, 0, [1, 0.95, 0.92]),
    at(paint(ball(0.23, 10, 7), '#fffaf0'), 0, 0.3, 0.13, 0, 0, 0, [1, 1, 0.95]),
    at(paint(new THREE.ConeGeometry(0.07, 0.16, 7), '#ff9a2e'), 0, 0.42, 0.36, Math.PI / 2, 0, 0, [1.3, 1, 0.8]),
    ...[-1, 1].flatMap(s => [
      at(paint(ball(0.052, 8, 6), '#1c1a24'), s * 0.125, 0.48, 0.275), at(paint(ball(0.018, 5, 4), '#ffffff'), s * 0.115, 0.5, 0.322),
      at(paint(ball(0.05, 6, 4), '#ff9d9d'), s * 0.2, 0.4, 0.26, 0, 0, 0, [1, 0.6, 0.4]),
      at(paint(ball(0.17, 8, 6), '#bdb7b0', '#efe9e2'), s * 0.36, 0.52, 0, 0, 0, s * -0.75, [0.42, 1.15, 0.7]),
      at(paint(ball(0.07, 6, 4), '#ff9a2e'), s * 0.12, 0.04, 0.08, 0, 0, 0, [1, 0.5, 1.5])]),
    at(paint(ear(0.09, 0.2, 0.09, 6), '#cfc9c0'), 0, 0.66, 0, -0.5, 0, 0.2), at(paint(ear(0.08, 0.16, 0.08, 6), '#cfc9c0'), 0.03, 0.65, 0.03, 0.1, 0, -0.35),
  ]);
}
/** Cheering mouse, ≈ 0.85 tall with its ears, faces +z, arms up with a tiny flag. */
export function mouseGeo(): THREE.BufferGeometry {
  return merge([
    at(paint(ball(0.25, 10, 7), '#cfc8c2', '#ffffff'), 0, 0.27, 0, 0, 0, 0, [1, 1.1, 0.9]), at(paint(ball(0.17, 8, 5), '#fff8ee'), 0, 0.25, 0.1),
    at(paint(ball(0.24, 11, 8), '#eae4de', '#ffffff'), 0, 0.62, 0.02, 0, 0, 0, [1.08, 0.92, 0.95]), at(paint(ball(0.1, 7, 5), '#fff8ee'), 0, 0.56, 0.2), at(paint(ball(0.035, 5, 4), '#ff7f8c'), 0, 0.59, 0.3),
    ...[-1, 1].flatMap(s => [
      at(paint(ball(0.17, 10, 5), '#d8d1cb', '#ffffff'), s * 0.23, 0.82, -0.03, 0, s * 0.25, 0, [1, 1, 0.35]), at(paint(ball(0.115, 8, 4), '#ffb3bb'), s * 0.235, 0.82, 0.025, 0, s * 0.25, 0, [1, 1, 0.25]),
      at(paint(ball(0.045, 6, 5), '#1c1a24'), s * 0.1, 0.65, 0.225), at(paint(ball(0.016, 4, 3), '#ffffff'), s * 0.092, 0.668, 0.262),
      at(paint(ball(0.07, 6, 4), '#efe9e2'), s * 0.27, 0.48, 0.06, 0, 0, s * -0.6, [0.8, 1.7, 0.8]), at(paint(ball(0.07, 5, 3), '#ffb3bb'), s * 0.1, 0.04, 0.1, 0, 0, 0, [1, 0.55, 1.5])]),
    at(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.12, -0.2), new THREE.Vector3(0.25, 0.08, -0.3), new THREE.Vector3(0.42, 0.25, -0.25), new THREE.Vector3(0.5, 0.42, -0.2)]), 6, 0.022, 3), '#ffb3bb')),
    at(paint(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 3), '#fff3da'), 0.36, 0.72, 0.08), at(paint(rbox(0.24, 0.16, 0.02, 0.01, 1), '#ff5f4f'), 0.49, 0.85, 0.08),
  ]);
}
/** Material for critters: hops with a random beat, squashing on landing. */
export const critterMat = (ctx: EnvCtx, hop = 0.32) => envMat(ctx, { roughness: 0.7, vert: `float hp = abs(sin(uTime * (3.6 + seed * 1.6) + seed * 40.0)), on = step(0.25, fract(seed * 7.0 + uTime * 0.07)); wp.y += hp * ${hop.toFixed(2)} * on; wp.xyz = mix(wp.xyz, ip + (wp.xyz - ip) * vec3(1.08, 0.9, 1.08), on * smoothstep(0.35, 0.0, hp)); wp.x += sin(uTime * 2.0 + seed * 20.0) * 0.03;` });

/** Bunting: two poles `span` apart with a sagging line of pennants. Origin at the left foot; repeats seamlessly along x. */
export function buntingGeo(span: number, h: number, colors: THREE.ColorRepresentation[], flags = 9, sag = 0.7): THREE.BufferGeometry {
  const parts = [at(paint(new THREE.CylinderGeometry(0.055, 0.075, h, 8), '#e8d9c2', '#fffaf0'), 0, h / 2, 0), at(paint(ball(0.13, 10, 8), '#ffc928'), 0, h + 0.06, 0)];
  const y = (t: number) => h - 0.12 - sag * 4 * t * (1 - t), pts = Array.from({ length: 13 }, (_, i) => new THREE.Vector3((i / 12) * span, y(i / 12), 0));
  parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.018, 3), '#fff6e4'));
  for (let i = 0; i < flags; i++) {
    const t = (i + 0.5) / flags, w = (span / flags) * 0.74, s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.quadraticCurveTo(w * 0.16, -w * 0.5, 0, -w * 1.15); s.quadraticCurveTo(-w * 0.16, -w * 0.5, -w / 2, 0);
    parts.push(at(paint(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 4 }), colors[i % colors.length]), t * span, y(t), 0, 0, 0, Math.atan2(y(t + 0.02) - y(t - 0.02), 0.04 * span)));
  }
  return merge(parts);
}

/**
 * Soft, out-of-focus foreground: blurred silhouettes painted into one atlas, always hugging the bottom edge of the picture (they scroll with the world in x and only a little in y),
 * so that they can never cover the play line. `draw(c, w, h, variant)` paints a cell with its ground at the bottom.
 */
export function foreground(ctx: EnvCtx, o: { cells: number; draw: (c: CanvasRenderingContext2D, w: number, h: number, i: number) => void; gap: [number, number]; size?: [number, number]; blur?: number; opacity?: number; seed?: number; level?: number }): void {
  if (ctx.low) return;
  const W = 256, H = 192, n = o.cells, r = rng(o.seed ?? 5), [w, h] = o.size ?? [2.9, 1.75];
  const tex = canvasTex(W * n, H, c => { for (let i = 0; i < n; i++) { c.save(); c.beginPath(); c.rect(i * W, 0, W, H); c.clip(); c.translate(i * W, 0); c.filter = `blur(${o.blur ?? 5}px)`; o.draw(c, W, H, i); c.restore(); } }, true, false);
  tex.premultiplyAlpha = true;
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { t: { value: tex }, uTime: ctx.u.time, k: { value: new THREE.Vector4(1 / n, o.opacity ?? 0.95, o.level ?? 1, 0) } },
    vertexShader: 'varying vec2 u; uniform float uTime; uniform vec4 k; void main(){ vec4 p = vec4(position, 1.0); float c = 0.0; \n#ifdef USE_INSTANCING\n p = instanceMatrix * p; c = floor(instanceColor.r * 255.0 + 0.5); p.x += sin(uTime * 1.4 + instanceMatrix[3].x) * 0.07 * position.y; \n#endif\n u = vec2((uv.x + c) * k.x, uv.y); gl_Position = projectionMatrix * modelViewMatrix * p; }',
    fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec4 k; void main(){ vec4 c = texture2D(t, u); gl_FragColor = vec4(c.rgb * k.z, c.a) * k.y;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }',
  });
  ctx.own(tex);
  const items: Item[] = [];
  for (let x = -80; x < ctx.length + 80; x += o.gap[0] + r() * (o.gap[1] - o.gap[0])) { const s = 0.75 + r() * 0.5; items.push({ x, y: -0.5 - r() * 0.4, z: 5 + r() * 2.6, s: [w * s * (r() < 0.5 ? -1 : 1), h * s, 1], tint: new THREE.Color().setRGB(Math.floor(r() * n) / 255, 0, 0) }); }
  m.side = THREE.DoubleSide;
  const g = new THREE.Group(); ctx.root.add(g);
  const mesh = scatter(ctx, geo, m, items, { parent: g, pad: 4, name: 'foreground' })!; mesh.renderOrder = 60;
  let y = NaN;
  ctx.onUpdate((_d, _t, f, cam) => {
    const d = cam.position.z - 6; g.visible = d > 11; if (!g.visible) return;
    const e = cam.matrixWorld.elements, pitch = Math.asin(Math.min(1, Math.max(-1, e[9]))), half = THREE.MathUtils.degToRad(cam.fov / 2);
    y = cam.position.y - d * Math.tan(pitch + half);           // where the lower edge of the picture cuts z = 6
    g.position.y = y - 0.08 - 0.06 * Math.max(-3, Math.min(3, cam.position.y - 3.6 - ctx.ground(f.x)));
  });
}

/** Petals, fluff or leaves drifting round the camera: one draw call, all motion in the shader. */
export function drift(ctx: EnvCtx, o: { n: number; colors: THREE.ColorRepresentation[]; size: number; z?: [number, number]; height?: number; speed?: [number, number, number]; seed?: number; shape?: 'petal' | 'fluff' }): void {
  const n = Math.round(o.n * ctx.k), r = rng(o.seed ?? 9), z = o.z ?? [-12, 3], H = o.height ?? 11, sp = o.speed ?? [-0.9, -0.55, 0.15];
  let geo: THREE.BufferGeometry;
  if (o.shape === 'fluff') geo = new THREE.IcosahedronGeometry(0.5, 1);
  else { geo = new THREE.PlaneGeometry(1, 0.72, 2, 1); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, x * x * 0.7); if (Math.abs(x) > 0.4) p.setY(i, p.getY(i) * 0.35); } geo.computeVertexNormals(); }
  paint(geo, '#ffffff');
  const m = envMat(ctx, { side: THREE.DoubleSide, roughness: 0.6, haze: 0.5, glow: 0.55, uniforms: { uB: { value: new THREE.Vector4(34, H, 0, 0) }, uV: { value: new THREE.Vector3(...sp) } }, decl: 'uniform vec4 uB; uniform vec3 uV;',
    vert: `{ vec3 l = wp.xyz - ip; float a = uTime * (0.8 + seed * 1.8) + seed * 50.0, ca = cos(a), sa = sin(a), cb = cos(a * 0.7), sb = sin(a * 0.7);
      l.xy = mat2(ca, sa, -sa, ca) * l.xy; l.yz = mat2(cb, sb, -sb, cb) * l.yz;
      vec3 o = ip + uV * uTime * (0.6 + 0.8 * seed) + vec3(sin(a * 0.6), 0.35 * sin(a * 0.9), 0.3 * cos(a * 0.5));
      o.x = mod(o.x - uFocus.x + uB.x * 0.5, uB.x) - uB.x * 0.5 + uFocus.x + 2.0; o.y = mod(o.y - uFocus.y + 3.0, uB.y) - 3.0 + uFocus.y;
      wp.xyz = o + l; }` });
  const mesh = new THREE.InstancedMesh(geo, m, n), M = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const s = o.size * (0.6 + 0.8 * r()); M.makeScale(s, s, s).setPosition(r() * 34, r() * H, z[0] + r() * (z[1] - z[0])); mesh.setMatrixAt(i, M); mesh.setColorAt(i, c.set(o.colors[Math.floor(r() * o.colors.length)])); }
  mesh.frustumCulled = false; mesh.name = 'drift'; ctx.root.add(mesh);
}

/** Flapping flyers (birds far away, butterflies close by). geo: wings in the xz plane, body along +x; |z| = distance from the hinge. */
export function flyers(ctx: EnvCtx, geo: THREE.BufferGeometry, items: Item[], o: { flap: number; amp: number; speed: number; wander: number; roughness?: number; pad?: number; glide?: boolean }): void {
  const m = envMat(ctx, { side: THREE.DoubleSide, roughness: o.roughness ?? 0.7, vert: `{ float s = seed * 40.0, f = sin(uTime * ${o.flap.toFixed(2)} * (0.85 + 0.3 * seed) + s) * ${o.amp.toFixed(2)}; ${o.glide ? 'f *= smoothstep(-0.3, 0.5, sin(uTime * 0.7 + s)); f += 0.15;' : 'f += 0.35;'}
    float w = abs(transformed.z), sc = length(instanceMatrix[1].xyz); wp.y += w * sin(f) * sc; wp.xz = mix(wp.xz, ip.xz, (1.0 - cos(f)) * step(0.001, w));
    wp.x += ${o.speed.toFixed(2)} * uTime + sin(uTime * 0.7 + s) * ${o.wander.toFixed(2)}; wp.y += sin(uTime * 1.3 + s * 1.7) * ${(o.wander * 0.45).toFixed(2)}; wp.z += cos(uTime * 0.9 + s) * ${(o.wander * 0.4).toFixed(2)}; }` });
  scatter(ctx, geo, m, items, { pad: o.pad ?? 4 + o.wander, name: 'flyers' });
}
export function gullGeo(body: THREE.ColorRepresentation, wing: THREE.ColorRepresentation, tip: THREE.ColorRepresentation): THREE.BufferGeometry {
  const parts = [at(paint(ball(0.16, 8, 6), body), 0, 0, 0, 0, 0, 0, [2.6, 0.8, 0.9])];
  for (const s of [-1, 1]) {
    const g = new THREE.BufferGeometry(), A = [0.22, 0, 0, -0.2, 0, 0], B = [0.18, 0, s * 0.7, -0.2, 0, s * 0.62], C = [-0.25, 0, s * 1.45, -0.32, 0, s * 1.35], v = [...A, ...B, ...C];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(s > 0 ? [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5] : [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
    const a = new THREE.Color(wing), b = new THREE.Color(tip); g.setAttribute('color', new THREE.Float32BufferAttribute([a, a, a, a, b, b].flatMap(c => c.toArray()), 3)); parts.push(g);
  }
  return merge(parts);
}
