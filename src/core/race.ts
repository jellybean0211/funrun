/** One race: owns the world, the bots and every view of it. */
import * as THREE from 'three';
import { TICK, LANE_Z } from './constants';
import type { CatActor, CatLook, CatPose, EnvView, FxView, Input, Level, Post, Quality, Racer, SimEvent, TrackView, World } from './types';
import { createWorld, step, groundY } from '../sim/index';
import { createBot } from '../sim/bot';
import { createEnv } from '../env/index';
import { createTrack } from '../world/index';
import { createFx } from '../fx/index';
import { createCat } from '../cats/index';
import { createPost } from '../render/post';
import { rbox, paint, toy, at, merge, disposeTree } from '../render/kit';
import { RaceCamera } from './camera';

export interface RaceOpts { level: Level; looks: CatLook[]; skills: number[]; seed: number; quality: Quality; renderer: THREE.WebGLRenderer; autopilot?: number }

const nextFrame = () => new Promise<void>(r => setTimeout(r, 0));
export const poseOf = (): CatPose => ({ mode: 'idle', modeTime: 0, vx: 0, vy: 0, slope: 0, grounded: true, boost: false, star: false, shrink: false, invuln: false });

export class Race {
  world: World; scene = new THREE.Scene(); rig = new RaceCamera();
  env!: EnvView; track!: TrackView; fx!: FxView; post!: Post; cats: CatActor[] = [];
  timeScale = 1; podium: THREE.Object3D | null = null;
  onEvent: (e: SimEvent) => void = () => {};
  private bots: { think(w: World): Input }[] = []; private acc = 0; private poses: CatPose[] = []; private inputs: Input[] = [];
  private order: number[] = []; private podiumT = 0; private look = new THREE.Vector3(); private speed = 0;

  private constructor(private o: RaceOpts) {
    this.world = createWorld(o.level, { seed: o.seed, racers: o.looks.map((_, i) => ({ isBot: i > 0, botSkill: i > 0 ? o.skills[i - 1] : 0 })) });
    o.looks.forEach((_, i) => {
      this.poses.push(poseOf()); this.inputs.push({ up: false, down: false, use: false });
      this.bots.push(createBot(i, i ? o.skills[i - 1] : o.autopilot ?? 0.8, o.seed + i * 977));
    });
  }
  static async create(o: RaceOpts, progress: (k: number) => void): Promise<Race> {
    const r = new Race(o), s = r.scene;
    progress(0.1); await nextFrame();
    r.env = createEnv(o.level.theme, { quality: o.quality, renderer: o.renderer, length: o.level.finishX, level: o.level });
    s.background = r.env.background; s.fog = r.env.fog; s.environment = r.env.envMap; s.add(r.env.root);
    progress(0.45); await nextFrame();
    r.track = createTrack(o.level, o.quality); s.add(r.track.root);
    progress(0.65); await nextFrame();
    r.fx = createFx(o.level.theme, o.quality); s.add(r.fx.root);
    r.cats = o.looks.map(l => { const c = createCat(l, { quality: o.quality }); s.add(c.root); return c; });
    r.post = createPost(o.renderer, s, r.rig.cam, o.quality); r.post.setLook(r.env.look);
    const p = r.world.racers[0]; r.rig.reset(p.x, p.y);
    progress(0.8); await nextFrame();
    r.draw(0, 16 / 9);
    await o.renderer.compileAsync(s, r.rig.cam).catch(() => {});
    progress(1); await nextFrame();
    return r;
  }
  get player(): Racer { return this.world.racers[0]; }

  /** One sim tick. */
  tick(player: Input): void {
    const w = this.world;
    for (let i = 0; i < w.racers.length; i++) {
      const src = i === 0 && this.o.autopilot === undefined && w.racers[0].mode !== 'finish' ? player : this.bots[i].think(w), d = this.inputs[i];
      d.up = src.up; d.down = src.down; d.use = src.use;
    }
    step(w, this.inputs);
    for (const e of w.events) { this.track.handle(e, w); this.fx.handle(e, w); this.onEvent(e); }
  }
  /** Advances by real time; read() is called once per tick. Returns the interpolation factor. */
  advance(dt: number, read: () => Input): number {
    this.acc = Math.min(this.acc + dt * this.timeScale, 0.12);
    while (this.acc >= TICK) { this.acc -= TICK; this.tick(read()); }
    return this.acc / TICK;
  }
  update(dt: number, alpha: number, aspect: number): void {
    const w = this.world, p = this.player, vdt = dt * this.timeScale;
    if (this.podium) { this.updatePodium(dt, aspect); return; }
    this.rig.update(p, alpha, dt, aspect);
    for (let i = 0; i < w.racers.length; i++) {
      const r = w.racers[i], c = this.cats[i], q = this.poses[i];
      c.root.position.set(r.px + (r.x - r.px) * alpha, r.py + (r.y - r.py) * alpha, LANE_Z[i]);
      q.mode = r.mode; q.modeTime = r.modeTime; q.vx = r.vx; q.vy = r.vy; q.slope = r.slope; q.grounded = r.grounded;
      q.boost = r.boost > 0; q.star = r.star > 0; q.shrink = r.shrink > 0; q.invuln = r.invuln > 0 && r.mode !== 'dead';
      c.update(vdt, q);
    }
    const want = p.boost > 0 ? 0.9 : p.star > 0 ? 0.6 : Math.max(0, Math.min(0.5, (p.vx - 13) / 8));
    this.speed += (want - this.speed) * Math.min(1, dt * 6); this.post.setSpeed(this.speed);
    this.track.update(w, alpha, vdt, this.rig.focus.x);
    this.fx.update(w, alpha, vdt, this.rig.cam);
    this.env.update(vdt, w.time, this.rig.focus, this.rig.cam);
  }
  draw(dt: number, aspect: number): void { this.update(dt, 1, aspect); this.post.render(dt); }

