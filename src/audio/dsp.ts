/** Small DSP toolkit. Everything the game plays is computed here, sample by sample, into buffers. */
export type Rng = () => number;                                  // 0..1
export type Tick = (t: number, i: number) => number;
export const TAU = Math.PI * 2;

export function rng(seed: number): Rng {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hash(str: string): number { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }
export const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12);
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** What a sampled sound is made of. `make` returns the per-sample function of one channel. */
export interface Tone {
  d: number;                      // seconds
  ch?: 1 | 2;
  hold?: [number, number];        // sustaining sounds: [attack s, loop s]; `fit` makes every partial periodic in the loop
  lv?: number;                    // level after normalisation
  rms?: boolean;                  // normalise by RMS of the steady part instead of by peak
  fade?: number;                  // fade-out at the end, s
  make(c: Ctx): Tick;
}
export interface Ctx { sr: number; f: number; r: Rng; ch: number; fit: (hz: number) => number; nz: Tick }

/** Band-limited (polyBLEP) saw / pulse. `f` may change every sample. */
export class Osc {
  p: number;
  constructor(private sr: number, phase = 0) { this.p = phase; }
  private blep(t: number, dt: number) { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; }
  saw(f: number) { const dt = f / this.sr; const p = this.p; this.p = p + dt; if (this.p >= 1) this.p -= 1; return 2 * p - 1 - this.blep(p, dt); }
  pulse(f: number, w = 0.5) {
    const dt = f / this.sr, p = this.p; this.p = p + dt; if (this.p >= 1) this.p -= 1;
    let q = p + 1 - w; if (q >= 1) q -= 1;
    return (p < w ? 1 : -1) + this.blep(p, dt) - this.blep(q, dt) - (2 * w - 1);
  }
  sin(f: number, pm = 0) { const p = this.p; this.p = p + f / this.sr; if (this.p >= 1) this.p -= 1; return Math.sin(TAU * p + pm); }
}

/** State-variable filter (trapezoidal), stable under fast modulation. */
export class Svf {
  lp = 0; bp = 0; hp = 0; private a = 0; private b = 0; private g = 0; private k = 1; private d = 1;
  constructor(private sr: number, fc = 1000, q = 0.707) { this.set(fc, q); }
  set(fc: number, q: number) { this.g = Math.tan(Math.PI * clamp(fc, 8, this.sr * 0.46) / this.sr); this.k = 1 / q; this.d = 1 / (1 + this.g * (this.g + this.k)); return this; }
  run(x: number) {
    const hp = (x - (this.g + this.k) * this.a - this.b) * this.d, v1 = this.g * hp, bp = v1 + this.a;
    this.a = v1 + bp; const v2 = this.g * bp, lp = v2 + this.b; this.b = v2 + lp;
    this.hp = hp; this.bp = bp * this.k; this.lp = lp; return lp;
  }
  low(x: number) { this.run(x); return this.lp; }
  band(x: number) { this.run(x); return this.bp; }     // unity gain at the centre
  high(x: number) { this.run(x); return this.hp; }
  peak(x: number, g: number) { this.run(x); return x + this.bp * g; }
}

/** One-pole low-pass, for smoothing. */
export class Pole { y = 0; private a: number; constructor(sr: number, fc: number) { this.a = 1 - Math.exp(-TAU * fc / sr); } run(x: number) { return (this.y += this.a * (x - this.y)); } }

/** Karplus–Strong string with a tunable damping, pick position and exact pitch (all-pass fraction). */
export function string(sr: number, f: number, r: Rng, o: { decay: number; bright: number; pick?: number; tone?: number }): Tick {
  const s = clamp(1 - o.bright, 0.02, 0.5);                       // loop low-pass y = (1-s)x + s x'
  const per = sr / f, n0 = per - s; let n = Math.floor(n0 - 0.2); const frac = n0 - n, ap = (1 - frac) / (1 + frac);
  if (n < 2) n = 2;
  const g = 10 ** (-3 / (o.decay * f));                            // -60 dB after `decay` s
  const buf = new Float32Array(n), lp = new Svf(sr, o.tone ?? 6000, 0.6), ex = new Float32Array(n);
  let m = 0; for (let i = 0; i < n * 2; i++) { const v = lp.low(r() * 2 - 1); if (i >= n) { ex[i - n] = v; m += v; } }
  m /= n; const pk = Math.max(1, Math.round(n * (o.pick ?? 0.18)));
  for (let i = 0; i < n; i++) buf[i] = ex[i] - m - (ex[(i - pk + n) % n] - m) * 0.9;
  let w = 0, x1 = 0, a1 = 0, y1 = 0;
  return () => {
    const x = buf[w], v = g * ((1 - s) * x + s * x1); x1 = x;
    const y = ap * v + a1 - ap * y1; a1 = v; y1 = y;
    buf[w] = y; if (++w >= n) w = 0;
    return x;
  };
}

