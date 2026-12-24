import { describe, expect, test } from 'vitest';
import type { Hazard, Input, ItemId, Level, SimEvent, World } from '../src/core/types';
import {
  BOOST_SPEED, BOX_RESPAWN, BOX_W, COUNTDOWN, DEAD_TIME, HIT_TIME, INVULN_TIME, JUMP_VY, GRAVITY, PAD_TIME, ROULETTE_TIME, RUN_SPEED, SHRINK_TIME, SLIDE_H, TICK, WALL_SLIDE_FALL,
} from '../src/core/constants';
import { cloneProbe, cloneWorld, createProbe, createWorld, groundY, hazardPose, motionOffset, progress, simulateRacer, step, stepProbe } from '../src/sim/index';
import type { Probe, SimRacer, SimWorld } from '../src/sim/index';
import { geom, topAt } from '../src/sim/geom';
import { rollItem } from '../src/sim/items';
import { demoLevel } from '../src/levels/demo';

const N: Input = { up: false, down: false, use: false }, UP = { ...N, up: true }, DOWN = { ...N, down: true }, USE = { ...N, use: true };
const flat = (o: Partial<Level> = {}): Level => ({
  id: 't', name: 't', theme: 'meadow', blurb: '', difficulty: 1, startX: 0, finishX: 400, killY: -14,
  terrain: [{ points: [[-20, 0], [440, 0]], bottom: -8 }], blocks: [], platforms: [], hazards: [], pads: [], springs: [], boxes: [], coins: [], ...o,
});
const race = (level: Level, seed = 1, n = 4) => createWorld(level, { seed, racers: Array.from({ length: n }, (_, i) => ({ isBot: i > 0, botSkill: 0.5 })) }) as SimWorld;
const all = (i: Input) => [i, i, i, i];
function run(w: World, ticks: number, inp: Input[] | ((t: number) => Input[]) = all(N), log: SimEvent[] = []): SimEvent[] {
  for (let i = 0; i < ticks; i++) { step(w, typeof inp === 'function' ? inp(i) : inp); log.push(...w.events); }
  return log;
}
const go = (w: World) => run(w, Math.round(COUNTDOWN / TICK));
const of = <T extends SimEvent['t']>(ev: SimEvent[], t: T) => ev.filter((e) => e.t === t) as Extract<SimEvent, { t: T }>[];
/** Puts a racer somewhere on the ground, running. */
function put(w: World, slot: number, x: number, y = groundY(w.level, x) ?? 0, vx = RUN_SPEED) { const r = w.racers[slot] as SimRacer; Object.assign(r, { x, px: x, y, py: y, vx, vy: 0, grounded: true, on: -1, safeX: x, safeY: y, mode: 'run' });
  (w as SimWorld).order.sort((a, b) => w.racers[b].x - w.racers[a].x).forEach((s, i) => (w.racers[s].place = i + 1)); return r; }
function give(w: World, slot: number, item: ItemId) { const r = w.racers[slot]; r.item = item; r.roulette = 0; }
const use = (w: World, slot: number) => { const i = [N, N, N, N]; i[slot] = USE; return run(w, 1, i); };
const until = (p: Probe, inp: Input, f: (p: Probe) => boolean, max = 600) => { let n = 0; while (!f(p) && n++ < max && !p.dead) stepProbe(p, inp); return n; };

/** How deep a point body is inside static ground (0 = fine). */
function depth(level: Level, x: number, y: number): number {
  let d = 0;
  for (const s of geom(level).solids) if (!s.motion && !s.crusher && !s.oneWay && x > s.x0 + 0.01 && x < s.x1 - 0.01 && y > s.bottom) d = Math.max(d, topAt(s, x) - y);
  return d;
}

