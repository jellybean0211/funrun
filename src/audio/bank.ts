import { Job, Svf, Tone, hash, midiHz } from './dsp';
import { DRUMS, INSTRUMENTS } from './instruments';
import { LOOPS, SFX } from './sfx';

export interface Sample { buf: AudioBuffer; loop: [number, number] | null; root: number; rel: number }
interface Entry { key: string; s: Sample | null; job: Job | null; pr: number }

/** Room: a few early reflections, then a diffuse tail that darkens as it decays. */
const ROOM: Tone = { d: 1.7, ch: 2, fade: 0.4, make: c => {
  const l = new Svf(c.sr, 6500, 0.6), h = new Svf(c.sr, 220, 0.7), taps = Array.from({ length: 9 }, (_, k) => [Math.round((0.006 + 0.0075 * k + c.r() * 0.006) * c.sr), (c.r() < 0.5 ? -1 : 1) * 0.85 ** k * 5]);
  return (t, i) => { if ((i & 63) === 0) l.set(1500 + 6000 * Math.exp(-t / 0.35), 0.6); let y = (c.r() * 2 - 1) * Math.min(1, t / 0.03) * Math.exp(-t / 0.27); for (const [at, g] of taps) if (i === at) y += g; return h.high(l.low(y)); };
} };

export const zone = (inst: string, m: number) => (DRUMS[inst] && !INSTRUMENTS[inst] ? 'd:' + inst : `i:${inst}@${Math.round(m / 3) * 3}`);

/** Renders sounds into AudioBuffers in small slices, most urgent first. */
export class Bank {
  private map = new Map<string, Entry>(); private queue: Entry[] = []; readonly sr: number; bytes = 0; ms = 0; worst = 0;
  constructor(sampleRate: number) { this.sr = Math.min(48000, sampleRate); }
  get(key: string): Sample | null { return this.map.get(key)?.s ?? null; }
  has(key: string): boolean { return !!this.map.get(key)?.s; }
  get idle(): boolean { return this.queue.length === 0; }
  request(keys: Iterable<string>, pr: number): void {
    let sort = false;
    for (const key of keys) {
      let e = this.map.get(key); if (!e) { e = { key, s: null, job: null, pr }; this.map.set(key, e); this.queue.push(e); sort = true; } else if (!e.s && pr < e.pr) { e.pr = pr; sort = true; }
    }
    if (sort) this.queue.sort((a, b) => a.pr - b.pr);
  }
  drop(pred: (key: string) => boolean): void {
    for (const [k, e] of this.map) if (pred(k)) { if (e.s) this.bytes -= e.s.buf.length * e.s.buf.numberOfChannels * 4; else this.queue.splice(this.queue.indexOf(e), 1); this.map.delete(k); }
  }
  /** Works for about `ms`; returns false when nothing is left to do. */
  pump(ms: number): boolean {
    const t0 = performance.now(), end = t0 + ms, more = () => performance.now() < end;
    while (this.queue.length && more()) { const e = this.queue[0]; if (this.work(e, more)) this.queue.splice(this.queue.indexOf(e), 1); }
    const dt = performance.now() - t0; this.ms += dt; if (dt > this.worst) this.worst = dt;
    return this.queue.length > 0;
  }
  now(key: string): Sample { this.request([key], 0); const e = this.map.get(key)!; if (!e.s) { this.work(e, () => true); this.queue.splice(this.queue.indexOf(e), 1); } return e.s!; }

  private tone(key: string): [Tone, number] {
    const k = key.slice(2);
    if (key === 'ir') return [ROOM, 0];
    if (key[0] === 'i') { const [n, m] = k.split('@'); return [INSTRUMENTS[n], Number(m)]; }
    if (key[0] === 'd') return [DRUMS[k], 0];
    if (key[0] === 'l') return [LOOPS[k].t, 0];
    const [n, v] = k.split('#'); return [SFX[n].v[Number(v)], 0];
  }
  private work(e: Entry, more: () => boolean): boolean {
    const [tone, m] = this.tone(e.key); e.job ??= new Job(tone, m ? midiHz(m) : 0, this.sr, hash(e.key));
    const p = e.job.run(more); if (!p) return false;
    const buf = new AudioBuffer({ length: p.ch[0].length, numberOfChannels: p.ch.length, sampleRate: p.sr });
    p.ch.forEach((c, i) => buf.copyToChannel(c as Float32Array<ArrayBuffer>, i));
    e.s = { buf, loop: p.loop, root: m, rel: INSTRUMENTS[e.key.slice(2).split('@')[0]]?.rel ?? 0.05 }; e.job = null; this.bytes += buf.length * buf.numberOfChannels * 4;
    return true;
  }
}
