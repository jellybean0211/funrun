import type { MusicId, SimEvent, ThemeId, World } from '../core/types';
import { ROULETTE_TIME } from '../core/constants';
import { hazardPose } from '../sim/geom';
import { Bank } from './bank';
import { Mixer, PlayOpts, Voice, Voices, db } from './mixer';
import { Player, firstKeys, songKeys } from './player';
import { LOOPS, SFX } from './sfx';

const LOOK = 0.45;                                                  // s of music handed over in advance: survives a janky frame
const MUSIC_VOICES = 26, SFX_VOICES = 14;                           // 40 in all
const keysOf = (n: string) => SFX[n].v.map((_, i) => `s:${n}#${i}`);
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const STEP: Record<ThemeId, string> = { meadow: 'paw', harbor: 'pawWood', neon: 'pawWet' };
const UI = ['ui_move', 'ui_ok', 'ui_back', 'ui_buy', 'ui_deny', 'ui_swoosh'];
const AMB: Record<ThemeId, string[]> = { meadow: ['bird'], harbor: ['gull', 'buoy'], neon: ['car', 'drip'] };
const RACE = Object.keys(SFX).filter(k => !/[123]$/.test(k) && !UI.includes(k) && !Object.values(AMB).flat().includes(k) && !Object.values(STEP).includes(k));
const LATE = ['clapping', 'aww', 'proud0', 'sad0'];                   // only needed at the finish
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

interface Loop { v: Voice | null; pan: StereoPannerNode | null; quiet: number }
export interface PlayOne { gain?: number; pan?: number; semis?: number; at?: number; pr?: number; offset?: number; tag?: string }

/** Queues every effect and jingle, most needed first. */
export function prime(bank: Bank): void {
  bank.request(UI.flatMap(keysOf), 0); bank.request(['ir'], 1);
  bank.request(RACE.filter(k => !LATE.includes(k)).flatMap(keysOf), 3); bank.request(LATE.flatMap(keysOf), 5); bank.request(Object.keys(SFX).filter(k => /[123]$/.test(k)).flatMap(keysOf), 4); bank.request(['slide', 'wind', 'yarn', 'mouse', 'saw'].map(k => 'l:' + k), 3);
  for (const j of ['win1', 'win2', 'lose', 'star']) bank.request(songKeys(j), 4);
}