describe('movement', () => {
  test('full jump matches the constants; a tap is much lower', () => {
    const p = createProbe(flat()); const x0 = p.r.x; let top = 0;
    stepProbe(p, UP); do { stepProbe(p, UP); top = Math.max(top, p.r.y); } while (!p.r.grounded);
    expect(top).toBeCloseTo((JUMP_VY * JUMP_VY) / (2 * GRAVITY), 1);
    expect(p.r.x - x0).toBeGreaterThan(7.2); expect(p.r.x - x0).toBeLessThan(7.8);
    const q = createProbe(flat()); let low = 0;
    stepProbe(q, UP); do { stepProbe(q, N); low = Math.max(low, q.r.y); } while (!q.r.grounded);
    expect(low).toBeLessThan(top * 0.6); expect(low).toBeGreaterThan(1);
  });
  test('holding Up does not bunny-hop', () => { const p = createProbe(flat()); stepProbe(p, UP, 300); expect(p.r.stats.jumps).toBe(1); });
  test('coyote time and jump buffer', () => {
    const L = flat({ terrain: [{ points: [[-20, 0], [10, 0]], bottom: -8 }, { points: [[16, 0], [440, 0]], bottom: -8 }] });
    const p = createProbe(L, { x: 5 }); until(p, N, (q) => !q.r.grounded); stepProbe(p, N, 3); stepProbe(p, UP);
    expect(p.r.stats.jumps).toBe(1); stepProbe(p, UP, 60); expect(p.r.y).toBe(0);
    const late = createProbe(L, { x: 5 }); until(late, N, (q) => !q.r.grounded); stepProbe(late, N, 8); stepProbe(late, UP); expect(late.r.stats.jumps).toBe(0);
    const b = createProbe(flat()); stepProbe(b, UP); until(b, N, (q) => q.r.vy < 0 && q.r.y < 0.9); stepProbe(b, UP, 8);
    expect(b.r.stats.jumps).toBe(2);
  });
  test('accelerates to cruise and no further', () => { const p = createProbe(flat(), { vx: 0 }); stepProbe(p, N, 120); expect(p.r.vx).toBeCloseTo(RUN_SPEED, 5); });
  test('slides under a 1.05 gap; keeps low without headroom; stands up after it', () => {
    const L = flat({ blocks: [{ x: 10, y: 1.05, w: 12, h: 2, look: 'ceiling' }] });
    const p = createProbe(L, { x: 2 }); until(p, N, (q) => q.r.x > 8); stepProbe(p, DOWN, 12); // let go inside the tunnel
    while (p.r.x < 21) { stepProbe(p, N); if (p.r.x > 10) { expect(p.r.mode).toBe('slide'); expect(p.r.low).toBe(true); expect(p.r.vx).toBeGreaterThan(8); } }
    stepProbe(p, UP); expect(p.r.stats.jumps).toBe(0);
    stepProbe(p, N, 30); expect(p.r.mode).toBe('run'); expect(p.r.low).toBe(false);
    const q = createProbe(L, { x: 2 }); stepProbe(q, N, 120); expect(q.r.mode).toBe('wall'); expect(q.r.x).toBeCloseTo(10 - BOX_W / 2, 3); // too tall
    stepProbe(q, DOWN, 200); expect(q.r.x).toBeGreaterThan(22);                                                                    // but can still slide in from a standstill
  });
  test('slide starts fast, ends slower than running, lasts as long as Down', () => {
    const p = createProbe(flat()); stepProbe(p, DOWN); expect(p.r.vx).toBeGreaterThan(RUN_SPEED * 1.1);
    stepProbe(p, DOWN, 90); expect(p.r.vx).toBeCloseTo(RUN_SPEED * 0.9, 1); expect(p.r.mode).toBe('slide');
    stepProbe(p, N, 40); expect(p.r.mode).toBe('run');
    const spam = createProbe(flat()), plain = createProbe(flat());
    for (let i = 0; i < 600; i++) { stepProbe(spam, i % 24 < 2 ? DOWN : N); stepProbe(plain, N); }
    expect(spam.r.x / plain.r.x).toBeLessThan(1.03);
  });
  test('dive falls fast and rolls into a slide with its speed', () => {
    const p = createProbe(flat()); stepProbe(p, UP, 20); stepProbe(p, DOWN); expect(p.r.vy).toBeLessThanOrEqual(-24);
    until(p, DOWN, (q) => q.r.grounded); expect(p.r.mode).toBe('slide'); expect(p.r.vx).toBeGreaterThan(RUN_SPEED * 1.1);
  });
  test('sticks to crests at cruise, takes off a little at boost speed', () => {
    const hill: [number, number][] = []; for (let i = 0; i <= 24; i++) hill.push([20 + i, 1.5 * (1 - Math.cos((i / 24) * Math.PI * 2))]);
    const L = flat({ terrain: [{ points: [[-20, 0], ...hill, [440, 0]], bottom: -8 }, { points: [[440, 0], [441, 0]], bottom: -8 }] });
    const p = createProbe(L); while (p.r.x < 60) { stepProbe(p, N); expect(p.r.grounded).toBe(true); }
    const q = createProbe(L, { x: 15 }); let up = 0, air = 0;
    while (q.r.x < 50) { q.r.boost = 1; stepProbe(q, N); if (!q.r.grounded) { air++; up = Math.max(up, q.r.y - groundY(L, q.r.x)!); } }
    expect(air).toBeGreaterThan(5); expect(up).toBeLessThan(1.5);
    const kink = flat({ terrain: [{ points: [[-20, 0], [20, 0], [26, 6], [32, 0], [440, 0]], bottom: -8 }] }); // 45° up, 45° down
    const k = createProbe(kink); while (k.r.x < 60) { stepProbe(k, N); expect(k.r.grounded).toBe(true); expect(depth(kink, k.r.x, k.r.y)).toBeLessThan(1e-6); }
  });
  test('downhill is faster, uphill slower, a downhill slide fastest', () => {
    const down = flat({ terrain: [{ points: [[-20, 230], [440, 0]], bottom: -8 }] }), up = flat({ terrain: [{ points: [[-20, 0], [440, 230]], bottom: -8 }] });
    const v = (L: Level, i: Input) => { const p = createProbe(L); stepProbe(p, i, 200); expect(p.r.grounded).toBe(true); return p.r.vx; };
    expect(v(down, N)).toBeGreaterThan(RUN_SPEED * 1.15); expect(v(down, DOWN)).toBeGreaterThan(v(down, N)); expect(v(up, N)).toBeLessThan(RUN_SPEED * 0.95);
  });
  test('flush seams between terrain, blocks and platforms never snag, on flat or on slopes, running or sliding', () => {
    const L = flat({
      terrain: [{ points: [[-20, 0], [10, 0]], bottom: -8 }, { points: [[10, 0], [20, 0], [24, 3]], bottom: -8 }, { points: [[30, 3], [34, 6]], bottom: -4 }, { points: [[34, 6], [44, 0]], bottom: -8 }, { points: [[50, 0.2], [440, 0.2]], bottom: -8 }],
      blocks: [{ x: 24, y: 1, w: 3, h: 2 }, { x: 27, y: -8, w: 3, h: 11 }, { x: 44, y: -2, w: 2, h: 2 }], platforms: [{ x: 46, y: 0, w: 4 }],
    });
    for (const i of [N, DOWN]) { const p = createProbe(L); let min = 99; while (p.r.x < 70) { stepProbe(p, i); min = Math.min(min, p.r.vx); expect(p.r.grounded).toBe(true); } expect(min).toBeGreaterThan(5); }
  });
  test('corner nudges: a foot 0.2 below a ledge steps on, a head 0.2 into a ceiling slips past', () => {
    const L = flat({ blocks: [{ x: 6, y: 0, w: 5, h: 2 }] });
    const p = createProbe(L, { x: 5.3, y: 1.8, vx: 10 }); p.r.vy = -2; stepProbe(p, N, 5); expect(p.r.y).toBe(2); expect(p.r.grounded).toBe(true);
    const C = flat({ blocks: [{ x: 5, y: 3, w: 4, h: 1 }] });
    const q = createProbe(C, { x: 5 - 0.45 + 0.15, vx: 0 }); q.r.y = 1.2; q.r.grounded = false; q.r.vy = 14; stepProbe(q, UP, 4); expect(q.r.vy).toBeGreaterThan(8); expect(q.r.y).toBeGreaterThan(1.9);
  });
  test('one-way platforms: up through, down onto', () => {
    const L = flat({ platforms: [{ x: 4, y: 2.4, w: 12 }] });
    const p = createProbe(L, { x: 3 }); stepProbe(p, UP); until(p, UP, (q) => q.r.grounded); expect(p.r.y).toBe(2.4); stepProbe(p, DOWN, 10); expect(p.r.y).toBe(2.4);
  });
  test('no tunnelling through thin things at top speed', () => {
    const L = flat({ blocks: [{ x: 20, y: 0, w: 0.1, h: 6 }] });
    for (let k = 0; k < 30; k++) { const p = createProbe(L, { x: 10 + k * 0.031 }); for (let i = 0; i < 60; i++) { p.r.vx = 26; stepProbe(p, N); expect(p.r.x).toBeLessThan(20); } }
    const F = flat({ terrain: [{ points: [[-20, 0], [440, 0]], bottom: -0.1 }], platforms: [{ x: -5, y: 8, w: 400 }] });
    for (let k = 0; k < 30; k++) { const p = createProbe(F, { y: 20 + k * 0.037 }); p.r.grounded = false; for (let i = 0; i < 90; i++) { p.r.vy = Math.min(p.r.vy, -26); stepProbe(p, N); } expect(p.r.y).toBe(8); }
  });
});

