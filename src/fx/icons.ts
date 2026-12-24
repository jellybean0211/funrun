/** Renders the item props to transparent PNG data URLs for the HUD. */
import * as THREE from 'three';
import { ITEM_IDS, type ItemId } from '../core/types';
import { createItemModel, poseForIcon } from './items';
import { fxTime } from './batch';

export function itemStage(): THREE.Scene {
  const s = new THREE.Scene(); s.add(new THREE.HemisphereLight('#eaf4ff', '#c7a08a', 1.9));
  const k = new THREE.DirectionalLight('#fff4e0', 3.0); k.position.set(-3, 5, 6); const b = new THREE.DirectionalLight('#9fd0ff', 1.6); b.position.set(4, 2, -4); s.add(k, b); return s;
}
export function renderItemIcons(renderer: THREE.WebGLRenderer, size: number): Record<ItemId, string> {
  const S = size * 2, rt = new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, samples: 4 }), out = new THREE.WebGLRenderTarget(size, size), scene = itemStage(), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 20); cam.position.set(0, 0.15, 3.55); cam.lookAt(0, 0, 0);
  // resolve: 2×2 box filter, neutral-ish shoulder, sRGB, straight alpha
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, blending: THREE.NoBlending, uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D t; varying vec2 v; void main(){ vec4 c = texture2D(t, v); c.rgb /= max(c.a, 1e-3); float p = max(c.r, max(c.g, c.b)); if (p > 0.76) { float n = 1.0 - 0.0576 / (p + 0.24 - 0.76); c.rgb *= n / p; c.rgb = mix(vec3(n), c.rgb, 1.0 / (0.15 * (p - n) + 1.0)); } c.rgb = mix(c.rgb * 12.92, 1.055 * pow(max(c.rgb, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c.rgb)); gl_FragColor = vec4(c.rgb, c.a); }' })), qs = new THREE.Scene(); qs.add(quad);
  const old = { rt: renderer.getRenderTarget(), c: renderer.getClearColor(new THREE.Color()), a: renderer.getClearAlpha(), t: renderer.toneMapping, sh: renderer.shadowMap.enabled, ac: renderer.autoClear, time: fxTime.value };
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = false; renderer.setClearColor(0, 0); renderer.autoClear = true; fxTime.value = 1.3;
  const px = new Uint8Array(size * size * 4), cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d')!, img = g.createImageData(size, size), res = {} as Record<ItemId, string>;
  for (const id of ITEM_IDS) {
    const m = createItemModel(id); poseForIcon(id, m); scene.add(m);
    renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(out); renderer.render(qs, cam); renderer.readRenderTargetPixels(out, 0, 0, size, size, px);
    for (let y = 0; y < size; y++) img.data.set(px.subarray(y * size * 4, (y + 1) * size * 4), (size - 1 - y) * size * 4);
    g.putImageData(img, 0, 0); res[id] = cv.toDataURL('image/png'); scene.remove(m);
  }
  renderer.setRenderTarget(old.rt); renderer.setClearColor(old.c, old.a); renderer.toneMapping = old.t; renderer.shadowMap.enabled = old.sh; renderer.autoClear = old.ac; fxTime.value = old.time;
  rt.dispose(); out.dispose(); quad.geometry.dispose(); quad.material.dispose(); return res;
}
