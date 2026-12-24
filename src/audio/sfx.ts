import { Ctx, Osc, Svf, TAU, Tick, Tone, clamp, curve, hash, layers, modes, perc, win } from './dsp';
import { MEOWS, cat } from './voices';
import { ROULETTE_TIME } from '../core/constants';

export interface Sfx {
  v: Tone[];                      // variations, never the same twice in a row
  g: number;                      // level, dB
  jit?: number;                   // random pitch, semitones ±
  gap?: number;                   // shortest time between two starts, s
  max?: number;                   // voices of this sound at once
  pr?: number;                    // priority 0..3
  rev?: number;                   // reverb send
}
const S = Math.sin;
type Fn = (t: number) => number;
// ── building blocks ──
/** Sine with a moving pitch. */
const glide = (f: Fn, e: Fn, h2 = 0) => (c: Ctx): Tick => { let p = c.r(); return t => { p += f(t) / c.sr; return (S(TAU * p) + h2 * S(TAU * 2 * p)) * e(t); }; };
/** Band-passed noise with a moving centre. */
const air = (f: Fn, q: number, e: Fn) => (c: Ctx): Tick => { const b = new Svf(c.sr, 1000, q), h = new Svf(c.sr, 120, 0.7); return (t, i) => { if ((i & 15) === 0) b.set(f(t), q); return h.high(b.band(c.r() * 2 - 1)) * e(t) * Math.sqrt(q) * 1.4; }; };
const lown = (fc: number, e: Fn) => (c: Ctx): Tick => { const b = new Svf(c.sr, fc, 0.7); return t => b.low(c.r() * 2 - 1) * e(t); };
/** Struck modes. */
const ring = (f: number, m: [number, number, number][], a = 0.001) => (c: Ctx): Tick => { const y = modes(c.sr, f, m); return t => y() * Math.min(1, t / a); };
const GLASS: [number, number, number][] = [[1, 1, 0.22], [2.76, 0.35, 0.1], [5.4, 0.15, 0.05], [1.004, 0.5, 0.35]];
const WOOD: [number, number, number][] = [[1, 1, 0.05], [2.7, 0.45, 0.018], [5.1, 0.2, 0.008]];
const MAL: [number, number, number][] = [[1, 1, 0.16], [3.95, 0.3, 0.05], [9.3, 0.1, 0.02]];
const N = (m: number) => 440 * 2 ** ((m - 69) / 12);
const lin = (a: number, b: number, d: number): Fn => t => a * (b / a) ** clamp(t / d, 0, 1);
const make = (d: number, ls: [number, number, (c: Ctx) => Tick][], o: Partial<Tone> = {}): Tone => ({ d, fade: Math.min(0.06, d * 0.25), ...o, make: c => layers(c, ...ls) });
const saws = (fs: Fn, voices: number[], cut: Fn, q: number, e: Fn) => (c: Ctx): Tick => { const os = voices.map(() => new Osc(c.sr, c.r())), k = voices.map(v => 2 ** ((v + (c.ch ? 4 : 0)) / 1200)), lp = new Svf(c.sr, 800, q); return (t, i) => { let y = 0; const f = fs(t); for (let j = 0; j < os.length; j++) y += os[j].saw(f * k[j]); if ((i & 15) === 0) lp.set(cut(t), q); return Math.tanh(lp.low(y / os.length) * 1.6) * e(t); }; };
const chime = (notes: number[], step: number, g = 0.5, m = GLASS): [number, number, (c: Ctx) => Tick][] => notes.map((n, i) => [g, i * step, ring(N(n), m)]);

/** A crowd: many voices as one buzzing source through vowels, plus claps and air. */
function crowd(d: number, f0: number[][], vow: number[][], env: Fn, claps: number, whistles: number): Tone['make'] {
  return c => {
    const n = 14, ph = Array.from({ length: n }, () => c.r()), inc = new Float64Array(n), mul = ph.map(() => (c.r() < 0.45 ? 0.55 : 1.05) * 2 ** ((c.r() - 0.5) * 0.7)), late = ph.map(() => c.r() * 0.22), wob = ph.map(() => [3 + c.r() * 4, c.r() * 6]);
    const f = curve(f0), F1 = curve(vow, 1), F2 = curve(vow, 2), b1 = new Svf(c.sr, 700, 3), b2 = new Svf(c.sr, 1700, 4), b3 = new Svf(c.sr, 3000, 3), nb = new Svf(c.sr, 1500, 0.8), hp = new Svf(c.sr, 220, 0.7), cb = new Svf(c.sr, 1500, 1.2);
    let e = 0; const wh = Array.from({ length: whistles }, () => ({ t: 0.25 + c.r() * d * 0.5, f: 1700 + c.r() * 900, p: 0 }));
    return (t, i) => {
      let y = 0; if ((i & 63) === 0) { b1.set(F1(t), 3); b2.set(F2(t), 4); for (let k = 0; k < n; k++) inc[k] = f(t - late[k]) * mul[k] * (1 + 0.012 * S(wob[k][0] * t + wob[k][1])) / c.sr; }
      for (let k = 0; k < n; k++) { let p = ph[k] + inc[k]; if (p >= 1) p -= 1; ph[k] = p; y += 2 * p - 1; }
      y /= 4; y = b1.band(y) * 1.6 + b2.band(y) * 1.1 + b3.band(y) * 0.5 + nb.band(c.r() * 2 - 1) * 0.55;
      if (c.r() < claps / c.sr) e = 0.5 + c.r() * 0.9; e *= 1 - 190 / c.sr; y += cb.band(c.r() * 2 - 1) * e * 1.5;
      for (const w of wh) { const u = t - w.t; if (u > 0 && u < 0.45) { w.p += w.f * (u < 0.2 ? 1 + u * 1.6 : 1.45 - (u - 0.2) * 1.5) / c.sr; y += S(TAU * w.p) * 0.13 * win(u, 0.02, 0.45, 0.08); } }
      return hp.high(y) * env(t);
    };
  };
}

