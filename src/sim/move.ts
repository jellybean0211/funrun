/** One racer's movement against the level. Pure function of (level, time, racer, input); used by the race and by probes. */
import type { Input, Level, Racer, SimEvent } from '../core/types';
import {
  AIR_ACCEL, BOOST_SPEED, BOX_H, BOX_W, COIN_SPEED, COYOTE, DEAD_TIME, DIVE_VY, DOWNHILL_BONUS, FALL_GRAVITY, GRAVITY, GROUND_ACCEL,
  HIT_TIME, INVULN_TIME, JUMP_BUFFER, JUMP_VY, LOW_JUMP_GRAVITY, MAX_FALL, OVERSPEED_DECAY, PAD_TIME, RUN_SPEED, SLIDE_BOOST, SLIDE_H,
  SLIDE_MIN_TIME, TICK, UPHILL_DRAG, WALL_JUMP_VX, WALL_JUMP_VY, WALL_SLIDE_FALL,
} from '../core/constants';
import { type Geom, type Solid, SPIKE_H, STEP_UP, cellAt, geom, hazardPose, isSafe, slopeAt, solidOffset, topAt } from './geom';

/** The racer as the sim keeps it: the public contract plus private bookkeeping (all plain numbers and booleans). */
export interface SimRacer extends Racer {
  low: boolean;        // the hitbox is SLIDE_H tall
  sliding: boolean; slideT: number; sinceSlide: number;
  dive: boolean; cut: boolean; // cut: releasing Up shortens this jump
  coyote: number; jumpBuf: number; useBuf: number;
  wallT: number; wallSide: number; airT: number;
  on: number;          // index of the solid under the feet, -1 in the air
  carry: number;       // vertical speed the ground has given us: launches over crests and off ramps
  prevUp: boolean; prevDown: boolean; prevUse: boolean;
  pad: number; padT: number; lastBox: number; lastBoxT: number;
  stopX: number;       // where to come to rest after the line
}

const HW = BOX_W / 2, E = 1e-4;
export const STAR_SPEED = 1.32, PAD_KICK = 16, BOOST_ACCEL = 95, MAX_VX = 26;
const WALL_COYOTE = 0.1, KICK_RETURN = 1.3, STICK_SPEED = 14.5, STICK_G = 20, FOOT_NUDGE = 0.25, HEAD_NUDGE = 0.25;

// Scratch: the solids around the racer with their offsets at the start (0) and end (1) of the tick.
interface Near { s: Solid; ox0: number; oy0: number; ox1: number; oy1: number; skip: boolean; moves: boolean }
const near: Near[] = [];
let nNear = 0;
const off = { ox: 0, oy: 0 };