describe('walls', () => {
  const L = flat({ blocks: [{ x: 10, y: 0, w: 3, h: 14, look: 'pillar' }] });
  test('doing nothing waits at the foot', () => { const p = createProbe(L); stepProbe(p, N, 600); expect(p.r.x).toBeCloseTo(9.55, 3); expect(p.r.y).toBe(0); expect(p.r.mode).toBe('wall'); expect(p.r.grounded).toBe(true); });
  for (const hold of [1, 6, 18]) test(`climbs any single wall with repeated presses (held ${hold} ticks)`, () => {
    const p = createProbe(L); stepProbe(p, N, 90); let t = 0, best = 0;
    for (; p.r.x < 10.5 && t < 900; t++) {
      // press whenever pressed against it and no longer rising fast
      const press = p.r.grounded || (p.r.wallT > 0 && p.r.vy < 4);
      if (press) { stepProbe(p, UP, hold); stepProbe(p, N); } else stepProbe(p, N);
      best = Math.max(best, p.r.y);
    }
    expect(best).toBeGreaterThan(13.7); expect(t).toBeLessThan(400);
  });
  test('mashing blindly climbs too', () => { for (const period of [8, 11, 15, 20]) { const p = createProbe(L); for (let i = 0; i < 1500 && p.r.x < 13.5; i++) stepProbe(p, i % period < 4 ? UP : N); expect(p.r.x).toBeGreaterThan(13); } });
  test('slides down a wall slowly', () => { const p = createProbe(L, { x: 9.4, y: 12 }); p.r.grounded = false; stepProbe(p, N, 50); expect(p.r.mode).toBe('wall'); expect(p.r.vy).toBeCloseTo(-WALL_SLIDE_FALL, 1); });
  test('climbs out of a pit', () => {
    const P = flat({ terrain: [{ points: [[-20, 0], [10, 0]], bottom: -8 }, { points: [[16, 0], [440, 0]], bottom: -8 }] });
    const p = createProbe(P, { x: 5 }); until(p, N, (q) => q.r.wallT > 0, 200);
    for (let i = 0; i < 300 && p.r.x < 17 && !p.dead; i++) stepProbe(p, p.r.wallT > 0.05 && i % 3 === 0 ? UP : N); expect(p.dead).toBe(false); expect(p.r.x).toBeGreaterThan(17);
  });
});

