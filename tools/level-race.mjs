// Races bots on the shipped levels and reports times, deaths and cost.
// node tools/level-race.mjs [--levels meadow,neon] [--skills 0.35,0.6,0.9] [--seeds 10] [--mix] [--solo] [--sections] [--stalls] [--uses] [--deaths out.json] [--paths out.json]
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, has = n => a.includes('--' + n);
mkdirSync('.shots/levels', { recursive: true });
const b = await rolldown({ input: 'virtual', plugins: [{ name: 'v', resolveId: i => i === 'virtual' ? i : null, load: i => i === 'virtual' ? `export * from '${process.cwd()}/src/sim/index.ts'; export { createBot } from '${process.cwd()}/src/sim/bot.ts'; export * from '${process.cwd()}/src/levels/index.ts'; export { SECTIONS } from '${process.cwd()}/src/levels/build.ts'` : null }] });
const file = process.cwd() + '/.shots/levels/bundle-' + process.pid + '.mjs'; await b.write({ file, format: 'esm' });
const { createWorld, step, createBot, LEVELS, SECTIONS } = await import(pathToFileURL(file)); (await import('node:fs')).unlinkSync(file);
const ids = opt('levels', LEVELS.map(l => l.id).join(',')).split(','), skills = opt('skills', '0.35,0.6,0.9').split(',').map(Number), seeds = Number(opt('seeds', 10));
const med = v => { const s = [...v].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : NaN; }, all = {}, paths = [];
export function race(level, sk, seed) {
  const w = createWorld(level, { seed, racers: sk.map(s => ({ isBot: true, botSkill: s })) }), bots = sk.map((s, i) => createBot(i, s, seed * 7 + 1));
  const o = { times: sk.map(() => null), deaths: [], hits: 0, think: 0, worst: 0, ticks: 0, on: new Set(), uses: {}, trace: [], sec: [], path: [] };
  while (w.phase !== 'over' && w.tick < 60 * 200) {
    const t0 = performance.now(), inp = bots.map(q => ({ ...q.think(w) })), dt = performance.now() - t0;
    if (w.phase === 'racing') { o.think += dt; o.worst = Math.max(o.worst, dt); o.ticks++; }
    step(w, inp);
    for (const r of w.racers) { if (r.on >= 0) o.on.add(r.on); if (seed <= 3 && r.slot === 0 && w.tick % 4 === 0 && w.phase === 'racing') o.path.push([+r.x.toFixed(2), +r.y.toFixed(2), r.mode === 'slide' ? 1 : r.mode === 'dead' ? 2 : r.boost > 0 ? 3 : 0]); }
    for (const e of w.events) {
      if (e.t === 'die') o.deaths.push([e.x, e.y, e.cause, e.slot, w.raceTime]);
      if (e.t === 'hit') o.hits++;
      if (e.t === 'use') o.uses[e.item] = (o.uses[e.item] ?? 0) + 1;
      if (e.t === 'finish') o.times[e.slot] = e.time;
    }
    if (w.phase === 'racing') for (const r of w.racers) if (r.mode !== 'finish') {
      let n = 0; const sec = SECTIONS[level.id]; while (n + 1 < sec.length && sec[n + 1].x <= r.x) n++; o.sec[n] = (o.sec[n] ?? 0) + 1 / 60; // someone hardly moves for 2.5 s
      const h = (o.trace[r.slot] ??= []); h.push(r.x); const k = h.length - 150;
      if (k >= 0 && Math.abs(r.x - h[k]) < 2.5 && !h.last && k > 0) { h.last = k; if (has('stalls')) console.log(`   stall seed ${seed} slot ${r.slot} skill ${sk[r.slot]} x=${r.x.toFixed(1)} y=${r.y.toFixed(1)} ${r.mode} t=${w.raceTime.toFixed(1)}`); }
    }
  }
  o.end = w.racers.map(r => r.x); o.top = w.racers.map(r => r.stats); return o;
}
for (const id of ids) {
  const level = LEVELS.find(l => l.id === id), sec = SECTIONS[id], name = x => { let n = 0; while (n + 1 < sec.length && sec[n + 1].x <= x) n++; return sec[n].name; };
  all[id] = []; const on = new Set();
  const sets = has('mix') ? [[0.35, 0.6, 0.9, 0.75]] : skills.map(s => has('solo') ? [s] : [s, s, s, s]);
  for (const sk of sets) {
    const T = [], D = [], S = sec.map(() => 0), wins = sk.map(() => 0); let think = 0, ticks = 0, worst = 0, hits = 0, dnf = 0, uses = {};
    for (let s = 1; s <= seeds; s++) {
      const r = race(level, sk, s); r.times.forEach((t, i) => t === null ? (dnf++, console.log(`   DNF seed ${s} slot ${i} at x=${r.end[i].toFixed(1)} (${name(r.end[i])})`)) : T.push(t)); D.push(...r.deaths); if (r.path.length) paths.push({ level: id, skill: sk[0], path: r.path }); r.sec.forEach((v, i) => { S[i] += v; });
      for (const q of r.on) on.add(q); for (const k in r.uses) uses[k] = (uses[k] ?? 0) + r.uses[k];
      const best = r.times.indexOf(Math.min(...r.times.map(t => t ?? 999))); wins[best]++;
      think += r.think; ticks += r.ticks; if (s > 1) worst = Math.max(worst, r.worst); hits += r.hits;
    }
    const by = {}; for (const d of D) { const k = `${name(d[0])}/${d[2]}`; by[k] = (by[k] ?? 0) + 1; }
    all[id].push(...D.map(d => [d[0], Math.max(level.killY + 8, d[1])]));
    const n = seeds * sk.length;
    console.log(`${id.padEnd(7)} ${sk.join('/').padEnd(14)} median ${med(T).toFixed(1)}  min ${Math.min(...T).toFixed(1)} max ${Math.max(...T).toFixed(1)}  deaths/racer ${(D.length / n).toFixed(2)}  hits ${(hits / n).toFixed(2)}  dnf ${dnf}  think ${(think / ticks).toFixed(3)} ms (worst ${worst.toFixed(1)})${has('mix') ? '  wins ' + wins.join('/') : ''}`);
    console.log('        ' + Object.entries(by).sort((p, q) => q[1] - p[1]).slice(0, 9).map(e => e.join(' ')).join(', ')); if (has('sections')) console.log('        s/section: ' + sec.slice(0, -1).map((q, i) => `${q.name} ${(S[i] / n).toFixed(1)}(${((sec[i + 1].x - Math.max(0, q.x)) / (S[i] / n)).toFixed(0)})`).join(', ')); if (has('uses')) console.log('        ', JSON.stringify(uses));
  }
  const i0 = level.terrain.length, idle = [];
  level.blocks.forEach((q, i) => { if (!on.has(i0 + i) && q.look !== 'crate') idle.push(`block@${q.x}`); });
  level.platforms.forEach((q, i) => { if (!on.has(i0 + level.blocks.length + i)) idle.push(`platform@${q.x},${q.y}`); });
  if (idle.length) console.log('        never stood on: ' + idle.join(' '));
}
if (opt('deaths')) writeFileSync(opt('deaths'), JSON.stringify(all));
if (opt('paths')) writeFileSync(opt('paths'), JSON.stringify(paths));
