/** Every song and effect on a button, plus offline renders for tools/audio.mjs. */
import { createAudio } from '../src/audio/index';
import { Core } from '../src/audio/core';
import { SFX, LOOPS } from '../src/audio/sfx';
import { SONGS } from '../src/audio/songs';
import { Player, compiled, songKeys } from '../src/audio/player';
import { INSTRUMENTS } from '../src/audio/instruments';
import type { MusicId, SimEvent, World } from '../src/core/types';

const host = document.getElementById('a')!, dbg = document.getElementById('d')!;
const row = (t: string) => { const h = document.createElement('h2'); h.textContent = t; const d = document.createElement('div'); host.append(h, d); return (l: string, f: () => void) => { const b = document.createElement('button'); b.textContent = l; b.onclick = f; d.append(b); }; };

// ── live ──
const view = createAudio(); let core: Core | null = null, ac: AudioContext | null = null;
const live = () => { if (!core) { ac = new AudioContext(); core = new Core(ac); const p = () => { core!.bank.pump(5); setTimeout(p, 5); }; p(); setInterval(() => { core!.tick(); dbg.textContent = JSON.stringify(core!.debug); }, 30); } void ac!.resume(); return core; };
const songs = row('Songs'); for (const id of ['menu', 'meadow', 'harbor', 'neon', 'results'] as MusicId[]) songs(id, () => live().music(id)); songs('stop', () => live().music(null));
const layer = row('Layers'); let star = false, hot = false, duck = false; layer('star on/off', () => live().setStar((star = !star))); layer('final stretch', () => live().setIntensity((hot = !hot) ? 1 : 0)); layer('pause duck', () => live().duck((duck = !duck)));
const jing = row('Finish'); for (const place of [1, 2, 4]) jing('place ' + place, () => live().handle({ t: 'finish', slot: 0, place, time: 60 }, fake(), 0));
const fx = row('Effects'); for (const k of Object.keys(SFX)) fx(k, () => live().play(k));
const lp = row('Loops (2 s)'); for (const k of Object.keys(LOOPS)) lp(k, () => { const c = live() as unknown as { loop(n: string, g: number): void }; c.loop(k, 1); setTimeout(() => c.loop(k, 0), 2000); });
const pub = row('Public API'); pub('unlock', () => view.unlock()); pub('menu', () => view.music('menu')); for (const k of ['move', 'ok', 'back', 'buy', 'deny', 'swoosh'] as const) pub('ui ' + k, () => view.ui(k));
function fake(): World { return { racers: [0, 1, 2, 3].map(slot => ({ slot, x: slot * 3, y: 0, vx: 11, vy: 0, place: slot + 1, mode: 'run', grounded: true, roulette: 1.1, finishTime: null, boost: 0, star: 0, shrink: 0 })), raceTime: 10, time: 13, projectiles: [], level: { theme: 'meadow', hazards: [] } } as unknown as World; }

