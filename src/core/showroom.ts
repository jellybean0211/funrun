/** The 3D stage behind the menus: the player's cat on a round plinth in the meadow. */
import * as THREE from 'three';
import type { CatActor, CatLook, EnvView, Level, Post, Quality, ScreenId, TrackView, World } from './types';
import { createEnv } from '../env/index';
import { createTrack } from '../world/index';
import { createCat } from '../cats/index';
import { createPost } from '../render/post';
import { createWorld } from '../sim/index';
import { at, disposeTree, merge, paint, rbox, toy } from '../render/kit';
import { poseOf } from './race';

const LEVEL: Level = {
  id: 'menu', name: '', theme: 'meadow', blurb: '', difficulty: 1, startX: -70, finishX: 420, killY: -30,
  terrain: [{ points: [[-60, 0], [90, 0]], bottom: -10 }], blocks: [], platforms: [], hazards: [], pads: [], springs: [], boxes: [], coins: [],
};
const X = 12;

export class Showroom {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, 0.5, 420);
  private env: EnvView; private track: TrackView; private cat: CatActor; private pose = poseOf(); private world: World;
  post: Post; private t = 0; private focus = new THREE.Vector3(X, 0, 0); private spin = 0; private screen: ScreenId = 'title';
  private view = { x: 0, y: 0, d: 9 }; private look = new THREE.Vector3(); private drag = 0; private plinth: THREE.Object3D;

  constructor(private renderer: THREE.WebGLRenderer, readonly quality: Quality, look: CatLook) {
    this.world = createWorld(LEVEL, { seed: 1, racers: [0, 1, 2, 3].map(() => ({ isBot: true, botSkill: 0 })) });
    this.env = createEnv('meadow', { quality, renderer, length: 60, level: LEVEL });
    this.track = createTrack(LEVEL, quality);
    this.cat = createCat(look, { quality });
    this.scene.background = this.env.background; this.scene.fog = this.env.fog; this.scene.environment = this.env.envMap;
    const cyl = (r: number, h: number, bevel: number) => {
      const p = [new THREE.Vector2(0, h)]; for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; p.push(new THREE.Vector2(r - bevel + Math.sin(a) * bevel, h - bevel + Math.cos(a) * bevel)); } p.push(new THREE.Vector2(r, 0));
      return new THREE.LatheGeometry(p.reverse(), 56);
    };
    const parts = [paint(cyl(1.55, 0.26, 0.08), '#fff3da', '#ffffff'), at(paint(cyl(1.28, 0.16, 0.06), '#ffc928', '#ffd75a'), 0, 0.24, 0)];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; parts.push(at(paint(rbox(0.2, 0.12, 0.06, 0.03), i % 2 ? '#ff6b57' : '#19c3c0'), Math.sin(a) * 1.55, 0.13, Math.cos(a) * 1.55, 0, a, 0)); }
    const m = new THREE.Mesh(merge(parts), toy({ vertexColors: true, roughness: 0.4 })); m.castShadow = m.receiveShadow = true; m.position.set(X, 0, 0.1); this.plinth = m;
    this.cat.root.position.set(X, 0.4, 0.1); this.pose.mode = 'menu';
    this.scene.add(this.env.root, this.track.root, m, this.cat.root);
    this.post = createPost(renderer, this.scene, this.cam, quality); this.post.setLook(this.env.look);
  }
  /** Re-creates the render targets that leave() dropped. */
  enter(): void { if (!this.post) { this.post = createPost(this.renderer, this.scene, this.cam, this.quality); this.post.setLook(this.env.look); } }
  leave(): void { this.post?.dispose(); this.post = undefined as unknown as Post; }
  dispose(): void { this.leave(); this.cat.dispose(); this.track.dispose(); this.env.dispose(); disposeTree(this.plinth); this.scene.clear(); }
  setLook(l: CatLook): void { this.cat.setLook(l); }
  setScreen(s: ScreenId): void { this.screen = s; }
  rotate(dx: number): void { this.drag += dx; }

  update(dt: number, aspect: number): void {
    this.t += dt; const land = aspect > 1, s = this.screen;
    this.spin += this.drag * 0.012; this.drag = 0; this.spin *= Math.exp(-dt * 0.5);
    // where the cat stands on the screen, as a fraction of the half width / height
    const close = s === 'cats', hide = s === 'tracks' || s === 'howto' || s === 'settings';
    const v = this.view, k = 1 - Math.exp(-dt * 5);
    v.x += ((land ? (hide ? 0.62 : 0.42) : 0) - v.x) * k; v.y += ((land ? 0 : hide ? 0.3 : 0.36) - v.y) * k; v.d += ((land ? (close ? 7.2 : 8.4) : 10.5) - v.d) * k;
    const c = this.cam; c.fov = 30; c.aspect = aspect;
    const sway = Math.sin(this.t * 0.3) * 0.05;
    c.position.set(X + Math.sin(sway) * v.d, 1.75, Math.cos(sway) * v.d); c.lookAt(this.look.set(X, 1.18, 0));
    c.setViewOffset(1000 * aspect, 1000, -v.x * 500 * aspect, v.y * 500, 1000 * aspect, 1000); c.updateMatrixWorld();
    this.pose.modeTime = this.t; this.cat.root.rotation.y = -Math.PI / 2 + 0.28 + this.spin; this.plinth.rotation.y = this.spin;
    this.cat.update(dt, this.pose);
    this.track.update(this.world, 1, dt, X); this.env.update(dt, this.t, this.focus, c);
  }
}