/** Everything that needs a running context. Works with an OfflineAudioContext too (see sandbox/audio.ts). */
export class Core {
  readonly mix: Mixer; readonly bank: Bank; readonly mv: Voices; readonly sv: Voices;
  private song: Player | null = null; private want: MusicId | null = null; private star: Player | null = null; private starOn = false; private jingle: Player | null = null; private dying: Player[] = []; private roomSet = false; private heat = 0; private ducked = false; private finished = false;
  private last = new Map<string, number>(); private lastVar = new Map<string, number>(); private loops: Record<string, Loop> = {}; private chain = 0; private chainT = -9; private stepPh = 0; private crush = new Map<object, boolean>(); private swing = new Map<object, number>(); private ambT = 1; private theme: ThemeId | null = null; private active = 0; private place = 0; private placeT = 0; private frame = 0; private lastWorld: World | null = null;
  constructor(readonly ctx: BaseAudioContext, bank?: Bank) {
    this.mix = new Mixer(ctx); this.bank = bank ?? new Bank(ctx.sampleRate); this.mv = new Voices(ctx, MUSIC_VOICES); this.sv = new Voices(ctx, SFX_VOICES);
    prime(this.bank);
  }
  // ── music ──
  music(id: MusicId | null): void {
    if (id === this.want && (id === null || this.song)) return; const t = this.ctx.currentTime;
    if (this.song) { this.song.stop(t, id === null ? 0.18 : 0.1); this.dying.push(this.song); this.song = null; }
    if (this.jingle && id !== null) { this.jingle.stop(t, 0.12); this.dying.push(this.jingle); this.jingle = null; }
    this.want = id; this.finished = false; this.mix.undip(); if (id === null) return;
    this.bank.request(firstKeys(id), 1); this.bank.request(songKeys(id), 2); if (id === 'meadow' || id === 'harbor' || id === 'neon') { this.bank.request([...songKeys(id, 1), ...songKeys(id, 2)], 2); this.setTheme(id); this.bank.request(songKeys('results'), 5); }
    // only one race theme stays in memory
    const keep = new Set([...songKeys(id), ...songKeys(id, 1), ...songKeys(id, 2), ...['menu', 'results', 'star', 'win1', 'win2', 'lose'].flatMap(s => songKeys(s))]);
    this.bank.drop(k => (k[0] === 'i' || k[0] === 'd') && !keep.has(k) && id !== 'menu' && id !== 'results');
  }
  private setTheme(id: ThemeId): void { if (this.theme === id) return; this.theme = id; this.bank.request([...keysOf(STEP[id]), ...AMB[id].flatMap(keysOf), 'l:amb_' + id], 2); }
  setIntensity(k: number): void { this.heat = clamp01(k); }
  setStar(on: boolean): void { this.starOn = on; this.syncStar(); }
  private syncStar(): void {
    const t = this.ctx.currentTime;
    if (this.starOn && !this.star && !this.finished && this.song?.state === 'play' && songKeys('star').every(k => this.bank.has(k))) { this.song.pause(t); this.star = new Player('star', this.mix, this.bank, this.mv, false); this.star.start(t + 0.05); }
    else if (!this.starOn && this.star) { this.star.stop(t, 0.05); this.dying.push(this.star); this.star = null; if (this.song?.state === 'paused' && !this.finished) this.song.resume(t + 0.16); }
  }
  duck(on: boolean): void { this.ducked = on; this.mix.duck(on); if (on) this.quietLoops(); }
  private playJingle(id: string): void { this.jingle?.free(); this.jingle = new Player(id, this.mix, this.bank, this.mv, false); this.jingle.start(this.ctx.currentTime + 0.12); }
  /** Scheduler heartbeat. */
  tick(): void {
    const t = this.ctx.currentTime; this.mv.prune(t); this.sv.prune(t);
    if (!this.roomSet) { const ir = this.bank.get('ir'); if (ir) { this.mix.setRoom(ir); this.roomSet = true; } }
    if (this.want && !this.song && firstKeys(this.want).every(k => this.bank.has(k))) { this.song = new Player(this.want, this.mix, this.bank, this.mv); this.song.start(t + 0.08); }
    if (this.starOn && !this.star) this.syncStar();
    if (this.song) { this.song.heat = this.heat; this.song.pump(t + LOOK); }
    this.star?.pump(t + LOOK); this.jingle?.pump(t + LOOK);
    if (this.jingle && this.jingle.state === 'done' && t > this.jingle.endsAt) { this.jingle.free(); this.jingle = null; if (this.finished && this.song?.state === 'paused') { this.mix.dip(-8, 1e9); this.song.resume(t + 0.05); } }
    for (let i = this.dying.length - 1; i >= 0; i--) if (t > this.dying[i].endsAt) { this.dying[i].free(); this.dying.splice(i, 1); }
  }
  get debug() { return { song: this.song?.id ?? null, state: this.song?.state, star: !!this.star, voices: [this.mv.list.length, this.sv.list.length], peak: [this.mv.peak, this.sv.peak], stolen: [this.mv.stolen, this.sv.stolen], renderMs: Math.round(this.bank.ms), worstSlice: +this.bank.worst.toFixed(1), mb: +(this.bank.bytes / 1e6).toFixed(1), idle: this.bank.idle }; }

