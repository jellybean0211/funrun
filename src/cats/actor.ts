/** The living cat: a skeleton posed in code, one pose function per mode, cross-faded, then finished with springs. */
import * as THREE from 'three';
import type { CatActor, CatLook, CatPose, Quality } from '../core/types';
import { ARM_OUT, BONE, BONES, KIT } from './rig';
import { catGeometry } from './data';
import { COATS } from './coats';
import { applyCoat, bodyMaterial, createUniforms, faceMaterial, type CatUniforms } from './material';
import { hatGeometry, hatMaterial, HAT_FIT, type HatFit } from './hats';
import { MODES, blank, KEYS, POSES, type Clock, type ModeId, type P } from './poses';

const { sin, cos, abs, min, max, exp, PI, sqrt, atan2 } = Math;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const rest = (n: string) => BONES[BONE[n]].p;

/** Damped spring, stable for any dt because it is stepped at 240 Hz at most. */
class Spring { x = 0; v = 0; constructor(public k: number, public c: number) {} step(target: number, dt: number): number { this.v += ((target - this.x) * this.k - this.v * this.c) * dt; this.x += this.v * dt; return this.x; } }

const inverses = BONES.map(b => new THREE.Matrix4().makeTranslation(-b.p[0], -b.p[1], -b.p[2]));
const SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 2.4);
const tq = new THREE.Quaternion(), tq2 = new THREE.Quaternion(), hq = new THREE.Quaternion(), te = new THREE.Euler(), H = new THREE.Vector3(), F = new THREE.Vector3(), K = new THREE.Vector3(), D = new THREE.Vector3(), A = new THREE.Vector3(), pole = new THREE.Vector3();

const zq = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a), OUT_L = zq(-ARM_OUT), OUT_R = zq(ARM_OUT), ARM_L = [BONE.armL, BONE.foreL, BONE.handL], ARM_R = [BONE.armR, BONE.foreR, BONE.handR];
interface Leg { hip: THREE.Vector3; v1: THREE.Vector3; v2: THREE.Vector3; n1: THREE.Vector3; n2: THREE.Vector3; foot: THREE.Vector3; a: number; b: number; leg: THREE.Bone; shin: THREE.Bone; ft: THREE.Bone }

export class Cat implements CatActor {
  root = new THREE.Group();
  private pop = new THREE.Group(); private spinNode = new THREE.Group(); private turn = new THREE.Group(); private hat: THREE.Mesh | null = null; private hatNode = new THREE.Group();
  private bones: THREE.Bone[]; private skeleton: THREE.Skeleton; private body: THREE.SkinnedMesh; private face: THREE.Mesh; private u: CatUniforms;
  private look: CatLook | null = null; private lod: 0 | 1; private hi: boolean; private fit: HatFit = HAT_FIT.mochi; private flopL = 0; private flopR = 0;
  private w: Record<ModeId, number> = {} as Record<ModeId, number>; private t: Record<ModeId, number> = {} as Record<ModeId, number>;
  private out: P = blank(); private tmp: P = blank(); private clock: Clock = { t: 0, time: 0, phase: 0, speed: 0, vx: 0, vy: 0, k: 0, gallop: 0, slope: 0, seed: 0 };
  private legs: Leg[]; private started = false; private seed: number;
  // follow-through
  private sEar = new Spring(260, 15); private sEar2 = new Spring(170, 9); private sTail = [0, 1, 2].map(i => new Spring(130 - i * 34, 13 - i * 2.6)); private sTailY = [0, 1, 2].map(i => new Spring(130 - i * 34, 13 - i * 2.6));
  private sCheek = new Spring(420, 15); private sBelly = new Spring(330, 14); private sHat = new Spring(200, 8.5); private sHatX = new Spring(200, 8.5); private sSq = new Spring(330, 17); private sSize = new Spring(260, 15); private sHeadY = new Spring(160, 16); private sLean = new Spring(90, 14);
  private headY = 0; private headV = 0; private lastVx = 0; private accX = 0; private spin = 0; private yaw = 0; private popV = 0; private lastMode: ModeId | '' = ''; private lastVy = 0;
  private blinkT: number; private blink = 0; private blink2 = false; private rnd: number; private star = 0; private flash = 0; private time = 0; private gx = 0; private gy = 0; private lookK = 0; private lookYaw = 0; private lookPitch = 0; private tilt = 0; private bearing = 0; private aim = 0; private rise = 0;

