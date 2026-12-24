/**
 * Everything that sparkles. createFx() draws from world state (trails, shields, projectiles, auras) and from events (bursts).
 * All sprites share one draw call, all ribbons, threads, bolts and beams another, stickers (comic words, ghost, alert) a third.
 */
import '@fontsource/lilita-one/400.css';
import * as THREE from 'three';
import { BUBBLE_TIME, LANE_Z, RACERS, SHRINK_TIME, STAR_TIME } from '../core/constants';
import type { FxView, ItemId, Projectile, Quality, Racer, SimEvent, ThemeId, World } from '../core/types';
import { ITEM_IDS } from '../core/types';
import { rng } from '../render/kit';
import { CELL as K, STICK, makeAtlas, makeStickers } from './atlas';
import { NO_FLOOR, STYLE, Sprites, Strips, col, fxTime, type Spec } from './batch';
import { createItemModel, createLidBox, propMat, shieldGeo, starGeo } from './items';
import { bubbleMaterial, sat, ss } from './model';
import { P, RAIN, themeFx } from './specs';

export { createItemModel } from './items';
export { renderItemIcons } from './icons';

const HN = 30, HSTEP = 0.42, TN = 44;                     // trail samples per racer, thread samples per yarn ball
const NEON = [4, 7, 6, 4, 2], LINES = [-0.42, 0.5], SIDES = [-0.45, 0.45], MOUSE = [-0.3, 0.28];
const S = Math.sin, back = (t: number) => { const u = t - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
const hash = (n: number) => { const v = Math.sin(n * 127.1 + 11.3) * 43758.5453; return v - Math.floor(v); };
const C = {
  white: col('#ffffff'), shadow: col('#1b1238'), hot: col('#fff1b0', 1.7), fl0: col('#ffb81f', 1.12), fl1: col('#ff3315', 1.0), cat0: col('#b8f52e', 1.05), cat1: col('#12a85a', 0.95),
  dive0: col('#eaffff', 1.3), dive1: col('#54c8ff'), yarn0: col('#ff8aa2'), yarn1: col('#b81f50'), bolt: col('#7a8cff', 1.8), boltY: col('#ffd23a', 1.8), beam0: col('#fff6c0', 1.3), beam1: col('#8fe8ff', 1.1),
  gold: col('#ffd84a', 1.5), gold2: col('#ff9a1a'), pinkA: col('#ffd3e6', 1.3), pinkB: col('#ff6fae'), cyanA: col('#d8fbff', 1.4), cyanB: col('#38c4ff', 1.1), green0: col('#a6ff6a', 1.3), green1: col('#14b05e'), purple: col('#b48cff', 1.4), gust: col('#cfd6ff'),
};
interface Slot {
  x: number; y: number; hx: Float32Array; hy: Float32Array; hn: number; dist: number; acc: number; boost: number; star: number; dive: number; diving: boolean; zoom: boolean; bub: number; bubPop: boolean; hadBub: boolean;
  dizzy: number; storm: number; zapT: number; ringT: number; place: number; pop: number; popItem: ItemId | null; held: Partial<Record<ItemId, THREE.Object3D>>; lid: number; streakAcc: number; midH: number; diveT: number;
}
interface Flying { o: THREE.Object3D; id: number; seen: boolean; kind: 'yarn' | 'mouse'; tx: Float32Array; ty: Float32Array; tn: number; acc: number; spin: number; age: number }
interface TrapView { o: THREE.Object3D; id: number; seen: boolean; age: number; glint: number }
interface Bolt { t: number; x: number; y: number; z: number; slot: number; seed: number; h: number }
interface Ghost { t: number; x: number; y: number; z: number }
interface Word { t: number; id: number; x: number; y: number; z: number; slot: number; rot: number; k: number }

/** The atlases outlive a race: a rematch does not compute them again. */
const atlases = new Map<string, THREE.Texture>(), cached = (k: string, f: () => THREE.Texture) => { let t = atlases.get(k); if (!t) atlases.set(k, (t = f())); return t; };
/** A ring lying on the ground, seen at a grazing angle. */
const flat = (s: Spec, ratio: number): Spec => ({ ...s, size: s.size * ratio, aspect: 1 / ratio });

export function createFx(theme: ThemeId, quality: Quality): FxView {
  const q = quality === 'low' ? 0.5 : quality === 'medium' ? 0.75 : 1, th = themeFx(theme), rnd = rng(20261224), R = (a: number, b: number) => a + (b - a) * rnd();
  const root = new THREE.Group(); root.name = 'fx';
  const sp = new Sprites(quality === 'low' ? 420 : quality === 'medium' ? 700 : 1000, cached('a' + quality, () => makeAtlas(quality === 'low' ? 64 : 128)), rnd), st = new Strips(quality === 'low' ? 420 : 640), wo = new Sprites(1, cached('s' + quality, () => makeStickers(quality === 'low' ? 256 : 512)), rnd, true, 24);
  wo.mesh.renderOrder = 24; root.add(sp.mesh, st.mesh, wo.mesh);
  // puffy 3D stars: dizzy cats and impacts
  const MS = quality === 'low' ? 28 : 44, stars = new THREE.InstancedMesh(starGeo(), propMat(), MS); stars.instanceMatrix.setUsage(THREE.DynamicDrawUsage); stars.frustumCulled = false; root.add(stars);
  const sv = new Float32Array(MS * 9); let svi = 0;       // free-flying: x y z vx vy vz age life size
  // shields
  const shMat = bubbleMaterial(true, fxTime), shields = new THREE.InstancedMesh(shieldGeo().clone(), shMat, RACERS), shA = new THREE.InstancedBufferAttribute(new Float32Array(RACERS * 4), 4); shA.setUsage(THREE.DynamicDrawUsage); shields.geometry.setAttribute('aS', shA); shields.instanceMatrix.setUsage(THREE.DynamicDrawUsage); shields.frustumCulled = false; shields.renderOrder = 22; root.add(shields);
  const hide = <T extends THREE.Object3D>(o: T): T => { o.visible = false; root.add(o); return o; };
  const fly: Flying[] = []; for (const kind of ['yarn', 'mouse'] as const) for (let i = 0; i < 4; i++) { const o = hide(createItemModel(kind)); if (kind === 'yarn') (o.userData.tail as THREE.Object3D).visible = false; fly.push({ o, id: -1, seen: false, kind, tx: new Float32Array(TN), ty: new Float32Array(TN), tn: 0, acc: 0, spin: 0, age: 0 }); }
  const traps: TrapView[] = [...Array(12)].map(() => ({ o: hide(createItemModel('cucumber')), id: -1, seen: false, age: 0, glint: 0 }));
  const clouds = LANE_Z.map(() => hide(createItemModel('storm'))), lids = [0, 1].map(() => ({ o: hide(createLidBox()), t: 9, slot: 0, dir: 1 }));
  const slots: Slot[] = LANE_Z.map(() => ({ x: 0, y: 0, hx: new Float32Array(HN), hy: new Float32Array(HN), hn: 0, dist: 0, acc: 0, boost: 0, star: 0, dive: 0, diving: false, zoom: false, bub: 0, bubPop: false, hadBub: false, dizzy: 0, storm: 0, zapT: 0, ringT: 0, place: 0, pop: 9, popItem: null, held: Object.fromEntries(ITEM_IDS.map(id => [id, hide(createItemModel(id))])), lid: 9, streakAcc: 0, midH: 0.85, diveT: 0 }));
  const bolts: Bolt[] = [...Array(6)].map(() => ({ t: 9, x: 0, y: 0, z: 0, slot: -1, seed: 0, h: 9 })), ghosts: Ghost[] = LANE_Z.map(() => ({ t: 9, x: 0, y: 0, z: 0 })), words: Word[] = [...Array(6)].map(() => ({ t: 9, id: 0, x: 0, y: 0, z: 0, slot: -1, rot: 0, k: 1 }));
  const beams = LANE_Z.map(() => ({ t: 9, x: 0, y: 0 })), arcs = { t: 9, ax: 0, ay: 0, bx: 0, by: 0 };
  const jobs: { t: number; f: () => void }[] = [];        // delayed bursts (event driven, a handful at a time)
  const mx = new Float32Array(RACERS), my = new Float32Array(RACERS); let camX = 0, camY = 0, camSet = false, show = 0, showT = 0, showX = 0, starN = 0, lastTime = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), V2 = new THREE.Vector3();

  const n = (c: number) => Math.max(1, Math.round(c * q)), near = (x: number, m = 17) => !camSet || Math.abs(x - camX) < m, later = (t: number, f: () => void) => { if (jobs.length < 40) jobs.push({ t, f }); };
  const lane = (s: number) => LANE_Z[s] ?? 0;
  /** Radial burst: `up` lifts the fan, `flat` squeezes it. */
  const burst = (s: Spec, c: number, x: number, y: number, z: number, v0: number, v1: number, up = 0, flat = 1, k = 1, vx = 0) => { const m = n(c), a0 = rnd() * 6.283; for (let i = 0; i < m; i++) { const a = a0 + ((i + rnd() * 0.6) / m) * 6.283, v = R(v0, v1); sp.emit(s, x + Math.cos(a) * 0.12, y + S(a) * 0.12, z + R(-0.25, 0.25), Math.cos(a) * v + vx, S(a) * v * flat + up, R(-1, 1), k); } };
  const one = (s: Spec, x: number, y: number, z: number, k = 1, a: THREE.Color | null = null, b: THREE.Color | null = null) => { sp.tint = a; sp.tintB = b; sp.emit(s, x, y, z, 0, 0, 0, k); sp.tint = sp.tintB = null; };

  const glintF: Spec = { ...P.glint, follow: true }, bubF: Spec = { ...P.dot, g: -4, follow: true, alpha: 0.7 }, flashF: Spec = { ...P.flash, follow: true, size: 1.5 }, diveRing: Spec = { ...flat(P.ring, 0.3), grow: 2 }, coinRing: Spec = { ...P.ring, size: 0.55 }, groundRing = flat(P.ring, 0.3), groundShock = flat({ ...P.shock, size: 1.9 }, 0.3), padRing: Spec = { ...P.ringFollow, size: 1.3, aspect: 0.42, grow: 1.9 }, flatPaw: Spec = { ...flat({ ...P.paw, size: 1.5, life: 0.9, grow: 1.05, g: 0 }, 0.42), rotVar: 0 }, springRing = { ...groundRing, life: 0.42 }, wallRing: Spec = { ...P.ring, size: 0.9, aspect: 0.36 };
  const throwStar = (x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life = 0.9) => { const o = (svi++ % (MS - 16)) * 9; sv[o] = x; sv[o + 1] = y; sv[o + 2] = z; sv[o + 3] = vx; sv[o + 4] = vy; sv[o + 5] = vz; sv[o + 6] = 0; sv[o + 7] = life; sv[o + 8] = size; };
  const word = (id: number, slot: number, x: number, y: number, k = 1) => { let w = words[0]; for (const c of words) if (c.t > w.t) w = c; w.t = 0; w.id = id; w.slot = slot; w.x = x; w.y = y; w.z = lane(slot) + 0.6; w.rot = R(-0.12, 0.12); w.k = k; };
  const strike = (slot: number, x: number, y: number, h = 11) => { let b = bolts[0]; for (const c of bolts) if (c.t > b.t) b = c; b.t = 0; b.slot = slot; b.x = x; b.y = y; b.z = lane(slot); b.seed = rnd() * 100; b.h = h; };
  const poof = (x: number, y: number, z: number, k = 1, a: THREE.Color | null = null, b: THREE.Color | null = null) => { sp.tint = a; sp.tintB = b; burst(P.smokeBig, 8 * k, x, y, z + 0.3, 2.5 * k, 5 * k, 0.5, 0.85, 0.75 * k); one(P.smokeBig, x, y, z + 0.4, 1.25 * k, a, b); };
  const confettiPop = (x: number, y: number, z: number, c: number, vx: number, vy: number, spread: number) => { for (let i = 0; i < n(c); i++) { const r = RAIN[Math.floor(rnd() * 8)]; sp.tint = r.a; sp.tintB = r.b; const k = R(0.45, 1.1); sp.floor = y - 0.2; sp.emit(rnd() < 0.14 ? P.streamer : P.confetti, x + R(-0.2, 0.2), y + R(0, 0.4), z + R(-0.6, 0.6), vx * k + R(-spread, spread), vy * k + R(-spread, spread) * 0.6, R(-1.6, 1.6)); } sp.tint = sp.tintB = null; sp.floor = NO_FLOOR; };
  const firework = () => { const x = showX + R(-8, 8), y = camY + R(1.6, 4.2), z = R(-5, -3), r = RAIN[Math.floor(rnd() * 8)], r2 = RAIN[Math.floor(rnd() * 8)]; sp.emit(P.rocket, x - 0.6, y - 5, z, 1.6, 12.5, 0);
    later(0.45, () => { one(P.flash, x, y, z, 1.3, r.hot, r.hot); one(P.ring, x, y, z, 0.8, r.hot, r.a); sp.tint = r.hot; sp.tintB = r.a; burst(P.fire, 22, x, y, z, 9, 10.5); sp.tint = r2.hot; sp.tintB = r2.a; burst(P.fire, 12, x, y, z, 4.5, 6, 0, 1, 0.85); sp.tint = sp.tintB = null; later(0.35, () => burst(P.glint, 7, x, y - 0.3, z, 3, 7, 0, 1, 0.8)); }); };
  const impact = (x: number, y: number, z: number, k = 1) => { one(P.flash, x, y, z + 0.5, 1.5 * k); one(P.burst, x, y, z - 0.45, 1.12 * k); one(P.shock, x, y, z - 0.4, 1.25 * k); burst(P.streak, 9, x, y, z + 0.5, 9, 14, 0, 1, 1.3 * k); burst(P.star, 5, x, y, z + 0.5, 5, 9, 3); const m = n(5); for (let i = 0; i < m; i++) { const a = 0.35 + (i / Math.max(1, m - 1)) * 2.4, v = R(6.5, 9.5); throwStar(x, y, z + 0.3, Math.cos(a) * v, S(a) * v, R(-1, 2.2), R(0.16, 0.26) * k); } };

  function handle(e: SimEvent, w: World): void {
    if (e.t === 'count') { if (e.n === 0) for (const r of w.racers) { burst(th.land, 5, r.x - 0.5, r.y + 0.2, lane(r.slot), 1.5, 3.5, 0.8, 0.4, 1, -3); burst(th.bit, 3, r.x - 0.4, r.y + 0.1, lane(r.slot), 1, 3, 4, 0.4, 1, -3); } return; }
    if (e.t === 'raceOver') return;
    if (e.t === 'storm') { e.slots.forEach((s, i) => later(i * 0.06, () => { const r = w.racers[s]; if (!r) return; if (!near(r.x)) { slots[s].zapT = 0.5; return; } strike(s, r.x, r.y); const z = lane(s); one(P.flash, r.x, r.y + 0.8, z + 0.5, 2.2, C.bolt, C.bolt); one(P.burst2, r.x, r.y + 0.7, z - 0.45, s === 0 ? 1.2 : 0.85, C.cyanA, C.bolt); one(groundShock, r.x, r.y + 0.08, z, 1.25, C.cyanA, C.bolt); sp.tint = C.white; sp.tintB = C.bolt; burst(P.spark, 14, r.x, r.y + 0.5, z + 0.3, 6, 13, 4, 0.7, 1.5); sp.tint = sp.tintB = null; if (s === 0 || i === 0) word(STICK.zap, s, 1.3, 2.7, 0.95); })); return; }
    if (e.t === 'swap') {
      for (const [i, s, x, y] of [[0, e.a, e.bx, e.by], [1, e.b, e.ax, e.ay]] as const) { const l = lids[i]; l.t = 0; l.slot = s; l.dir = i ? -1 : 1; slots[s].lid = 0; if (near(x)) { later(0.09, () => { burst(P.smoke, 7, x + 1, y + 0.25, lane(s) + 0.3, 3.5, 6, 0.6, 0.22, 1.05); one(groundRing, x + 1, y + 0.08, lane(s), 1.4); }); later(0.5, () => { const r = w.racers[s]; poof(r.x + 0.4, r.y + 0.9, lane(s), 0.8); burst(P.star, 5, r.x + 0.4, r.y + 1, lane(s) + 0.4, 4, 8, 3); }); } }
      arcs.t = 0; arcs.ax = e.ax; arcs.ay = e.ay; arcs.bx = e.bx; arcs.by = e.by; word(STICK.yoink, e.a === 0 || e.b !== 0 ? e.a : e.b, 0.2, 2.9, 0.95); return;
    }
    if (e.t === 'expire') {
      if (!near(e.x)) return; const z = e.kind === 'cucumber' ? 0.2 : 0.3; sp.floor = e.y - (e.kind === 'yarn' ? 0.6 : e.kind === 'mouse' ? 0.5 : 0) + 0.12;
      if (e.kind === 'yarn') { sp.tint = C.yarn0; sp.tintB = C.yarn1; burst(P.smoke, 5, e.x, e.y, z, 2, 4, 0.5, 0.8, 0.8); sp.tint = sp.tintB = null; burst(P.curl, 7, e.x, e.y, z + 0.2, 4, 8, 4); }
      else if (e.kind === 'mouse') { burst(P.smoke, 5, e.x, e.y, z, 2, 4, 0.5, 0.8, 0.8); burst(P.gear, 5, e.x, e.y, z + 0.3, 3, 7, 6); burst(P.spring, 2, e.x, e.y, z + 0.3, 3, 6, 8); burst(P.spark, 8, e.x, e.y, z + 0.3, 5, 10, 3); }
      else { sp.tint = C.green0; sp.tintB = C.green1; burst(P.smoke, 3, e.x, e.y + 0.5, z, 1.5, 3, 0.5, 0.8, 0.7); sp.tint = sp.tintB = null; burst(P.slice, 7, e.x, e.y + 0.6, z + 0.3, 3, 7, 6); sp.tint = C.green0; sp.tintB = C.green1; burst(P.dot, 8, e.x, e.y + 0.6, z + 0.3, 4, 8, 4, 1, 0.8); sp.tint = sp.tintB = null; }
      sp.floor = NO_FLOOR; return;
    }
    const s = e.slot, r = w.racers[s], z = lane(s), sl = slots[s]; if (!r) return; const vis = near(r.x); sp.slot = s; sp.carry = e.t === 'use' || e.t === 'boxHit' || e.t === 'block' || e.t === 'coin' ? r.vx * 0.72 : e.t === 'hit' || e.t === 'pad' ? r.vx * 0.4 : 0;
    switch (e.t) {
      case 'jump': if (!vis) break;
        if (e.wall) { one(wallRing, e.x + 0.45, e.y + 0.6, z, 1.1); burst(th.land, 5, e.x + 0.45, e.y + 0.5, z, 2, 4, 0, 1, 0.9, -2.5); burst(P.streak, 4, e.x + 0.3, e.y + 0.6, z, 5, 8, 2, 1, 1, -4); }
        else { for (let i = 0; i < n(5); i++) sp.emit(th.land, e.x - 0.25 + R(-0.3, 0.3), e.y + 0.12, z + R(-0.2, 0.3), R(-3.4, 0.6), R(0.4, 1.8), 0, R(0.65, 1)); one(groundRing, e.x, e.y + 0.06, z, 0.72, C.white, th.ink); if (th.wet) one(P.crown, e.x, e.y + 0.3, z + 0.1, 0.9); burst(th.bit, 3 * th.bits, e.x, e.y + 0.1, z, 1, 3, 4, 0.4); }
        break;
      case 'land': { const k = sat((e.speed - 5) / 19), dv = sl.diving; sl.diving = false; if (!vis || (k < 0.12 && !dv)) break; const a = 0.55 + k * 0.55 + (dv ? 0.25 : 0);
        for (const d of [-1, 1]) for (let i = 0; i < n(2 + k * 3 + (dv ? 2 : 0)); i++) sp.emit(th.land, e.x + d * R(0.15, 0.4), e.y + 0.14, z + R(-0.25, 0.35), d * R(2, 5.5) * a + 2.5, R(0.2, 1.4), 0, a * R(0.7, 1.05));
        one(groundRing, e.x + 0.1, e.y + 0.06, z, 0.8 * a, C.white, th.ink); burst(th.bit, (2 + 4 * k) * th.bits, e.x, e.y + 0.1, z, 1.5, 4, 5 * a, 0.35); if (th.wet) one(P.crown, e.x, e.y + 0.34, z + 0.15, 1.3 * a);
        if (dv) { one(groundShock, e.x, e.y + 0.1, z, 0.9, C.white, C.dive1); one(P.flash, e.x, e.y + 0.2, z + 0.4, 0.8, C.cyanA, C.cyanA); burst(P.star, 5, e.x, e.y + 0.3, z + 0.3, 4, 8, 4, 0.5, 0.85); sp.tint = C.cyanA; sp.tintB = C.cyanB; burst(P.streak, 7, e.x, e.y + 0.2, z + 0.3, 7, 11, 3, 0.4, 1.1); sp.tint = sp.tintB = null; } break; }
      case 'slide': if (vis) { for (let i = 0; i < n(5); i++) sp.emit(th.land, e.x - 0.5, e.y + 0.14, z + R(-0.1, 0.4), R(-1, 5), R(0.5, 2.4), 0, R(0.6, 0.95)); one(wallRing, e.x + 0.5, e.y + 0.35, z, 0.6, C.white, C.dive1); } break;
      case 'dive': sl.diving = true; if (vis) { one(diveRing, e.x, e.y + 1.1, z, 0.85, C.cyanA, C.cyanB); sp.tint = C.cyanA; sp.tintB = C.cyanB; for (let i = 0; i < n(6); i++) sp.emit(P.streak, e.x + R(-0.6, 0.6), e.y + R(0.6, 1.8), z + R(-0.2, 0.4), 0.5, R(5, 9), 0, 1); sp.tint = sp.tintB = null; } break;
      case 'pad': if (vis) { one(P.flash, e.x, e.y + 0.6, z + 0.3, 1.3, C.fl0, C.fl0); for (let i = 0; i < 3; i++) later(i * 0.05, () => { sp.slot = s; const x = slots[s].x, y = slots[s].y; sp.emit(P.chevron, x - 0.5 + i * 0.75, y + 0.8, z + 0.5, -2, 0, 0, 0.75 + i * 0.16); one(padRing, x - 0.2 - i * 0.5, y + 0.75, z, 1.15 - i * 0.22); }); burst(P.streak, 10, e.x, e.y + 0.6, z, 4, 9, 0, 0.6, 1.2, -7); burst(th.land, 5, e.x - 0.6, e.y + 0.2, z, 1, 3, 0.8, 0.4, 1, -4); } break;
      case 'spring': if (vis) { for (let i = 0; i < 4; i++) later(i * 0.055, () => one(springRing, e.x + i * 0.35, e.y + 0.5 + i * 1.15, z, 1.35 - i * 0.2, i % 2 ? C.cyanA : C.hot, i % 2 ? C.cyanB : C.gold2)); for (let i = 0; i < n(9); i++) sp.emit(P.streak, e.x + R(-0.8, 0.8), e.y + R(0.2, 1), z + R(-0.3, 0.4), 1.5, R(9, 17), 0, 1.2); burst(P.star, 5, e.x, e.y + 0.6, z, 3, 6, 7, 0.4); burst(th.land, 5, e.x, e.y + 0.2, z, 2, 5, 0.4, 0.3); } break;
      case 'coin': if (vis) { sp.emit(P.fish, e.x, e.y, z + 0.5, 0, 7.5, 0, s === 0 ? 1 : 0.75); burst(P.gold, s === 0 ? 5 : 3, e.x, e.y, z + 0.4, 3.5, 6.5, 1.5, 1, 0.62); if (s === 0) { one(coinRing, e.x, e.y, z + 0.3); one(P.glint, e.x, e.y, z + 0.5, 1.25, C.white, C.gold); } } break;
      case 'boxHit': if (vis) { // the local player gets the full show, rivals a smaller one, always behind the cat's face
        const me = s === 0 ? 1 : 0.68; one(P.flash, e.x, e.y, z - 0.3, 1.5 * me, C.white, C.white); one(P.burst2, e.x, e.y, z - 0.5, 1.15 * me, C.white, C.pinkB); one(P.ring, e.x, e.y, z - 0.3, 1.35 * me, C.cyanA, C.purple); const m = n(s === 0 ? 18 : 9); sp.floor = e.y - 1.1;
        for (let i = 0; i < m; i++) { const c = RAIN[i % 8], a = (i / m) * 6.283 + R(-0.2, 0.2), v = R(5, 11); sp.tint = c.a; sp.tintB = c.b; sp.emit(P.shard, e.x + Math.cos(a) * 0.4, e.y + S(a) * 0.4, z + R(-0.5, 0.4), Math.cos(a) * v, S(a) * v + 3, R(-1.5, 1.5), R(0.7, 1.2)); if (i % 2) { sp.tint = c.hot; sp.tintB = c.a; sp.emit(P.rainbow, e.x, e.y, z + 0.2, Math.cos(a) * v * 0.8, S(a) * v * 0.8, 0, 0.7); } } sp.floor = NO_FLOOR; sp.tint = sp.tintB = null; if (s === 0) sp.emit(P.paw, e.x, e.y + 0.5, z - 0.4, 0, 3.6, 0, 0.8);
      } break;
      case 'itemReady': sl.pop = 0; sl.popItem = e.item; if (vis) { sp.slot = s; const y = sl.y + 2.45; if (s === 0) one(P.ringFollow, sl.x, y, z + 0.3, 0.75, C.hot, C.gold); burst(glintF, s === 0 ? 7 : 3, sl.x, y, z + 0.4, 2.2, 3.4, 0, 1, 0.75); } break;
      case 'use': use(e.item, s, r, e.x, e.y, vis); break;
      case 'hit': if (vis) { const y = e.y + 0.85; impact(e.x + 0.25, y, z, s === 0 ? 1 : 0.8); burst(th.land, 3, e.x, e.y + 0.2, z - 0.35, 2, 4, 1, 0.4); if (e.cause === 'cucumber') { for (let i = 0; i < 3; i++) sp.emit(P.tuft, e.x, y, z + 0.3, R(-4, 3), R(4, 8), 0, 0.8); } word(e.cause === 'yarn' ? STICK.bonk : e.cause === 'cucumber' ? STICK.hiss : e.cause === 'mouse' ? STICK.meow : STICK.bonk, s, 0.5, 2.75); } break;
      case 'block': sl.bubPop = true; if (vis) { const y = e.y + 0.85; for (let i = 0; i < n(10); i++) { const a = (i / n(10)) * 6.283; sp.tint = C.white; sp.tintB = RAIN[i % 8].a; sp.emit(P.arc, e.x + Math.cos(a) * 1.05, y + S(a) * 1.05, z + 0.4, Math.cos(a) * 4, S(a) * 4, 0, R(0.7, 1.1)); } sp.tint = sp.tintB = null; for (let i = 0; i < n(14); i++) { const a = rnd() * 6.283, v = R(3, 7); sp.emit(P.drop, e.x + Math.cos(a) * 0.9, y + S(a) * 0.9, z + 0.3, Math.cos(a) * v, S(a) * v + 3, 0, R(0.7, 1.3)); } one(P.ring, e.x, y, z + 0.3, 1.5, C.cyanA, C.cyanB); one(P.flash, e.x, y, z + 0.4, 1.4, C.cyanA, C.cyanA); burst(P.glint, 5, e.x, y, z + 0.4, 3, 5); word(STICK.pop, s, 0.6, 2.7, 0.85); } break;
      case 'die': { sl.hn = 0; sl.diving = false; const y = e.cause === 'fall' ? Math.max(e.y, camY - 5.6) : e.y; if (!near(e.x)) break;
        if (e.cause === 'fall') { if (theme !== 'meadow') { one(P.crown, e.x, y + 0.9, z + 0.5, 3.4); burst(P.drop, 14, e.x, y + 0.4, z + 0.4, 3, 6, 9, 0.5, 1.7); } else poof(e.x, y + 0.4, z, 0.9); } else { impact(e.x, y + 0.8, z, 0.85); poof(e.x, y + 0.8, z, 1.1); }
        for (let i = 0; i < 3; i++) sp.emit(P.tuft, e.x + (i - 1) * 0.3, y + 1, z + 0.6, (i - 1) * 3.4 + R(-0.6, 0.6), R(6, 8.5), 0, 1); const g = ghosts[s]; g.t = 0; g.x = e.x; g.y = y + 1.1; g.z = z + 0.7; break; }
      case 'respawn': { const b = beams[s]; b.t = 0; b.x = e.x; b.y = e.y; sl.hn = 0; if (!vis) break; one(P.flash, e.x, e.y + 0.4, z + 0.3, 1.5, C.beam0, C.beam0); one(flatPaw, e.x, e.y + 0.08, z + 0.9, 1.25, C.white, C.pinkB); one(groundRing, e.x, e.y + 0.06, z, 1.35, C.cyanA, C.cyanB); for (let i = 0; i < n(12); i++) { const c = RAIN[i % 8]; sp.tint = c.hot; sp.tintB = c.a; sp.emit(P.rainbow, e.x + R(-0.9, 0.9), e.y + R(0, 1.2), z + R(-0.3, 0.5), R(-0.5, 2), R(3, 8), 0, R(0.6, 1)); } sp.tint = sp.tintB = null; burst(th.land, 5, e.x, e.y + 0.15, z, 2, 4, 0.4, 0.3); break; }
      case 'place': { const up = sl.place && e.place < sl.place; sl.place = e.place; if (up && s === 0 && w.phase === 'racing') { one(P.ringFollow, sl.x, sl.y + 0.8, z + 0.2, 1, C.green0, C.green1); for (let i = 0; i < n(6); i++) sp.emit(P.up, sl.x + (i / Math.max(1, n(6) - 1) - 0.5) * 2.1, sl.y + R(0.1, 0.9), z + (i % 2 ? 0.6 : -0.4), 0, R(3.4, 5.6), 0, R(0.6, 1.1)); } break; }
      case 'finish': { const L = w.level, k = e.place === 1 ? 1 : s === 0 ? 0.8 : 0.35; if (s === 0 || e.place === 1) { show = Math.max(show, e.place === 1 ? 7 : 3.5); showX = L.finishX + 6; } if (!near(L.finishX, 30)) break; for (const d of [-1, 1]) { const x = L.finishX + (d < 0 ? -1.5 : 9); later(d < 0 ? 0 : 0.12, () => { confettiPop(x, r.y + 0.3, 0.6, 46 * k, -d * 9, 19, 5); one(P.flash, x, r.y + 0.6, 1, 0.9 * k); burst(P.smoke, 4, x, r.y + 0.5, 0.8, 2, 4, 2); }); } burst(P.gold, 10, r.x, r.y + 1, z + 0.4, 4, 9, 3); one(P.ring, r.x, r.y + 0.9, z, 1.6); break; }
    }
    sp.carry = 0;
  }
  function use(item: ItemId, s: number, r: Racer, x: number, y: number, vis: boolean): void {
    const z = lane(s), sl = slots[s]; sl.pop = 9; if (item === 'zoomies') sl.zoom = true; if (!vis) return;
    switch (item) {
      case 'zoomies': one(P.flash, x, y + 0.8, z + 0.4, 1.5, C.cat0, C.cat0); one(P.burst2, x, y + 0.8, z - 0.3, 1.3, C.cat0, C.cat1); one(P.ringFollow, x, y + 0.8, z + 0.2, 1.2, C.cat0, C.cat1); burst(P.leaf, 14, x, y + 0.9, z + 0.3, 4, 9, 2, 1, 1.1, 4); burst(P.streak, 10, x, y + 0.7, z, 5, 10, 0, 0.6, 1.3, -8); break;
      case 'yarn': case 'mouse': one(P.ring, x + 0.7, y + 0.6, z - 0.2, 0.8, C.white, item === 'yarn' ? C.yarn0 : C.cyanB); burst(P.smoke, 4, x + 0.5, y + 0.5, z - 0.3, 1.5, 3, 0.4, 0.8, 0.6, 3); burst(P.streak, 5, x + 0.6, y + 0.6, z + 0.2, 5, 9, 0, 0.6, 0.9, 6); break;
      case 'cucumber': burst(P.smoke, 4, x - 1, y + 0.4, 0.3, 1.5, 3, 0.3, 0.6, 0.7); one(P.ring, x - 1, y + 0.5, 0.4, 0.6, C.green0, C.green1); break;
      case 'bubble': one(P.ringFollow, x, y + 0.85, z + 0.3, 1.1, C.cyanA, C.cyanB); burst(glintF, 6, x, y + 0.85, z + 0.5, 4, 6, 0, 1, 0.65); sp.tint = C.cyanA; sp.tintB = C.cyanB; burst(bubF, 7, x, y + 0.85, z + 0.5, 2, 5); sp.tint = sp.tintB = null; break;
      case 'storm': sp.tint = C.gust; sp.tintB = C.bolt; burst(P.smoke, 7, x, y + 1.6, z - 0.2, 2, 4.5, 3, 0.8, 1.05); one(P.ring, x, y + 1.2, z + 0.2, 1.3, C.cyanA, C.bolt); sp.tint = C.white; burst(P.spark, 10, x, y + 1.5, z + 0.4, 5, 10, 6, 1, 1.4); sp.tint = sp.tintB = null; one(P.flash, x, y + 1.4, z + 0.4, 1.6, C.bolt, C.bolt); break;
      case 'star': one(P.flash, x, y + 0.9, z + 0.5, 2.2, C.hot, C.hot); one(P.burst2, x, y + 0.9, z - 0.4, 1.6, C.white, C.gold); for (let i = 0; i < 3; i++) later(i * 0.09, () => { sp.slot = s; one(P.ringFollow, sl.x, sl.y + 0.9, z + 0.3, 1.2 + i * 0.3, RAIN[(i * 3) % 8].hot, RAIN[(i * 3) % 8].a); }); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; throwStar(x, y + 0.9, z + 0.3, Math.cos(a) * 8 + r.vx * 0.6, S(a) * 7 + 4, R(-1, 2), 0.24); } break;
      case 'box': break;
    }
  }

  const face = (o: THREE.Object3D, x: number, y: number, z: number, k: number) => { o.visible = k > 0.01; o.position.set(x, y, z); o.scale.setScalar(k); };
  function racer(w: World, r: Racer, alpha: number, dt: number): void {
    const i = r.slot, s = slots[i], tele = Math.abs(r.x - r.px) > 3 || Math.abs(r.y - r.py) > 3, x = tele ? r.x : r.px + (r.x - r.px) * alpha, y = tele ? r.y : r.py + (r.y - r.py) * alpha, z = lane(i), t = fxTime.value;
    let dx = x - s.x, dy = y - s.y; if (Math.abs(dx) > 3 || Math.abs(dy) > 5) { dx = dy = 0; s.hn = 0; } mx[i] = dx; my[i] = dy; s.x = x; s.y = y; s.pop += dt; s.lid += dt; s.diveT = s.diving ? s.diveT + dt : s.dive > 0.05 ? s.diveT : 0;
    const alive = r.mode !== 'dead', vis = near(x), run = r.grounded && alive && (r.mode === 'run' || r.mode === 'slide' || r.mode === 'finish'), sc = r.shrink > 0 ? 0.62 : 1, sp0 = Math.abs(r.vx), mid = y + (r.mode === 'slide' ? 0.42 : 0.85) * sc, dv = Math.exp(-dt * 14);
    s.boost = (r.boost > 0 && alive ? 1 : 0) + (s.boost - (r.boost > 0 && alive ? 1 : 0)) * (r.boost > 0 ? dv : Math.exp(-dt * 5)); s.star = (r.star > 0 ? 1 : 0) + (s.star - (r.star > 0 ? 1 : 0)) * dv; s.diving = s.diving && alive && !r.grounded; s.dive = (s.diving ? 1 : 0) + (s.dive - (s.diving ? 1 : 0)) * dv; if (r.boost <= 0) s.zoom = false;
    // trail samples
    const h0 = s.hn ? Math.hypot(x - s.hx[0], mid - s.hy[0]) : 9; if (h0 > HSTEP) { s.hx.copyWithin(1, 0, HN - 1); s.hy.copyWithin(1, 0, HN - 1); s.hx[0] = x; s.hy[0] = mid; s.hn = Math.min(HN, s.hn + 1); }
    for (const id of ITEM_IDS) s.held[id]!.visible = false; clouds[i].visible = false;
    if (!vis) { s.acc = 0; return; }

    // ── feet
    if (run && sp0 > 3) {
      s.dist += Math.abs(dx); const slide = r.mode === 'slide', gap = slide ? 0.5 : r.boost > 0 ? 0.85 : r.mode === 'finish' ? 1.6 : 1.05;
      if (s.dist > gap / Math.max(0.5, q)) { s.dist = 0; const k = slide ? R(0.75, 1.15) : r.boost > 0 ? R(0.9, 1.3) : R(0.55, 0.85), bx = x - (slide ? 0.55 : 0.42), by = y + 0.17 - 0.42 * r.slope;
        sp.emit(th.dust, bx, by, z + R(-0.15, 0.35), r.vx * (slide ? 0.42 : 0.12), R(0.5, slide ? 2.6 : 1.5) + r.vy * 0.2, 0, k * sc);
        if (rnd() < th.bits * (slide ? 0.75 : 0.32)) { sp.floor = by; sp.emit(rnd() < 0.55 ? th.bit : th.bitB, bx, by, z + R(-0.2, 0.4), r.vx * R(0.1, 0.5), R(3, slide ? 7.5 : 5.5), 0, R(0.7, 1.2)); sp.floor = NO_FLOOR; }
        if (th.wet) { const c = RAIN[NEON[Math.floor(rnd() * 5)]]; one(flatRipple, bx + 0.2, by - 0.08, z + 0.1, slide ? 1.5 : 1.1, c.hot, c.a); if (rnd() < 0.6) one(P.crown, bx + 0.1, by + 0.18, z + 0.2, slide ? 0.85 : 0.6); }
        if (slide) { sp.tint = C.white; sp.tintB = th.wet ? C.cyanB : C.gold; sp.emit(P.spark, x + 0.35, y + 0.1, z + 0.45, -R(1, 6), R(1.5, 6), 0, 1.2); sp.tint = sp.tintB = null; }
      }
    }
    // ── wall: claws throw sparks and dust while sliding down it
    if (r.mode === 'wall' && !r.grounded) { s.acc += dt * 24 * q; while (s.acc > 1) { s.acc -= 1; if (rnd() < 0.55) sp.emit(P.spark, x + 0.46, y + R(0.7, 1.5), z + R(0, 0.5), -R(1.5, 5), R(2, 8), 0, 1.1); else sp.emit(th.dust, x + 0.42, y + R(0.1, 0.5), z + R(-0.1, 0.4), -R(0.5, 1.8), R(1.5, 3.5), 0, R(0.5, 0.8)); } st.start(); for (let k = 0; k < 5; k++) st.pt(x + 0.44, y + 1.25 + k * 0.42 * sat(-r.vy / 5), z + 0.45, 0.05, 0.75 * (1 - k / 4), k / 4); st.finish(STYLE.streak, C.white, C.gold2); }
    // ── ribbons
    if (s.hn > 2) {
      if (s.boost > 0.03) { const A = s.zoom ? C.cat0 : C.fl0, B = s.zoom ? C.cat1 : C.fl1, len = 15; trail(s, x, mid, z - 0.3, len, 0.78 * sc * (0.75 + 0.25 * s.boost), s.boost, 0.05); st.finish(STYLE.flame, A, B); const l2 = 22; for (const o of LINES) { trail(s, x, mid + o * sc, z + (o > 0 ? -0.5 : 0.35), l2, 0.09, s.boost * 0.85, 0.3); st.finish(STYLE.streak, C.hot, A); } }
      if (s.star > 0.03) { trail(s, x, mid, z - 0.35, 24, 0.72 * sc, s.star, 0.03); st.finish(STYLE.rainbow, C.white, C.white); }
      if (s.dive > 0.03) { trail(s, x, mid + 0.3, z - 0.3, Math.min(3 + Math.floor(s.diveT * 26), 12), 0.5, s.dive * 0.7, 0.1); st.finish(STYLE.streak, C.dive0, C.dive1); for (const o of SIDES) { st.start(); for (let k = 0; k < 6; k++) st.pt(x + o, y + 0.6 + k * 0.45, z + 0.3, 0.045, s.dive * (1 - k / 5), k / 5); st.finish(STYLE.streak, C.white, C.dive1); } }
    }
    if (s.boost > 0.3 && r.boost > 0) {
      s.streakAcc += dt * 46 * q; while (s.streakAcc > 1) { s.streakAcc -= 1; const u = rnd(); if (u < 0.42) { sp.tint = s.zoom ? C.cat0 : null; sp.tintB = s.zoom ? C.cat1 : null; sp.emit(P.flame, x - R(0.5, 0.9), mid + R(-0.45, 0.5), z + R(-0.4, 0.4), r.vx * 0.35 - R(1, 4), R(-0.6, 1.2), 0, R(0.7, 1.25)); sp.tint = sp.tintB = null; } else if (u < 0.62) sp.emit(s.zoom ? P.leaf : P.star, x - 0.7, mid + R(-0.4, 0.6), z + R(-0.3, 0.5), r.vx * 0.3, R(-1, 4), 0, R(0.55, 0.95)); else if (u < 0.85) sp.emit(P.speed, x + R(-1.5, 1.8), y + R(-0.1, 2.1), z + R(-0.6, 0.7), r.vx - R(26, 40), 0, 0, R(0.7, 1.4)); else sp.emit(P.gold, x - 0.6, mid + R(-0.6, 0.6), z + 0.4, r.vx * 0.4, R(-1, 2), 0, R(0.5, 0.9)); }
    }
    // ── golden bell aura
    if (s.star > 0.05) {
      const k = s.star * (r.star < 1.4 ? 0.6 + 0.4 * S(t * 26) : 1), h = RAIN[Math.floor(t * 9) % 8]; sp.draw(K.rays, x, mid, z - 0.7, 2.3 * k, 2.3 * k, t * 1.1, C.hot, C.gold, 0.38 * k, 0.75, 0); sp.draw(K.glow, x, mid, z - 0.65, 2.1 * k, 2.1 * k, 0, h.hot, h.a, 0.5 * k, 0.85, 0); sp.draw(K.ring, x, mid, z + 0.5, (1.18 + 0.05 * S(t * 11)) * k, (1.18 + 0.05 * S(t * 11 + 1)) * k, 0, h.hot, h.a, 0.5 * k, 0.8);
      if (r.star > 0) { s.acc += dt * 34 * q; while (s.acc > 1) { s.acc -= 1; const c = RAIN[Math.floor(rnd() * 8)], a = rnd() * 6.283; sp.tint = c.hot; sp.tintB = c.a; sp.emit(P.rainbow, x + Math.cos(a) * 0.8, mid + S(a) * 0.9, z + R(-0.5, 0.7), r.vx * 0.55 + Math.cos(a) * 1.5, S(a) * 1.5 + 0.6, 0, R(0.6, 1.2)); } sp.tint = sp.tintB = null; s.ringT -= dt; if (s.ringT < 0) { s.ringT = 0.42; sp.slot = i; one(P.ringFollow, x, mid, z + 0.35, 1.15, C.hot, C.gold2); sp.emit(P.note, x - 0.4, mid + 0.8, z + 0.5, r.vx * 0.6, 3.5, 0, 1); } }
      for (let k2 = 0; k2 < 4; k2++) { const a = t * 5.2 + (k2 / 4) * 6.283; star3(x + Math.cos(a) * 1.15, mid + S(a * 0.5 + k2) * 0.35, z + S(a) * 0.85, 0.15 * k, t * 6 + k2, 0); }
    }
    // ── shield
    const bubOn = r.bubble > 0 && alive; if (bubOn && !s.hadBub) s.bub = 0; if (!bubOn && s.hadBub && !s.bubPop && alive) { burst(P.drop, 8, x, mid, z + 0.4, 3, 6, 2, 1, 0.8, r.vx * 0.6); one(P.ring, x, mid, z, 1.6, C.white, C.cyanB); } s.hadBub = bubOn; s.bubPop = false; s.bub += dt;
    if (bubOn) { const g = sat(s.bub / 0.42), k = (g < 1 ? back(g) : 1) * 1.16 * (r.bubble > BUBBLE_TIME ? 0 : 1), blink = r.bubble < 1.6 ? 0.62 + 0.38 * S(t * 24) : 1, wob = 0.03 + 0.1 * Math.exp(-s.bub * 3) + Math.min(0.03, Math.abs(r.vy) * 0.002), cy = y + 0.86 * sc - (r.mode === 'slide' ? 0.18 : 0); V.set(k * sc * (1 + sp0 * 0.004), k * sc * (r.mode === 'slide' ? 0.9 : 1), k * sc); E.set(0, 0, 0); M.compose(V2.set(x, cy, z), Q.setFromEuler(E), V); shields.setMatrixAt(shieldN, M); shA.setXYZW(shieldN, i * 2.1, wob, blink, 0); shieldN++; }
    // ── storm cloud over a zapped cat
    s.storm += dt; if (r.shrink <= 0 || !alive) s.storm = -0.12; else if (s.storm > 0) {
      const g = sat(s.storm / 0.3), k = back(g) * 0.92 * sat(r.shrink / 0.25), cx = x - 0.15 - r.vx * 0.012, cy = y + 2.15 + 0.07 * S(t * 4 + i); face(clouds[i], cx, cy, z, k); clouds[i].rotation.set(0, -0.15, 0.05 * S(t * 7));
      s.acc += dt * 22 * q; sp.slot = i; while (s.acc > 1) { s.acc -= 1; sp.emit(P.rain, cx + R(-0.42, 0.42), cy - 0.4, z + R(-0.2, 0.35), 0, -4.6, 0, R(0.8, 1.3)); }
      s.zapT -= dt; if (s.zapT < 0) { s.zapT = R(0.7, 1.1); sp.emit(flashF, cx, cy - 0.7, z + 0.3); } if (r.shrink < SHRINK_TIME && zapOn(s)) jag(cx + 0.1, cy - 0.42, x + 0.1, y + 0.75, z + 0.35, 0.075, 1, i * 7 + Math.floor(t * 24), 6, C.boltY);
    }
    // ── dizzy
    s.dizzy += ((r.mode === 'hit' ? 1 : 0) - s.dizzy) * (1 - Math.exp(-dt * 12)); if (s.dizzy > 0.04) { const cy = y + 1.55 * sc; for (let k = 0; k < 4; k++) { const a = t * 6.5 + (k / 4) * 6.283; star3(x + Math.cos(a) * 0.72, cy + 0.1 * S(a * 2), z + S(a) * 0.5, 0.17 * s.dizzy, t * 5 + k, 0.25); } sp.draw(K.ring, x, cy, z, 0.8 * s.dizzy, 0.24 * s.dizzy, 0, C.white, C.gold, 0.4 * s.dizzy, 0.5, 0); }
    // ── prop over the head when the roulette stops, then carried behind the tail
    if (alive && r.item && r.roulette <= 0 && r.mode !== 'finish') { const o = s.held[r.item]!, a = s.popItem === r.item ? s.pop : 9;
      if (a < 0.95) { const k = a < 0.22 ? back(a / 0.22) : a > 0.75 ? 1 - ss(0.75, 0.95, a) : 1; face(o, x, y + 2.45 + 0.08 * S(a * 9), z + 0.2, 0.8 * k); o.rotation.set(0.1, S(a * 7) * 0.5, r.item === 'cucumber' ? -0.4 : 0); sp.draw(K.glow, x, y + 2.45, z, 0.9 * k, 0.9 * k, 0, C.hot, C.hot, 0.35 * k, 0.8, 0); }
      else if (r.item === 'yarn' || r.item === 'cucumber') { const k = sat((a - 0.95) / 0.15) * 0.4; face(o, x - 1.02 - sp0 * 0.008, y + 0.62 + 0.09 * S(t * 9 + i), z - 0.1, k * sc); o.rotation.set(0, 0, r.item === 'cucumber' ? 0.9 + 0.12 * S(t * 9) : S(t * 9) * 0.2); }
    }
    if (r.mode === 'finish' && r.place === 1 && rnd() < dt * 5 * q) sp.emit(P.gold, x + R(-0.8, 0.8), y + R(0.3, 2), z + 0.5, 0, 1, 0, 1);
  }
  const flatRipple = flat(P.ripple, 0.3), zapOn = (s: Slot) => s.zapT > 0.55 && s.zapT < 0.72;
  let shieldN = 0;
  function trail(s: Slot, x: number, y: number, z: number, len: number, wd: number, a: number, taper: number): void {
    const off = y - midOf(s); st.start(); st.pt(x, y, z, wd * 0.72, a, 0);
    const m = Math.min(len, s.hn); for (let k = 0; k < m; k++) { const u = (k + 1) / len; st.pt(s.hx[k], s.hy[k] + off, z, wd * (k < 2 ? 0.88 + k * 0.1 : 1 - u * 0.6) * (1 - taper * u), a * Math.min(1, (m - 1 - k) * 0.4), u); }
  }
  const midOf = (s: Slot) => s.y + s.midH;
  /** Jagged lightning path with a couple of forks. */
  function jag(x0: number, y0: number, x1: number, y1: number, z: number, w: number, a: number, seed: number, forks: number, c: THREE.Color): void {
    const N = 9; st.start(); for (let i = 0; i <= N; i++) { const u = i / N, e = u > 0 && u < 1 ? 1 : 0, amp = Math.abs(y1 - y0) * 0.07 + 0.05; st.pt(x0 + (x1 - x0) * u + (hash(seed + i * 3.1) - 0.5) * 2 * amp * e, y0 + (y1 - y0) * u + (hash(seed + i * 7.7) - 0.5) * amp * e, z, w * (0.75 + 0.5 * hash(seed + i)), a, u); } st.finish(STYLE.bolt, c, c);
    for (let f = 0; f < Math.min(forks, 4) && forks > 6; f++) { const u = 0.2 + f * 0.19, d = hash(seed + f * 5.3) < 0.5 ? -1 : 1; let px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * u; st.start(); for (let i = 0; i < 5; i++) { st.pt(px, py, z, w * 0.55 * (1 - i / 5), a, i / 5); px += d * (0.25 + hash(seed + f * 9 + i) * 0.7); py += (y1 - y0) * 0.055 * (0.5 + hash(seed + f * 13 + i)); } st.finish(STYLE.bolt, c, c); }
  }
  function star3(x: number, y: number, z: number, k: number, ry: number, rz: number): void { if (starN >= MS) return; E.set(0.2, S(ry) * 0.9, rz * S(ry * 0.7)); M.compose(V.set(x, y, z), Q.setFromEuler(E), V2.set(k, k, k)); stars.setMatrixAt(starN++, M); }

  function projectile(w: World, p: Projectile, alpha: number, dt: number): void {
    let f: Flying | null = null, free: Flying | null = null; for (const c of fly) { if (c.kind !== p.kind) continue; if (c.id === p.id) { f = c; break; } if (c.id < 0) free ??= c; }
    const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha, z = lane(p.owner) * 0.4 + 0.25, t = fxTime.value;
    if (!f) { if (!free) return; f = free; f.id = p.id; f.tn = 0; f.spin = 0; f.age = 0; } f.seen = true; f.age += dt; const vis = near(x, 20); f.o.visible = vis; const grow = f.age < 0.18 ? back(sat(f.age / 0.18)) : 1;
    if (p.kind === 'yarn') {
      f.spin -= (p.vx * dt) / 0.55; const R0 = 0.6; f.o.position.set(x, y + 0.02 + (grow - 1) * 0.57, z); f.o.scale.setScalar(1.24 * grow); f.o.rotation.z = f.spin;
      const gy = y - R0 + 0.06; if (!f.tn || Math.hypot(x - f.tx[0], gy - f.ty[0]) > 0.45) { f.tx.copyWithin(1, 0, TN - 1); f.ty.copyWithin(1, 0, TN - 1); f.tx[0] = x; f.ty[0] = gy; f.tn = Math.min(TN, f.tn + 1); }
      if (!vis) return; st.start(); st.pt(x - 0.1, gy, z, 0.055, 1, 0); for (let k = 0; k < f.tn; k++) { const u = (k + 1) / f.tn, wv = Math.min(1, k * 0.25); st.pt(f.tx[k], f.ty[k] + 0.05 * wv + 0.07 * wv * S(f.tx[k] * 2.3) * (0.5 + 0.5 * S(f.tx[k] * 0.9)), z, 0.055 * (u > 0.8 ? (1 - u) * 5 : 1), 1, u); } st.finish(STYLE.thread, C.yarn0, C.yarn1);
      f.acc += dt * 20 * q; while (f.acc > 1) { f.acc -= 1; sp.emit(th.dust, x - 0.4 * Math.sign(p.vx), gy + 0.1, z + R(-0.2, 0.3), p.vx * 0.2, R(0.5, 2), 0, R(0.6, 0.9)); if (rnd() < 0.35) sp.emit(P.speed, x - Math.sign(p.vx) * R(0.4, 1.4), y + R(-0.4, 0.6), z + 0.2, 0, 0, 0, 0.9); }
      sp.draw(K.soft, x, gy - 0.02, z, 0.7, 0.16, 0, C.shadow, C.shadow, 0.35, 0, 0.02);
    } else {
      const u = f.o.userData as { key: THREE.Object3D; wheels: THREE.Object3D[] }, pitch = Math.atan2(p.vy, Math.max(6, Math.abs(p.vx))); u.key.rotation.y += dt * 17; for (const c of u.wheels) c.rotation.z -= dt * 38;
      f.spin += (THREE.MathUtils.clamp(pitch, -0.7, 0.7) - f.spin) * (1 - Math.exp(-dt * 12)); f.o.position.set(x, y + 0.04 * S(t * 31), z); f.o.rotation.set(0, p.vx < 0 ? Math.PI : -0.18, f.spin + 0.05 * S(t * 37)); f.o.scale.set(1.32 * grow * 1.05, 1.32 * grow * 0.97, 1.32 * grow);
      if (!f.tn || Math.abs(x - f.tx[0]) > 0.4) { f.tx.copyWithin(1, 0, TN - 1); f.ty.copyWithin(1, 0, TN - 1); f.tx[0] = x; f.ty[0] = y; f.tn = Math.min(12, f.tn + 1); }
      if (vis) { for (const o of MOUSE) { st.start(); st.pt(x - 0.35, y + o, z, 0.09, 0.9, 0); for (let k = 0; k < f.tn; k++) st.pt(f.tx[k], f.ty[k] + o, z, 0.09 * (1 - (k + 1) / f.tn), 0.9, (k + 1) / f.tn); st.finish(STYLE.streak, C.hot, C.fl1); }
        f.acc += dt * 34 * q; while (f.acc > 1) { f.acc -= 1; if (rnd() < 0.75) sp.emit(P.spark, x - 0.3, y - 0.35, z + 0.3, p.vx * 0.25 - R(0, 5), R(1, 7), 0, 1.25); else sp.emit(P.smoke, x - 0.55, y - 0.1, z, p.vx * 0.3, R(0.4, 1.6), 0, 0.42); } }
      if (p.target !== null && w.racers[p.target]) { const s = slots[p.target], d = Math.abs(s.x - x); if (d < 16 && near(s.x)) { const k = (0.62 + 0.12 * S(t * (d < 6 ? 34 : 20))) * sat((16 - d) / 3), yy = s.y + 2.55 + 0.08 * Math.abs(S(t * 10)); wo.draw(STICK.alert, s.x, yy, lane(p.target) + 0.7, k * 2, k, 0.1 * S(t * 16), C.white, C.white, 1, 0, 1); sp.draw(K.ring, s.x, yy, lane(p.target) + 0.6, k * 1.3, k * 1.3, 0, C.fl0, C.fl1, 0.5 * (1 - ((t * 2.4) % 1)), 0.7); } }
    }
  }
  function trap(id: number, x: number, y: number, age: number, dt: number, w: World): void {
    let f: TrapView | null = null, free: TrapView | null = null; for (const c of traps) { if (c.id === id) { f = c; break; } if (c.id < 0) free ??= c; }
    if (!f) { if (!free) return; f = free; f.id = id; f.age = age; f.glint = 0.6; } f.seen = true; f.age += dt; const vis = near(x, 20); f.o.visible = vis; if (!vis) return;
    let nr = 9; for (const r of w.racers) nr = Math.min(nr, Math.abs(r.x - x)); const t = fxTime.value + id, a = f.age, drop = Math.exp(-a * 5), sq = 1 + 0.28 * drop * S(a * 26), ner = sat((5 - nr) / 4), z = 0.25, k = 1.3 * (a < 0.2 ? back(sat(a / 0.2)) : 1);
    const rock = 0.42 * Math.exp(-a * 2.2) * S(a * 13) + 0.09 * S(t * 3.1) + 0.1 * ner * S(t * 24); f.o.scale.set(k / Math.sqrt(sq), k * sq, k / Math.sqrt(sq)); f.o.position.set(x - S(rock) * 0.62 * k, y + 0.52 * k * sq * Math.cos(rock), z); f.o.rotation.set(0, 0.25 * S(t * 1.3), rock);
    sp.draw(K.soft, x, y + 0.02, z, 0.62, 0.15, 0, C.shadow, C.shadow, 0.45, 0, 0.02); f.glint -= dt; if (f.glint < 0) { f.glint = 1.3; sp.emit(P.glint, x + 0.12, y + 1.05, z + 0.4, 0, 0, 0, 0.9); }
  }

  function update(w: World, alpha: number, dt: number, camera: THREE.PerspectiveCamera): void {
    dt = Math.min(dt, 0.1); fxTime.value += dt; const t = fxTime.value; camX = camera.position.x; camY = camera.position.y - 3.6; camSet = true; if (w.time < lastTime) lastTime = 0; lastTime = w.time;
    sp.begin(); wo.begin(); st.begin(); starN = 0; shieldN = 0;
    for (let i = jobs.length - 1; i >= 0; i--) { const j = jobs[i]; j.t -= dt; if (j.t <= 0) { jobs.splice(i, 1); j.f(); } }
    for (const s of slots) s.midH = 0; for (const r of w.racers) { slots[r.slot].midH = (r.mode === 'slide' ? 0.42 : 0.85) * (r.shrink > 0 ? 0.62 : 1); racer(w, r, alpha, dt); }
    for (const f of fly) f.seen = false; for (const f of traps) f.seen = false;
    for (const p of w.projectiles) projectile(w, p, alpha, dt); for (const k of w.traps) trap(k.id, k.x, k.y, k.age, dt, w);
    for (const f of fly) if (!f.seen) { f.id = -1; f.o.visible = false; } for (const f of traps) if (!f.seen) { f.id = -1; f.o.visible = false; }
    // swap boxes: drop, jog along on the cat's legs, then burst off
    for (const l of lids) { l.t += dt; const T = l.t, o = l.o; if (T > 0.95) { o.visible = false; continue; } const s = slots[l.slot], z = lane(l.slot) + 0.05; o.visible = true;
      if (T < 0.5) { const d = T < 0.08 ? 1 - T / 0.08 : 0, sq = T > 0.08 ? 1 - 0.3 * Math.exp(-(T - 0.08) * 16) * Math.cos((T - 0.08) * 42) : 1.15, hop = T > 0.2 ? Math.abs(S(T * 24)) : 0; o.position.set(s.x, s.y + 0.32 + d * 2.6 + hop * 0.14, z); o.scale.set(1.78 * (2 - sq), 1.78 * sq, 1.65); o.rotation.set(0, -0.28, hop * 0.07 * S(T * 12)); }
      else { const u = T - 0.5; o.position.set(s.x - u * 4, s.y + 0.4 + 11 * u - 11 * u * u, z + u * 2); o.scale.setScalar(1.78 * (1 - ss(0.25, 0.45, u))); o.rotation.set(u * 3, -0.28 + u * 5, u * 7); } }
    if (arcs.t < 0.75) { arcs.t += dt; const L = Math.hypot(arcs.bx - arcs.ax, arcs.by - arcs.ay), N = Math.min(26, Math.max(9, Math.round(L * 1.1))), hh = 1.6 + Math.min(3, L * 0.16); for (let i = 0; i <= N; i++) { const u = i / N, k = sat(arcs.t / 0.3 * 1.4 - u) * sat((0.75 - arcs.t) / 0.25), x = arcs.ax + (arcs.bx - arcs.ax) * u, y = arcs.ay + 1.2 + (arcs.by - arcs.ay) * u + hh * 4 * u * (1 - u), e = i === N || i === 0; if (!near(x)) continue; const pu = 1 + 0.35 * S(arcs.t * 26 - i * 0.9), sz = (e ? 0.5 : 0.2 * pu) * k; const sl2 = Math.atan2(arcs.by - arcs.ay + hh * 4 * (1 - 2 * u), arcs.bx - arcs.ax); sp.draw(e ? K.chevron : K.dot, x, y, 0.9, sz, sz, e ? sl2 + (i ? -1 : 1) * Math.PI / 2 : 0, C.white, C.pinkB, 1, 0, 1); } }
    for (const b of bolts) { if (b.t > 0.42) continue; b.t += dt; const s = b.slot >= 0 ? slots[b.slot] : null, x = s ? s.x : b.x, y = s ? s.y : b.y, f = Math.floor(b.t / 0.05), a = b.t < 0.05 ? 1 : (f % 2 ? 0.55 : 1) * (1 - ss(0.22, 0.42, b.t)); jag(x + 1.6 + hash(b.seed) * 1.5, y + b.h, x, y + 0.1, b.z + 0.3, 0.34 * (1 - b.t), a, b.seed + f * 17, 9, C.bolt); sp.draw(K.glow, x, y + 0.4, b.z + 0.4, 2.1, 1.7, 0, C.bolt, C.bolt, a * 0.8, 0.9); }
    for (let i = 0; i < 4; i++) {
      const g = ghosts[i]; if (g.t < 1.35) { g.t += dt; const u = g.t / 1.35, k = back(sat(g.t / 0.28)) * 0.78, x = g.x + 0.28 * S(g.t * 6), y = g.y + 0.25 + 2.3 * u, al = 0.92 * (1 - ss(0.7, 1, u)) * ss(0.06, 0.2, g.t); wo.draw(STICK.ghost, x, y, g.z, k * 2 * (1 + 0.05 * S(g.t * 12)), k * (1 - 0.05 * S(g.t * 12)), 0.14 * S(g.t * 6 + 1.5), C.white, C.white, al, 0, 1.4); sp.draw(K.ring, x - 0.1 * S(g.t * 6), y + k * 1.02, g.z, k * 0.52, k * 0.17, 0.1 * S(g.t * 6), C.gold, C.gold2, al, 0.2, 1.4); }
      const b = beams[i]; if (b.t < 0.7) { b.t += dt; const u = b.t / 0.7, wd = (0.95 - 0.55 * u) * ss(0, 0.1, u + 0.03); st.start(); for (let k = 0; k < 5; k++) st.pt(b.x, b.y + k * 2.4, lane(i) - 0.1, wd * (1 + k * 0.05), 1 - ss(0.35, 1, u), k / 4); st.finish(STYLE.beam, C.beam0, C.beam1); sp.draw(K.soft, b.x, b.y + 0.08, lane(i) + 0.3, 1.5 * wd, 0.4 * wd, 0, C.beam0, C.beam0, 0.7 * (1 - u), 0.7, 0.5); }
    }
    for (const c of words) { if (c.t > 0.8) continue; c.t += dt; const u = c.t / 0.8, s = c.slot >= 0 ? slots[c.slot] : null, k = 0.86 * c.k * back(sat(c.t / 0.16)) * (1 + 0.05 * S(c.t * 30) * Math.exp(-c.t * 7)) * (1 - ss(0.82, 1, u)), y = c.y + 0.5 * u; if (k > 0.01) wo.draw(c.id, (s ? s.x : 0) + c.x, (s ? s.y : 0) + y, c.z, k * 2, k, c.rot + 0.12 * S(c.t * 24) * Math.exp(-c.t * 6), C.white, C.white, 1, 0, 1.6); }
    if (show > 0) { show -= dt; showT -= dt; if (showT < 0) { showT = R(0.35, 0.6) / Math.max(0.6, q); if (Math.abs(showX - camX) > 10) showX = camX + 1; firework(); if (rnd() < 0.55) confettiPop(camX + R(-7, 7), camY + 6.8, R(-1, 1.4), 9, 0, -1, 2.5); } }
    // 3D stars in flight
    for (let i = 0; i < MS - 16; i++) { const o = i * 9; if (sv[o + 6] >= sv[o + 7]) continue; sv[o + 6] += dt; sv[o + 4] -= 24 * dt; sv[o] += sv[o + 3] * dt; sv[o + 1] += sv[o + 4] * dt; sv[o + 2] += sv[o + 5] * dt; const u = sv[o + 6] / sv[o + 7]; star3(sv[o], sv[o + 1], sv[o + 2], sv[o + 8] * (u < 0.12 ? u / 0.12 : 1 - ss(0.65, 1, u)), sv[o + 6] * 9 + i, 1.5); }
    stars.count = starN; stars.visible = starN > 0; stars.instanceMatrix.needsUpdate = true; shields.count = shieldN; shields.visible = shieldN > 0; shields.instanceMatrix.needsUpdate = true; shA.needsUpdate = true;
    sp.step(dt, mx, my); wo.step(dt, mx, my); sp.end(); wo.end(); st.end();
  }
  function dispose(): void { sp.dispose(); wo.dispose(); st.dispose(); stars.dispose(); shields.dispose(); shields.geometry.dispose(); shMat.dispose(); root.removeFromParent(); root.clear(); }
  return { root, handle, update, dispose };
}