  // ── one-shots ──
  play(name: string, o: PlayOne = {}): Voice | null {
    const d = SFX[name], t = o.at ?? this.ctx.currentTime, gap = d.gap ?? 0.03; if (t - (this.last.get(name) ?? -9) < gap) return null;
    let i = Math.floor(Math.random() * d.v.length); if (d.v.length > 1 && i === this.lastVar.get(name)) i = (i + 1) % d.v.length;
    let s = this.bank.get(`s:${name}#${i}`); if (!s) { if (!name.startsWith('ui_')) { for (let k = 0; k < d.v.length && !s; k++) s = this.bank.get(`s:${name}#${k}`); if (!s) return null; } else s = this.bank.now(`s:${name}#${i}`); }
    const gain = db(d.g) * (o.gain ?? 1); if (gain < 0.004) return null;
    if (d.max && this.sv.count(t, v => v.tag === name) >= d.max) { let old: Voice | null = null; for (const v of this.sv.list) if (v.tag === name && v.end > t && (!old || v.at < old.at)) old = v; if (old) this.sv.cut(old, t, 0.012); }
    this.last.set(name, t); this.lastVar.set(name, i);
    const jit = (d.jit ?? 0) * (Math.random() + Math.random() - 1), opts: PlayOpts = { at: t, rate: 2 ** (((o.semis ?? 0) + jit) / 12), gain, to: this.mix.sfx, pan: o.pan, pr: (d.pr ?? 1) + (o.pr ?? 0), tag: name, offset: o.offset };
    if (d.rev) opts.send = [this.mix.sfxRev, d.rev]; return this.sv.play(s, opts);
  }
  /** Same, heard from where it happens. Other cats' small noises are kept few. */
  private from(name: string, mine: boolean, dx: number, o: PlayOne = {}, small = false): Voice | null {
    if (mine) return this.play(name, { ...o, pr: (o.pr ?? 0) + 2 });
    const a = Math.abs(dx), g = 0.62 / (1 + (a / 9) ** 2); if (a > 34 || g < 0.05) return null;
    const t = this.ctx.currentTime; if (small && this.sv.count(t, v => v.tag !== '' && v.pr < 2) >= 3) return null;
    const v = this.play(name, { ...o, gain: (o.gain ?? 1) * g * (small ? 0.7 : 1), pan: Math.max(-0.85, Math.min(0.85, dx / 15)) }); if (v && small) v.pr = 0; return v;
  }
  ui(kind: string): void { this.play('ui_' + kind); }

