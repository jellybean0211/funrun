/// <reference types="node" />
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';
import { describe, expect, it } from 'vitest';
import type { Input, Level } from '../src/core/types';
import { TICK } from '../src/core/constants';

// Run the production-style bundle: hundreds of races are ten times slower through the test runner's module wrapper, and its timings mean nothing.
const root = resolve(import.meta.dirname, '..'), dir = mkdtempSync(join(tmpdir(), 'zoomies-'));
const entry = ['levels/build', 'levels/index', 'sim/bot', 'sim/index'].map(m => `export * from ${JSON.stringify(join(root, 'src', m + '.ts'))};`).join('\n');
const bundle = await rolldown({ input: 'entry', plugins: [{ name: 'entry', resolveId: i => (i === 'entry' ? i : null), load: i => (i === 'entry' ? entry : null) }] });
await bundle.write({ file: join(dir, 'game.mjs'), format: 'esm' });
type Game = typeof import('../src/levels/build') & typeof import('../src/levels/index') & typeof import('../src/sim/bot') & typeof import('../src/sim/index');
const { SECTIONS, LEVELS, createBot, createProbe, createWorld, groundY, step } = (await import(/* @vite-ignore */ pathToFileURL(join(dir, 'game.mjs')).href)) as Game;
rmSync(dir, { recursive: true });

interface Run { times: (number | null)[]; deaths: { x: number; cause: string }[]; think: number; ticks: number; hash: string }
function race(level: Level, skills: number[], seed: number): Run {
  const w = createWorld(level, { seed, racers: skills.map(s => ({ isBot: true, botSkill: s })) }), bots = skills.map((s, i) => createBot(i, s, seed * 7 + 1));
  const o: Run = { times: skills.map(() => null), deaths: [], think: 0, ticks: 0, hash: '' };
  while (w.phase !== 'over' && w.tick < 60 * 180) {
    const t = performance.now(), inputs = bots.map(b => ({ ...b.think(w) }));
    o.think += performance.now() - t; o.ticks++;
    step(w, inputs);
    for (const e of w.events) { if (e.t === 'die') o.deaths.push({ x: e.x, cause: e.cause }); if (e.t === 'finish') o.times[e.slot] = e.time; }
  }
  o.hash = w.racers.map(r => `${r.x.toFixed(6)},${r.y.toFixed(6)},${r.stats.jumps}`).join('|');
  return o;
}
const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], SKILLS = [0.35, 0.6, 0.9];

describe('bots', () => {
  it('are deterministic', () => { expect(race(LEVELS[0], [0.5, 0.8, 0.9, 0.35], 3).hash).toBe(race(LEVELS[0], [0.5, 0.8, 0.9, 0.35], 3).hash); }, 30_000);

  it.each(LEVELS.map(l => [l.id, l] as const))('%s: every skill finishes on every seed, better ones faster', (id, level) => {
    const med: number[] = [];
    for (const s of SKILLS) {
      const runs = SEEDS.map(seed => race(level, [s], seed));
      runs.forEach((r, i) => expect(r.times[0], `${id} skill ${s} seed ${SEEDS[i]} did not finish`).not.toBeNull());
      const sec = SECTIONS[id], by: Record<string, number> = {};
      for (const d of runs.flatMap(r => r.deaths)) { const k = `${[...sec].reverse().find(q => q.x <= d.x)?.name}/${d.cause}`; by[k] = (by[k] ?? 0) + 1; }
      med.push(median(runs.map(r => r.times[0]!)));
      console.log(`${id} skill ${s}: median ${med.at(-1)!.toFixed(1)} s, deaths per run ${(runs.reduce((n, r) => n + r.deaths.length, 0) / runs.length).toFixed(1)}`, by);
    }
    expect(med[2]).toBeGreaterThan(58); expect(med[2]).toBeLessThan(78);
    expect(med[1]).toBeGreaterThan(med[2]); expect(med[0]).toBeGreaterThan(med[1]);
    expect(med[0] / med[2]).toBeGreaterThan(1.05); expect(med[0] / med[2]).toBeLessThan(1.35);
  }, 120_000);

  it('win more often the better they are, items and all, and stay cheap', () => {
    const skills = [0.35, 0.9, 0.6, 0.9], wins = [0, 0, 0, 0], places = [0, 0, 0, 0]; let think = 0, ticks = 0;
    for (const level of LEVELS) for (const seed of SEEDS) {
      const r = race(level, skills, seed), t = r.times.map(v => v ?? 999); think += r.think; ticks += r.ticks;
      wins[t.indexOf(Math.min(...t))]++; t.forEach((v, i) => { places[i] += 1 + t.filter(q => q < v).length; });
    }
    console.log('wins at 0.35/0.9/0.6/0.9:', wins.join('/'), ' mean place:', places.map(p => (p / 30).toFixed(2)).join('/'), ` think ${(think / ticks).toFixed(3)} ms per tick for four`);
    expect(wins[1] + wins[3]).toBeGreaterThan(2 * wins[2]);
    expect(wins[2]).toBeGreaterThanOrEqual(wins[0]);
    expect(places[0]).toBeGreaterThan(places[2]);
    expect(think / ticks).toBeLessThan(1.3);
  }, 120_000);

  it.each(LEVELS.map(l => [l.id, l] as const))('%s: nowhere to get stuck', (id, level) => {
    // Drop a middling bot on every surface along the track: it has to get 25 units further within 25 s.
    const stuck: string[] = [], idle: Input = { up: false, down: false, use: false };
    for (let x = 4; x < level.finishX - 5; x += 6) {
      const ys: number[] = []; for (let y = groundY(level, x); y !== null; y = groundY(level, x, y - 0.5)) ys.push(y);
      for (const y of ys) {
        const w = createWorld(level, { seed: x, racers: [{ isBot: true, botSkill: 0.6 }] }), bot = createBot(0, 0.6, x);
        while (w.phase === 'countdown') step(w, [idle]);
        const body = createProbe(level, { x, y, vx: 5 }).r;
        if (!roomFor(level, x, y)) continue;
        Object.assign(w.racers[0], body, { stats: w.racers[0].stats });
        let far = x;
        for (let t = 0; t < 25 && far < Math.min(level.finishX, x + 25); t += TICK) { step(w, [bot.think(w)]); if (w.racers[0].mode !== 'dead') far = Math.max(far, w.racers[0].x); }
        if (far < Math.min(level.finishX, x + 25)) stuck.push(`x=${x} y=${y.toFixed(1)}: got to ${far.toFixed(1)}`);
      }
    }
    expect(stuck, id).toEqual([]);
  }, 180_000);
});

/** Nothing solid where a standing cat would be. */
function roomFor(level: Level, x: number, y: number): boolean {
  if (level.blocks.some(b => x + 0.5 > b.x && x - 0.5 < b.x + b.w && y + 1.5 > b.y && y < b.y + b.h - 0.01)) return false;
  return (groundY(level, x - 0.5, y + 1.5) ?? y) <= y + 0.4 && (groundY(level, x + 0.5, y + 1.5) ?? y) <= y + 0.4 && !level.terrain.some(t => t.points.some((p, i) => i > 0 && x >= t.points[i - 1][0] - 0.5 && x <= p[0] + 0.5 && Math.min(p[1], t.points[i - 1][1]) > y + 0.4));
}