describe('moving solids', () => {
  test('rides a lift and a sliding block', () => {
    const L = flat({ blocks: [{ x: 0, y: 1, w: 40, h: 1, motion: { dx: 0, dy: 6, period: 3 } }] });
    const p = createProbe(L, { x: 5, y: 2, time: 0 }); p.r.y = 2; p.r.grounded = true;
    for (let i = 0; i < 150; i++) { stepProbe(p, N); expect(p.r.grounded).toBe(true); expect(p.r.y).toBeCloseTo(2 + motionOffset(L.blocks[0].motion, p.time).y, 5); }
    const S = flat({ blocks: [{ x: 6, y: 0, w: 1, h: 5 }], platforms: [{ x: 0, y: 3, w: 6, motion: { dx: 0, dy: -2, period: 4 } }] });
    const q = createProbe(S, { x: 2, y: 3, time: 0 }); q.r.y = 3; q.r.grounded = true; stepProbe(q, N, 100); expect(q.r.grounded).toBe(true); expect(q.r.y).toBeCloseTo(3 + motionOffset(S.platforms[0].motion, q.time).y, 5);
  });
  test('squashed by a lift: ducks if that helps, else dies as crusher', () => {
    const w = race(flat({ blocks: [{ x: 5, y: 3, w: 4, h: 2, motion: { dx: 0, dy: -3, period: 4 } }, { x: 9, y: 0, w: 1, h: 9 }] }), 1, 1); go(w);
    const ev = run(w, 400); const d = of(ev, 'die'); expect(d.length).toBeGreaterThan(0); expect(d[0].cause).toBe('crusher');
    for (const r of w.racers) expect(depth(w.level, r.x, r.y)).toBe(0);
  });
  test('a sliding wall shoves, and kills against another wall', () => {
    const w = race(flat({ blocks: [{ x: 14, y: 0, w: 2, h: 4, motion: { dx: -9, dy: 0, period: 3 } }, { x: 2, y: 0, w: 1, h: 9 }] }), 1, 1); go(w); put(w, 0, 6);
    let min = 9; for (let i = 0; i < 300 && w.racers[0].mode !== 'dead'; i++) { step(w, all(N)); min = Math.min(min, w.racers[0].x); expect(w.racers[0].x).toBeGreaterThan(3.4); }
    expect(min).toBeLessThan(5);
    const k = race(flat({ blocks: [{ x: 14, y: 0, w: 2, h: 4, motion: { dx: -10.6, dy: 0, period: 3 } }, { x: 2, y: 0, w: 1, h: 9 }] }), 1, 1); go(k); put(k, 0, 6);
    expect(of(run(k, 300), 'die')[0]?.cause).toBe('crusher');
  });
});

describe('hazards', () => {
  const kinds: [Hazard, string][] = [
    [{ kind: 'saw', x: 20, y: 0.4, r: 0.9 }, 'saw'], [{ kind: 'spikes', x: 20, y: 0, w: 2, dir: 'up' }, 'spikes'], [{ kind: 'swinger', x: 20, y: 6, len: 5, r: 1, arc: 0.01, period: 3 }, 'swinger'],
  ];
  for (const [h, cause] of kinds) {
    test(`${cause}: die → DEAD_TIME → respawn on safe ground, no loop`, () => {
      const w = race(flat({ hazards: [h] }), 1, 1); go(w); const log: SimEvent[] = []; let dead = 0;
      while (!of(log, 'respawn').length) { run(w, 1, all(N), log); if (w.racers[0].mode === 'dead') dead++; }
      expect(of(log, 'die')[0].cause).toBe(cause); expect(dead * TICK).toBeCloseTo(DEAD_TIME, 1);
      const r = w.racers[0]; expect(r.x).toBeLessThan(20 - 1.5); expect(r.x).toBeGreaterThan(12); expect(r.y).toBe(0); expect(r.invuln).toBeCloseTo(INVULN_TIME); expect(r.vx).toBeGreaterThan(6);
      run(w, 200, all(N), log); expect(of(log, 'die').length).toBe(1); expect(r.x).toBeGreaterThan(24);   // invulnerable through it
    });
    test(`${cause}: a bubble pops, a star ignores it`, () => {
      const w = race(flat({ hazards: [h] }), 1, 1); go(w); w.racers[0].bubble = 9; const ev = run(w, 200); expect(of(ev, 'block').length).toBe(1); expect(of(ev, 'die').length).toBe(0);
      const s = race(flat({ hazards: [h] }), 1, 1); go(s); s.racers[0].star = 9; expect(run(s, 200).some((e) => e.t === 'die' || e.t === 'block')).toBe(false);
    });
  }
  test('crusher: lethal while slamming, a wall while down, harmless at rest', () => {
    const h: Hazard = { kind: 'crusher', x: 20, y: 4, w: 2.4, h: 2, drop: 4, period: 2 };
    let act = 0; for (let t = 0; t < 2; t += TICK) { const p = hazardPose(h, t); if (p.active) act++; expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(4); } expect(act * TICK).toBeLessThan(0.25); expect(act).toBeGreaterThan(6);
    let died = 0, stopped = 0, passed = 0;
    for (let k = 0; k < 40; k++) { const p = createProbe(flat({ hazards: [h] }), { x: 12, time: k * 0.05 }); let slow = false; for (let i = 0; i < 70 && !p.dead; i++) { stepProbe(p, N); if (p.r.vx === 0) slow = true; } if (p.dead) died++; else if (slow) stopped++; else passed++; }
    expect(died).toBeGreaterThan(2); expect(stopped).toBeGreaterThan(5); expect(passed).toBeGreaterThan(10);
    const w = race(flat({ hazards: [h] }), 1, 1); go(w); expect(of(run(w, 600), 'die').length).toBeLessThan(2);
  });
  test('falling: respawn before the pit with a run-up', () => {
    const w = race(flat({ terrain: [{ points: [[-20, 0], [20, 0]], bottom: -1 }, { points: [[60, 0], [440, 0]], bottom: -8 }] }), 1, 1); go(w);
    const log: SimEvent[] = []; while (!of(log, 'respawn').length) run(w, 1, all(N), log);
    expect(of(log, 'die')[0].cause).toBe('fall'); expect(w.racers[0].x).toBeLessThanOrEqual(18.5); expect(w.racers[0].x).toBeGreaterThan(13);
  });
  test('spring and pad', () => {
    const w = race(flat({ springs: [{ x: 20, y: 0, vy: 26 }], pads: [{ x: 5, y: 0, w: 2.5 }] }), 1, 1); go(w); let top = 0, v = 0; const log: SimEvent[] = [];
    for (let i = 0; i < 200; i++) { run(w, 1, all(N), log); top = Math.max(top, w.racers[0].y); v = Math.max(v, w.racers[0].vx); }
    expect(top).toBeCloseTo((26 * 26) / (2 * GRAVITY), 0); expect(v).toBeCloseTo(BOOST_SPEED); expect(of(log, 'pad').length).toBe(1); expect(of(log, 'spring').length).toBe(1);
  });
});