  handle(e: SimEvent, w: World, lx: number): void {
    if (this.ducked) return; const mine = 'slot' in e && e.slot === 0, dx = 'x' in e ? e.x - lx : 0, sl = 'slot' in e ? e.slot : 0, t = this.ctx.currentTime, chance = Math.random();
    switch (e.t) {
      case 'count': if (e.n > 0) this.play('count'); else { this.play('go'); this.play('cheer', { gain: 0.8 }); this.finished = false; } break;
      case 'jump': this.from(e.wall ? 'wallJump' : 'jump', mine, dx, {}, true); if (chance < (mine ? 0.42 : 0.15) && t - (this.last.get('mrrp' + sl) ?? -9) > 1.1) this.from('mrrp' + sl, mine, dx, { at: t + 0.02, gain: mine ? 1 : 0.8 }, true); break;
      case 'land': this.from('land', mine, dx, { gain: 0.45 + 0.7 * clamp01(e.speed / 22) }, true); if (e.speed > 18) this.from('thud', mine, dx, { gain: 0.5 + 0.5 * clamp01((e.speed - 18) / 8) }, true); break;
      case 'slide': this.from('slide', mine, dx, {}, true); break;
      case 'dive': this.from('dive', mine, dx, {}, true); break;
      case 'pad': this.from('pad', mine, dx); break;
      case 'spring': this.from('spring', mine, dx); if (mine && chance < 0.4) this.play('hey0', { at: t + 0.08, gain: 0.8 }); break;
      case 'coin': if (mine) { this.chain = t - this.chainT < 0.9 ? Math.min(this.chain + 1, PENTA.length - 1) : 0; this.chainT = t; this.play('fish', { semis: PENTA[this.chain] - 3 }); } else this.from('fish', false, dx, { gain: 0.45 }, true); break;
      case 'boxHit': this.from('boxBreak', mine, dx); if (mine && w.racers[0].roulette > ROULETTE_TIME - 0.03) { this.play('roulette', { at: t + 0.01 }); } break;
      case 'itemReady': if (mine) this.play('ready'); break;
      case 'use': this.from('use_' + e.item, mine, dx); if (mine && (e.item === 'zoomies' || e.item === 'star' || e.item === 'bubble')) this.play('hey0', { at: t + 0.1, gain: 0.85 }); if (mine && e.item === 'zoomies') this.mix.dip(-2.5, 0.35); if (mine && e.item === 'star') this.mix.dip(-4, 0.3); break;
      case 'hit': {
        this.from('bonk', mine, dx); this.from((e.cause === 'cucumber' ? 'fright' : 'yelp') + sl, mine, dx, { at: t + (e.cause === 'cucumber' ? 0 : 0.045) }); if (e.cause === 'cucumber' && mine) this.play('spring', { gain: 0.45, semis: 5, at: t + 0.12 });
        if (mine) this.mix.dip(-5, 0.35); else if (e.by === 0) this.play('placeUp', { gain: 0.7, semis: 5, at: t + 0.12 }); break;
      }
      case 'storm': {
        const me = e.slots.includes(0); this.play('thunder', { gain: me ? 1 : e.by === 0 ? 0.85 : 0.6 }); this.mix.dip(me ? -6 : -3.5, 0.5);
        e.slots.forEach((s, i) => { const r = w.racers[s]; if (s === 0) { this.play('shrink', { at: t + 0.14 }); this.play('yelp0', { at: t + 0.06, semis: 3 }); } else if (i < 2 || !me) this.from('yelp' + s, false, r.x - lx, { at: t + 0.08 + 0.05 * i, semis: 3, gain: 0.8 }); }); break;
      }
      case 'swap': { const me = e.a === 0 || e.b === 0; if (me) { this.play('swap', { pr: 2 }); this.play((e.a === 0 ? 'hey' : 'sad') + '0', { at: t + 0.16, gain: 0.9 }); this.mix.dip(-3, 0.25); } else this.from('swap', false, e.ax - lx); break; }
      case 'block': this.from('pop', mine, dx); if (mine) this.play('mew0', { at: t + 0.09, gain: 0.8 }); break;
      case 'expire': this.from(e.kind === 'mouse' ? 'pop' : 'poof', false, dx, { gain: 0.8 }, true); break;
      case 'die': {
        if (e.cause === 'fall') { this.from('fall' + sl, mine, dx); if (mine) this.play('whistleDown'); this.from('poof', mine, dx, { at: t + 0.25, gain: 0.7 }); }
        else { this.from(e.cause === 'saw' || e.cause === 'spikes' ? 'zing' : 'bonk', mine, dx); this.from('yelp' + sl, mine, dx, { at: t + 0.02 }); this.from('poof', mine, dx, { at: t + 0.16 }); }
        if (mine) this.mix.dip(-5, 0.4); break;
      }
      case 'respawn': this.from('respawn', mine, dx, { gain: mine ? 1 : 0.6 }); if (mine) this.play('mew0', { at: t + 0.16 }); break;
      case 'place': if (mine && !this.placeT) this.placeT = 0.2; break;
      case 'finish':
        if (mine) {
          this.finished = true; this.song?.pause(t); this.playJingle(e.place === 1 ? 'win1' : e.place < 4 ? 'win2' : 'lose');
          if (e.place === 4) { this.play('sad0', { at: t + 1.5 }); this.play('aww', { at: t + 0.35 }); } else { this.play('cheer', { gain: e.place === 1 ? 1.25 : 0.8 }); this.play('proud0', { at: t + (e.place === 1 ? 2.1 : 1.2) }); if (e.place === 1) this.play('clapping', { at: t + 1.6 }); }
        } else if (!this.finished && t - (this.last.get('clapping') ?? -9) > 4) this.from('clapping', false, dx, { gain: 0.9 });
        break;
      case 'raceOver': if (!this.finished) this.play('clapping'); break;
    }
  }
  // ── continuous sounds ──
  private loop(name: string, gain: number, rate = 1, pan = 0): void {
    const l = (this.loops[name] ??= { v: null, pan: null, quiet: 0 }), t = this.ctx.currentTime;
    if (gain < 0.004) { if (l.v) { l.v.g.gain.setTargetAtTime(0, t, 0.05); if (++l.quiet > 40) { this.sv.cut(l.v, t, 0.03); l.v = null; } } return; }
    l.quiet = 0; if (l.v && l.v.end <= t) l.v = null;
    if (!l.v) { const s = this.bank.get('l:' + name); if (!s) return; l.v = this.sv.play(s, { at: t, rate, gain: 0, to: this.mix.sfx, pan: pan || 1e-4, pr: 5, tag: '' }); if (!l.v) return; }
    l.v.g.gain.setTargetAtTime(gain * db(LOOPS[name].g), t, 0.045); l.v.src.playbackRate.setTargetAtTime(rate, t, 0.05); l.v.pan?.pan.setTargetAtTime(pan, t, 0.06);
  }
  quietLoops(): void { for (const k in this.loops) this.loop(k, 0); this.active = 0; }
  /** Stops the loops when the game stops calling update (pause, loading). */
  watchdog(sinceMs: number): void { if (this.active && sinceMs > 180) this.quietLoops(); }