  /** Moves the finished cats onto a podium in the run-out area. order = slots by place. */
  showPodium(order: number[]): void {
    this.order = order; this.podiumT = 0; this.post.calm();
    const lv = this.world.level, x = lv.finishX + 15, y = groundY(lv, x) ?? 0, g = new THREE.Group(); g.position.set(x, y, -0.1);
    const col = ['#ffc928', '#c9d3e6', '#e8935a'], h = [1.5, 1.0, 0.6], px = [0, -1.95, 1.95], parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      parts.push(at(paint(rbox(1.86, h[i], 1.7, 0.12), '#fff6e4', '#ffffff'), px[i], h[i] / 2, 0));
      parts.push(at(paint(rbox(1.98, 0.2, 1.82, 0.09), col[i]), px[i], h[i] - 0.05, 0));
      parts.push(at(paint(rbox(1.94, 0.16, 1.78, 0.07), col[i]), px[i], 0.08, 0));
      // paw medal on the front
      const f = 0.86, my = h[i] * 0.45;
      const dot = (r: number, dx: number, dy: number) => parts.push(at(paint(new THREE.SphereGeometry(r, 14, 10), col[i]), px[i] + dx, my + dy, f, 0, 0, 0, [1, 1, 0.4]));
      const s = i === 2 ? 0.7 : 1; dot(0.17 * s, 0, -0.06 * s); dot(0.075 * s, -0.17 * s, 0.09 * s); dot(0.08 * s, -0.06 * s, 0.18 * s); dot(0.08 * s, 0.06 * s, 0.18 * s); dot(0.075 * s, 0.17 * s, 0.09 * s);
    }
    const m = new THREE.Mesh(merge(parts), toy({ vertexColors: true, roughness: 0.35 })); m.castShadow = m.receiveShadow = true; g.add(m);
    this.podium = g; this.scene.add(g);
    order.forEach((slot, i) => {
      const c = this.cats[slot]; c.root.position.set(x + (i < 3 ? px[i] : 3.75), y + (i < 3 ? h[i] : 0), i < 3 ? 0 : 0.5);
      Object.assign(this.poses[slot], poseOf(), { mode: i < 3 ? 'win' : 'lose' });
    });
    this.fx.root.visible = true;
  }
  /** Screen area left free by the results panel; −1 = cats left, +1 = right, 0 = centre top. */
  podiumSide = -1;
  private updatePodium(dt: number, aspect: number): void {
    const t = (this.podiumT += dt), c = this.rig.cam, g = this.podium!.position;
    this.order.forEach(slot => { const q = this.poses[slot]; q.modeTime = t; this.cats[slot].update(dt, q); });
    const a = Math.sin(t * 0.25) * 0.16, land = aspect > 1, d = land ? 19 : Math.max(19, 16.4 / aspect);
    c.fov = 30; c.aspect = aspect; c.position.set(g.x + Math.sin(a) * d, g.y + 2.7, Math.cos(a) * d);
    this.look.set(g.x + (this.podiumSide ? 0.75 : 0), g.y + 1.5, 0); c.lookAt(this.look);
    c.setViewOffset(1000 * aspect, 1000, land ? -this.podiumSide * 262 * aspect : 0, land ? 0 : 290, 1000 * aspect, 1000);
    c.updateMatrixWorld();
    this.rig.focus.set(g.x, g.y, 0); this.post.setSpeed(0);
    this.track.update(this.world, 1, dt, g.x); this.fx.update(this.world, 1, dt, c); this.env.update(dt, this.world.time + t, this.rig.focus, c);
  }
  dispose(): void {
    this.cats.forEach(c => c.dispose()); this.track.dispose(); this.fx.dispose(); this.env.dispose(); this.post.dispose();
    if (this.podium) disposeTree(this.podium); this.scene.clear();
  }
}