describe('items', () => {
  const L = flat({ boxes: [{ x: 10, y: 1.2 }] });
  test('box → roulette → ready; pack-mates share; it comes back; a full paw only breaks it', () => {
    const w = race(L); go(w); const log = run(w, 140);
    expect(of(log, 'boxHit').length).toBe(4); expect(of(log, 'itemReady').length).toBe(4);
    const r = put(w, 0, 6); give(w, 0, 'bubble'); w.boxTimer[0] = 0; const more = run(w, 60); expect(of(more, 'boxHit').length).toBeGreaterThan(0); expect(r.item).toBe('bubble'); expect(r.roulette).toBe(0);
    const e = race(L); go(e); run(e, 64); const q = e.racers[0]; expect(q.item).not.toBeNull(); expect(q.roulette).toBeGreaterThan(0); expect(q.roulette).toBeLessThan(ROULETTE_TIME); use(e, 0); expect(q.item).not.toBeNull(); // still spinning
    expect(e.boxTimer[0]).toBeGreaterThan(BOX_RESPAWN - 1);
  });
  test('distribution depends on the place; no two storms', () => {
    const w = race(flat()); go(w); const c = [0, 1, 2, 3].map(() => ({}) as Record<string, number>);
    [100, 85, 60, 20].forEach((x, i) => put(w, i, x)); run(w, 2);
    for (const r of w.racers) for (let i = 0; i < 4000; i++) { const it = rollItem(w, r); c[r.slot][it] = (c[r.slot][it] ?? 0) + 1; }
    expect(Object.keys(c[0]).sort()).toEqual(['bubble', 'cucumber', 'yarn', 'zoomies']); expect(c[3].star).toBeGreaterThan(500); expect(c[3].storm).toBeGreaterThan(300); expect(c[3].bubble).toBeUndefined(); expect(c[1].star ?? 0).toBeLessThan(c[3].star / 2);
    give(w, 3, 'storm'); for (let i = 0; i < 500; i++) expect(rollItem(w, w.racers[3])).not.toBe('storm');
    use(w, 3); w.racers[2].item = null; for (let i = 0; i < 500; i++) expect(rollItem(w, w.racers[3])).not.toBe('storm');
  });
  test('zoomies', () => { const w = race(flat()); go(w); run(w, 60); give(w, 0, 'zoomies'); use(w, 0); run(w, 30); expect(w.racers[0].vx).toBeCloseTo(BOOST_SPEED); run(w, 200); expect(w.racers[0].vx).toBeCloseTo(RUN_SPEED); });
  test('yarn: bowls over the next cat, not its owner; tumble, fish, recovery', () => {
    const w = race(flat()); go(w); put(w, 0, 20); const v = put(w, 1, 32); v.coins = 5; put(w, 2, 60); put(w, 3, 0); give(w, 0, 'yarn');
    const log = [...use(w, 0), ...run(w, 160)]; const h = of(log, 'hit'); expect(h.length).toBe(1); expect(h[0]).toMatchObject({ slot: 1, by: 0, cause: 'yarn' }); expect(v.coins).toBe(2); expect(w.racers[0].stats.hitsDealt).toBe(1); expect(of(log, 'expire').length).toBe(1);
    expect(v.mode).toBe('run'); expect(v.invuln).toBeGreaterThan(0);
  });
  test('yarn follows hills, hops small steps, bursts on walls, falls into pits; the leader rolls it back', () => {
    const T = flat({ terrain: [{ points: [[-20, 0], [20, 0], [30, 5], [40, 0], [50, 0]], bottom: -8 }, { points: [[50, 0.8], [70, 0.8]], bottom: -8 }, { points: [[90, 0], [440, 0]], bottom: -8 }] });
    const w = race(T); go(w); put(w, 0, 5); put(w, 1, 200); put(w, 2, 0); put(w, 3, -3); give(w, 0, 'yarn'); use(w, 0); let max = 0, y = 0;
    for (let i = 0; i < 400 && w.projectiles.length; i++) { step(w, all(N)); const p = w.projectiles[0]; if (p) { y = p.y; max = Math.max(max, p.x); const g = groundY(T, p.x); if (g !== null && p.x < 49) expect(p.y - g).toBeLessThan(2.3); if (p.x < 70 && g !== null) expect(p.y).toBeGreaterThan(g - 0.5); } }
    expect(max).toBeGreaterThan(70); expect(y).toBeLessThan(-8);
    const b = race(flat({ blocks: [{ x: 30, y: 0, w: 2, h: 3 }] })); go(b); put(b, 0, 20); put(b, 1, 60); put(b, 2, 0); put(b, 3, 0); give(b, 0, 'yarn'); use(b, 0); const ex = of(run(b, 60), 'expire'); expect(ex.length).toBe(1); expect(ex[0].x).toBeLessThan(30);
    const l = race(flat()); go(l); put(l, 0, 50); put(l, 1, 40); put(l, 2, 0); put(l, 3, 0); give(l, 0, 'yarn'); expect(of([...use(l, 0), ...run(l, 80)], 'hit')[0]).toMatchObject({ slot: 1, by: 0 });
  });
  test('mouse reaches the next cat ahead in 1–2.5 s, whatever is in between', () => {
    for (const gap of [3, 10, 30, 80, 150]) {
      const w = race(flat({ blocks: [{ x: 26, y: 0, w: 2, h: 6 }, { x: 40, y: 1.05, w: 9, h: 3, look: 'ceiling' }], terrain: [{ points: [[-20, 0], [60, 0]], bottom: -8 }, { points: [[75, 3], [440, 3]], bottom: -8 }] })); go(w);
      put(w, 0, 20); const v = put(w, 1, 20 + gap); v.star = 0; put(w, 2, 300); put(w, 3, 0); give(w, 0, 'mouse'); const log = use(w, 0); let t = 0;
      while (!of(log, 'hit').length && t < 300) { run(w, 1, all(N), log); t++; if (v.mode === 'dead') break; }
      if (v.mode === 'dead') continue;
      expect(of(log, 'hit')[0]).toMatchObject({ slot: 1, by: 0, cause: 'mouse' }); expect(t * TICK).toBeGreaterThan(0.7); expect(t * TICK).toBeLessThan(2.5);
    }
    const w = race(flat()); go(w); put(w, 0, 50); give(w, 0, 'mouse'); use(w, 0); expect(w.projectiles[0].target).toBeNull(); expect(of(run(w, 200), 'expire').length).toBe(1);
  });
  test('cucumber: owner immune at first, the next cat tumbles, jumping clears it', () => {
    const w = race(flat()); go(w); put(w, 0, 50); put(w, 1, 40); put(w, 2, 0); put(w, 3, 0); give(w, 0, 'cucumber'); const log = use(w, 0); expect(w.traps.length).toBe(1);
    run(w, 100, all(N), log); expect(of(log, 'hit')).toHaveLength(1); expect(of(log, 'hit')[0]).toMatchObject({ slot: 1, cause: 'cucumber' }); expect(of(log, 'expire').length).toBe(1); expect(w.traps.length).toBe(0);
    const j = race(flat()); go(j); put(j, 0, 50); put(j, 1, 40); put(j, 2, 0); put(j, 3, 0); give(j, 0, 'cucumber'); use(j, 0); const e = run(j, 100, (t) => [N, t > 34 && t < 60 ? UP : N, N, N]); expect(of(e, 'hit').filter((h) => h.slot === 1).length).toBe(0);
    const o = race(flat()); go(o); put(o, 0, 50); give(o, 0, 'cucumber'); const p = o.racers[0]; p.y = p.py = 6; p.grounded = false; use(o, 0); run(o, 60, all(N)); expect(o.traps[0]?.y ?? 0).toBe(0);
  });
  test('bubble absorbs one hit', () => { const w = race(flat()); go(w); put(w, 0, 20); put(w, 1, 28).bubble = 9; give(w, 0, 'yarn'); const e = [...use(w, 0), ...run(w, 90)]; expect(of(e, 'block').length).toBe(1); expect(of(e, 'hit').length).toBe(0); expect(w.racers[1].bubble).toBe(0); });
  test('storm: everyone ahead except bubble and star', () => {
    const w = race(flat()); go(w); put(w, 0, 10); put(w, 1, 20); put(w, 2, 30).bubble = 9; put(w, 3, 40).star = 5; run(w, 2); give(w, 0, 'storm'); const e = use(w, 0);
    expect(of(e, 'storm')[0]).toMatchObject({ by: 0, slots: [1] }); expect(of(e, 'block')[0].slot).toBe(2); expect(w.racers[1].shrink).toBeCloseTo(SHRINK_TIME); run(w, 90); expect(w.racers[1].vx).toBeCloseTo(RUN_SPEED * 0.75);
  });
  test('star bowls over on touch and outruns', () => { const w = race(flat()); go(w); put(w, 0, 20); put(w, 1, 23); put(w, 2, 0); put(w, 3, 0); give(w, 0, 'star'); const e = [...use(w, 0), ...run(w, 200)]; expect(of(e, 'hit')[0]).toMatchObject({ slot: 1, by: 0, cause: 'star' }); expect(w.racers[0].vx).toBeGreaterThan(RUN_SPEED * 1.25); });
  test('box swaps with the next cat ahead; the leader just gets a push; finished cats are left alone', () => {
    const w = race(flat()); go(w); put(w, 0, 20); const b = put(w, 1, 33, undefined, 15); put(w, 2, 90); put(w, 3, 0); run(w, 2); const bx = b.x; give(w, 0, 'box'); const e = use(w, 0), s = of(e, 'swap')[0];
    expect(s).toMatchObject({ a: 0, b: 1 }); expect(w.racers[0].x).toBeCloseTo(bx, 0); expect(w.racers[0].px).toBe(w.racers[0].x); expect(w.racers[0].place).toBe(2); expect(b.place).toBe(3); expect(b.invuln).toBeGreaterThan(0.9); expect(w.racers[0].vx).toBeGreaterThan(13);
    give(w, 2, 'box'); expect(of(use(w, 2), 'swap').length).toBe(0); expect(w.racers[2].boost).toBeGreaterThan(0.5);
  });
});

