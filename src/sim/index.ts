/**
 * Zoomies! simulation: deterministic, headless, one step = TICK (1/60 s).
 *
 *   createWorld(level, { seed, racers }): World        step(world, inputs): void
 *   motionOffset, hazardPose, groundY, progress        as in core/types.ts
 *   cloneWorld(world): World                           structuredClone minus the level, which is shared (use this, not structuredClone)
 *
 * Look-ahead for bots and level checks. One racer against the level only: no items, no other racers, no events. ~1 µs per tick.
 *   simulateRacer(world, slot, input, ticks = 1): Probe     a copy of that racer, advanced; the world is untouched
 *   stepProbe(probe, input, ticks = 1): Probe               advances the probe in place; hold a button = same input again, press = false → true
 *   cloneProbe(probe): Probe                                branch
 *   createProbe(level, { x?, y?, vx?, time? }): Probe       a fresh racer anywhere on a level (feet snap to the ground below)
 *   Probe = { level, time, r: racer, dead, finished }       stops advancing once dead or finished; read probe.r.x, .y, .vx, .mode …
 *
 * The World is plain data. Racers and the world carry a few private fields besides the contract's.
 */
import type { Input, Level, World } from '../core/types';
import { COUNTDOWN, RUN_SPEED, TICK } from '../core/constants';
import { geom, groundY, hazardPose, motionOffset } from './geom';
import { type Probe, type SimRacer, copyRacer, moveRacer, stepProbe } from './move';
import { type SimWorld, pickups, projectiles, starTouch, traps, useItem } from './items';

export { motionOffset, hazardPose, groundY, stepProbe };
export type { Probe, SimRacer, SimWorld };

const FINISH_WAIT = 45, PLAYER_WAIT = 8, PLACE_MARGIN = 0.45, USE_BUFFER = 0.2, GRID_GAP = 0.5;
const IDLE: Input = { up: false, down: false, use: false };

function newRacer(slot: number, x: number, y: number, isBot = false, botSkill = 0): SimRacer {
  return {
    slot, isBot, botSkill, x, y, vx: 0, vy: 0, px: x, py: y, grounded: true, slope: 0, mode: 'idle', modeTime: 0,
    coins: 0, item: null, roulette: 0, boost: 0, star: 0, bubble: 0, shrink: 0, invuln: 0, place: slot + 1, finishTime: null, safeX: x, safeY: y,
    stats: { jumps: 0, hits: 0, hitsDealt: 0, itemsUsed: 0, topSpeed: 0, airTime: 0 },
    low: false, sliding: false, slideT: 0, sinceSlide: 9, dive: false, cut: false, coyote: 0, jumpBuf: 0, useBuf: 0, wallT: 0, wallSide: 0, airT: 0,
    on: -1, carry: 0, prevUp: false, prevDown: false, prevUse: false, pad: -1, padT: 0, lastBox: -1, lastBoxT: 0, stopX: 0,
  };
}

export function createWorld(level: Level, o: { seed: number; racers: { isBot: boolean; botSkill: number }[] }): World {
  geom(level);
  const racers = o.racers.map((r, i) => { const x = level.startX - i * GRID_GAP; return newRacer(i, x, groundY(level, x) ?? 0, r.isBot, r.botSkill); });
  const w: SimWorld = {
    level, tick: 0, time: 0, raceTime: 0, phase: 'countdown', racers, projectiles: [], traps: [],
    boxTimer: level.boxes.map(() => 0), coinTimer: level.coins.map(() => 0), events: [], rng: (o.seed | 0) ^ 0x5bd1e995, nextId: 1,
    stormAt: -99, order: racers.map((r) => r.slot), finishers: 0, firstFinish: -1, playerFinish: -1,
  };
  return w;
}