function gather(g: Geom, x: number, t0: number, t1: number): void {
  const list = cellAt(g, x).solids;
  nNear = 0;
  for (let i = 0; i < list.length; i++) {
    const s = list[i], n = near[nNear] ?? (near[nNear] = { s, ox0: 0, oy0: 0, ox1: 0, oy1: 0, skip: false, moves: false });
    nNear++;
    n.s = s; n.skip = false; n.moves = s.motion !== null || s.crusher !== null;
    if (n.moves) {
      solidOffset(s, t0, off); n.ox0 = off.ox; n.oy0 = off.oy;
      solidOffset(s, t1, off); n.ox1 = off.ox; n.oy1 = off.oy;
    } else n.ox0 = n.oy0 = n.ox1 = n.oy1 = 0;
  }
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Is there room for a body of height h with its feet at (x, y)? The floor itself is ignored. */
function fits(x: number, y: number, h: number, fixedOnly = false): boolean {
  for (let i = 0; i < nNear; i++) {
    const n = near[i], s = n.s;
    if (s.oneWay || n.skip || (fixedOnly && n.moves)) continue;
    const X0 = s.x0 + n.ox1, X1 = s.x1 + n.ox1;
    if (x + HW - 0.01 <= X0 || x - HW + 0.01 >= X1 || s.bottom + n.oy1 >= y + h - 0.01) continue;
    if (topAt(s, clamp(x - n.ox1, s.x0, s.x1)) + n.oy1 > y + 0.36) return false;
  }
  return true;
}

let floorY = 0, floorOn = -1, floorNear: Near | null = null;
/** Highest surface under the body between y - down and y + up. */
function findFloor(x: number, y: number, up: number, down: number): boolean {
  floorOn = -1; floorY = -Infinity; floorNear = null;
  for (let i = 0; i < nNear; i++) {
    const n = near[i], s = n.s;
    if (n.skip || !over(n, x)) continue;
    const T = topAt(s, clamp(x - n.ox1, s.x0, s.x1)) + n.oy1;
    if (T > y + up || T < y - down || T <= floorY) continue;
    floorY = T; floorOn = s.i; floorNear = n;
  }
  return floorOn >= 0;
}
/** Does the body rest on this surface at x? Joined ends hand over at the body's centre, free ends carry the whole width. */
function over(n: Near, x: number): boolean {
  const s = n.s, X0 = s.x0 + n.ox1, X1 = s.x1 + n.ox1;
  return (s.joinL ? x >= X0 - 0.03 : x + HW > X0 + E) && (s.joinR ? x <= X1 + 0.03 : x - HW < X1 - E);
}

/** Sweeps sideways. Returns the side of a wall that stopped us (1 right, -1 left, 0 none). */
function moveX(r: SimRacer, dx: number, rise: number): number {
  if (dx === 0) return 0;
  const dir = dx > 0 ? 1 : -1, h = r.low ? SLIDE_H : BOX_H, lead = r.x + dir * HW, feet = r.y + (rise > 0 ? rise : 0);
  const step = r.grounded ? STEP_UP + E : FOOT_NUDGE;
  let end = lead + dx, hit = 0, stepY = -Infinity;
  for (let i = 0; i < nNear; i++) {
    const n = near[i], s = n.s;
    if (s.oneWay || n.skip) continue;
    const X = (dir > 0 ? s.x0 : s.x1) + n.ox1;
    if ((lead - X) * dir > 0.02 || (end - X) * dir <= 0) continue;      // not crossing this side
    const T = (dir > 0 ? s.py[0] : s.py[s.py.length - 1]) + n.oy1;
    if (feet >= T - 1e-3 || r.y + h <= s.bottom + n.oy1 + 1e-3) continue; // over or under it
    if ((dir > 0 ? s.joinL : s.joinR) && feet > T - 0.85) continue;      // flush with the ground in front of it
    if (T - feet <= step && fits(X - dir * (HW - 0.02), T, h)) { if (T > stepY) stepY = T; continue; }
    end = X; hit = dir;
  }
  if (stepY > r.y && !hit) { r.y = stepY; if (r.vy < 0) r.vy = 0; }
  r.x = hit ? end - dir * HW : r.x + dx;
  return hit;
}

export type Emit = SimEvent[] | null;

function setMode(r: SimRacer, m: Racer['mode']): void { if (r.mode !== m) { r.mode = m; r.modeTime = 0; } }

export function kill(r: SimRacer, cause: Extract<SimEvent, { t: 'die' }>['cause'], ev: Emit): void {
  if (r.mode === 'dead') return;
  setMode(r, 'dead');
  r.vx = r.vy = 0; r.grounded = false; r.on = -1; r.slope = 0;
  r.boost = r.star = r.bubble = r.shrink = r.invuln = 0;
  r.low = r.sliding = r.dive = false; r.jumpBuf = r.useBuf = r.coyote = r.wallT = 0;
  ev?.push({ t: 'die', slot: r.slot, x: r.x, y: r.y, cause });
}

/** A hazard touches the racer: star and invulnerability ignore it, a bubble pops, otherwise poof. */
function hurt(r: SimRacer, cause: Extract<SimEvent, { t: 'die' }>['cause'], ev: Emit): void {
  if (r.star > 0 || r.invuln > 0) return;
  if (r.bubble > 0) { r.bubble = 0; r.invuln = 1; ev?.push({ t: 'block', slot: r.slot, x: r.x, y: r.y }); return; }
  kill(r, cause, ev);
}

function respawn(r: SimRacer, ev: Emit): void {
  r.x = r.px = r.safeX; r.y = r.py = r.safeY;
  r.vx = RUN_SPEED * 0.7; r.vy = 0; r.grounded = true; r.on = -1; r.carry = 0; r.slope = 0; r.airT = 0;
  r.invuln = INVULN_TIME; r.cut = false; r.sinceSlide = 9;
  setMode(r, 'run');
  ev?.push({ t: 'respawn', slot: r.slot, x: r.x, y: r.y });
}

function startSlide(r: SimRacer, ev: Emit, kick: boolean): void {
  const cruise = RUN_SPEED * (1 + COIN_SPEED * r.coins) * (r.shrink > 0 ? 0.75 : 1);
  // Tapping Down over and over gains nothing: the kick needs a rest (a dive always earns it).
  if ((kick || r.sinceSlide > 0.55) && r.vx > cruise * 0.6) { r.vx = Math.max(r.vx, cruise * SLIDE_BOOST); r.slideT = 0; }
  else r.slideT = 0.7;
  r.sliding = r.low = true; r.sinceSlide = 0; r.modeTime = 0;
  ev?.push({ t: 'slide', slot: r.slot, x: r.x, y: r.y });
}

function land(r: SimRacer, on: number, slope: number, down: boolean, ev: Emit): void {
  if (r.airT > 0.05) ev?.push({ t: 'land', slot: r.slot, x: r.x, y: r.y, speed: Math.max(0, -r.vy) });
  const dove = r.dive;
  r.grounded = true; r.on = on; r.slope = slope; r.carry = slope * r.vx; r.vy = 0; r.airT = 0;
  r.dive = r.cut = false; r.wallT = 0;
  if (r.mode !== 'hit' && r.mode !== 'finish' && down) startSlide(r, ev, dove);
}

export function targetSpeed(r: SimRacer): number {
  let v = RUN_SPEED * (1 + COIN_SPEED * r.coins);
  const fast = r.boost > 0;
  if (r.star > 0) v *= STAR_SPEED;
  if (r.sliding && !fast) v *= SLIDE_BOOST + (0.9 - SLIDE_BOOST) * Math.min(1, r.slideT / 0.7);
  if (fast) v = Math.max(v, BOOST_SPEED);
  if (r.shrink > 0) v *= 0.75;
  if (r.grounded && r.slope !== 0) {
    const s = r.slope, k = (r.sliding ? 2 : 1) * (fast ? 0.5 : 1);
    v *= s > 0 ? 1 - UPHILL_DRAG * Math.min(1.6, s * k) : 1 - DOWNHILL_BONUS * k * s;
  }
  return Math.min(v, MAX_VX);
}

/** Advance one racer by one tick that ends at world time t1. */
export function moveRacer(g: Geom, r: SimRacer, inp: Input, t1: number, ev: Emit): void {
  const dt = TICK, level = g.level;
  r.px = r.x; r.py = r.y;
  r.modeTime += dt;
  const upEdge = inp.up && !r.prevUp, downEdge = inp.down && !r.prevDown;
  r.prevUp = inp.up; r.prevDown = inp.down;
  if (r.mode === 'idle') return;
  if (r.mode === 'dead') { if (r.modeTime >= DEAD_TIME - 1e-6) respawn(r, ev); return; }
  if (r.boost > 0) r.boost = Math.max(0, r.boost - dt);
  if (r.star > 0) r.star = Math.max(0, r.star - dt);
  if (r.bubble > 0) r.bubble = Math.max(0, r.bubble - dt);
  if (r.shrink > 0) r.shrink = Math.max(0, r.shrink - dt);
  if (r.invuln > 0) r.invuln = Math.max(0, r.invuln - dt);
  if (r.wallT > 0) r.wallT -= dt;
  if (r.padT > 0) r.padT -= dt;
  r.jumpBuf = upEdge ? JUMP_BUFFER : r.jumpBuf - dt;
  if (r.mode === 'hit' && r.modeTime >= HIT_TIME) { setMode(r, r.grounded ? 'run' : 'fall'); r.invuln = INVULN_TIME; }
  const finished = r.mode === 'finish', control = !finished && r.mode !== 'hit', down = control && inp.down;

  gather(g, r.x, t1 - dt, t1);
  const h0 = r.low ? SLIDE_H : BOX_H;

  // Ride what we stand on.
  let liftVy = 0;
  if (r.grounded && r.on >= 0) for (let i = 0; i < nNear; i++) {
    const n = near[i];
    if (n.s.i !== r.on || !n.moves) continue;
    const dy = n.oy1 - n.oy0;
    liftVy = dy / dt; r.y += dy;
    moveX(r, n.ox1 - n.ox0, 0);
    if (dy > 0 && !fits(r.x, r.y, h0)) {
      if (!r.low && fits(r.x, r.y, SLIDE_H)) r.low = true;
      else { kill(r, 'crusher', ev); return; }
    }
    break;
  }

  // Moving solids that ran into us.
  for (let i = 0; i < nNear; i++) {
    const n = near[i], s = n.s;
    if (!n.moves || s.oneWay || s.i === r.on) continue;
    const h = r.low ? SLIDE_H : BOX_H, X0 = s.x0 + n.ox1, X1 = s.x1 + n.ox1, T = s.py[0] + n.oy1, B = s.bottom + n.oy1;
    if (r.x + HW <= X0 + E || r.x - HW >= X1 - E || r.y + h <= B + E || r.y >= T - E) continue;
    const T0 = s.py[0] + n.oy0, B0 = s.bottom + n.oy0;
    if (r.py >= T0 - 0.06) {                                              // we were above: it lifts us
      r.y = T;
      if (!r.grounded && r.vy <= (n.oy1 - n.oy0) / dt) land(r, s.i, 0, down, ev);
      else if (r.grounded) r.on = s.i;
    } else if (r.py + h0 <= B0 + 0.06) {                                  // we were below
      if (s.crusher) {
        if (n.oy1 < n.oy0 && !finished) hurt(r, 'crusher', ev);
        if ((r.mode as Racer['mode']) === 'dead') return;
        n.skip = true;
      } else if (r.grounded) {
        if (r.y + SLIDE_H <= B) r.low = true;
        else { kill(r, 'crusher', ev); return; }
      } else { r.y = B - h; r.vy = Math.min(r.vy, (n.oy1 - n.oy0) / dt); }
    } else if (r.px + HW <= s.x0 + n.ox0 + 0.03 || r.px - HW >= s.x1 + n.ox0 - 0.03) { // beside it: shoved along
      const left = r.px < s.x0 + n.ox0, vm = (n.ox1 - n.ox0) / dt;
      if (r.grounded && T - r.y <= STEP_UP) r.y = T;
      else {
        r.x = left ? X0 - HW : X1 + HW;
        r.vx = left ? Math.min(r.vx, vm) : Math.max(r.vx, vm);
        if (!fits(r.x, r.y, h, true)) { kill(r, 'crusher', ev); return; }
      }
    } else n.skip = true;                                                 // inside (ghosted through): walk out
  }

  // Posture.
  const canStand = !r.low || fits(r.x, r.y, BOX_H);
  if (r.sliding) { r.slideT += dt; r.sinceSlide = 0; } else r.sinceSlide += dt;
  if (control) {
    if (r.jumpBuf > 0 && canStand && (r.grounded || r.coyote > 0)) {
      r.vy = JUMP_VY + Math.max(0, liftVy) + (r.grounded ? Math.max(0, r.slope * r.vx) * 0.3 : 0);
      r.grounded = false; r.on = -1; r.cut = true; r.dive = r.low = r.sliding = false;
      r.coyote = r.jumpBuf = r.wallT = 0; r.stats.jumps++;
      ev?.push({ t: 'jump', slot: r.slot, x: r.x, y: r.y, wall: false });
    } else if (r.jumpBuf > 0 && canStand && !r.grounded && r.wallT > 0) {
      r.vx = WALL_JUMP_VX * r.wallSide; r.vy = WALL_JUMP_VY;
      r.cut = r.dive = r.low = r.sliding = false;                          // a tap climbs as well as a hold
      r.jumpBuf = r.wallT = 0; r.stats.jumps++;
      ev?.push({ t: 'jump', slot: r.slot, x: r.x, y: r.y, wall: true });
    } else if (r.grounded) {
      if (r.sliding) { if (!inp.down && r.slideT >= SLIDE_MIN_TIME && canStand) r.sliding = r.low = false; }
      else if (inp.down) startSlide(r, ev, false);
      else if (r.low) { if (canStand) r.low = false; else { r.sliding = true; r.slideT = 0.7; } }
    } else if (downEdge) {
      r.vy = Math.min(r.vy, DIVE_VY); r.dive = r.low = true; r.wallT = 0; r.coyote = 0;
      ev?.push({ t: 'dive', slot: r.slot, x: r.x, y: r.y });
    } else if (r.low && !r.dive && !inp.down && canStand) r.low = false;
  }
  if (!r.grounded) { r.coyote -= dt; r.airT += dt; r.sliding = false; r.stats.airTime += dt; }

  // Sideways speed.
  if (finished) {
    const d = r.stopX - r.x;
    r.vx = d <= 0.02 || r.vx < 0.05 ? 0 : Math.max(0, r.vx - Math.min(60, (r.vx * r.vx) / (2 * d)) * dt);
  } else if (r.mode === 'hit') r.vx += clamp(3 - r.vx, -12 * dt, 12 * dt);
  else {
    const target = targetSpeed(r);
    if (r.vx < target) {
      const a = r.boost > 0 ? BOOST_ACCEL : r.grounded ? GROUND_ACCEL : AIR_ACCEL * (r.vx < 0 ? KICK_RETURN : 1);
      r.vx = Math.min(target, r.vx + a * dt);
    } else r.vx = Math.max(target, r.vx - OVERSPEED_DECAY * (r.grounded ? 1 : 0.45) * dt);
  }

  // Up and down.
  let dy = 0;
  if (!r.grounded) {
    const a = r.vy > 0 ? (r.cut && !inp.up ? LOW_JUMP_GRAVITY : GRAVITY) : FALL_GRAVITY;
    let v = Math.max(-MAX_FALL, r.vy - a * dt);
    if (r.wallT > 0 && r.wallSide !== 0 && !r.dive && control && v < -WALL_SLIDE_FALL) v = Math.min(-WALL_SLIDE_FALL, r.vy + 130 * dt);
    dy = (r.vy + v) * 0.5 * dt;
    r.vy = v;
  }
  const dx = r.vx * dt, oldX = r.x, oldY = r.y;
  let wall = moveX(r, dx, dy);
  if (wall && r.vx * wall > 0) r.vx = 0;
  const h = r.low ? SLIDE_H : BOX_H, mdx = Math.abs(r.x - oldX);

  if (r.grounded) {
    if (findFloor(r.x, r.y, Math.max(0.34, mdx * 1.15 + 0.06), mdx * 1.2 + (r.on >= 0 ? 0.12 : 0.5))) {
      const s = floorNear!.s, lx = r.x - floorNear!.ox1, slope = slopeAt(s, lx), climb = slope * r.vx;
      const offEnd = ((lx > s.x1 && !s.joinR) || (lx < s.x0 && !s.joinL)) && r.carry > 1.5;
      r.carry = r.vx > STICK_SPEED || offEnd ? Math.max(climb, r.carry - STICK_G * dt) : climb;
      if (offEnd || (r.vx > STICK_SPEED && r.carry > 1.2 && climb < r.carry - 1)) { // over a crest at boost speed, or off a ramp
        r.y = Math.max(r.y, floorY); r.vy = Math.min(offEnd ? 14 : 8, r.carry); r.grounded = false; r.on = -1; r.slope = 0; r.coyote = COYOTE; r.cut = false;
      } else if (floorY > oldY + 1e-3 && !fits(r.x, floorY, h)) {          // the ground rises into a low ceiling
        r.x = oldX; r.y = oldY; r.vx = 0; wall = 1;
      } else { r.y = floorY; r.on = s.i; r.slope = slope; r.vy = 0; }
    } else {
      r.vy = clamp(r.carry, -12, 14); if (liftVy > 0) r.vy = Math.max(r.vy, liftVy * 0.5);
      r.grounded = false; r.on = -1; r.slope = 0; r.coyote = COYOTE; r.airT = 0; r.cut = false;
    }
  } else {
    let y = r.y + dy;
    if (dy > 0) {
      const head = r.y + h;
      for (let i = 0; i < nNear; i++) {
        const n = near[i], s = n.s;
        if (s.oneWay || n.skip) continue;
        const X0 = s.x0 + n.ox1, X1 = s.x1 + n.ox1, B = s.bottom + n.oy1;
        if (r.x + HW <= X0 + E || r.x - HW >= X1 - E || B < head - 0.3 || B >= y + h) continue;
        if (s.crusher && n.oy1 < n.oy0 && !finished) { hurt(r, 'crusher', ev); if ((r.mode as Racer['mode']) === 'dead') return; n.skip = true; continue; }
        const inL = r.x + HW - X0, inR = X1 - (r.x - HW);
        if (inL <= HEAD_NUDGE && fits(X0 - HW, r.y, h)) r.x = X0 - HW;
        else if (inR <= HEAD_NUDGE && fits(X1 + HW, r.y, h)) r.x = X1 + HW;
        else { y = B - h; r.vy = clamp((n.oy1 - n.oy0) / dt, -MAX_FALL, 0); }
      }
    }
    // Landing: the highest surface we came down through (or ran into, on a slope).
    let best = -Infinity, on: Near | null = null;
    for (let i = 0; i < nNear; i++) {
      const n = near[i], s = n.s;
      if (n.skip || !over(n, r.x)) continue;
      const lx = clamp(r.x - n.ox1, s.x0, s.x1), T = topAt(s, lx) + n.oy1;
      if (y > T || T <= best) continue;
      if (s.oneWay) {
        if (r.vy > 0 || r.py < topAt(s, clamp(r.px - n.ox0, s.x0, s.x1)) + n.oy0 - 0.03) continue;
      } else if (T - y > Math.max(0.7, -dy + 0.4)) continue;
      best = T; on = n;
    }
    if (on) {
      const slope = slopeAt(on.s, r.x - on.ox1);
      y = best;
      if (r.vy <= slope * r.vx + 0.01 || r.vy <= 0) { r.y = y; land(r, on.s.i, slope, down, ev); }
    }
    r.y = y;
  }

  if (wall && !r.grounded) { r.wallT = WALL_COYOTE; r.wallSide = wall; }
  const minX = level.startX - 12, maxX = level.finishX + 24;
  if (r.x < minX) { r.x = minX; r.vx = Math.max(0, r.vx); } else if (r.x > maxX) { r.x = maxX; r.vx = 0; }

  if (r.y < level.killY) {
    if (finished) { r.y = level.killY; r.vy = 0; return; }
    kill(r, 'fall', ev); return;
  }
  if (!finished) {
    const c = cellAt(g, r.x);
    for (let i = 0; i < c.hazards.length; i++) {
      const hz = c.hazards[i], b = r.low ? SLIDE_H : BOX_H, p = hazardPose(hz, t1);
      let touch = false;
      if (hz.kind === 'spikes') {
        const y0 = hz.dir === 'up' ? hz.y : hz.y - SPIKE_H + 0.12, y1 = hz.dir === 'up' ? hz.y + SPIKE_H - 0.12 : hz.y;
        touch = r.x + HW - 0.12 > hz.x + 0.1 && r.x - HW + 0.12 < hz.x + hz.w - 0.1 && r.y < y1 && r.y + b > y0;
      } else if (hz.kind !== 'crusher') {
        const ex = p.x - clamp(p.x, r.x - HW + 0.1, r.x + HW - 0.1), ey = p.y - clamp(p.y, r.y + 0.05, r.y + b - 0.1), R = hz.r * 0.94;
        touch = ex * ex + ey * ey < R * R;
      }
      if (touch) { hurt(r, hz.kind, ev); if ((r.mode as Racer['mode']) === 'dead') return; }
    }
    if (r.grounded) for (let i = 0; i < c.pads.length; i++) {
      const p = level.pads[c.pads[i]];
      if (r.x + 0.2 < p.x || r.x - 0.2 > p.x + p.w || Math.abs(r.y - p.y) > 0.8) continue;
      if (r.mode === 'hit') continue;
      r.boost = Math.max(r.boost, PAD_TIME);
      if (r.vx < PAD_KICK && r.shrink <= 0) r.vx = PAD_KICK;
      if (r.pad !== c.pads[i] || r.padT <= 0) { r.pad = c.pads[i]; ev?.push({ t: 'pad', slot: r.slot, x: r.x, y: r.y }); }
      r.padT = 0.4;
    }
    for (let i = 0; i < c.springs.length; i++) {
      const p = level.springs[c.springs[i]];
      if (Math.abs(r.x - p.x) > 0.8 || r.y < p.y - 0.4 || r.y > p.y + 0.5 || r.vy > 1) continue;
      r.vy = p.vy; r.y = Math.max(r.y, p.y); r.grounded = false; r.on = -1; r.slope = 0; r.coyote = r.jumpBuf = 0; r.airT = 0; r.wallT = 0;
      r.cut = r.dive = r.sliding = false;
      ev?.push({ t: 'spring', slot: r.slot, x: r.x, y: r.y, index: c.springs[i] });
    }
    if (r.grounded && r.on >= 0 && r.mode !== 'hit') { const s = g.solids[r.on]; if (s.safe.length > 0 && isSafe(s, r.x)) { r.safeX = r.x; r.safeY = r.y; } }
    if (r.mode !== 'hit') setMode(r, r.sliding ? 'slide' : wall ? 'wall' : r.grounded ? 'run' : r.wallT > 0 && r.vx >= 0 && r.vx < 1 ? 'wall' : r.vy > 0 ? 'jump' : 'fall');
  }
  if (r.vx > r.stats.topSpeed) r.stats.topSpeed = r.vx;
}

// ───────────── Probes: cheap look-ahead for one racer ─────────────
export interface Probe {
  level: Level; time: number; r: SimRacer;
  dead: boolean;      // died; the probe stops there
  finished: boolean;  // crossed the line; the probe stops there
}
export function copyRacer(r: SimRacer): SimRacer { return { ...r, stats: { ...r.stats } }; }
export function stepProbe(p: Probe, input: Input, ticks = 1): Probe {
  const g = geom(p.level);
  for (let i = 0; i < ticks && !p.dead && !p.finished; i++) {
    p.time += TICK;
    moveRacer(g, p.r, input, p.time, null);
    if (p.r.mode === 'dead') p.dead = true;
    else if (p.r.x >= p.level.finishX) p.finished = true;
  }
  return p;
}
