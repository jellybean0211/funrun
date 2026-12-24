/** Renderer set-up shared by the game and by every sandbox page, so that what you see in a sandbox is what ships. */
import * as THREE from 'three';
import type { Quality } from '../core/types';

export function createRenderer(canvas: HTMLCanvasElement, quality: Quality): THREE.WebGLRenderer {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NoToneMapping;               // post.ts tone-maps (ACES-like, saturated) at the end of its chain
  r.shadowMap.enabled = true;
  r.shadowMap.type = quality === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  return r;
}
/** The race camera: a long lens slightly above the track, looking a little ahead, so that depth reads but play stays 2D. */
export const CAM = { fov: 30, dist: 21, height: 3.6, lead: 4.2, lookDown: 1.1, near: 1, far: 420 };
export function placeCamera(c: THREE.PerspectiveCamera, x: number, y: number): void {
  c.fov = CAM.fov; c.near = CAM.near; c.far = CAM.far;
  // narrow (portrait) screens pull back so that at least ~13 units of width stay visible
  const need = 13 / (2 * Math.tan(THREE.MathUtils.degToRad(CAM.fov / 2)) * c.aspect);
  const d = Math.max(CAM.dist, need);
  c.position.set(x + CAM.lead, y + CAM.height, d);
  c.lookAt(x + CAM.lead + 0.8, y + CAM.lookDown, 0);
  c.updateProjectionMatrix();
}