  constructor(look: CatLook, quality: Quality = 'high') {
    this.lod = quality === 'low' ? 1 : 0; this.hi = quality === 'high'; this.seed = Math.random() * 10; this.rnd = this.seed; this.blinkT = 1 + this.seed * 0.3; this.sSize.x = 1; this.sSq.x = 1;
    for (const m of MODES) { this.w[m] = 0; this.t[m] = 0; }
    this.bones = BONES.map(b => { const o = new THREE.Bone(); o.name = b.name; return o; });
    BONES.forEach((b, i) => { const o = this.bones[i]; if (b.parent) { const q = rest(b.parent); const k = b.name === 'spine' ? KIT.spine : b.name === 'chest' ? KIT.chest : b.name === 'head' ? KIT.neck : 1; o.position.set(b.p[0] - q[0], (b.p[1] - q[1]) * k, b.p[2] - q[2]); this.bones[BONE[b.parent]].add(o); } else o.position.set(...b.p); });
    this.skeleton = new THREE.Skeleton(this.bones, inverses);
    this.u = createUniforms();
    const g = catGeometry(look.cat, this.lod), head = this.b('head'), hp = rest('head');
    this.body = new THREE.SkinnedMesh(g.body, undefined as unknown as THREE.Material); this.body.castShadow = this.body.receiveShadow = true; this.body.boundingSphere = SPHERE; this.body.name = 'cat-body';
    this.face = new THREE.Mesh(g.face, faceMaterial(this.u)); this.face.position.set(-hp[0], -hp[1], -hp[2]); this.face.receiveShadow = true; this.face.name = 'cat-face';
    // the camera tells where the audience is, so that both eyes stay in view wherever the cat is on the screen
    this.body.onBeforeRender = (_r, _s, cam) => { const a = cam.matrixWorld.elements, b = this.root.matrixWorld.elements; this.bearing = clamp(atan2(a[12] - b[12], a[14] - b[14]) - 0.14, -0.4, 0.4); };
    head.add(this.face, this.hatNode);
    this.turn.add(this.bones[0], this.body); this.body.bind(this.skeleton, new THREE.Matrix4());
    this.turn.position.y = -0.62; this.spinNode.position.y = 0.62; this.spinNode.add(this.turn); this.pop.add(this.spinNode); this.root.add(this.pop); this.root.name = 'cat';
    this.legs = (['L', 'R'] as const).map(n => {
      const v = (s: string) => new THREE.Vector3(...rest(s + n)), hip = v('leg'), kn = v('shin'), ft = v('foot'), v1 = kn.clone().sub(hip), v2 = ft.clone().sub(kn);
      return { hip: hip.clone().sub(new THREE.Vector3(...rest('hips'))), v1, v2, n1: v1.clone().normalize(), n2: v2.clone().normalize(), foot: ft, a: v1.length() * KIT.leg, b: v2.length() * KIT.leg, leg: this.b('leg' + n), shin: this.b('shin' + n), ft: this.b('foot' + n) };
    });
    for (const n of ['L', 'R']) { this.b('hand' + n).scale.setScalar(KIT.hand); this.b('foot' + n).scale.setScalar(KIT.foot); }
    this.setLook(look);
  }
  private b(n: string): THREE.Bone { return this.bones[BONE[n]]; }