describe('the race', () => {
  test('countdown, then go', () => { const w = race(flat()); const e = go(w); expect(of(e, 'count').map((c) => c.n)).toEqual([3, 2, 1, 0]); expect(w.phase).toBe('racing'); expect(w.racers[0].x).toBeLessThan(0.05); expect(w.raceTime).toBe(0); });
  test('finish order, interpolated times, celebration, race over', () => {
    const w = race(flat({ finishX: 100 })); go(w); put(w, 0, 95); put(w, 1, 95.05); put(w, 2, 90); put(w, 3, 60);
    const e = run(w, 700); const f = of(e, 'finish'); expect(f.map((x) => x.slot)).toEqual([1, 0, 2, 3]); expect(f[1].time - f[0].time).toBeCloseTo(0.05 / RUN_SPEED, 4); expect(w.racers.map((r) => r.place)).toEqual([2, 1, 3, 4]); expect(of(e, 'raceOver').length).toBe(1); expect(w.phase).toBe('over');
    run(w, 200); for (const r of w.racers) { expect(r.mode).toBe('finish'); expect(r.vx).toBe(0); expect(r.x).toBeLessThan(124); } expect(new Set(w.racers.map((r) => Math.round(r.x))).size).toBe(4);
  });
  test('8 s after the player the race closes; the rest are ranked by progress', () => {
    const w = race(flat({ finishX: 100, blocks: [{ x: 50, y: 0, w: 1, h: 20 }, { x: 40, y: 0, w: 1, h: 20 }] })); go(w); put(w, 0, 95); put(w, 1, 30); put(w, 2, 45); put(w, 3, 20);
    let t = 0; while (w.phase !== 'over' && t++ < 2000) step(w, all(N)); expect(w.raceTime).toBeGreaterThan(8); expect(w.raceTime).toBeLessThan(9); expect(w.racers.map((r) => r.place)).toEqual([1, 3, 2, 4]); expect(w.racers[2].finishTime).toBeNull();
  });
  test('places do not flicker; progress is 0..1', () => {
    const w = race(flat()); go(w); put(w, 0, 20); put(w, 1, 20); put(w, 2, 10); put(w, 3, 5); run(w, 1); let n = 0;
    for (let i = 0; i < 100; i++) { w.racers[0].x += i % 2 ? 0.1 : -0.1; step(w, all(N)); n += of(w.events, 'place').length; } expect(n).toBe(0); expect(progress(w, 0)).toBeGreaterThan(0); w.racers[0].x = 9999; expect(progress(w, 0)).toBe(1);
  });
  test('groundY', () => { const L = demoLevel(); expect(groundY(L, 5)).toBe(0); expect(groundY(L, 16)).toBe(2.4); expect(groundY(L, 16, 2)).toBe(0); expect(groundY(L, 32)).toBeNull(); expect(groundY(L, 52)).toBeCloseTo(1); });
  test('hit protection: tumble then invulnerable', () => {
    const w = race(flat()); go(w); put(w, 0, 20); const v = put(w, 1, 26); put(w, 2, 0); put(w, 3, 0); give(w, 0, 'yarn'); use(w, 0); let hit = -1, t = 0, end = -1;
    for (; t < 200; t++) { step(w, all(N)); if (v.mode === 'hit') { if (hit < 0) hit = t; expect(v.x).toBeGreaterThan(v.px - 1e-9); } else if (hit >= 0 && end < 0) end = t; if (end > 0 && t === end + 5) { give(w, 0, 'yarn'); use(w, 0); } }
    expect((end - hit) * TICK).toBeCloseTo(HIT_TIME, 1); expect(v.stats.hits).toBe(1);
  });
});

