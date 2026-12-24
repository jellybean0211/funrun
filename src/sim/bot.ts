/**
 * Computer racers. createBot(slot, skill, seed).think(world) returns the held input for this tick; call it once per tick.
 *
 * A bot rolls short plans ("jump in 9 ticks and hold", "slide now", "dive at the apex"…) forward through the real movement code
 * and keeps the best one. Planning works from the state predicted a few ticks ahead, so the work is spread over those ticks and
 * the new plan takes over seamlessly. Skill sets how often and how far it looks, how noisy its judgement is, how sloppy its thumbs
 * are and how often its attention lapses. Deterministic: its own PRNG, no clock, never writes to the world.
 */
import type { Input, ItemId, World } from '../core/types';
import { BOX_H, SLIDE_H, TICK } from '../core/constants';
import { type Geom, cellAt, geom, groundY, hazardBounds } from './geom';
import { type Probe, type SimRacer, copyRacer, stepProbe } from './move';

export interface Bot { think(world: World): Input }

const enum K { Run, Jump, Slide, JumpDive }
/** Ticks count from the plan's start: act after `d`, hold for `n`; JumpDive also presses Down `m` ticks after the jump. wall: climb walls by itself;
 *  d2: tick of a second action, a full jump or (s2) a slide, added when a look-ahead shows that the plan needs one; 0 = none. */
interface Plan { k: K; d: number; n: number; m: number; wall: boolean; d2: number; s2: boolean }

const MAX_H = 170;
const TRAP_R = 0.95;