  update(w: World | null, dt: number): void {
    this.active = 1; this.frame++; if (!w || this.ducked) { this.quietLoops(); return; }
    if (w !== this.lastWorld) { this.lastWorld = w; this.crush.clear(); this.swing.clear(); this.place = w.racers[0].place; }
    const p = w.racers[0], th = w.level.theme, v = Math.abs(p.vx); this.setTheme(th);
    if (p.mode === 'run' && p.grounded && v > 1.5) { this.stepPh += v * dt / (1.35 + 0.035 * v); if (this.stepPh >= 1) { this.stepPh %= 1; this.play(STEP[th], { gain: 0.7 + 0.35 * clamp01(v / 16), semis: (v - 11) * 0.35 + (p.shrink > 0 ? 5 : 0) }); } }
    this.loop('slide', p.mode === 'slide' && p.grounded ? clamp01(v / 13) : 0, 0.75 + v / 34);
    const rush = Math.max(p.boost > 0 ? 0.75 : 0, p.star > 0 ? 0.5 : 0, clamp01((v - 12.5) / 8), p.vy < -14 ? clamp01((-p.vy - 14) / 14) * 0.7 : 0); this.loop('wind', p.mode === 'dead' ? 0 : rush, 0.8 + v / 45);
    // a place counts once it has held for a moment
    if (this.placeT && (this.placeT -= dt) <= 0) { this.placeT = 0; if (p.place !== this.place) { if (this.place && w.raceTime > 2 && p.finishTime === null) this.play(p.place < this.place ? 'placeUp' : 'placeDown', { semis: p.place === 1 ? 3 : 0 }); this.place = p.place; } }
    // nearest rolling yarn and the mouse that hunts the player
    let yd = 99, md = 99, yp = 0, mp = 0;
    for (const q of w.projectiles) { const dx = q.x - p.x, a = Math.abs(dx) + (q.kind === 'mouse' && q.target !== 0 ? 5 : 0); if (q.kind === 'yarn') { if (a < yd) { yd = a; yp = dx; } } else if (a < md) { md = a; mp = dx; } }
    this.loop('yarn', yd < 24 ? (1 - yd / 24) ** 1.5 : 0, 1, Math.max(-0.8, Math.min(0.8, yp / 12)));
    this.loop('mouse', md < 26 ? (1 - md / 26) ** 1.3 : 0, 0.92 + 0.4 * (1 - Math.min(1, md / 26)), Math.max(-0.8, Math.min(0.8, mp / 12)));
    if (this.frame % 3 === 0) {                                      // hazards, 20 times a second
      let sd = 99, sp = 0;
      for (const h of w.level.hazards) {
        if (h.kind === 'spikes' || Math.abs(h.x - p.x) > 20) continue; const q = hazardPose(h, w.time), dx = q.x - p.x, a = Math.hypot(dx, (q.y - p.y) * 0.8);
        if (h.kind === 'saw') { if (a < sd) { sd = a; sp = dx; } }
        else if (h.kind === 'crusher') { const was = this.crush.get(h); this.crush.set(h, q.active); if (was && !q.active) this.from('slam', false, dx, { gain: 1.5 }); }
        else { const s = Math.sign(q.angle), was = this.swing.get(h); this.swing.set(h, s); if (was !== undefined && was !== s && a < 14) this.play('ui_swoosh', { gain: 0.9 * (1 - a / 14), semis: -9, pan: Math.max(-0.8, Math.min(0.8, dx / 12)), pr: -2 }); }
      }
      this.loop('saw', sd < 11 ? (1 - sd / 11) ** 1.6 : 0, 1 + 0.03 * Math.max(-1, Math.min(1, sp / 6)), Math.max(-0.8, Math.min(0.8, sp / 8)));
    }
    this.loop('amb_' + th, 1);
    if ((this.ambT -= dt) < 0) { const a = AMB[th], n = a[Math.random() < 0.72 ? 0 : a.length - 1]; this.play(n, { gain: 0.5 + Math.random() * 0.5, pan: Math.random() * 1.6 - 0.8 }); this.ambT = { meadow: 0.7, harbor: 3.2, neon: 2.4 }[th] * (0.5 + Math.random() * 1.6); }
  }
}