// A small deterministic input script and a greedy look-ahead driver.
function lcg(seed: number) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
function randomInputs(seed: number) {
  const rnd = lcg(seed), cur = [N, N, N, N].map((x) => ({ ...x })), left = [0, 0, 0, 0];
  return () => { for (let i = 0; i < 4; i++) if (left[i]-- <= 0) { left[i] = 2 + rnd() * 25; const a = rnd(); cur[i] = { up: a < 0.45, down: a > 0.75, use: rnd() < 0.3 }; } return cur; };
}
function pilot(w: World, slot: number, hold: { n: number; i: Input }): Input {
  if (hold.n-- > 0) return hold.i;
  let best = -1e9; const wall = w.racers[slot].mode === 'wall';
  for (const [i, n] of [[N, 6], [UP, 4], [UP, 12], [UP, 22], [DOWN, 14], [DOWN, 30]] as [Input, number][]) for (const wait of [0, 10]) {
    const p = simulateRacer(w, slot, N, wait); stepProbe(p, i, n); stepProbe(p, N, 40);
    const s = (p.dead ? -50 : 0) + p.r.x + (wall ? p.r.y * 2 : p.r.y * 0.1) - (i === N ? 0 : 0.05);
    if (s > best) { best = s; hold.i = wait ? N : i; hold.n = wait ? 2 : n - 1; }
  }
  return hold.n >= 0 ? hold.i : N;
}