  setLook(look: CatLook): void {
    const old = this.look; this.look = { ...look };
    if (old?.cat !== look.cat) {
      const g = catGeometry(look.cat, this.lod), c = COATS[look.cat]; this.body.geometry = g.body; this.face.geometry = g.face; applyCoat(this.u, c);
      (this.body.material as THREE.Material | undefined)?.dispose(); this.body.material = bodyMaterial(this.u, c, this.hi); this.fit = HAT_FIT[look.cat]; this.flopL = c.flop?.[0] ?? 0; this.flopR = c.flop?.[1] ?? 0;
      if (old) this.popV += 3.2;
    }
    if (old?.hat !== look.hat || old?.cat !== look.cat) {
      if (this.hat) { this.hatNode.remove(this.hat); this.hat = null; }
      const h = hatGeometry(look.hat, this.lod);
      if (h) { this.hat = new THREE.Mesh(h.geometry, hatMaterial(this.u)); this.hat.castShadow = true; this.hat.receiveShadow = true; this.hatNode.add(this.hat); this.sHat.v += 6; if (old) this.popV += 1.2; }
    }
  }
  dispose(): void { this.root.removeFromParent(); (this.body.material as THREE.Material).dispose(); (this.face.material as THREE.Material).dispose(); this.skeleton.dispose(); }

  private rand(): number { this.rnd = (this.rnd * 16807.13 + 0.3719) % 1; return this.rnd; }

  update(dtIn: number, pose: CatPose): void {
    const dt = clamp(dtIn, 0, 0.05), c = this.clock, u = this.u; this.time += dt;
    let mode: ModeId = pose.mode; if (mode === 'run' && pose.boost) mode = 'gallop';
    if (mode === 'finish' && abs(pose.vx) > 2.5) mode = 'finishRun';
    const speed = abs(pose.vx);
    // clocks: distance drives the legs
    c.time = this.time; c.vx = pose.vx; c.vy = pose.vy; c.slope = pose.grounded ? pose.slope : 0; c.seed = this.seed; c.speed += (speed - c.speed) * (1 - exp(-dt * 14)); c.k = clamp(c.speed / 11, 0, 1.8);
    c.phase = (c.phase + dt * speed / (0.8 + 1.65 * min(1.45, speed / 11))) % 1000;
    if (mode !== this.lastMode) { if (this.lastMode !== '') this.enter(mode); this.lastMode = mode; }
    // cross-fade
    const rate = mode === 'hit' ? 26 : mode === 'jump' || mode === 'slide' || mode === 'wall' ? 19 : 13, snap = !this.started; let sum = 0;
    for (let i = 0; i < MODES.length; i++) { const m = MODES[i]; const target = m === mode ? 1 : 0; let v = snap ? target : this.w[m] + (target - this.w[m]) * (1 - exp(-dt * rate)); if (v < 0.004 && !target) v = 0; this.w[m] = v; sum += v; this.t[m] = m === mode ? (m === 'finishRun' || m === 'gallop' ? this.t[m] + dt : pose.modeTime) : this.t[m] + dt; }
    this.started = true;
    const o = this.out, q = this.tmp; for (let k = 0; k < KEYS.length; k++) o[KEYS[k]] = 0;
    for (let i = 0; i < MODES.length; i++) {
      const m = MODES[i], w = this.w[m] / sum; if (w <= 0) continue; for (let k = 0; k < KEYS.length; k++) q[KEYS[k]] = 0; q.pupil = 1; q.smile = 0.8; q.sq = 1; q.headS = 1;
      c.t = this.t[m]; POSES[m](q, c); for (let k = 0; k < KEYS.length; k++) { const n = KEYS[k]; o[n] += q[n] * w; }
    }
    this.finish(dt, pose, mode);
    // star, invulnerability
    this.star += ((pose.star ? 1 : 0) - this.star) * (1 - exp(-dt * 10)); u.uStar.value = this.star; u.uTime.value = this.time;
    const fl = pose.invuln && !pose.star && mode !== 'dead' ? 0.55 * Math.pow(0.5 + 0.5 * sin(this.time * 24), 2) : 0; this.flash += (fl - this.flash) * (1 - exp(-dt * 40)); u.uFlash.value = this.flash;
  }