/** Piecewise curve through [t, v] points, smooth (cosine) between them. */
export function curve(pts: number[][], k = 1): (t: number) => number {
  let j = 0;
  return t => {
    if (t <= pts[0][0]) { j = 0; return pts[0][k]; }
    if (j >= pts.length - 1 || pts[j][0] > t) j = 0;
    while (j < pts.length - 1 && pts[j + 1][0] < t) j++;
    if (j >= pts.length - 1) return pts[pts.length - 1][k];
    const a = pts[j], b = pts[j + 1], u = (t - a[0]) / (b[0] - a[0]);
    return a[k] + (b[k] - a[k]) * (0.5 - 0.5 * Math.cos(Math.PI * u));
  };
}
/** Percussive envelope: linear attack a, exponential decay with time constant d. */
export const perc = (t: number, a: number, d: number) => (t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / d));
/** Decaying sines [ratio, gain, decay s] as two-pole recurrences: a few multiplications each instead of sin and exp. */
export function modes(sr: number, f: number, ms: [number, number, number][]): () => number {
  const u = ms.filter(m => m[0] * f < sr * 0.43), n = u.length, a = new Float64Array(n), b = new Float64Array(n), y1 = new Float64Array(n), y2 = new Float64Array(n);
  let left = 0; u.forEach(([q, g, d], i) => { const w = TAU * f * q / sr, r = Math.exp(-1 / (d * sr)); a[i] = 2 * r * Math.cos(w); b[i] = -r * r; y1[i] = 0; y2[i] = -g * Math.sin(w) / r; left = Math.max(left, Math.round(d * 9 * sr)); });
  return () => { if (left-- <= 0) return 0; let s = 0; for (let i = 0; i < n; i++) { const y = a[i] * y1[i] + b[i] * y2[i]; y2[i] = y1[i]; y1[i] = y; s += y; } return s; };
}
/** Attack, hold, release window over the duration. */
export const win = (t: number, a: number, d: number, rel: number) => (t < 0 || t > d ? 0 : Math.min(1, t / a, (d - t) / rel));

/** Sum of delayed layers: [gain, start s, tick factory]. */
export function layers(c: Ctx, ...ls: [number, number, (c: Ctx) => Tick][]): Tick {
  const ts = ls.map(l => l[2](c)), n = ts.length, g = ls.map(l => l[0]), o = ls.map(l => l[1]), oi = o.map(x => Math.round(x * c.sr));
  return (t, i) => { let y = 0; for (let k = 0; k < n; k++) if (i >= oi[k]) y += g[k] * ts[k](t - o[k], i - oi[k]); return y; };
}
export const noise = (c: Ctx): Tick => () => c.r() * 2 - 1;

// ───────────── Rendering ─────────────
export interface Pcm { ch: Float32Array[]; sr: number; loop: [number, number] | null }

/** A resumable render: call run(deadline) until it returns the result. */
export class Job {
  private out: Float32Array[] = []; private c = 0; private i = 0; private n: number; private tick: Tick | null = null;
  private L = 0; private A = 0; private table: Float32Array | null = null;
  constructor(readonly tone: Tone, readonly f: number, readonly sr: number, readonly seed: number) {
    if (tone.hold) {
      const L0 = Math.max(tone.hold[1], f ? 2 / f : 0); this.L = Math.round(L0 * sr); this.A = Math.round(tone.hold[0] * sr); this.n = this.A + this.L;
    } else this.n = Math.round(tone.d * sr);
  }
  run(more: () => boolean): Pcm | null {
    const { tone, sr } = this, chs = tone.ch ?? 1;
    while (this.c < chs) {
      if (!this.tick) {
        const r = rng(this.seed + this.c * 977), q = this.L ? sr / this.L : 0, L = this.L;
        if (L) { this.table = new Float32Array(L); for (let k = 0; k < L; k++) this.table[k] = r() * 2 - 1; }
        const table = this.table;
        this.tick = tone.make({ sr, f: L ? Math.max(1, Math.round(this.f / q)) * q : this.f, r, ch: this.c, fit: L ? hz => Math.round(hz / q) * q : hz => hz, nz: table ? (_t, i) => table[i % L] : () => r() * 2 - 1 });
        this.out[this.c] = new Float32Array(this.n); this.i = 0;
      }
      const o = this.out[this.c], tk = this.tick, n = this.n;
      while (this.i < n) {
        const e = Math.min(n, this.i + 256); for (let k = this.i; k < e; k++) o[k] = tk(k / sr, k); this.i = e;
        if (e < n && !more()) return null;
      }
      this.tick = null; this.c++;
      if (this.c < chs && !more()) return null;
    }
    return this.finish();
  }
  private finish(): Pcm {
    const { tone, sr, out } = this; const n = this.n; const loop: [number, number] | null = this.L ? [this.A / sr, n / sr] : null;
    let ref = 0, cnt = 0;
    for (const o of out) {
      if (loop) { let m = 0; const a = Math.round(loop[0] * sr); for (let k = a; k < n; k++) m += o[k]; m /= n - a; for (let k = 0; k < n; k++) o[k] -= m; }
      else {                                                       // gentle DC blocker, and silence at both ends
        let x1 = 0, y = 0; const a = Math.exp(-TAU * 14 / sr); for (let k = 0; k < n; k++) { const x = o[k]; y = x - x1 + a * y; x1 = x; o[k] = y; }
        const fo = Math.min(n, Math.round((tone.fade ?? 0.02) * sr)); for (let k = 0; k < fo; k++) o[n - 1 - k] *= k / fo;
      }
      const fi = Math.min(24, n); for (let k = 0; k < fi; k++) o[k] *= k / fi;
      if (tone.rms) { const a = loop ? Math.round(loop[0] * sr) : 0; for (let k = a; k < n; k++) { ref += o[k] * o[k]; cnt++; } }
      else for (let k = 0; k < n; k++) { const v = Math.abs(o[k]); if (v > ref) ref = v; }
    }
    const g = (tone.lv ?? 1) * (tone.rms ? 0.2 / Math.sqrt(ref / Math.max(1, cnt) + 1e-12) : 1 / (ref + 1e-9));
    for (const o of out) for (let k = 0; k < n; k++) o[k] *= g;
    return { ch: out, sr, loop };
  }
}
export const renderNow = (tone: Tone, f: number, sr: number, seed: number): Pcm => new Job(tone, f, sr, seed).run(() => true)!;