describe('robustness', () => {
  test('a look-ahead driver finishes the demo level with everything on it', () => {
    const w = race(demoLevel(), 7), hold = [0, 1, 2, 3].map(() => ({ n: 0, i: N })); let t = 0;
    while (w.phase !== 'over' && t++ < 60 * 90) step(w, w.racers.map((r) => { const i = pilot(w, r.slot, hold[r.slot]); return { ...i, use: t % 90 === r.slot }; }));
    expect(w.racers.filter((r) => r.finishTime !== null).length).toBeGreaterThanOrEqual(3); expect(w.racers[0].finishTime ?? 99).toBeLessThan(45);
  }, 30000);
  test('same seed and inputs = same race; clones carry on identically; JSON-able', () => {
    const a = race(demoLevel(), 42), b = race(demoLevel(), 42), ia = randomInputs(5), ib = randomInputs(5); let c: World | null = null, ic: Input[][] = [];
    for (let i = 0; i < 3000; i++) { if (i === 1000) c = cloneWorld(a); const x = structuredClone(ia()); step(a, x); step(b, ib()); if (c) ic.push(x); }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b)); for (const x of ic) step(c!, x); expect(JSON.stringify(c)).toBe(JSON.stringify(a));
    expect(JSON.parse(JSON.stringify(a)).racers).toEqual(a.racers);
  });
  test('probes match the real thing and leave the world alone', () => {
    const w = race(demoLevel(), 3, 1); go(w); const inp = randomInputs(9), seq = Array.from({ length: 400 }, () => ({ ...inp()[0], use: false })), before = JSON.stringify(w), p = simulateRacer(w, 0, seq[0]);
    const q = cloneProbe(p); for (const i of seq.slice(1)) stepProbe(p, i); expect(JSON.stringify(w)).toBe(before); expect(q.r.x).not.toBe(p.r.x);
    for (const i of seq) { step(w, [i]); if (w.racers[0].mode === 'dead') break; } expect(p.r.x).toBeCloseTo(w.racers[0].x, 6); expect(p.r.y).toBeCloseTo(w.racers[0].y, 6);
  });
  test('200 random races on the demo level', () => {
    const L = demoLevel(); let far = 0, deep = 0, worst = 0, where = '';
    for (let seed = 0; seed < 200; seed++) {
      const w = race(L, seed), inp = randomInputs(seed * 77 + 1), still = [0, 0, 0, 0];
      // Everything everywhere: drop them along the track so that each part gets its share.
      go(w); for (const r of w.racers) { const x = [0, 37, 62, 107, 121][(seed + r.slot) % 5]; put(w, r.slot, x); if (seed % 3 === 0) give(w, r.slot, (['zoomies', 'yarn', 'mouse', 'cucumber', 'bubble', 'storm', 'star', 'box'] as ItemId[])[(seed + r.slot) % 8]); }
      for (let i = 0; i < 60 * 25; i++) {
        step(w, inp());
        for (const r of w.racers) {
          if (!Number.isFinite(r.x + r.y + r.vx + r.vy + r.slope)) throw new Error(`NaN seed ${seed} tick ${i}`);
          if (Math.abs(r.vx) > 26.01 || Math.abs(r.vy) > 30) throw new Error(`speed seed ${seed} tick ${i} ${r.vx} ${r.vy}`);
          const d = r.mode === 'dead' ? 0 : depth(L, r.x, r.y); if (d > 0.02) { deep++; where = `${seed}/${i}/${r.slot} x${r.x} y${r.y} px${r.px} py${r.py} vx${r.vx} vy${r.vy} ${r.mode}`; } worst = Math.max(worst, d);
          if (r.x < -12.01 || r.x > 174.01 || r.y > 30 || r.y < L.killY - 1) throw new Error(`bounds seed ${seed} tick ${i} ${r.x} ${r.y}`);
          still[r.slot] = r.mode === 'dead' ? still[r.slot] + 1 : 0; if (still[r.slot] > DEAD_TIME * 60 + 2) throw new Error('stuck dead');
          far = Math.max(far, r.x);
        }
        for (const p of w.projectiles) if (!Number.isFinite(p.x + p.y)) throw new Error('projectile NaN');
      }
    }
    expect(far).toBeGreaterThan(150); expect(deep, `worst ${worst} ${where}`).toBe(0);
  }, 60000);
  test('fast enough for look-ahead', () => {
    const p = createProbe(demoLevel()); const t0 = performance.now(); let n = 0;
    while (n < 200000) { stepProbe(p, n % 60 < 15 ? UP : N, 20); n += 20; if (p.dead || p.finished) { p.dead = p.finished = false; Object.assign(p.r, createProbe(p.level).r); } }
    expect(n / ((performance.now() - t0) / 1000)).toBeGreaterThan(100000);
  });
});
void SLIDE_H; void PAD_TIME;
