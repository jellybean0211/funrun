/** Renderer set-up shared by the game and by every sandbox page, so that what you see in a sandbox is what ships. */
import * as THREE from 'three';
import type { Quality } from '../core/types';

export function createRenderer(canvas: HTMLCanvasElement, quality: Quality): THREE.WebGLRenderer {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NoToneMapping;               // post.ts tone-maps (ACES-like, saturated) at the end of its chain
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  return r;
}
/** The race camera: a long lens slightly above the track, looking a little ahead, so that depth reads but play stays 2D. */
export const CAM = { fov: 30, dist: 19.5, height: 3.9, lead: 3.7, lookDown: 1.65, near: 1, far: 420 };
export function placeCamera(c: THREE.PerspectiveCamera, x: number, y: number): void {
  c.fov = CAM.fov; c.near = CAM.near; c.far = CAM.far;
  // narrow (portrait) screens pull back so that at least ~14.5 units of width stay visible
  const need = 14.5 / (2 * Math.tan(THREE.MathUtils.degToRad(CAM.fov / 2)) * c.aspect);
  const d = Math.max(CAM.dist, need);
  const half = Math.tan(THREE.MathUtils.degToRad(CAM.fov / 2)) * d * c.aspect, lead = Math.min(CAM.lead, half * 0.5 - 0.8); // the runner never sits left of a quarter of the picture
  c.position.set(x + lead, y + CAM.height, d);
  c.lookAt(x + lead + 0.8, y + CAM.lookDown, 0);
  c.updateProjectionMatrix();
}