const TICKS = 13;
/** Seconds from the start of the spin at which the k-th tick falls: fast, then slowing to the reveal. */
export const rouletteTick = (k: number) => ROULETTE_TIME * (k / TICKS) ** 1.45;

const all = (k: string, slot: number) => MEOWS[k].map(m => cat(m, slot));
const voices: Record<string, Sfx> = {};
for (let s = 0; s < 4; s++) {
  const V = (k: string, o: Omit<Sfx, 'v'>) => { voices[k + s] = { v: all(k, s), ...o }; };
  V('mrrp', { g: -15, jit: 0.8, gap: 0.12, max: 1, rev: 0.05 }); V('yelp', { g: -10.5, jit: 0.7, gap: 0.25, max: 1, pr: 3, rev: 0.12 }); V('fright', { g: -9, jit: 0.6, gap: 0.3, max: 1, pr: 3, rev: 0.12 });
  V('fall', { g: -12.5, jit: 0.6, gap: 0.4, max: 1, pr: 3, rev: 0.2 }); V('mew', { g: -15, jit: 0.8, gap: 0.3, max: 1, pr: 2, rev: 0.12 }); V('hey', { g: -14, jit: 0.8, gap: 0.3, max: 1, pr: 1, rev: 0.08 });
  V('proud', { g: -12, jit: 0.4, gap: 1, max: 1, pr: 3, rev: 0.2 }); V('sad', { g: -12.5, jit: 0.4, gap: 1, max: 1, pr: 3, rev: 0.2 });
}

const paw = (f: number, br: number, d = 0.05) => make(0.11, [[0.8, 0, glide(lin(f * 1.7, f, 0.02), t => perc(t, 0.001, 0.018))], [br, 0, air(() => 900 + f * 3, 0.8, t => perc(t, 0.001, d * 0.25))], [0.6, d, glide(lin(f * 1.9, f * 1.15, 0.02), t => perc(t, 0.001, 0.016))], [br * 0.8, d, air(() => 1100 + f * 3, 0.8, t => perc(t, 0.001, d * 0.22))]]);
const bird = (seed: number): Tone => {
  let q = seed; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, n = 2 + Math.floor(r() * 4), base = 2600 + r() * 1800, ls: [number, number, (c: Ctx) => Tick][] = []; let at = 0.01; const rep = r() < 0.5, a0 = r() * 0.6 - 0.3, b0 = r() * 0.7 - 0.2, l0 = 0.05 + r() * 0.08;
  for (let k = 0; k < n; k++) { const a = rep ? a0 : r() * 0.6 - 0.3, b = rep ? b0 : r() * 0.7 - 0.35, l = rep ? l0 : 0.04 + r() * 0.11; ls.push([0.7 + 0.3 * r(), at, glide(t => base * (1 + a * (t / l) + b * (t / l) * (1 - t / l) * 2) * (1 + 0.02 * S(TAU * 34 * t)), t => win(t, 0.012, l, l * 0.4), 0.06)]); at += l + 0.03 + r() * 0.06; }
  return make(at + 0.05, ls);
};
const gull = (k: number): Tone => ({ d: 1.5, fade: 0.1, make: c => { const cries = [[0, 0.42, 1], [0.5, 0.3, 0.8], [0.84, 0.26, 0.65], [1.13, 0.24, 0.5]].slice(0, 3 + k), os = new Osc(c.sr), b1 = new Svf(c.sr, 1500, 2.5), b2 = new Svf(c.sr, 2900, 3); return t => { let e = 0, f = 900; for (const [a, l, g] of cries) { const u = (t - a) / l; if (u > 0 && u < 1) { e = g * Math.min(1, u * 9, (1 - u) * 4); f = (820 + 560 * S(Math.min(1, u * 1.7) * Math.PI * 0.62) - 330 * u) * (1 - 0.04 * k); } } const y = os.saw(f * (1 + 0.012 * S(TAU * 27 * t))) + (c.r() - 0.5) * 0.25; return (b1.band(y) + b2.band(y) * 0.7) * e; }; } });
const loopNoise = (L: number, ch: 1 | 2, f: (c: Ctx) => Tick, lv = 1): Tone => ({ d: 1, hold: [0.12, L], ch, rms: true, lv, make: f });