export function step(world: World, inputs: Input[]): void {
  const w = world as SimWorld, g = geom(w.level), ev = (w.events = []) as World['events'];
  w.tick++; w.time = w.tick * TICK;
  const goTick = Math.round(COUNTDOWN / TICK);
  if (w.phase === 'countdown') {
    if (w.tick >= goTick) {
      w.phase = 'racing';
      ev.push({ t: 'count', n: 0 });
      for (const r of w.racers) { r.mode = 'run'; r.modeTime = 0; }
    } else { const left = (goTick - w.tick + 1) * TICK; for (const n of [3, 2, 1] as const) if (Math.abs(left - n) < TICK / 2) ev.push({ t: 'count', n }); }
  } else w.raceTime = (w.tick - goTick) * TICK;

  const crossed: { r: SimRacer; time: number }[] = [];
  for (const r of w.racers) {
    const inp = inputs[r.slot] ?? IDLE;
    moveRacer(g, r, inp, w.time, ev);
    r.useBuf = inp.use && !r.prevUse && w.phase !== 'countdown' ? USE_BUFFER : r.useBuf - TICK;
    r.prevUse = inp.use;
    if (w.phase === 'racing' && r.mode !== 'finish' && r.mode !== 'dead' && r.x >= w.level.finishX) {
      const k = r.x > r.px ? Math.min(1, Math.max(0, (w.level.finishX - r.px) / (r.x - r.px))) : 1;
      crossed.push({ r, time: w.raceTime - TICK + k * TICK });
    }
  }
  if (crossed.length) {
    crossed.sort((a, b) => a.time - b.time || a.r.place - b.r.place);
    for (const { r, time } of crossed) {
      const place = ++w.finishers;
      r.finishTime = time;
      // The order array is fixed for finishers.
      w.order.splice(w.order.indexOf(r.slot), 1); w.order.splice(place - 1, 0, r.slot);
      if (w.firstFinish < 0) w.firstFinish = w.raceTime;
      if (r.slot === 0) w.playerFinish = w.raceTime;
      celebrate(r, w.level.finishX + 15 - place * 2.2);
      ev.push({ t: 'finish', slot: r.slot, place, time });
    }
  }

  if (w.phase !== 'countdown') {
    if (w.phase === 'racing') {
      for (const r of w.racers) if (r.useBuf > 0 && r.item && r.roulette === 0 && r.mode !== 'dead' && r.mode !== 'hit' && r.mode !== 'finish') { r.useBuf = 0; useItem(w, g, r); }
    }
    pickups(w, g);
    projectiles(w, g);
    traps(w);
    starTouch(w);
  }

  // Places: finishers are fixed, the others need a small lead to trade (no flicker when neck and neck).
  const ord = w.order, R = w.racers;
  for (let pass = w.finishers; pass < ord.length; pass++)
    for (let i = ord.length - 1; i > w.finishers; i--) if (R[ord[i]].x > R[ord[i - 1]].x + PLACE_MARGIN) { const t = ord[i]; ord[i] = ord[i - 1]; ord[i - 1] = t; }
  for (let i = 0; i < ord.length; i++) if (R[ord[i]].place !== i + 1) { R[ord[i]].place = i + 1; ev.push({ t: 'place', slot: ord[i], place: i + 1 }); }

  if (w.phase === 'racing' && w.finishers > 0 && (w.finishers === R.length || w.raceTime - w.firstFinish >= FINISH_WAIT || (w.playerFinish >= 0 && w.raceTime - w.playerFinish >= PLAYER_WAIT))) {
    w.phase = 'over';
    for (const r of R) if (r.mode !== 'finish') celebrate(r, r.x + 5); // out of time: place by progress, no finish time
    ev.push({ t: 'raceOver' });
  }
}

function celebrate(r: SimRacer, stopX: number): void {
  r.mode = 'finish'; r.modeTime = 0; r.stopX = Math.max(stopX, r.x + 1);
  r.boost = r.star = r.shrink = r.invuln = r.bubble = 0; r.item = null; r.roulette = 0; r.low = r.sliding = r.dive = false;
}

export function progress(world: World, slot: number): number {
  const L = world.level, k = (world.racers[slot].x - L.startX) / (L.finishX - L.startX);
  return k < 0 ? 0 : k > 1 ? 1 : k;
}

export function cloneWorld(world: World): World {
  const { level, ...rest } = world;
  return { level, ...structuredClone(rest) };
}

export function simulateRacer(world: World, slot: number, input: Input, ticks = 1): Probe {
  return stepProbe({ level: world.level, time: world.time, r: copyRacer(world.racers[slot] as SimRacer), dead: false, finished: false }, input, ticks);
}
export function cloneProbe(p: Probe): Probe { return { level: p.level, time: p.time, r: copyRacer(p.r), dead: p.dead, finished: p.finished }; }
export function createProbe(level: Level, o: { x?: number; y?: number; vx?: number; time?: number } = {}): Probe {
  const x = o.x ?? level.startX, g = groundY(level, x, o.y), y = o.y ?? g ?? 0, r = newRacer(0, x, y);
  r.mode = 'run'; r.vx = o.vx ?? RUN_SPEED; r.grounded = g !== null && Math.abs(y - g) < 0.05;
  return { level, time: o.time ?? COUNTDOWN, r, dead: false, finished: false };
}
