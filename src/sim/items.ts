/** Random boxes, projectiles, traps and everything racers do to each other. */
import type { ItemId, Projectile, SimEvent, Trap, World } from '../core/types';
import {
  BOX_H, BOX_RESPAWN, BOX_W, BUBBLE_TIME, COIN_RESPAWN, MAX_COINS, ROULETTE_TIME, SHRINK_TIME, SLIDE_H, STAR_TIME, TICK, ZOOMIES_TIME,
} from '../core/constants';
import { type Geom, cellAt, solidOffset, topAt } from './geom';
import { type SimRacer } from './move';

export interface SimWorld extends World {
  racers: SimRacer[];
  stormAt: number;                    // raceTime of the last storm used
  order: number[];                    // slots in race order (the hysteresis lives here)
  finishers: number; firstFinish: number; playerFinish: number;
}
export interface SimTrap extends Trap { floor: number }

const HW = BOX_W / 2;
const YARN_R = 0.45, YARN_SPEED = 21, YARN_BACK = -9, YARN_STEP = 1.1, YARN_G = 38, YARN_LIFE = 5;
const MOUSE_LIFE = 4, MOUSE_ARM = 0.5, MOUSE_RUN = 24;
const TRAP_LIFE = 25, TRAP_ARM = 0.7;
const STORM_GAP = 12;
/** Cats right behind the one who broke a box still get theirs for this long. */
const BOX_GRACE = 0.3;