export function createBot(slot: number, skill: number, seed: number): Bot {
  // ── personality ──
  let s = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(slot + 1, 0x85ebca6b)) >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => rnd() + rnd() + rnd() + rnd() - 2; // σ ≈ 0.58
  for (let i = 0; i < 3; i++) rnd();
  const dumb = 1 - Math.min(1, Math.max(0, skill));
  const high = 0.3 + rnd() * 0.5;                  // taste for the upper route
  const greed = 0.4 + rnd() * 0.8;                 // fish and boxes
  const aggro = rnd();                             // throws early or waits for the good shot
  const lead = 6 + slot % 3;                       // ticks between looking and acting; differs per slot, which staggers the work
  const rest = Math.round(dumb * dumb * 34);       // extra ticks between two looks
  const reach = Math.round(54 + 40 * skill);       // look-ahead, ticks
  const noise = 0.2 + 14 * dumb * dumb;          // judgement error, metres
  const sloppy = 13 * Math.max(0, dumb - 0.06);   // timing error, ticks
  const lapse = 0.47 * Math.max(0, dumb - 0.12);     // chance that a look sees nothing
  const kick = dumb * 0.22;                        // s spent clinging to a wall before the next kick

  // ── state ──
  const run: Plan = { k: K.Run, d: 0, n: 0, m: 0, wall: true, d2: 0, s2: false };
  let plan = run, planTick = -1;                   // the plan in force and when it began
  let repairs = 0, next: Plan = run, kept: Plan | null = null;                            // ready to take over at commitTick
  let commitTick = -1, wakeTick = 0;
  let base: SimRacer | null = null, work: SimRacer | null = null, probe: Probe | null = null;
  let baseTime = 0, baseX = 0, baseY = 0;
  let cands: Plan[] = [], ci = 0, bestScore = -Infinity;
  let lastMode = '';
  let itemSince = -1, itemDelay = 0, heldItem: ItemId | null = null, usedLast = false;
  const xs = new Float32Array(MAX_H + 1), ys = new Float32Array(MAX_H + 1), floor = new Uint8Array(MAX_H + 1);
  const inp: Input = { up: false, down: false, use: false }, out: Input = { up: false, down: false, use: false };

  function drive(p: Plan, t: number, r: SimRacer, o: Input): void {
    o.up = o.down = false;
    if (p.k === K.Slide) o.down = t >= p.d && t < p.d + p.n;
    else if (p.k !== K.Run) {
      o.up = t >= p.d && t < p.d + p.n;
      if (p.k === K.JumpDive && t >= p.d + p.m) { o.up = false; o.down = t < p.d + p.m + 8; }
    }
    if (p.d2 && t >= p.d2) { o.down = p.s2 && t < p.d2 + 40; o.up = !p.s2 && t < p.d2 + 26; }
    // Up against a wall in the air: keep kicking.
    if (p.wall && !o.down && !r.grounded && r.wallT > 0 && r.wallSide > 0) o.up = !r.prevUp && (kick < 0.05 || (r.mode === 'wall' && r.modeTime >= kick));
  }

  function copyInto(dst: SimRacer, src: SimRacer): void { const st = dst.stats; Object.assign(dst, src); dst.stats = Object.assign(st, src.stats); }

  // ── planning ──
  function candidates(r: SimRacer): Plan[] {
    const L: Plan[] = [{ ...run }];
    const j = () => Math.floor(rnd() * 4);
    const add = (k: K, d: number, n: number, m = 0) => L.push({ k, d, n, m, wall: true, d2: 0, s2: false });
    if (r.wallT > 0 || r.mode === 'wall') L.push({ k: K.Run, d: 0, n: 0, m: 0, wall: false, d2: 0, s2: false });
    const smart = skill > 0.5;
    if (r.grounded || r.coyote > 0) {
      for (const d of smart ? [0, 5, 10, 16, 23, 31] : [0, 7, 15, 26]) { const q = d ? d + j() : 0; add(K.Jump, q, 26); add(K.Jump, q, 5); }
      add(K.JumpDive, 0, 26, 13 + j()); add(K.JumpDive, 0, 26, 24 + j()); if (smart) { add(K.JumpDive, 8 + j(), 26, 15); add(K.JumpDive, 9 + j(), 26, 26); }
      add(K.Slide, 0, 24); add(K.Slide, 0, 52); add(K.Slide, 7 + j(), 24); add(K.Slide, 15 + j(), 45); if (smart) add(K.Slide, 24 + j(), 40);
    } else {
      if (r.vy > 0 && r.cut) add(K.Jump, 0, 26);
      add(K.Slide, 0, 6); add(K.Slide, 0, 40); add(K.Slide, 6 + j(), 40); add(K.Slide, 13 + j(), 40); if (smart) add(K.Slide, 20 + j(), 30);
      for (const d of smart ? [5, 11, 17, 23, 30, 38] : [6, 16, 27]) add(K.Jump, d + j(), 26);
      if (smart) { add(K.Jump, 8 + j(), 5); add(K.Jump, 20 + j(), 5); }
    }
    if (r.grounded && r.mode === 'wall') return L.filter(p => p.d < 9); // no point in waiting here
    return L;
  }

  /** What a plan is worth, in metres. Fills up `steps` with the work done. */
  let steps = 0, deadline = 0, clean = false;
  function rate(world: World, p: Plan): number {
    const level = world.level, g = geom(level), r = work!, pr = probe!;
    copyInto(r, base!);
    pr.level = level; pr.time = baseTime; pr.r = r; pr.dead = pr.finished = false;
    const x0 = r.x, coins0 = r.coins;
    let bonus = 0, t = 0, end = reach, boxed = r.item !== null || r.roulette > 0, hitAt = -1, lastCoin = -1, xEnd = 0, stood = r.y, fell = false;
    for (; t < end; t++) {
      xs[t] = r.x; ys[t] = r.y; floor[t] = r.grounded || r.wallT > 0 ? 1 : 0; // could have acted here
      drive(p, t, r, inp);
      stepProbe(pr, inp);
      if (r.grounded) { if (r.y < stood - 3) fell = true; stood = r.y; }
      if (pr.dead || pr.finished) break;
      if (t === reach - 1) { xEnd = r.x; if (!r.grounded) end = Math.min(MAX_H, reach + 55); } // see where a flight ends
      else if (t >= reach && r.grounded) break;
      if (t < reach) {
        const c = cellAt(g, r.x), h = r.low ? SLIDE_H : BOX_H;
        for (let i = 0; i < c.coins.length; i++) {
          const q = c.coins[i], o = level.coins[q];
          if (q > lastCoin && world.coinTimer[q] <= 0 && Math.abs(o.x - r.x) < 0.8 && o.y > r.y - 0.4 && o.y < r.y + h + 0.4) { lastCoin = q; bonus += (coins0 < 10 ? 0.5 : 0.08) * greed; }
        }
        if (!boxed) for (let i = 0; i < c.boxes.length; i++) {
          const q = c.boxes[i], o = level.boxes[q];
          if (world.boxTimer[q] <= t * TICK && Math.abs(o.x - r.x) < 0.9 && o.y > r.y - 0.5 && o.y < r.y + h + 0.5) { boxed = true; bonus += 3.5 * greed + 1.5; }
        }
        if (hitAt < 0 && r.bubble <= 0 && r.star <= 0 && r.invuln <= 0) {
          for (const k of world.traps) if (Math.abs(k.x - r.x) < TRAP_R && k.y > r.y - 0.9 && k.y < r.y + h) hitAt = t;
          for (const k of world.projectiles) if (k.owner !== slot && Math.abs(k.x + k.vx * (pr.time - world.time) - r.x) < TRAP_R && Math.abs(k.y - r.y) < 1.6 && (k.kind === 'yarn' || k.target === slot)) hitAt = t;
        }
      }
    }
    steps += t; deadline = 0;
    let v: number;
    if (pr.finished) v = xs[Math.max(0, t - 1)] - x0 + Math.max(0, reach - t) * 0.3 + 8;
    else if (pr.dead) {
      // Worth what it had when it last stood on something with time left to do better, minus the risk.
      let k = Math.max(0, t - 10); while (k > 0 && !floor[k]) k--;
      v = xs[k] - x0 + high * (ys[k] - base!.y) + Math.max(0, reach - k) * TICK * 7 - 45 * Math.exp(-k / 11);
      if (k > 8) deadline = k;
      bonus *= 0.3;
    } else {
      if (!xEnd) xEnd = r.x;
      const y = groundY(level, r.x, r.y + 0.6) ?? r.y - 6;
      v = xEnd - x0 + 0.25 * Math.max(0, Math.min(19, r.vx)) + 6 * r.boost * (1 - dumb) + high * (Math.max(y, r.y - 4) - base!.y);
      if (r.mode === 'wall' && r.grounded) v -= 3;
    }
    if (hitAt >= 0) v -= 9;
    if (p.k !== K.Run) v -= 0.35 + (p.k === K.Slide ? 0.25 : 0) + 0.004 * p.d; // no fidgeting
    if (fell) v -= 5 * high + 1.5; // off the high road
    clean = p.k === K.Run && !pr.dead && !fell && hitAt < 0 && !(r.mode === 'wall' && r.grounded);
    return v + bonus + gauss() * noise;
  }

  function look(world: World, r: SimRacer, soon: number): void {
    if (!base) { base = copyRacer(r); work = copyRacer(r); probe = { level: world.level, time: 0, r: work, dead: false, finished: false }; }
    copyInto(base, r);
    const p: Probe = { level: world.level, time: world.time, r: base, dead: false, finished: false };
    for (let i = 0; i < soon && !p.dead && !p.finished; i++) { drive(plan, world.tick + i - planTick, base, inp); stepProbe(p, inp); }
    if (p.dead) { copyInto(base, r); p.time = world.time; soon = 0; }
    baseTime = p.time; baseX = base.x; baseY = base.y; commitTick = world.tick + soon;
    cands = candidates(base); ci = 0; bestScore = -Infinity; next = plan; kept = null; repairs = skill > 0.5 ? 5 : 2;
    if (plan.k !== K.Run) { // carry on with what we are doing
      const e = world.tick + soon - planTick;
      if (e < plan.d + plan.n || e < plan.d2 + 20) cands.push(kept = { k: plan.k, d: plan.d - e, n: plan.n, m: plan.m, wall: plan.wall, d2: plan.d2 ? Math.max(1, plan.d2 - e) : 0, s2: plan.s2 });
    }
  }

  /** Rates candidates until the budget is spent. */
  function ponder(world: World, budget: number): void {
    steps = 0;
    while (ci < cands.length && steps < budget) {
      const p = cands[ci++], v = rate(world, p) + (p === kept ? 0.5 : 0);
      if (p === cands[0] && clean) bestScore = v + 0.8 + noise * 1.1, next = p; // when nothing is in the way, only a clear gain is worth a move
      else if (v > bestScore) { bestScore = v; next = p; }
      // Ends badly, but there is time for a jump before it does: try that too.
      if (deadline > p.d + 6 && !p.d2 && repairs > 0 && v > bestScore - 8) { repairs--; cands.push({ ...p, d2: deadline - Math.floor(rnd() * 5) }, { ...p, d2: Math.max(p.d + 6, deadline - 7 - Math.floor(rnd() * 7)) }, { ...p, d2: Math.max(p.d + 6, deadline - Math.floor(rnd() * 9)), s2: true }); }
    }
  }

  function commit(world: World, stuck: boolean): void {
    plan = next; planTick = commitTick; commitTick = -1; cands = [];
    if (plan.k !== K.Run && plan !== kept && plan.d > 1 && sloppy > 0) plan.d = Math.max(0, Math.round(plan.d + gauss() * sloppy));
    wakeTick = world.tick + Math.round(rest * (0.5 + rnd()));
    // Standing at the foot of something: do it, do not think again about doing it later.
    if (stuck && plan.k !== K.Run) wakeTick = Math.max(wakeTick, world.tick + plan.d + 8);
  }

  // ── items ──
  function wantUse(w: World, r: SimRacer): boolean {
    const id = r.item;
    if (!id || r.roulette > 0) { heldItem = null; itemSince = -1; return false; }
    if (heldItem !== id || itemSince < 0) { heldItem = id; itemSince = w.time; itemDelay = 0.25 + rnd() * (0.5 + 1.2 * dumb); }
    const held = w.time - itemSince;
    if (held < itemDelay || r.mode === 'hit' || r.mode === 'dead' || r.mode === 'finish') return false;
    let ahead = Infinity, aheadDy = 0, behind = Infinity;
    for (const o of w.racers) {
      if (o.slot === slot || o.mode === 'finish') continue;
      const d = o.x - r.x;
      if (d > 0 && d < ahead && o.mode !== 'dead') { ahead = d; aheadDy = o.y - r.y; }
      if (d <= 0 && -d < behind) behind = -d;
    }
    const leading = r.place === 1, tail = r.place >= 3, left = w.level.finishX - r.x;
    const hurry = left < 60 || held > 9 + 4 * dumb;                                // better spent than wasted
    switch (id) {
      case 'zoomies': return r.boost <= 0 && r.mode !== 'wall' && (hurry || clear(w, r));
      case 'yarn': return (r.grounded && ahead > 2 && ahead < 14 + 8 * aggro && Math.abs(aheadDy) < 2.5) || (leading && behind > 1.5 && behind < 10) || (hurry && ahead < 40) || held > 14;
      case 'mouse': return (!leading && ahead < 30 + 25 * aggro) || (hurry && !leading) || held > 16;
      case 'cucumber': return (r.grounded && behind > 1.5 && behind < 9 + 6 * aggro) || (r.grounded && behind < 30 && narrow(w, r)) || hurry;
      case 'bubble': return threatened(w, r) || (leading && held > 1 + 2 * (1 - aggro)) || held > 7 || left < 60;
      case 'storm': return !leading && (tail || held > 2.5 * (1 - aggro) || hurry) || held > 14;
      case 'star': return r.mode !== 'wall';
      case 'box': return (!leading && (ahead > 6 || held > 4) && ahead < Infinity) || (tail && ahead < Infinity) || held > 14;
    }
  }
  /** Nothing nasty and no wall in the next stretch, so a burst of speed is not wasted. */
  function clear(w: World, r: SimRacer): boolean {
    if (!r.grounded) return false;
    for (const h of w.level.hazards) { const b = hazardBounds(h); if (b[2] > r.x + 1 && b[0] < r.x + 17 && b[3] > r.y - 1 && b[1] < r.y + 2.5) return false; }
    let y = r.y;
    for (let d = 1; d <= 16; d += 1.5) { const q = groundY(w.level, r.x + d, y + 1.2); if (q === null || q < y - 1.6 || (groundY(w.level, r.x + d, y + 6) ?? q) > y + 1.2) return false; y = q; }
    return true;
  }
  function narrow(w: World, r: SimRacer): boolean {
    for (const b of w.level.blocks) if (b.look === 'ceiling' && Math.abs(r.x - (b.x - 1)) < 1.2 && b.y > r.y && b.y < r.y + 1.6) return true;
    return false;
  }
  function threatened(w: World, r: SimRacer): boolean {
    for (const p of w.projectiles) if (p.owner !== slot && (p.target === slot || Math.abs(p.y - r.y) < 3) && p.x < r.x + 1 && r.x - p.x < 13) return true;
    for (const k of w.traps) if (k.x > r.x && k.x < r.x + 4 && Math.abs(k.y - r.y) < 2) return true;
    return false;
  }

  return {
    think(world: World): Input {
      const r = world.racers[slot] as SimRacer, now = world.tick;
      out.up = out.down = out.use = false;
      if (r.mode === 'idle' || r.mode === 'dead' || r.mode === 'finish' || world.phase === 'countdown') {
        lastMode = r.mode; plan = run; planTick = now; commitTick = -1; wakeTick = now; return out;
      }
      const woke = lastMode === 'dead' || lastMode === 'idle' || (lastMode === 'hit' && r.mode !== 'hit') || planTick < 0;
      lastMode = r.mode;
      if (woke) { plan = run; planTick = now; commitTick = -1; wakeTick = now; }

      if (r.mode !== 'hit') {
        if (commitTick >= 0 && now >= commitTick) {
          // Is the world as foreseen? A shove, a swap or a spring means the plan is for another place.
          if (Math.abs(r.x - baseX) + Math.abs(r.y - baseY) < 1.2) { ponder(world, 250); commit(world, r.grounded && r.vx < 3); }
          else { commitTick = -1; plan = run; planTick = now; }
        }
        if (commitTick < 0 && now >= wakeTick) {
          if (rnd() < lapse) { wakeTick = now + Math.round((0.2 + 0.6 * rnd()) / TICK); if (r.grounded) { plan = run; planTick = now; } } // daydreaming
          else look(world, r, woke ? 3 : lead);
        }
        if (commitTick >= 0) ponder(world, Math.ceil(2300 / lead));
      }
      drive(plan, now - planTick, r, out);
      if (!usedLast && wantUse(world, r)) out.use = usedLast = true; else usedLast = false;
      return out;
    },
  };
}
