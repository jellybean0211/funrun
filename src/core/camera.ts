import * as THREE from 'three';
import { placeCamera } from '../render/stage';
import type { Racer } from './types';

const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);

/** Follows the player without jitter: x is the exact interpolated position plus a smoothed offset, y follows the ground rather than every hop. */
export class RaceCamera {
  readonly cam = new THREE.PerspectiveCamera(30, 1, 1, 420);
  readonly focus = new THREE.Vector3();
  shakeOn = true;
  private off = 0; private y = 0; private lastX = 0; private trauma = 0; private zoom = 1; private t = 0; private intro = 0;
  private from = new THREE.Vector3(); private fromQ = new THREE.Quaternion(); private toP = new THREE.Vector3(); private toQ = new THREE.Quaternion();

  reset(x: number, y: number): void { this.off = 0; this.lastX = x; this.y = y; this.trauma = 0; this.zoom = 1; }
  shake(k: number): void { this.trauma = Math.min(1, this.trauma + k); }
  /** 1 = close-up on the grid, 0 = race view. */
  setIntro(k: number): void { this.intro = k; }

  update(p: Racer, alpha: number, dt: number, aspect: number): void {
    this.t += dt;
    const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha;
    const jump = x - this.lastX; this.lastX = x; if (Math.abs(jump) > 40) this.y = y;
    if (Math.abs(jump) > 3) { this.off = THREE.MathUtils.clamp(this.off - jump, -16, 16); if (Math.abs(jump) > 40) this.off = 0; } // teleport: glide over instead of cutting
    const dead = p.mode === 'dead';
    this.off = damp(this.off, dead ? 0 : p.vx > 11 ? -(p.vx - 11) * 0.1 : (11 - p.vx) * 0.02, Math.abs(this.off) > 4 ? 5 : 3, dt);
    const want = p.grounded || p.mode === 'dead' ? y + p.slope * 2 : THREE.MathUtils.clamp(this.y, y - 1.3, y + 0.3);
    this.y = damp(this.y, want, p.grounded ? 6 : 10, dt);
    this.zoom = damp(this.zoom, 1 + Math.max(0, p.vx - 12) * 0.012, 3, dt);
    const c = this.cam; c.aspect = aspect;
    placeCamera(c, x + this.off, this.y);
    c.fov *= this.zoom;
    this.focus.set(x + this.off + 3, this.y, 0);
    if (this.intro > 0) {
      this.toP.copy(c.position); this.toQ.copy(c.quaternion);
      const a = 0.35 + 0.35 * (1 - this.intro);
      const near = 1.1 / Math.min(1.2, Math.max(0.55, aspect)); this.from.set(x - 0.5 + Math.cos(a + 0.35) * 7.4 * near, y + 1.75, Math.sin(a + 0.35) * 7.4 * near);
      c.position.copy(this.from); c.lookAt(x - 0.7 - (aspect > 1 ? 1.1 : 0), y + 1.05, aspect > 1 ? 0.75 : -0.1); this.fromQ.copy(c.quaternion);
      const e = this.intro * this.intro * (3 - 2 * this.intro);
      c.position.lerpVectors(this.toP, this.from, e); c.quaternion.slerpQuaternions(this.toQ, this.fromQ, e);
    }
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    if (this.shakeOn && this.trauma > 0) {
      const s = this.trauma * this.trauma, t = this.t * 31;
      c.position.x += Math.sin(t * 1.3) * 0.34 * s; c.position.y += Math.sin(t * 1.7 + 2) * 0.3 * s; c.rotateZ(Math.sin(t + 1) * 0.022 * s);
    }
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