export const SFX: Record<string, Sfx> = {
  ...voices,
  // ── race flow ──
  count: { v: [make(0.55, [[0.55, 0, ring(N(67), MAL)], [0.4, 0, ring(N(79), GLASS)], [0.5, 0, saws(() => N(67), [-6, 6], t => 700 + 3200 * Math.exp(-t / 0.07), 1.1, t => perc(t, 0.006, 0.12))], [0.6, 0, glide(lin(160, 70, 0.05), t => perc(t, 0.001, 0.05))]], { ch: 2 })], g: -6.5, pr: 3, rev: 0.15, gap: 0.2 },
  go: { v: [make(1.3, [...[72, 76, 79, 84].map((n, k): [number, number, (c: Ctx) => Tick] => [0.3, k * 0.006, saws(() => N(n), [-9, 0, 9], t => 900 + 6500 * Math.exp(-t / 0.22), 0.9, t => perc(t, 0.006, 0.32))]), ...chime([84, 88, 91, 96], 0.03, 0.22), [0.9, 0, glide(lin(190, 48, 0.06), t => perc(t, 0.001, 0.12))], [0.35, 0, air(lin(500, 6000, 0.5), 0.9, t => win(t, 0.05, 0.6, 0.5))]], { ch: 2, fade: 0.3 })], g: -6.5, pr: 3, rev: 0.2, gap: 0.5 },
  // ── movement ──
  jump: { v: [0, 1, 2].map(k => make(0.24, [[0.55, 0, air(lin(480 + k * 60, 2500 + k * 200, 0.14), 1.1, t => win(t, 0.035, 0.2, 0.13))], [0.4, 0, glide(lin(250 + k * 14, 560 + k * 20, 0.1), t => win(t, 0.006, 0.13, 0.1), 0.15)]])), g: -12, jit: 1, gap: 0.04, max: 3 },
  wallJump: { v: [0, 1].map(k => make(0.28, [[0.7, 0, glide(lin(300, 120, 0.03), t => perc(t, 0.001, 0.03))], [0.5, 0, air(() => 2600 + k * 300, 1.4, t => perc(t, 0.001, 0.02))], [0.55, 0.02, air(lin(700, 3400, 0.16), 1.1, t => win(t, 0.03, 0.22, 0.14))], [0.4, 0.02, glide(lin(330, 780, 0.11), t => win(t, 0.006, 0.15, 0.1), 0.15)]])), g: -10.5, jit: 1, gap: 0.05, max: 3, pr: 1 },
  land: { v: [0, 1, 2].map(k => make(0.17, [[0.9, 0, glide(lin(210 + k * 18, 88 + k * 6, 0.035), t => perc(t, 0.0015, 0.035))], [0.45, 0, lown(1500 + k * 250, t => perc(t, 0.001, 0.014))], [0.25, 0.018, air(() => 2400, 0.8, t => perc(t, 0.004, 0.03))]])), g: -9, jit: 1, gap: 0.05, max: 2 },
  thud: { v: [make(0.4, [[1, 0, glide(lin(150, 46, 0.06), t => perc(t, 0.001, 0.09))], [0.6, 0, lown(900, t => perc(t, 0.001, 0.03))], [0.3, 0.03, air(() => 1800, 0.7, t => perc(t, 0.01, 0.08))]])], g: -8, jit: 0.8, gap: 0.08, max: 2, pr: 1, rev: 0.1 },
  slide: { v: [0, 1].map(k => make(0.3, [[0.8, 0, air(lin(3400 - k * 500, 1100, 0.22), 1, t => win(t, 0.012, 0.28, 0.2))], [0.4, 0, glide(lin(520, 230, 0.12), t => win(t, 0.004, 0.14, 0.1))]])), g: -13, jit: 1, gap: 0.1, max: 2 },
  dive: { v: [0, 1].map(k => make(0.32, [[0.6, 0, air(lin(3800, 700, 0.24), 1.6, t => win(t, 0.02, 0.3, 0.12))], [0.45, 0, glide(lin(1250 + k * 90, 330, 0.24), t => win(t, 0.01, 0.27, 0.1), 0.1)]])), g: -14, jit: 0.8, gap: 0.1, max: 2 },
  paw: { v: [150, 172, 138, 160].map(f => paw(f, 0.5)), g: -18.5, jit: 1.2, gap: 0.05, max: 3, pr: 0 },
  pawWood: { v: [270, 310, 250, 290].map(f => paw(f, 0.35)), g: -18.5, jit: 1.2, gap: 0.05, max: 3, pr: 0 },
  pawWet: { v: [180, 210, 165, 195].map((f, k) => { const p = paw(f, 0.6); return make(0.15, [[1, 0, p.make], [0.5, 0.004, air(lin(3800, 6800 + k * 300, 0.08), 1.2, t => perc(t, 0.006, 0.025))]]); }), g: -18.5, jit: 1.2, gap: 0.05, max: 3, pr: 0 },
  pad: { v: [make(0.8, [[0.7, 0, air(lin(420, 5200, 0.42), 1.3, t => win(t, 0.05, 0.75, 0.5))], [0.55, 0, saws(lin(N(50), N(74), 0.3), [-10, 0, 10], lin(500, 4200, 0.3), 1.3, t => win(t, 0.02, 0.55, 0.35))], ...chime([81, 86, 88, 93], 0.05, 0.2), [0.7, 0, glide(lin(210, 60, 0.05), t => perc(t, 0.001, 0.07))]], { ch: 2, fade: 0.2 })], g: -10, jit: 0.5, gap: 0.2, max: 2, pr: 2, rev: 0.12 },
  spring: { v: [0, 1].map(k => make(0.75, [[0.9, 0, glide(t => (200 + k * 16) * (1 + 1.5 * (1 - Math.exp(-t / 0.18))) * (1 + 0.3 * Math.exp(-t / 0.24) * S(TAU * (15 + 16 * t) * t)), t => perc(t, 0.003, 0.2), 0.45)], [0.35, 0, glide(t => 3 * 200 * (1 + 1.5 * (1 - Math.exp(-t / 0.18))) * (1 + 0.3 * Math.exp(-t / 0.24) * S(TAU * (15 + 16 * t) * t)), t => perc(t, 0.002, 0.1))], [0.7, 0, glide(lin(260, 90, 0.03), t => perc(t, 0.001, 0.03))], [0.3, 0.02, air(lin(600, 3200, 0.3), 1.1, t => win(t, 0.06, 0.4, 0.3))]])), g: -7, jit: 0.8, gap: 0.12, max: 2, pr: 2, rev: 0.08 },
  // ── pickups and boxes ──
  fish: { v: [make(0.42, [[0.35, 0, glide(lin(620, 1500, 0.035), t => win(t, 0.003, 0.05, 0.03))], [0.6, 0.012, ring(N(83), [[1, 1, 0.045], [2, 0.3, 0.03], [3.01, 0.15, 0.02]])], [0.75, 0.062, ring(N(88), [[1, 1, 0.13], [2, 0.32, 0.07], [3.01, 0.16, 0.04], [5.4, 0.06, 0.02]])]])], g: -13, gap: 0.03, max: 3, pr: 1, rev: 0.06 },
  boxBreak: { v: [0, 1].map(k => make(0.7, [[0.8, 0, glide(lin(420 + k * 40, 130, 0.04), t => perc(t, 0.001, 0.035))], [0.7, 0, air(() => 2300 + k * 300, 0.7, t => perc(t, 0.001, 0.035))], [0.45, 0.02, air(() => 5200, 0.8, t => perc(t, 0.004, 0.09))], [0.4, 0, ring(330 + k * 25, WOOD)], ...chime([88, 95, 91, 100], 0.035, 0.24)], { ch: 2, fade: 0.2 })), g: -8.5, jit: 0.7, gap: 0.08, max: 2, pr: 2, rev: 0.12 },
  roulette: { v: [make(ROULETTE_TIME + 0.05, Array.from({ length: TICKS }, (_, k): [number, number, (c: Ctx) => Tick] => [0.6 + 0.4 * k / TICKS, rouletteTick(k), ring(N([79, 84, 81, 86, 83, 88][k % 6]), [[1, 1, 0.03], [2.7, 0.5, 0.012], [6.2, 0.2, 0.006]])]))], g: -14, pr: 2, max: 1, rev: 0.06 },
  ready: { v: [make(0.9, [[0.7, 0, ring(N(84), MAL)], [0.8, 0.075, ring(N(91), MAL)], ...chime([96, 103], 0.075, 0.3), [0.2, 0.08, air(() => 7800, 1.2, t => perc(t, 0.05, 0.14))]], { ch: 2, fade: 0.3 })], g: -10, pr: 2, max: 1, rev: 0.15 },
  // ── items ──
  use_zoomies: { v: [make(1.1, [[0.8, 0, saws(t => N(45) * (1 + 2.6 * (1 - Math.exp(-t / 0.16))) * (1 + 0.02 * S(TAU * 26 * t)), [-14, 0, 12], lin(500, 5200, 0.35), 1.6, t => win(t, 0.01, 0.9, 0.6))], [0.7, 0.03, air(lin(700, 6800, 0.4), 1.1, t => win(t, 0.08, 1, 0.75))], ...chime([84, 88, 91, 96, 100], 0.045, 0.2), [0.9, 0, glide(lin(230, 55, 0.06), t => perc(t, 0.001, 0.1))]], { ch: 2, fade: 0.3 })], g: -8, jit: 0.4, gap: 0.2, max: 2, pr: 2, rev: 0.1 },
  use_yarn: { v: [make(0.55, [[0.7, 0, air(lin(700, 2600, 0.1), 1.6, t => win(t, 0.02, 0.18, 0.12))], [0.5, 0, glide(lin(360, 760, 0.09), t => win(t, 0.005, 0.13, 0.08))], [0.7, 0.16, glide(lin(230, 110, 0.05), t => perc(t, 0.002, 0.045))], [0.4, 0.3, glide(lin(210, 105, 0.05), t => perc(t, 0.002, 0.035))], [0.25, 0.4, glide(lin(200, 105, 0.05), t => perc(t, 0.002, 0.03))]])], g: -9.5, jit: 0.7, gap: 0.1, max: 2, pr: 2, rev: 0.05 },
  use_mouse: { v: [make(0.75, [...Array.from({ length: 9 }, (_, k): [number, number, (c: Ctx) => Tick] => [0.55, k * 0.032, ring(1300 + k * 90, WOOD)]), [0.5, 0.33, glide(t => 2100 + 900 * S(Math.min(1, t / 0.1) * Math.PI) + 90 * S(TAU * 40 * t), t => win(t, 0.01, 0.12, 0.05), 0.2)], [0.5, 0.49, glide(t => 2400 + 800 * S(Math.min(1, t / 0.12) * Math.PI), t => win(t, 0.01, 0.14, 0.07), 0.2)]])], g: -12.5, jit: 0.4, gap: 0.1, max: 2, pr: 2, rev: 0.05 },
  use_cucumber: { v: [make(0.4, [[0.9, 0, glide(lin(620, 190, 0.09), t => perc(t, 0.002, 0.05), 0.2)], [0.5, 0, air(lin(1700, 500, 0.1), 3, t => perc(t, 0.003, 0.04))], [0.7, 0.13, glide(lin(210, 420, 0.05), t => win(t, 0.005, 0.07, 0.04), 0.3)], [0.4, 0.13, air(() => 900, 2, t => perc(t, 0.002, 0.03))]])], g: -9.5, jit: 0.8, gap: 0.1, max: 2, pr: 2 },
  use_bubble: { v: [make(0.85, [[0.8, 0, glide(lin(260, 1150, 0.3), t => win(t, 0.03, 0.34, 0.12), 0.1)], [0.4, 0.05, glide(t => 520 * (1 + 1.7 * t) * (1 + 0.05 * S(TAU * 11 * t)), t => win(t, 0.06, 0.7, 0.45))], [0.35, 0.22, ring(N(90), GLASS)], [0.25, 0.3, ring(N(97), GLASS)], [0.2, 0, air(lin(800, 5000, 0.4), 2, t => win(t, 0.1, 0.5, 0.3))]], { ch: 2, fade: 0.2 })], g: -9.5, jit: 0.4, gap: 0.1, max: 2, pr: 2, rev: 0.12 },
  use_storm: { v: [make(1, [[0.8, 0, lown(260, t => win(t, 0.12, 1, 0.5) * (1 + 0.5 * S(TAU * 9 * t)))], [0.6, 0, saws(lin(N(38), N(62), 0.5), [-16, 0, 14], lin(300, 2600, 0.5), 2, t => win(t, 0.15, 0.6, 0.12))], [0.4, 0.1, air(lin(500, 4800, 0.45), 2, t => win(t, 0.2, 0.55, 0.1))]], { ch: 2 })], g: -9.5, gap: 0.3, max: 1, pr: 2, rev: 0.15 },
  thunder: { v: [0, 1].map(k => make(2.3, [[1, 0, c => { const h = new Svf(c.sr, 900, 0.7); let e = 0; return t => { if (t < 0.22 && c.r() < 0.004) e = 0.6 + c.r(); e *= 0.9975; return Math.tanh(h.high(c.r() * 2 - 1) * (e + 1.6 * Math.exp(-t / 0.018)) * 1.3) * Math.exp(-t / 0.16); }; }], [0.35, 0, glide(lin(2400, 180, 0.12), t => perc(t, 0.001, 0.05), 0.5)], [1.5, 0.02, c => { const l = new Svf(c.sr, 210 + k * 30, 0.8), m = new Svf(c.sr, 2.6, 0.7); return t => l.low(c.r() * 2 - 1) * (0.7 + 9 * Math.abs(m.low(c.r() * 2 - 1))) * win(t, 0.02, 2.2, 1.9) * Math.exp(-t / 0.9); }], [0.9, 0, glide(lin(120, 38, 0.1), t => perc(t, 0.002, 0.25))]], { ch: 2, fade: 0.5 })), g: -4, jit: 0.5, gap: 0.4, max: 1, pr: 3, rev: 0.2 },
  shrink: { v: [make(0.6, [[0.8, 0, glide(t => 1500 * Math.exp(-t / 0.28) * (1 + 0.05 * S(TAU * 17 * t)) + 260, t => win(t, 0.01, 0.55, 0.2), 0.25)], [0.35, 0, saws(lin(900, 260, 0.45), [0, 12], lin(4000, 900, 0.45), 2, t => win(t, 0.01, 0.5, 0.2))]])], g: -15, jit: 0.5, gap: 0.2, max: 2, pr: 2, rev: 0.08 },
  use_star: { v: [make(1.5, [...chime([74, 78, 81, 86, 90, 93, 98, 102, 105], 0.05, 0.34), ...[62, 66, 69, 74].map((n): [number, number, (c: Ctx) => Tick] => [0.32, 0.38, saws(() => N(n), [-10, 0, 10], t => 1200 + 5200 * Math.exp(-t / 0.3), 0.9, t => perc(t, 0.01, 0.35))]), [0.4, 0, air(lin(900, 9000, 0.45), 1.2, t => win(t, 0.3, 0.6, 0.2))], [0.8, 0.38, glide(lin(200, 55, 0.05), t => perc(t, 0.001, 0.12))]], { ch: 2, fade: 0.4 })], g: -7.5, gap: 0.5, max: 1, pr: 3, rev: 0.25 },
  use_box: { v: [make(0.6, [[0.8, 0, ring(175, [[1, 1, 0.05], [1.83, 0.6, 0.035], [2.9, 0.3, 0.02]])], [0.6, 0, lown(1100, t => perc(t, 0.001, 0.03))], [0.45, 0.1, air(() => 2100, 0.9, t => perc(t, 0.01, 0.02) + 0.8 * perc(t - 0.09, 0.01, 0.02))], [0.7, 0.3, ring(205, [[1, 1, 0.05], [1.83, 0.6, 0.035], [2.9, 0.3, 0.02]])], [0.5, 0.3, lown(1300, t => perc(t, 0.001, 0.03))]])], g: -9, jit: 0.6, gap: 0.1, max: 2, pr: 2, rev: 0.06 },
  swap: { v: [make(0.75, [[0.8, 0, glide(lin(260, 1300, 0.07), t => win(t, 0.003, 0.09, 0.04), 0.2)], [0.7, 0.13, glide(lin(1300, 300, 0.1), t => win(t, 0.003, 0.12, 0.05), 0.2)], [0.5, 0, air(t => 900 + 2300 * (0.5 - 0.5 * Math.cos(TAU * 5.5 * t)), 3.5, t => win(t, 0.04, 0.5, 0.25))], ...chime([86, 81, 93], 0.09, 0.28)], { ch: 2, fade: 0.2 })], g: -8.5, jit: 0.4, gap: 0.2, max: 1, pr: 3, rev: 0.12 },
  pop: { v: [0, 1].map(k => make(0.35, [[0.9, 0, glide(lin(520 + k * 60, 1700, 0.028), t => win(t, 0.001, 0.04, 0.015), 0.15)], [0.6, 0.022, air(() => 3600, 0.8, t => perc(t, 0.0008, 0.018))], [0.35, 0.05, glide(lin(1500, 2500, 0.03), t => win(t, 0.004, 0.035, 0.02))], [0.28, 0.1, glide(lin(1900, 3100, 0.03), t => win(t, 0.004, 0.035, 0.02))], [0.2, 0.17, glide(lin(1700, 2700, 0.03), t => win(t, 0.004, 0.035, 0.02))]])), g: -6.5, jit: 0.8, gap: 0.06, max: 2, pr: 2, rev: 0.08 },
  bonk: { v: [0, 1, 2].map(k => make(0.5, [[1, 0, ring(410 + k * 42, [[1, 1, 0.05], [1.51, 0.6, 0.03], [2.7, 0.35, 0.014]])], [0.6, 0, glide(lin(700, 330, 0.03), t => perc(t, 0.0006, 0.04))], [0.8, 0, glide(lin(190, 62, 0.045), t => perc(t, 0.001, 0.055))], [0.5, 0, air(() => 1900, 0.7, t => perc(t, 0.0005, 0.012))], ...chime([93 + k, 98 + k, 95 + k, 100 + k], 0.06, 0.1).map((x): [number, number, (c: Ctx) => Tick] => [x[0], x[1] + 0.06, x[2]])])), g: -4.5, jit: 0.8, gap: 0.07, max: 2, pr: 3, rev: 0.1 },
  poof: { v: [0, 1].map(k => make(0.55, [[0.9, 0, air(lin(900 + 200 * k, 380, 0.3), 0.7, t => win(t, 0.012, 0.5, 0.45) * Math.exp(-t / 0.13))], [0.6, 0, glide(lin(300, 90, 0.08), t => perc(t, 0.002, 0.05))], [0.25, 0.03, air(() => 4800, 0.8, t => perc(t, 0.02, 0.08))]])), g: -7, jit: 0.8, gap: 0.06, max: 2, pr: 2, rev: 0.1 },
  zing: { v: [make(0.6, [[0.5, 0, ring(1240, [[1, 1, 0.12], [1.47, 0.7, 0.09], [2.09, 0.6, 0.07], [2.56, 0.5, 0.05], [3.4, 0.3, 0.04]])], [0.8, 0, air(lin(6000, 2600, 0.12), 1, t => perc(t, 0.002, 0.05))], [0.5, 0.02, saws(lin(420, 160, 0.2), [0, 40], () => 2600, 1.5, t => win(t, 0.005, 0.2, 0.15) * (0.6 + 0.4 * S(TAU * 55 * t)))]])], g: -9.5, jit: 0.8, gap: 0.1, max: 1, pr: 2, rev: 0.1 },
  whistleDown: { v: [make(0.85, [[1, 0, glide(t => 1900 * Math.exp(-t / 0.62) * (1 + 0.012 * S(TAU * 7 * t)), t => win(t, 0.03, 0.8, 0.15), 0.08)], [0.14, 0, air(t => 1900 * Math.exp(-t / 0.62), 6, t => win(t, 0.03, 0.8, 0.15))]])], g: -19, jit: 0.6, gap: 0.4, max: 1, pr: 2, rev: 0.15 },
  respawn: { v: [make(0.8, [...chime([76, 79, 83, 88, 91], 0.055, 0.42), [0.3, 0, air(lin(1200, 6500, 0.35), 1.4, t => win(t, 0.15, 0.5, 0.3))]], { ch: 2, fade: 0.25 })], g: -12, jit: 0.3, gap: 0.2, max: 2, pr: 1, rev: 0.18 },
  placeUp: { v: [make(0.42, [[0.8, 0, ring(N(79), MAL)], [0.9, 0.065, ring(N(86), MAL)], [0.25, 0.065, ring(N(98), GLASS)]])], g: -12, gap: 0.35, max: 1, pr: 1, rev: 0.08 },
  placeDown: { v: [make(0.42, [[0.9, 0, ring(N(74), MAL)], [0.9, 0.08, ring(N(68), MAL)], [0.3, 0, ring(N(62), WOOD)]])], g: -13, gap: 0.35, max: 1, pr: 1, rev: 0.08 },
  slam: { v: [make(0.8, [[1, 0, glide(lin(130, 40, 0.07), t => perc(t, 0.001, 0.16))], [0.8, 0, lown(700, t => perc(t, 0.001, 0.05))], [0.35, 0, ring(310, [[1, 1, 0.12], [1.47, 0.7, 0.09], [2.3, 0.5, 0.06], [3.7, 0.3, 0.04]])], [0.3, 0.05, air(() => 1500, 0.7, t => perc(t, 0.02, 0.14))]])], g: -7.5, jit: 0.8, gap: 0.1, max: 2, pr: 1, rev: 0.15 },
  // ── crowd ──
  cheer: { v: [{ d: 2.6, ch: 2, fade: 0.9, make: crowd(2.6, [[0, 250], [0.25, 400], [0.9, 430], [2.6, 300]], [[0, 380, 2300], [0.2, 620, 1900], [0.7, 780, 1700], [2.6, 700, 1500]], t => win(t, 0.12, 2.6, 1.6), 38, 2) }], g: -13, gap: 1.5, max: 1, pr: 2, rev: 0.25 },
  clapping: { v: [{ d: 2.8, ch: 2, fade: 0.9, make: crowd(2.8, [[0, 260], [0.3, 330], [2.8, 260]], [[0, 600, 1400], [2.8, 620, 1500]], t => win(t, 0.3, 2.8, 1.4) * 0.8, 95, 1) }], g: -16, gap: 2, max: 1, pr: 1, rev: 0.25 },
  aww: { v: [{ d: 1.5, ch: 2, fade: 0.4, make: crowd(1.5, [[0, 330], [0.25, 370], [1.4, 210]], [[0, 700, 1150], [0.5, 620, 1000], [1.5, 420, 800]], t => win(t, 0.12, 1.5, 0.8), 0, 0) }], g: -13, gap: 2, max: 1, pr: 2, rev: 0.25 },
  // ── interface ──
  ui_move: { v: [make(0.09, [[1, 0, ring(1150, WOOD)], [0.4, 0, glide(lin(700, 980, 0.02), t => perc(t, 0.001, 0.012))]])], g: -12, jit: 0.4, gap: 0.03, max: 2, pr: 2 },
  ui_ok: { v: [make(0.45, [[0.8, 0, ring(N(77), MAL)], [0.9, 0.06, ring(N(84), MAL)], [0.3, 0.06, ring(N(96), GLASS)], [0.4, 0, glide(lin(420, 900, 0.03), t => win(t, 0.002, 0.045, 0.02))]])], g: -11, gap: 0.05, max: 2, pr: 2, rev: 0.08 },
  ui_back: { v: [make(0.36, [[0.8, 0, ring(N(81), MAL)], [0.9, 0.06, ring(N(74), MAL)], [0.4, 0, glide(lin(800, 380, 0.04), t => win(t, 0.002, 0.05, 0.02))]])], g: -12.5, gap: 0.05, max: 2, pr: 2, rev: 0.06 },
  ui_buy: { v: [make(1, [[0.5, 0, air(() => 4200, 0.8, t => perc(t, 0.001, 0.02))], [0.7, 0, ring(1650, [[1, 1, 0.05], [1.5, 0.6, 0.05], [2.4, 0.4, 0.03]])], ...chime([84, 88, 91, 96], 0.07, 0.45).map((x): [number, number, (c: Ctx) => Tick] => [x[0], x[1] + 0.09, x[2]])], { ch: 2, fade: 0.3 })], g: -11.5, gap: 0.2, max: 1, pr: 3, rev: 0.15 },
  ui_deny: { v: [make(0.3, [[0.7, 0, saws(() => 196, [0, 9], () => 900, 1, t => win(t, 0.005, 0.09, 0.03))], [0.8, 0.12, saws(() => 165, [0, 9], () => 800, 1, t => win(t, 0.005, 0.13, 0.05))]])], g: -13.5, gap: 0.1, max: 1, pr: 2 },
  ui_swoosh: { v: [make(0.34, [[0.9, 0, air(t => 500 + 2700 * S(Math.min(1, t / 0.32) * Math.PI), 1.1, t => win(t, 0.1, 0.33, 0.2))]], { ch: 2 })], g: -16.5, jit: 0.8, gap: 0.08, max: 2, pr: 1 },
  // ── ambience, one-shots ──
  bird: { v: [7, 1234, 99991, 5150, 880088].map(bird), g: -21, jit: 1.5, max: 2, pr: 0, rev: 0.35 },
  gull: { v: [gull(0), gull(1)], g: -22, jit: 1.5, max: 1, pr: 0, rev: 0.4 },
  buoy: { v: [make(1.8, [[0.7, 0, ring(620, [[1, 1, 0.5], [2.1, 0.5, 0.3], [2.95, 0.4, 0.2]])], [0.5, 0.42, ring(560, [[1, 1, 0.5], [2.1, 0.5, 0.3], [2.95, 0.4, 0.2]])]], { fade: 0.5 })], g: -25, jit: 0.3, max: 1, pr: 0, rev: 0.5 },
  car: { v: [make(3, [[1, 0, c => { const l = new Svf(c.sr, 600, 0.8); return (t, i) => { if ((i & 63) === 0) l.set(260 + 1100 * Math.exp(-(((t - 1.4) / 0.55) ** 2)), 0.8); return l.low(c.r() * 2 - 1) * Math.exp(-(((t - 1.45) / 0.65) ** 2)); }; }]], { fade: 0.5 })], g: -22, jit: 2, max: 1, pr: 0, rev: 0.3 },
  drip: { v: [make(0.12, [[1, 0, glide(lin(900, 2100, 0.03), t => win(t, 0.002, 0.05, 0.03))]])], g: -27, jit: 5, max: 2, pr: 0, rev: 0.4 },
};