export function rand(w: World): number { // mulberry32 on the world's own state
  w.rng = (w.rng + 0x6d2b79f5) | 0;
  let t = w.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const inRace = (r: SimRacer) => r.mode !== 'finish' && r.mode !== 'idle';
const bodyH = (r: SimRacer) => (r.low ? SLIDE_H : BOX_H);

//                          zoomies yarn mouse cucumber bubble storm star box
const TABLE: Record<number, number[]> = {
  1: /* leader   */        [   10,  22,    0,      34,    34,    0,   0,  0],
  2:                       [   22,  22,   24,      10,    12,    0,   0, 10],
  3:                       [   25,  14,   22,       3,     6,   10,   7, 13],
  4: /* far back */        [   25,   0,   17,       0,     0,   17,  22, 19],
};
const ORDER: ItemId[] = ['zoomies', 'yarn', 'mouse', 'cucumber', 'bubble', 'storm', 'star', 'box'];

/** Weighted by race position among those still running and by the distance to the leader. */
export function rollItem(w: SimWorld, r: SimRacer): ItemId {
  let ahead = 0, lead = r.x, stormHeld = false;
  for (const o of w.racers) {
    if (o.item === 'storm') stormHeld = true;
    if (o === r || !inRace(o)) continue;
    if (o.place < r.place) ahead++;
    if (o.x > lead) lead = o.x;
  }
  const gap = lead - r.x;
  let k = ahead === 0 ? 1 : clamp(1 + ahead * 0.55 + clamp(gap / 28, 0, 2), 1.6, 4); // a place counts, a real gap counts more
  if (ahead === w.racers.length - 1) k = Math.max(k, 3.2);
  const lo = Math.floor(k), f = k - lo, A = TABLE[lo], B = TABLE[Math.min(4, lo + 1)];
  const noStorm = stormHeld || w.raceTime - w.stormAt < STORM_GAP;
  let sum = 0;
  const weight = (i: number) => (ORDER[i] === 'storm' && noStorm ? 0 : A[i] * (1 - f) + B[i] * f);
  for (let i = 0; i < 8; i++) sum += weight(i);
  let u = rand(w) * sum;
  for (let i = 0; i < 8; i++) { u -= weight(i); if (u < 0) return ORDER[i]; }
  return 'zoomies';
}

/** Someone's item meets a racer. Returns false if it passes through (invulnerable), true if it was used up on them. */
export function hitRacer(w: SimWorld, r: SimRacer, by: number | null, cause: 'yarn' | 'mouse' | 'cucumber' | 'star'): boolean {
  if (!inRace(r) || r.mode === 'dead' || r.mode === 'hit' || r.invuln > 0 || r.star > 0) return false;
  if (r.bubble > 0) { popBubble(w, r); return true; }
  r.mode = 'hit'; r.modeTime = 0;
  r.vx = clamp(r.vx * 0.5, 2, 7);
  r.vy = 8; r.grounded = false; r.on = -1; r.slope = 0; r.carry = 0; r.airT = 0; r.cut = false;
  r.low = true; r.sliding = r.dive = false; r.boost = 0; r.wallT = r.coyote = r.jumpBuf = r.useBuf = 0;
  r.coins = Math.max(0, r.coins - 3);
  r.stats.hits++;
  if (by !== null && by !== r.slot) w.racers[by].stats.hitsDealt++;
  w.events.push({ t: 'hit', slot: r.slot, by, cause, x: r.x, y: r.y });
  return true;
}
function popBubble(w: SimWorld, r: SimRacer): void {
  r.bubble = 0; r.invuln = Math.max(r.invuln, 0.6);
  w.events.push({ t: 'block', slot: r.slot, x: r.x, y: r.y });
}

/** The nearest racer in front, by race order, who can still be reached. */
function nextAhead(w: SimWorld, r: SimRacer, alive: boolean): SimRacer | null {
  for (let i = w.order.indexOf(r.slot) - 1; i >= 0; i--) {
    const o = w.racers[w.order[i]];
    if (inRace(o) && !(alive && o.mode === 'dead')) return o;
  }
  return null;
}

const off = { ox: 0, oy: 0 };
/** Highest surface at x whose top is at or below fromY; `solidAt` receives the top of a solid that contains (x, inY). */
let blockTop = -Infinity;
function surface(g: Geom, x: number, fromY: number, inY: number, t: number): number {
  const c = cellAt(g, x).solids;
  let best = -Infinity; blockTop = -Infinity;
  for (let i = 0; i < c.length; i++) {
    const s = c[i];
    solidOffset(s, t, off);
    const lx = x - off.ox;
    if (lx < s.x0 || lx > s.x1) continue;
    const T = topAt(s, lx) + off.oy;
    if (T <= fromY && T > best) best = T;
    if (!s.oneWay && T > inY && s.bottom + off.oy < inY && T > blockTop) blockTop = T;
  }
  return best;
}

export function useItem(w: SimWorld, g: Geom, r: SimRacer): void {
  const item = r.item!;
  r.item = null; r.stats.itemsUsed++;
  w.events.push({ t: 'use', slot: r.slot, item, x: r.x, y: r.y });
  switch (item) {
    case 'zoomies': r.boost = Math.max(r.boost, ZOOMIES_TIME); break;
    case 'bubble': r.bubble = BUBBLE_TIME; break;
    case 'star': r.star = STAR_TIME; r.shrink = 0; break;
    case 'yarn': case 'mouse': {
      const target = item === 'mouse' ? nextAhead(w, r, false) : null;
      // With nobody in front a yarn ball would be wasted, so the leader's rolls backwards.
      const dir = item === 'yarn' && !nextAhead(w, r, false) ? -1 : 1;
      const x = r.x + dir * 0.7, y = r.y + (item === 'yarn' ? 0.6 : 0.4);
      w.projectiles.push({ id: w.nextId++, kind: item, owner: r.slot, x, y, px: x, py: y,
        vx: item === 'mouse' ? (target ? Math.max(8, r.vx) + 2 : MOUSE_RUN) : dir > 0 ? Math.max(YARN_SPEED, r.vx + 5) : YARN_BACK, vy: 0, age: 0, target: target ? target.slot : null });
      break;
    }
    case 'cucumber': {
      let x = r.x - 1, floor = surface(g, x, r.y + 0.6, r.y, -1);
      const still = (xx: number) => { // resting ground only: a cucumber does not ride lifts
        const c = cellAt(g, xx).solids; let b = -Infinity;
        for (const s of c) if (!s.motion && !s.crusher && xx >= s.x0 && xx <= s.x1) { const T = topAt(s, xx); if (T <= r.y + 0.6 && T > b) b = T; }
        return b;
      };
      for (let k = 0; k < 12 && (floor = still(x)) === -Infinity; k++) x -= 0.75;
      if (floor === -Infinity) { w.events.push({ t: 'expire', id: w.nextId++, x: r.x - 1, y: r.y, kind: 'cucumber' }); break; }
      const trap: SimTrap = { id: w.nextId++, kind: 'cucumber', owner: r.slot, x, y: Math.max(floor, r.y), age: 0, floor };
      w.traps.push(trap);
      if (w.traps.length > 12) { const t = w.traps.shift()!; w.events.push({ t: 'expire', id: t.id, x: t.x, y: t.y, kind: 'cucumber' }); }
      break;
    }
    case 'storm': {
      w.stormAt = w.raceTime;
      const slots: number[] = [];
      for (const o of w.racers) {
        if (o === r || !inRace(o) || o.mode === 'dead' || w.order.indexOf(o.slot) > w.order.indexOf(r.slot)) continue;
        if (o.star > 0 || o.invuln > 0) continue;
        if (o.bubble > 0) { popBubble(w, o); continue; }
        o.shrink = SHRINK_TIME; o.boost = 0; slots.push(o.slot);
        o.stats.hits++; r.stats.hitsDealt++;
      }
      w.events.push({ t: 'storm', by: r.slot, slots });
      break;
    }
    case 'box': {
      const o = nextAhead(w, r, true);
      if (!o || o.x - r.x < 0.05) { r.boost = Math.max(r.boost, 0.7); break; }
      swap(w, r, o);
      break;
    }
  }
}

function swap(w: SimWorld, a: SimRacer, b: SimRacer): void {
  const ax = a.x, ay = a.y, bx = b.x, by = b.y;
  for (const k of ['x', 'y', 'vx', 'vy', 'slope', 'safeX', 'safeY', 'on', 'carry', 'airT'] as const) { const t = a[k]; a[k] = b[k]; b[k] = t; }
  for (const k of ['grounded', 'low', 'sliding', 'dive', 'cut'] as const) { const t = a[k]; a[k] = b[k]; b[k] = t; }
  for (const r of [a, b]) {
    r.px = r.x; r.py = r.y; r.invuln = Math.max(r.invuln, 1); r.wallT = r.coyote = 0;
    if (r.mode === 'hit') { r.low = true; r.sliding = false; }
    else { const m = r.sliding ? 'slide' : r.grounded ? 'run' : r.vy > 0 ? 'jump' : 'fall'; if (r.mode !== m) { r.mode = m; r.modeTime = 0; } }
  }
  // They trade places at once, without waiting for the usual margin.
  const i = w.order.indexOf(a.slot), j = w.order.indexOf(b.slot);
  w.order[i] = b.slot; w.order[j] = a.slot;
  w.events.push({ t: 'swap', a: a.slot, b: b.slot, ax, ay, bx, by });
}

const touches = (r: SimRacer, x: number, y: number, rx: number, ry: number) =>
  Math.abs(r.x - x) < HW + rx && y + ry > r.y && y - ry < r.y + bodyH(r);

export function pickups(w: SimWorld, g: Geom): void {
  const L = w.level, ev: SimEvent[] = w.events;
  for (let i = 0; i < w.boxTimer.length; i++) if (w.boxTimer[i] > 0) w.boxTimer[i] = Math.max(0, w.boxTimer[i] - TICK);
  for (let i = 0; i < w.coinTimer.length; i++) if (w.coinTimer[i] > 0) w.coinTimer[i] = Math.max(0, w.coinTimer[i] - TICK);
  for (const r of w.racers) {
    if (r.lastBoxT > 0) r.lastBoxT -= TICK;
    if (r.roulette > 0) {
      r.roulette = Math.max(0, r.roulette - TICK);
      if (r.roulette === 0 && r.item) ev.push({ t: 'itemReady', slot: r.slot, item: r.item });
    }
    if (!inRace(r) || r.mode === 'dead') continue;
    const c = cellAt(g, r.x);
    for (const i of c.boxes) {
      if (w.boxTimer[i] > 0 && (w.boxTimer[i] < BOX_RESPAWN - BOX_GRACE || (r.lastBox === i && r.lastBoxT > 0))) continue;
      const b = L.boxes[i];
      if (!touches(r, b.x, b.y, 0.55, 0.6)) continue;
      if (w.boxTimer[i] === 0) w.boxTimer[i] = BOX_RESPAWN;
      r.lastBox = i; r.lastBoxT = BOX_GRACE + 0.05;
      ev.push({ t: 'boxHit', slot: r.slot, x: b.x, y: b.y, index: i });
      if (r.item === null) { r.item = rollItem(w, r); r.roulette = ROULETTE_TIME; }
    }
    for (const i of c.coins) {
      if (w.coinTimer[i] > 0) continue;
      const b = L.coins[i];
      if (!touches(r, b.x, b.y, 0.4, 0.4)) continue;
      w.coinTimer[i] = COIN_RESPAWN;
      r.coins = Math.min(MAX_COINS, r.coins + 1);
      ev.push({ t: 'coin', slot: r.slot, x: b.x, y: b.y, index: i });
    }
  }
}

/** Yarn physics; false = gone. */
function rollYarn(w: SimWorld, g: Geom, p: Projectile): boolean {
  p.vy = Math.max(-26, p.vy - YARN_G * TICK);
  const nx = p.x + p.vx * TICK, foot = p.y - YARN_R;
  const ny = foot + p.vy * TICK, dir = Math.sign(p.vx), snap = Math.abs(p.vx) * TICK * 1.2 + 0.05;
  const f = surface(g, nx + dir * 0.1, foot + YARN_STEP, foot + 0.1, w.time);
  if (blockTop > foot + YARN_STEP) return false;                          // a real wall: it bursts
  p.x = nx;
  if (f > foot + snap && p.vy < 9) { p.y = f + YARN_R; p.vy = 7; }        // a small step: it hops up
  else if (ny <= f || (p.vy <= 0 && foot - f < snap && f > -Infinity)) {
    p.y = f + YARN_R; p.vy = 0;
  } else p.y = ny + YARN_R;
  return p.y > w.level.killY && p.age < YARN_LIFE && p.x > w.level.startX - 12 && p.x < w.level.finishX + 24;
}

/** What a mouse has to climb at x: solids standing in its way, not ceilings it can run under. */
function hurdle(g: Geom, x: number, y: number, t: number): number {
  const c = cellAt(g, x).solids; let b = -Infinity;
  for (let i = 0; i < c.length; i++) {
    const s = c[i];
    if (s.oneWay || s.crusher) continue;
    solidOffset(s, t, off);
    const lx = x - off.ox;
    if (lx < s.x0 - 0.3 || lx > s.x1 + 0.3 || s.bottom + off.oy > y + 0.5) continue;
    const T = topAt(s, lx) + off.oy;
    if (T > b) b = T;
  }
  return b;
}
function runMouse(w: SimWorld, g: Geom, p: Projectile): boolean {
  let tgt = p.target === null ? null : w.racers[p.target];
  if (tgt && !inRace(tgt)) { p.target = null; tgt = null; }
  if (p.age > (tgt ? MOUSE_LIFE : 1.6)) return false;
  let ty = p.y;
  if (tgt) {
    ty = tgt.y + bodyH(tgt) * 0.5;
    const gap = tgt.x - p.x, eta = clamp(1.1 + (p.age * Math.abs(p.vx - tgt.vx) + Math.abs(gap)) / 55, 1.35, 2.1); // whole trip, from here
    const left = Math.max(0.1, eta - p.age), want = clamp(tgt.vx + gap / left, -30, 85);
    p.vx += clamp(want - p.vx, -4, 4);
    if (Math.abs(gap) < 1.5) p.vx = want;
  }
  const vx = p.vx, close = tgt !== null && Math.abs(tgt.x - p.x) < 2.2;
  let top = hurdle(g, p.x + vx * TICK, p.y, w.time);
  for (const la of [0.04, 0.08, 0.13, 0.18]) top = Math.max(top, hurdle(g, p.x + vx * la, p.y, w.time));
  const goal = close ? ty : top > -Infinity ? top + 0.35 : ty;
  const dy = clamp(goal - p.y, -26 * TICK, 60 * TICK);
  p.vy = dy / TICK; p.y += dy; p.x += vx * TICK;
  return p.x < w.level.finishX + 24;
}

export function projectiles(w: SimWorld, g: Geom): void {
  const ev = w.events;
  let k = 0;
  for (const p of w.projectiles) {
    p.px = p.x; p.py = p.y; p.age += TICK;
    let live = p.kind === 'yarn' ? rollYarn(w, g, p) : runMouse(w, g, p);
    if (live && p.kind === 'yarn') {
      for (const r of w.racers) if (r.slot !== p.owner && inRace(r) && r.mode !== 'dead' && touches(r, p.x, p.y, YARN_R, YARN_R)) {
        if (r.star > 0 || hitRacer(w, r, p.owner, 'yarn')) { live = false; break; }
      }
      if (live) for (let i = 0; i < w.traps.length; i++) { // yarn sweeps a cucumber off the track
        const t = w.traps[i];
        if (Math.abs(t.x - p.x) < 0.8 && Math.abs(t.y - (p.y - YARN_R)) < 0.8) {
          ev.push({ t: 'expire', id: t.id, x: t.x, y: t.y, kind: 'cucumber' }); w.traps.splice(i, 1); live = false; break;
        }
      }
    } else if (live && p.target !== null) {
      const r = w.racers[p.target];
      if (p.age > MOUSE_ARM && r.mode !== 'dead' && touches(r, p.x, p.y, 0.4, 0.45)) { hitRacer(w, r, p.owner, 'mouse'); live = false; }
    }
    if (live) w.projectiles[k++] = p; else ev.push({ t: 'expire', id: p.id, x: p.x, y: p.y, kind: p.kind });
  }
  w.projectiles.length = k;
}

export function traps(w: SimWorld): void {
  let k = 0;
  for (const t of w.traps as SimTrap[]) {
    t.age += TICK;
    if (t.y > t.floor) t.y = Math.max(t.floor, t.y - Math.min(20, t.age * 50) * TICK);
    let live = t.age < TRAP_LIFE;
    for (const r of w.racers) {
      if (!live) break;
      if ((r.slot === t.owner && t.age < TRAP_ARM) || !inRace(r) || r.mode === 'dead') continue;
      if (touches(r, t.x, t.y + 0.25, 0.3, 0.25) && (r.star > 0 || hitRacer(w, r, t.owner, 'cucumber'))) live = false;
    }
    if (live) w.traps[k++] = t; else w.events.push({ t: 'expire', id: t.id, x: t.x, y: t.y, kind: 'cucumber' });
  }
  w.traps.length = k;
}

/** Star carriers bowl over whoever they touch. */
export function starTouch(w: SimWorld): void {
  for (const a of w.racers) if (a.star > 0 && inRace(a) && a.mode !== 'dead')
    for (const b of w.racers) if (b !== a && b.star <= 0 && Math.abs(a.x - b.x) < BOX_W && a.y < b.y + bodyH(b) && b.y < a.y + bodyH(a)) hitRacer(w, b, a.slot, 'star');
}