  private enter(m: ModeId): void {
    const l = this.lastMode;
    if (m === 'jump') this.sSq.v += 4.2;
    if ((l === 'fall' || l === 'jump') && (m === 'run' || m === 'gallop' || m === 'slide' || m === 'finishRun' || m === 'finish')) this.sSq.v -= clamp(-this.lastVy * 0.32, 2.5, 7.5);
    if (m === 'slide' || m === 'wall') this.sSq.v -= 2.5;
    if (l === 'dead') { this.sSize.x = 0.02; this.sSize.v = 9; }
    if (m === 'gallop') this.sSq.v -= 3;
  }

  private finish(dt: number, pose: CatPose, mode: ModeId): void {
    const o = this.out, u = this.u, time = this.time, n = max(1, Math.ceil(dt * 240)), h = dt / n;
    // what the head feels: its own bobbing plus the flight
    const hy = o.y + o.sq * 0.6, hv = dt > 0 ? (hy - this.headY) / dt : 0; this.headY = hy; this.headV += (clamp(hv, -6, 6) - this.headV) * (1 - exp(-dt * 30));
    const ax = dt > 0 ? clamp((pose.vx - this.lastVx) / dt, -120, 120) : 0; this.lastVx = pose.vx; this.accX += (ax - this.accX) * (1 - exp(-dt * 14));
    if (!pose.grounded) this.lastVy = pose.vy;
    const flight = pose.grounded ? 0 : clamp(pose.vy / 20, -1.3, 1.3), vv = clamp(this.headV * 0.22 + flight * 0.55, -1, 1), lean = clamp(this.accX * 0.006, -0.3, 0.3);
    const size = mode === 'dead' ? 0 : pose.shrink ? 0.55 : 1; const sq = o.sq; if (this.popV) { this.sSq.v -= this.popV; this.popV = 0; }
    for (let i = 0; i < n; i++) {
      this.sEar.step(vv, h); this.sEar2.step(this.sEar.x, h); this.sCheek.step(-vv, h); this.sBelly.step(-vv, h); this.sHat.step(vv, h); this.sHatX.step(clamp(-o.headX - this.accX * 0.004, -0.4, 0.4), h); this.sSq.step(1, h); this.sHeadY.step(o.headY, h); this.sLean.step(lean, h);
      let a = vv, b = o.tailY; for (let j = 0; j < 3; j++) { a = this.sTail[j].step(a, h); b = this.sTailY[j].step(b, h); }
      if (mode === 'dead') { this.sSize.x = max(0, this.sSize.x - h * 11); this.sSize.v = 0; } else this.sSize.step(size, h);
    }
    const s = max(0.001, this.sSize.x) * KIT.all, S = clamp(this.sSq.x, 0.62, 1.4) * sq, W = 1 / sqrt(S); this.pop.scale.set(s * W, s * S, s * W); this.root.visible = !(mode === 'dead' && s < 0.02);
    // whole-body turns that must not be cross-faded: wind down the short way
    if (mode === 'hit') this.spin = o.spin; else { let r = this.spin % (2 * PI); if (r > PI) r -= 2 * PI; if (r < -PI) r += 2 * PI; this.spin = r * exp(-dt * 16); }
    if (mode === 'finish' || mode === 'win') this.yaw = o.spinY; else { let r = this.yaw % (2 * PI); if (r > PI) r -= 2 * PI; if (r < -PI) r += 2 * PI; this.yaw = r * exp(-dt * 12); }
    this.spinNode.rotation.set(0, PI / 2 - o.face + this.yaw, 0); this.turn.rotation.x = 0;
    this.spinNode.rotation.order = 'YXZ'; this.spinNode.rotation.x = this.spin; this.spinNode.position.y = 0.62 + o.lift; this.spinNode.rotation.z = 0;

    // slopes: crawling and sliding cats lie on them, running cats lean a little and place their feet
    { const sl = pose.grounded ? clamp(pose.slope, -1.2, 1.2) : 0, want = Math.atan(sl) * (mode === 'slide' || mode === 'gallop' || mode === 'hit' ? 1 : 0.42), k = 1 - exp(-dt * 16); this.tilt += (want - this.tilt) * k; this.rise += ((sl - Math.tan(want)) - this.rise) * k; this.pop.rotation.z = this.tilt; }

    // look-at: eyes first, then the head follows a little
    let gx = o.gx, gy = o.gy, ly = 0, lp = 0;
    if (pose.lookAt) { A.copy(pose.lookAt); this.turn.updateWorldMatrix(true, false); this.turn.worldToLocal(A); A.y -= 1.05; const yw = atan2(A.x, A.z), pt = atan2(A.y, Math.hypot(A.x, A.z)); if (abs(yw) < 2.2) { ly = clamp(yw, -0.8, 0.8) * 0.65; lp = clamp(-pt, -0.5, 0.5) * 0.6; gx = clamp((yw - ly) * 1.4, -0.9, 0.9); gy = clamp((pt + lp) * 1.4, -0.7, 0.7); } this.lookK += (1 - this.lookK) * (1 - exp(-dt * 6)); } else this.lookK *= exp(-dt * 6);
    const lk = 1 - exp(-dt * 9); this.lookYaw += (ly - this.lookYaw) * lk; this.lookPitch += (lp - this.lookPitch) * lk;
    this.gx += (gx - this.gx) * (1 - exp(-dt * 22)); this.gy += (gy - this.gy) * (1 - exp(-dt * 22));

    const race = mode !== 'menu' && mode !== 'win' && mode !== 'lose'; this.aim += ((race ? this.bearing * 0.85 : 0) - this.aim) * (1 - exp(-dt * 7));

    // torso
    const B = this.bones, hips = B[BONE.hips], hp = BONES[0].p, cx = this.sLean.x;
    hips.position.set(hp[0] + o.x, hp[1] - KIT.hipDrop + o.y, hp[2] + o.z); hips.rotation.set(o.hipX, o.hipY, o.hipZ);
    this.rot('spine', o.spX + cx * 0.4, o.spY, o.spZ); this.rot('chest', o.chX + cx * 0.4, o.chY, o.chZ); const br = 1 + o.breath; B[BONE.bust].scale.set(br * KIT.wide, KIT.bust, br);
    const belly = B[BONE.belly], bp = BONES[BONE.belly].p, sp = BONES[BONE.spine].p; belly.position.set(bp[0] - sp[0], bp[1] - sp[1] + this.sBelly.x * 0.05, bp[2] - sp[2] - o.flat * 0.09); { const bs = 1 + o.breath * 1.2; belly.scale.set(bs + o.flat * 0.08, bs, bs * (1 - 0.35 * o.flat)); }
    const head = B[BONE.head]; head.rotation.set(o.headX + this.lookPitch * this.lookK - cx * 0.6, this.sHeadY.x + this.aim + this.lookYaw * this.lookK, o.headZ); { const v = this.sCheek.x * -0.06, hs = clamp(o.headS + v, 0.62, 1.2), hw = KIT.head / sqrt(hs); head.scale.set(hw, hs * KIT.head, hw); }
    this.rot('jaw', o.mouth * 0.42, 0, 0);
    for (let i = 0; i < 2; i++) { const cb = B[i ? BONE.cheekR : BONE.cheekL], r = BONES[i ? BONE.cheekR : BONE.cheekL].p, hd = BONES[BONE.head].p; cb.position.set(r[0] - hd[0], r[1] - hd[1] + this.sCheek.x * 0.055 + o.cheek * 0.02, r[2] - hd[2]); }
    // ears: back at speed, dragged by the wind, tips last
    const e2 = -this.sEar2.x * 0.95;
    this.rot('earL', o.earX - abs(this.sEar.x) * 0.1 + this.sEar.x * -0.25, 0, -(o.earZ + o.earL) + this.sEar.x * 0.5); this.rot('earR', o.earX - abs(this.sEar.x) * 0.1 + this.sEar.x * -0.25, 0, o.earZ + o.earR - this.sEar.x * 0.5);
    this.rot('tipL', o.earX * 0.55 + e2 * 0.3 + this.flopL * (1.35 + e2 * 0.7), 0, this.sEar2.x * 0.5 - o.earZ * 0.4); this.rot('tipR', o.earX * 0.55 + e2 * 0.3 + this.flopR * (1.35 + e2 * 0.7), 0, -this.sEar2.x * 0.5 + o.earZ * 0.4);

    // the cowlick bobs, and tucks away under a hat
    { const hid = this.look!.hat, tuck = hid === 'none' || hid === 'shades' || hid === 'bow' || hid === 'headphones' || hid === 'flower' ? 1 : 0.12, t = B[BONE.tuft]; this.rot('tuft', this.sEar2.x * -0.5 + cx * -1.2, 0, this.sEar.x * 0.25); t.scale.set(tuck, tuck * (1 + clamp(this.sEar.x, -0.5, 0.5) * 0.3), tuck); t.position.y = BONES[BONE.tuft].p[1] - rest('head')[1] - (tuck < 1 ? 0.04 : 0); }
    // limbs
    const ao = 0.08 + (COATS[this.look!.cat].armOut ?? 0); this.arm(0, o.aLs, o.aLt, o.aLr + ao, o.aLe, o.aLh); this.arm(1, o.aRs, -o.aRt, -o.aRr - ao, o.aRe, o.aRh);
    for (let i = 0; i < 4; i++) { const n = i < 2 ? (i ? 'foreR' : 'foreL') : i > 2 ? 'handR' : 'handL', r = BONES[BONE[n]], q = rest(r.parent!), e = 1.04 + o.aLen * 1.12; B[BONE[n]].position.set((r.p[0] - q[0]) * e, (r.p[1] - q[1]) * e, (r.p[2] - q[2]) * e); } // arms reach past the big head
    const fr = this.rise * cos(o.face); this.leg(this.legs[0], hips, o.fLx, o.fLy + o.fLz * fr, o.fLz, o.fLp - fr * 0.6); this.leg(this.legs[1], hips, -o.fRx, o.fRy + o.fRz * fr, o.fRz, o.fRp - fr * 0.6);

    // tail: a travelling wave over the pose, with lag
    for (let i = 0; i < 6; i++) { const sL = this.sTail[i >> 1].x, yL = this.sTailY[i >> 1].x, wv = sin(time * o.tailW - i * 0.75) * o.tailA; this.rot('tail' + i, (i ? 0 : o.tailX) + o.tailC + wv * o.tailV + sL * (0.12 + i * 0.05), 0, 0); B[BONE.tail0 + i].rotation.y = yL * 0.3 + wv; B[BONE.tail0 + i].rotation.z = wv * (i < 2 ? 0 : -0.9) - yL * (i < 2 ? 0 : 0.25); }

    // hat
    const f = this.fit; if (this.hat) { const id = this.look!.hat, hf = f[id as keyof typeof f] ?? f.base, wob = id === 'shades' || id === 'headphones' || id === 'cap' || id === 'beanie' || id === 'flower' ? 0.14 : 0.85; this.hatNode.position.set(hf[0], hf[1] - rest('head')[1] + max(0, -this.sHat.x) * 0.035 * wob, hf[2]); this.hatNode.scale.setScalar(hf[3]); this.hatNode.rotation.set((hf[4] ?? 0) + this.sHatX.x * 0.5 * wob, 0, (hf[5] ?? 0) + (this.sHat.x * 0.10 + this.sHeadY.v * 0.012) * wob); }

    // face
    this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = this.blink2 ? 1.6 + this.rand() * 3.2 : 0.001 + (this.rand() < 0.25 ? 0.24 : 1.8 + this.rand() * 3); this.blink2 = !this.blink2; this.blink = 1; }
    this.blink = max(0, this.blink - dt * 6.5); const bl = o.dizzy > 0.4 ? 0 : clamp(sin(this.blink * PI) * 1.25, 0, 1);
    const L = u.uLid.value as THREE.Vector4; L.set(max(o.lidL, bl), max(o.lidR, bl), o.happy, o.tilt);
    (u.uGaze.value as THREE.Vector4).set(this.gx, this.gy, o.pupil, o.dizzy); (u.uMouth.value as THREE.Vector4).set(clamp(o.mouth, 0, 1.1), o.smile, 0, o.wide);
    (u.uSway.value as THREE.Vector2).set(-min(0.09, this.clock.speed * 0.005) + cx * 0.1, this.sCheek.x * 0.05 + sin(time * 31) * min(1, this.clock.speed / 14) * 0.006);
  }
  /** Restarts the idle clock, for pictures. */
  rewind(): void { this.time = 0; this.blink = 0; this.blinkT = 9; }
  openEyes(): void { const v = this.u.uLid.value as THREE.Vector4; v.x = v.y = v.z = 0; }
  private rot(n: string, x: number, y: number, z: number): void { this.bones[BONE[n]].rotation.set(x, y, z); }

  private arm(i: 0 | 1, swing: number, twist: number, raise: number, elbow: number, hand: number): void {
    const out = i ? OUT_R : OUT_L, back = i ? OUT_L : OUT_R, n = i ? ARM_R : ARM_L, s = i ? 1 : -1; // `out` lets the baked arm hang down again
    this.bones[n[0]].quaternion.setFromEuler(te.set(swing, twist, raise)).multiply(out);
    this.bones[n[1]].quaternion.copy(back).multiply(tq.setFromEuler(te.set(-elbow, elbow * 0.35 * s, 0))).multiply(out);
    this.bones[n[2]].quaternion.copy(back).multiply(tq.setFromEuler(te.set(hand, 0, 0))).multiply(out);
  }
  /** Two-bone leg: the foot is placed in body space, the knee bends forward, and the leg stretches when it must. */
  private leg(l: Leg, hips: THREE.Bone, x: number, y: number, z: number, pitch: number): void {
    const cp = cos(pitch), sp = sin(pitch); y += max(0, -0.075 - min(-0.03 * cp - 0.195 * sp, -0.075 * cp + 0.07 * sp, -0.075 * cp - 0.14 * sp)); // toes never dig into the ground
    hq.copy(hips.quaternion); tq.copy(hq).invert(); H.copy(l.hip);
    F.set(l.foot.x + x, l.foot.y + y, l.foot.z + z).sub(hips.position).applyQuaternion(tq); // target in hip space
    D.subVectors(F, H); const reach = l.a + l.b, len = D.length(), st = clamp(len / (reach * 0.985), 1, 1.55), a = l.a * st, b = l.b * st, d = clamp(len, abs(a - b) + 0.002, a + b - 0.0005); D.divideScalar(len || 1);
    const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sa = sqrt(max(0, 1 - ca * ca)); pole.set(l.hip.x * 0.8, 0, 1).applyQuaternion(tq2.identity()); pole.addScaledVector(D, -pole.dot(D)).normalize();
    K.copy(H).addScaledVector(D, a * ca).addScaledVector(pole, a * sa); F.copy(H).addScaledVector(D, d);
    A.subVectors(K, H).normalize(); l.leg.quaternion.setFromUnitVectors(l.n1, A); A.subVectors(F, K).normalize(); tq2.setFromUnitVectors(l.n2, A); // shin in hip space
    l.shin.quaternion.copy(l.leg.quaternion).invert().multiply(tq2); l.shin.position.copy(l.v1).multiplyScalar(st * KIT.leg); l.ft.position.copy(l.v2).multiplyScalar(st * KIT.leg);
    te.set(pitch, 0, 0); tq.setFromEuler(te); l.ft.quaternion.copy(hq).multiply(tq2).invert().multiply(tq);
  }
}
