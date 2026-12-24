import * as THREE from 'three';
import type { CatActor, CatLook, CatPose, Quality } from '../core/types';
import { Cat } from './actor';
import { preloadCats } from './data';

export { CATS, HATS } from './coats';
export { preloadCats };

/** Call after `await preloadCats()`. At most 3 draw calls (body, face, hat) plus the shadow pass. */
export function createCat(look: CatLook, opts: { quality?: Quality } = {}): CatActor { return new Cat(look, opts.quality ?? 'high'); }

const shots = new Map<string, Promise<string>>();
let studio: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; cat: CatActor; timer: number } | null = null;
let queue: Promise<unknown> = Promise.resolve();
const POSE: CatPose = { mode: 'menu', modeTime: 0, vx: 0, vy: 0, slope: 0, grounded: true, boost: false, star: false, shrink: false, invuln: false };

/** A head-and-shoulders picture with a transparent background, as a PNG data URL. Cached; uses its own small renderer, which goes away when idle. */
export function portrait(look: CatLook, size = 256): Promise<string> {
  const key = `${look.cat}-${look.hat}-${size}`; let p = shots.get(key);
  if (!p) { p = preloadCats().then(() => queue = queue.then(() => shoot(look, size))) as Promise<string>; shots.set(key, p); p.catch(() => shots.delete(key)); }
  return p;
}
async function shoot(look: CatLook, size: number): Promise<string> {
  await new Promise(r => setTimeout(r, 0)); // let the page breathe between shots
  if (!studio) {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05; r.setClearColor(0, 0);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(16, 1, 0.1, 50); scene.add(new THREE.HemisphereLight('#e8f4ff', '#d8b8a0', 1.9));
    const sun = new THREE.DirectionalLight('#fff3e0', 2.7); sun.position.set(-3, 5, 6); const back = new THREE.DirectionalLight('#bfe0ff', 1.4); back.position.set(4, 3, -5); scene.add(sun, back);
    const cat = createCat(look, { quality: 'medium' }); cat.root.rotation.y = -Math.PI / 2 + 0.42; scene.add(cat.root); studio = { r, scene, cam, cat, timer: 0 };
  }
  const s = studio; clearTimeout(s.timer); s.cat.setLook(look); (s.cat as Cat).rewind(); for (let i = 0; i < 40; i++) s.cat.update(0.03, POSE); calm(s.cat);
  const tall = look.hat === 'wizard' || look.hat === 'party' ? 0.13 : look.hat === 'crown' || look.hat === 'beanie' ? 0.05 : 0; s.cam.position.set(0, 1.22 + tall, 5.35 + tall * 3.6); s.cam.lookAt(0, 1.12 + tall, 0);
  s.r.setPixelRatio(1); s.r.setSize(size, size, false); s.r.render(s.scene, s.cam); const url = s.r.domElement.toDataURL('image/png');
  s.timer = window.setTimeout(() => { if (studio !== s) return; studio = null; s.cat.dispose(); s.r.dispose(); s.r.forceContextLoss(); }, 4000);
  return url;
}
/** Portraits always have open eyes. */
const calm = (c: CatActor) => (c as Cat).openEyes();