/** Loops: gain and pitch are driven every frame. `g` in dB at full drive. */
export const LOOPS: Record<string, { t: Tone; g: number }> = {
  slide: { g: -19, t: loopNoise(1.1, 1, ({ sr, nz, fit }) => { const b = new Svf(sr, 1900, 0.9), h = new Svf(sr, 700, 0.7), g = fit(31), g2 = fit(17); return (t, i) => h.high(b.band(nz(t, i))) * (0.75 + 0.18 * S(TAU * g * t) + 0.12 * S(TAU * g2 * t + 1)); }) },
  wind: { g: -21, t: loopNoise(2.6, 2, ({ sr, nz, fit, ch }) => { const b = new Svf(sr, 900, 0.8), w = fit(1.6); return (t, i) => { if ((i & 31) === 0) b.set(1000 + 350 * S(TAU * w * t + ch * 1.5), 0.8); return b.band(nz(t, i)); }; }) },
  yarn: { g: -15, t: loopNoise(0.9, 1, ({ sr, nz, fit }) => { const l = new Svf(sr, 420, 0.8), b = new Svf(sr, 1500, 1), w = fit(8.9), k = fit(150); return (t, i) => { const q = (t * w) % 1, e = Math.exp(-q * 5); return l.low(nz(t, i)) * (0.7 + 1.6 * e) + b.band(nz(t, i)) * 0.18 * (0.5 + e) + 0.2 * S(TAU * k * t) * e; }; }) },
  mouse: { g: -15, t: loopNoise(0.8, 1, ({ sr, nz, fit }) => { const o = new Osc(sr), b = new Svf(sr, 1500, 1.5), f = fit(230), w = fit(27.5), q2 = fit(2470), q3 = fit(6.2), h = new Svf(sr, 3000, 1); return (t, i) => { const c = (t * w) % 1, e = Math.exp(-c * 9); return b.band(o.pulse(f, 0.3)) * (0.5 + 0.5 * e) * 0.9 + h.band(nz(t, i)) * e * 1.1 + S(TAU * q2 * t + 0.8 * S(TAU * w * t)) * 0.1 * Math.max(0, S(TAU * q3 * t)); }; }) },
  saw: { g: -15, t: loopNoise(1.0, 1, ({ sr, nz, fit }) => { const b = new Svf(sr, 4200, 1), w = fit(24), f = [fit(417), fit(655), fit(1190), fit(1873), fit(2710)], o = new Osc(sr), l = new Svf(sr, 1700, 0.9), g = fit(108); return (t, i) => { const a = 0.75 + 0.25 * S(TAU * w * t); let y = 0; for (let k = 0; k < 5; k++) y += S(TAU * f[k] * t + 0.5 * S(TAU * w * t + k)) / (k + 1.5); return (y * 0.55 + b.band(nz(t, i)) * 1.1 + l.low(o.saw(g)) * 0.5) * a; }; }) },
  amb_meadow: { g: -34, t: loopNoise(5, 2, ({ sr, nz, fit, ch }) => { const l = new Svf(sr, 620, 0.6), h = new Svf(sr, 160, 0.7), w = [fit(0.2), fit(0.6)]; return (t, i) => h.high(l.low(nz(t, i))) * (0.7 + 0.3 * S(TAU * w[0] * t + ch) + 0.18 * S(TAU * w[1] * t + ch * 2)); }) },
  amb_harbor: { g: -30, t: loopNoise(7, 2, ({ sr, nz, fit, ch }) => { const l = new Svf(sr, 700, 0.6), b = new Svf(sr, 2600, 0.7), w = fit(1 / 7), w2 = fit(2 / 7); return (t, i) => { const a = 0.5 + 0.5 * S(TAU * w * t + ch * 0.4), c = Math.max(0, S(TAU * w2 * t + 1 + ch * 0.5)); if ((i & 63) === 0) l.set(350 + 900 * a * a, 0.6); return l.low(nz(t, i)) * (0.35 + a * a) + b.band(nz(t, i)) * 0.35 * c * c * a; }; }) },
  amb_neon: { g: -30, t: loopNoise(4.5, 2, ({ sr, nz, fit, r }) => { const h = new Svf(sr, 2400, 0.6), l = new Svf(sr, 170, 0.8), l2 = new Svf(sr, 7500, 0.7), f = [fit(55), fit(110.4), fit(164.6)], w = fit(0.44), drops = Array.from({ length: 30 }, () => [0.12 + r() * 4.45, 1800 + r() * 3600, 0.15 + r() * 0.35]); return (t, i) => { let y = l2.low(h.high(nz(t, i))) * 0.75 + l.low(nz(t, i)) * 0.9; for (let k = 0; k < 3; k++) y += S(TAU * f[k] * t) * 0.05 * (1 + 0.3 * S(TAU * w * t + k)); for (const [a, q, g] of drops) { const u = t - a; if (u > 0 && u < 0.03) y += S(TAU * (q + 9000 * u) * u) * g * Math.exp(-u / 0.006); } return y; }; }) },
};
export const sfxSeed = (k: string, i: number) => hash(k) + i * 101;