// ── offline ──
const SR = 44100;
const pack = (b: AudioBuffer) => { const n = b.length, o = new Float32Array(n * 2), l = b.getChannelData(0), r = b.numberOfChannels > 1 ? b.getChannelData(1) : l; for (let i = 0; i < n; i++) { o[2 * i] = l[i]; o[2 * i + 1] = r[i]; } const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const flush = (c: Core) => { while (c.bank.pump(1000)); };
/** A song from its first bar for `sec` seconds (default: intro, one pass and four bars of the repeat). */
async function song(id: string, o: { sec?: number; heat?: number; solo?: string[]; bar?: number } = {}): Promise<{ pcm: string; info: unknown }> {
  const c = compiled(id), beat = 60 / c.song.bpm, sec = o.sec ?? (c.loopBar < 0 ? c.bars.length * 4 * beat + 1.5 : (c.bars.length + 4) * 4 * beat), ctx = new OfflineAudioContext(2, Math.ceil(sec * SR), SR), k = new Core(ctx);
  k.bank.request([...songKeys(id), ...songKeys(id, 1), ...songKeys(id, 2), 'ir'], 0); for (const q of [...songKeys(id), ...songKeys(id, 1), ...songKeys(id, 2), 'ir']) k.bank.now(q); k.mix.setRoom(k.bank.get('ir')!);
  const p = new Player(id, k.mix, k.bank, k.mv); p.heat = o.heat ?? 0;
  if (o.solo) (p as unknown as { strips: { input: GainNode }[] }).strips.forEach((s, i) => { if (!o.solo!.includes(c.trackNames[i])) s.input.gain.value = 0; });
  p.start(0.05, o.bar ?? 0); let peak = 0;
  const step = 0.25; for (let t = step; t < sec; t += step) void ctx.suspend(t).then(() => { k.mv.prune(ctx.currentTime); p.pump(ctx.currentTime + 0.6); peak = Math.max(peak, k.mv.count(ctx.currentTime)); void ctx.resume(); });
  p.pump(0.6); const t0 = performance.now(), b = await ctx.startRendering();
  return { pcm: pack(b), info: { bars: c.bars.length, loopBar: c.loopBar, bpm: c.song.bpm, voices: k.mv.peak, stolen: k.mv.stolen, renderMs: Math.round(performance.now() - t0), sec, dspMs: Math.round(k.bank.ms), mb: k.bank.bytes / 1e6 } };
}
/** Every track of a song on its own channel, after its strip, mono; kept in the page and fetched one by one. */
let stemBuf: AudioBuffer | null = null;
async function stems(id: string): Promise<string[]> {
  const c = compiled(id), sec = c.bars.length * 240 / c.song.bpm, ctx = new OfflineAudioContext(c.trackNames.length, Math.ceil(sec * SR), SR), k = new Core(ctx); for (const q of songKeys(id)) k.bank.now(q);
  k.mix.setVolumes(0, 0); const mg = ctx.createChannelMerger(c.trackNames.length); mg.connect(ctx.destination); const p = new Player(id, k.mix, k.bank, k.mv, false, c.trackNames.map((_, i) => { const g = ctx.createGain(); g.channelCount = 1; g.channelCountMode = 'explicit'; g.connect(mg, 0, i); return g; }));
  p.start(0.05); for (let t = 0.25; t < sec; t += 0.25) void ctx.suspend(t).then(() => { k.mv.prune(ctx.currentTime); p.pump(ctx.currentTime + 0.6); void ctx.resume(); }); p.pump(0.6); ctx.destination.channelInterpretation = 'discrete'; stemBuf = await ctx.startRendering(); return c.trackNames;
}
const stem = (i: number) => { const b = new AudioBuffer({ length: stemBuf!.length, numberOfChannels: 1, sampleRate: SR }); b.copyToChannel(stemBuf!.getChannelData(i) as Float32Array<ArrayBuffer>, 0); return pack(b); };
/** One effect through the full chain, or its raw buffer. */
async function sfx(name: string, v = 0, raw = false): Promise<string> {
  const c0 = new OfflineAudioContext(2, 128, SR), k0 = new Core(c0), s = k0.bank.now(name in SFX ? `s:${name}#${v % SFX[name].v.length}` : name in LOOPS ? 'l:' + name : name); if (raw) return pack(s.buf);
  const ctx = new OfflineAudioContext(2, Math.ceil((s.loop ? 3 : s.buf.duration + 0.6) * SR), SR), k = new Core(ctx); k.mix.setRoom(k.bank.now('ir'));
  const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = s.buf; g.gain.value = 10 ** ((SFX[name] ?? LOOPS[name]).g / 20); if (s.loop) { src.loop = true; src.loopStart = s.loop[0]; src.loopEnd = s.loop[1]; } src.connect(g).connect(k.mix.sfx); const r = ctx.createGain(); r.gain.value = SFX[name]?.rev ?? 0; g.connect(r).connect(k.mix.sfxRev); src.start(0.02);
  return pack(await ctx.startRendering());
}
/** A real race (sim, bots and levels) through the public paths: music, star, final stretch, everything at once. */
async function race(level: number, from: number, sec: number, o: { sfxOnly?: boolean; seed?: number } = {}): Promise<{ pcm: string; info: unknown }> {
  const [{ createWorld, step, progress }, { createBot }, { LEVELS }] = await Promise.all([import('../src/sim/index'), import('../src/sim/bot'), import('../src/levels/index')]);
  const lv = LEVELS[level], w = createWorld(lv, { seed: o.seed ?? 5, racers: [0, 1, 2, 3].map(i => ({ isBot: i > 0, botSkill: 0.6 })) }), bots = [0, 1, 2, 3].map(i => createBot(i, 0.6 + i * 0.07, 11 + i));
  const ctx = new OfflineAudioContext(2, Math.ceil(sec * SR), SR), k = new Core(ctx); k.music(lv.theme); flush(k); if (o.sfxOnly) k.mix.setVolumes(0, 1); const count: Record<string, number> = {}; let maxV = 0, starWas = false, n = 0; const track: [number, string][] = [];
  const tick = () => { step(w, bots.map(b => b.think(w))); };
  while (w.time < from) tick();
  const frame = () => {
    k.tick(); const T = ctx.currentTime; while (w.time < from + T) { tick(); for (const e of w.events) { k.handle(e, w, w.racers[0].x); const key = e.t + ('slot' in e ? (e.slot ? '' : '*') : ''); count[key] = (count[key] ?? 0) + 1; if ('slot' in e && e.slot === 0) track.push([+T.toFixed(2), e.t]); } }
    const st = w.racers[0].star > 0; if (st !== starWas) { starWas = st; k.setStar(st); track.push([+T.toFixed(2), 'STAR ' + st]); } k.setIntensity(progress(w, 0) > 0.82 && w.racers[0].finishTime === null ? 1 : 0); k.update(w, 1 / 60); maxV = Math.max(maxV, k.sv.count(T)); n++;
  };
  const q = 128 / SR; for (let i = 1; i / 60 < sec; i++) void ctx.suspend(Math.floor(i / 60 / q) * q).then(() => { frame(); void ctx.resume(); });
  frame(); const b = await ctx.startRendering(); return { pcm: pack(b), info: { level: lv.id, count, maxSfxVoices: maxV, debug: k.debug, frames: n, track } };
}
/** star / intensity / pause transitions on a song. */
async function transitions(id: MusicId, sec: number, script: [number, (c: Core) => void][]): Promise<string> {
  const ctx = new OfflineAudioContext(2, Math.ceil(sec * SR), SR), k = new Core(ctx); k.music(id); flush(k); const q = 128 / SR; let j = 0;
  for (let i = 1; i / 30 < sec; i++) void ctx.suspend(Math.floor(i / 30 / q) * q).then(() => { while (j < script.length && script[j][0] <= ctx.currentTime) script[j++][1](k); k.tick(); void ctx.resume(); }); k.tick(); return pack(await ctx.startRendering());
}
const demo = () => transitions('meadow', 26, [[4, c => c.setStar(true)], [9.5, c => c.setStar(false)], [14, c => c.setIntensity(1)], [20, c => c.duck(true)], [23, c => c.duck(false)]]);
/** Finish, jingle, song returns quietly, results. */
const ending = (place: number) => transitions('harbor', 16, [[4, c => c.handle({ t: 'finish', slot: 0, place, time: 60 }, fake(), 0)], [11, c => c.music('results')]]);
/** Real-time check of the public API in this page. */
async function liveTest(): Promise<unknown> {
  const v = createAudio(), w = fake(), log: unknown[] = []; v.handle({ t: 'jump', slot: 0, x: 0, y: 0, wall: false }, w, 0); v.update(w, 0.016); v.setStar(true); v.setStar(false); v.setIntensity(0); v.duck(false); v.ui('ok'); v.setVolumes(0.8, 0.9); v.music('menu');
  await new Promise(r => setTimeout(r, 1500)); const N = window.AudioContext, made: AudioContext[] = []; window.AudioContext = class extends N { constructor(o?: AudioContextOptions) { super(o); made.push(this); } }; v.unlock(); v.ui('ok'); v.unlock(); window.AudioContext = N;
  const t0 = performance.now(); let long = 0, last = t0; const iv = setInterval(() => { const n = performance.now(); long = Math.max(long, n - last); last = n; }, 4);
  for (let i = 0; i < 24; i++) { await new Promise(r => setTimeout(r, 250)); const d = (v as unknown as { debug(): unknown }).debug(); if (i % 4 === 3) log.push([Math.round(performance.now() - t0), made[0].state, d]); if (i === 14) v.music('neon'); if (i > 8) { v.update(w, 0.25); v.handle({ t: 'jump', slot: i % 4, x: 0, y: 0, wall: false }, w, 0); v.handle({ t: 'coin', slot: 0, x: 0, y: 0, index: 0 }, w, 0); } }
  clearInterval(iv); return { contexts: made.length, longestTimerGap: Math.round(long), log };
}
/** Sizes and render cost of everything. */
function cost(): unknown { const out: Record<string, [number, number]> = {}; for (const id of Object.keys(SONGS)) { const c = new Core(new OfflineAudioContext(2, 128, SR)), t = performance.now(); for (const k of songKeys(id)) c.bank.now(k); out[id] = [Math.round(performance.now() - t), +(c.bank.bytes / 1e6).toFixed(1)]; } const c = new Core(new OfflineAudioContext(2, 128, SR)); const t = performance.now(), slow: [string, number][] = []; for (const n of Object.keys(SFX)) { const a = performance.now(); SFX[n].v.forEach((_, i) => c.bank.now(`s:${n}#${i}`)); slow.push([n, Math.round(performance.now() - a)]); } for (const n of Object.keys(LOOPS)) { const a = performance.now(); c.bank.now('l:' + n); slow.push(['l:' + n, Math.round(performance.now() - a)]); } out.sfx = [Math.round(performance.now() - t), +(c.bank.bytes / 1e6).toFixed(1)]; return { out, slow: slow.sort((a, b) => b[1] - a[1]).slice(0, 12) }; }
const w = window as unknown as Record<string, unknown>;
w.audio = { song, stems, stem, sfx, race, demo, ending, liveTest, cost, sfxNames: Object.keys(SFX).map(k => [k, SFX[k].v.length]), loopNames: Object.keys(LOOPS), insts: Object.keys(INSTRUMENTS), tracks: (id: string) => compiled(id).trackNames };
w.__ready = true; void (0 as unknown as SimEvent);
