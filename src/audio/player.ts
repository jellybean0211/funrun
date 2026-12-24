import type { Bank, Sample } from './bank';
import { zone } from './bank';
import type { Mixer, Strip, Voices } from './mixer';
import { HOT, SONGS } from './songs';
import { Compiled, VEL, compile, warper } from './theory';

const cache = new Map<string, Compiled>();
export const compiled = (id: string): Compiled => { let c = cache.get(id); if (!c) cache.set(id, (c = compile(SONGS[id]))); return c; };
/** Samples a song needs; `up` adds the notes for the transposed final stretch. */
export function songKeys(id: string, up = 0): string[] {
  const s = new Set<string>(); for (const n of compiled(id).needs) { const [i, m] = n.split('@'); s.add(zone(i, Number(m) + up)); }
  if (up) for (const k of Object.keys(HOT[id] ?? {})) s.add('d:' + k); if (up) s.add('d:C'); return [...s];
}

/** What the first `n` bars need: enough to start while the rest is still being rendered. */
export function firstKeys(id: string, n = 4): string[] { const s = new Set<string>(); for (const b of compiled(id).bars.slice(0, n)) for (const e of b) s.add(zone(e.inst, e.m)); return [...s]; }

/** Plays one song with look-ahead: call pump() often; notes go out up to `horizon` seconds early. */
export class Player {
  private strips: Strip[]; readonly bus: GainNode; private c: Compiled; private bar = 0; private ev = 0; private t0 = 0; private beat = 0.5; private tr = 0; private hot = false; private hist: { bar: number; t: number; beat: number }[] = [];
  state: 'idle' | 'play' | 'paused' | 'done' = 'idle'; private from = 0; private resumeAt: [number, number] = [0, 0]; private seed = 1; endsAt = Infinity;
  /** Final stretch, 0..1; takes effect at the next bar line. */
  heat = 0;
  constructor(readonly id: string, private mix: Mixer, private bank: Bank, private voices: Voices, private heated = true, outs?: AudioNode[]) {
    this.c = compiled(id); const s = this.c.song; this.bus = mix.ctx.createGain(); this.bus.connect(mix.music); this.strips = this.c.trackNames.map((n, i) => mix.strip(s.tracks[n], outs?.[i] ?? this.bus));
  }
  start(at: number, bar = 0): void { this.state = 'play'; this.bar = bar; this.ev = 0; this.from = 0; this.t0 = at; this.latch(); this.mix.setEcho((this.c.song.echo ?? 0.5) * this.beat); }
  private latch(): void {
    const k = this.heated ? this.heat : 0, was = this.hot; this.hot = k > 0.02; this.beat = 60 / (this.c.song.bpm * (this.hot ? 1.07 + 0.04 * k : 1)); this.tr = !this.hot ? 0 : k > 0.6 ? 2 : 1;
    this.hist.push({ bar: this.bar, t: this.t0, beat: this.beat }); if (this.hist.length > 6) this.hist.shift();
    if (this.hot && !was) { this.drum('C', this.t0, 1); this.drum('s', this.t0, 0.9); }
    if (!this.hot) return; const w = warper(this.c.song), now = this.mix.ctx.currentTime;
    for (const [k, p] of Object.entries(HOT[this.id] ?? {})) for (let i = 0; i < 16; i++) { const v = VEL[p[i]], b = w(i), t = this.t0 + b * this.beat; if (v && b >= this.from && t >= now) this.drum(k, t, v * v * 0.55); }
  }
  private strip(i: number): Strip { return this.strips[i]; }
  private drum(k: string, t: number, v: number): void { const s = this.bank.get('d:' + k), i = this.c.trackNames.indexOf('drums'); if (s && i >= 0) this.voices.play(s, { at: t, rate: 1, gain: v * 0.8, to: this.strip(i).input, owner: this, pr: 1 }); }
  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private near(inst: string, m: number): Sample | null { const k = zone(inst, m); const s = this.bank.get(k); if (s || k[0] === 'd') return s; for (const d of [3, -3, 6, -6]) { const q = this.bank.get(zone(inst, m + d)); if (q) return q; } return null; }
  pump(horizon: number): void {
    if (this.state !== 'play') return; const now = this.mix.ctx.currentTime;
    if (this.t0 + this.c.bars[this.bar].length && this.next() < now - 0.02) this.t0 += now + 0.03 - this.next();       // the page was blocked: shift instead of rushing
    for (let guard = 0; guard < 4000; guard++) {
      const evs = this.c.bars[this.bar];
      if (this.ev >= evs.length) {
        const end = this.t0 + 4 * this.beat; if (end > horizon) return; this.t0 = end; this.ev = 0; this.from = 0; this.bar++; if (this.bar >= this.c.bars.length) { if (this.c.loopBar < 0) { this.state = 'done'; this.endsAt = end + 0.4; return; } this.bar = this.c.loopBar; }
        this.latch(); continue;
      }
      const e = evs[this.ev], t = this.t0 + e.b * this.beat; if (t > horizon) return; this.ev++; if (e.b < this.from - 1e-6) continue;
      const drum = this.c.song.tracks[this.c.trackNames[e.tr]].inst === 'drums', m = e.m + (drum ? 0 : this.tr), s = this.near(e.inst, m); if (!s) continue; const st = this.strip(e.tr);
      const hum = drum ? this.rnd() * 0.003 : this.rnd() * 0.006, at = Math.max(now, t + hum), rate = drum ? 1 + (this.rnd() - 0.5) * 0.02 : 2 ** ((m - s.root) / 12);
      this.voices.play(s, { at, rate, gain: e.v * e.v * (0.94 + this.rnd() * 0.12), to: st.input, dur: drum ? (e.inst === 'H' ? this.beat * 0.45 : undefined) : e.d * this.beat, rel: drum ? 0.03 : s.rel, owner: this, pr: drum || e.inst === 'slap' || e.inst === 'upright' || e.inst === 'synbass' ? 2 : 1 });
      if (e.inst === 'k' || e.inst === 'K') for (const q of this.strips) if (q.duck) { q.duck.gain.setTargetAtTime(1 - q.depth, at, 0.006); q.duck.gain.setTargetAtTime(1, at + 0.07, 0.075); }
    }
  }
  private next(): number { const evs = this.c.bars[this.bar], e = evs[this.ev]; return this.t0 + (e ? e.b : 4) * this.beat; }
  /** Musical position at time t: [bar, beat]. */
  position(t: number): [number, number] { let h = this.hist[0]; for (const q of this.hist) if (q.t <= t) h = q; return [h.bar, Math.min(3, Math.max(0, Math.floor((t - h.t) / h.beat)))]; }
  pause(at: number): void { if (this.state !== 'play') return; this.resumeAt = this.position(at); this.state = 'paused'; this.fade(0, at, 0.03); this.voices.cutOwner(this, at, 0.04); }
  resume(at: number): void {
    if (this.state !== 'paused') return; const [bar, b] = this.resumeAt; this.state = 'play'; this.bar = bar; this.ev = 0; this.from = b; const evs = this.c.bars[bar]; while (this.ev < evs.length && evs[this.ev].b < b - 1e-6) this.ev++; this.hist.length = 0; this.t0 = at - b * this.beat; this.latch(); this.fade(1, at, 0.01); this.drum('C', at, 0.55);
    this.mix.setEcho((this.c.song.echo ?? 0.5) * this.beat);
  }
  fade(v: number, at: number, tau: number): void { this.bus.gain.cancelScheduledValues(at); this.bus.gain.setTargetAtTime(v, at, tau); }
  stop(at: number, tau: number): void { this.state = 'done'; this.fade(0, at, tau); this.voices.cutOwner(this, at + tau * 4, 0.02); this.endsAt = at + tau * 6 + 0.3; }
  free(): void { this.voices.cutOwner(this, 0, 0.01); this.strips.forEach(s => s.free()); this.bus.disconnect(); }
}
