import { Ctx, Svf, TAU, Tick, Tone, clamp, curve } from './dsp';

/**
 * Cat voice: harmonics of a pitched glottal source weighted by a moving vocal-tract response (four formants),
 * plus breath noise through the same formants. Additive, so it never aliases or rings.
 */
type Vowel = 'm' | 'i' | 'e' | 'a' | 'o' | 'u' | 'r';
// F1..F4 (Hz) and closure (0 = open mouth, 1 = lips shut)
const TRACT: Record<Vowel, [number, number, number, number, number]> = {
  m: [290, 1150, 2500, 3900, 1], r: [430, 1350, 2100, 3700, 0.35], i: [380, 2550, 3300, 4300, 0], e: [620, 2150, 3100, 4300, 0],
  a: [980, 1650, 3000, 4300, 0], o: [640, 1080, 2850, 4100, 0.08], u: [390, 800, 2700, 4000, 0.3],
};
export interface MeowSpec {
  d: number;
  f0: [number, number][];                 // pitch contour, Hz
  v: [number, Vowel, number][];           // time, mouth shape, loudness
  breath?: number; rough?: number; jit?: number; vib?: [number, number, number] /* Hz, cents, from s */;
  trill?: [number, number, number, number] /* Hz, depth, from, to */;
  hiss?: [number, number, number] /* gain, from, to */;
  tilt?: number;                          // spectral slope, 1 = soft, 0.5 = shrill
}
/** Per-slot characters: pitch, tract length (formant scale), tilt offset, breath offset. */
export const CATS_VOICE = [
  { p: 1.06, fs: 1.22, tilt: 0, br: 0, rg: 0 },          // the player: a clear kitten
  { p: 0.76, fs: 1.04, tilt: 0.15, br: 0.02, rg: 0.12 },  // big tom
  { p: 1.24, fs: 1.34, tilt: -0.05, br: 0.01, rg: 0 }, // squeaker
  { p: 0.88, fs: 1.14, tilt: 0.05, br: 0.06, rg: 0.25 }, // raspy
];

export function cat(s: MeowSpec, slot: number, lv = 1): Tone {
  const c = CATS_VOICE[slot & 3];
  return { d: s.d, lv, fade: 0.03, make: x => meow(x, s, c) };
}
function meow({ sr, r }: Ctx, s: MeowSpec, c: (typeof CATS_VOICE)[number]): Tick {
  const f0 = curve(s.f0), F = [0, 1, 2, 3].map(j => curve(s.v.map(([t, v]) => [t, TRACT[v][j] * c.fs]))), shut = curve(s.v.map(([t, v]) => [t, TRACT[v][4]])), amp = curve(s.v.map(([t, , a]) => [t, a]));
  const N = 40, A = new Float32Array(N), B = new Float32Array(N), D = new Float32Array(N), BW = [170, 230, 340, 480].map(b => b * c.fs), W = [1, 1.15, 0.85, 0.5], CTL = 48;
  const tilt = (s.tilt ?? 0.85) + c.tilt - 0.15, rough = (s.rough ?? 0) + c.rg * 0.5, br = (s.breath ?? 0.05) + c.br, jit = s.jit ?? 0.006;
  const n1 = new Svf(sr, 1000, 4), n2 = new Svf(sr, 2000, 4), hs = new Svf(sr, 5200, 0.9), hh = new Svf(sr, 2600, 0.7);
  let nh = N; let ph = r(), jv = 0, jt = 0, sub = 0, a = 0, f = 300, trill = 1, hiss = 0, f1 = 500, first = true; const det = 1 + (r() - 0.5) * 0.02;
  return (t, i) => {
    if (i % CTL === 0) {
      if (i % (CTL * 6) === 0) jt = (r() * 2 - 1) * jit; jv += (jt - jv) * 0.3;
      f = f0(t) * c.p * det * (1 + jv); if (s.vib) f *= 2 ** (s.vib[1] / 1200 * clamp((t - s.vib[2]) / 0.12, 0, 1) * Math.sin(TAU * s.vib[0] * t));
      f1 = F[0](t); const f2 = F[1](t), f3 = F[2](t), f4 = F[3](t), sh = shut(t); a = amp(t);
      const Fm = [Math.max(f1, f * 0.85), f2, f3, f4];                                          // the mouth follows a high pitch
      for (let k = 0; k < N; k++) {
        const h = (k + 1) * f; let g = 0;
        if (h < Math.min(13000, sr * 0.45)) {
          g = 1 / (k + 1) ** tilt;
          let q = 0.008; for (let j = 0; j < 4; j++) { const F0 = Fm[j], u = (F0 * F0 - h * h) / (h * BW[j] * (1 + 0.5 * sh)); q += W[j] / (u * u + 1) ** 0.8; } g *= q;
          g *= 1 - sh * clamp((h - 500) / 1200, 0, 0.93);
        }
        B[k] = g; if (first) A[k] = g; D[k] = (B[k] - A[k]) / CTL;
      }
      nh = Math.min(N, Math.ceil(13500 / f) + 1); first = false; n1.set(Fm[0], 3); n2.set(f2, 4);
      trill = 1; if (s.trill && t > s.trill[2] && t < s.trill[3]) trill = 1 - s.trill[1] * (0.5 + 0.5 * Math.cos(TAU * s.trill[0] * (t - s.trill[2])));
      hiss = s.hiss ? s.hiss[0] * clamp((t - s.hiss[1]) / 0.012, 0, 1) * clamp((s.hiss[2] - t) / 0.05, 0, 1) : 0;
    }
    ph += f / sr; if (ph >= 1) { ph -= 1; sub ^= 1; }
    let y = 0; const w = TAU * ph, cw = 2 * Math.cos(w); let s0 = 0, s1 = Math.sin(w);          // Chebyshev recurrence for sin(kw)
    for (let k = 0; k < nh; k++) { A[k] += D[k]; y += A[k] * s1; const s2 = cw * s1 - s0; s0 = s1; s1 = s2; }
    if (rough) y *= 1 + rough * (sub ? -0.6 : 0.4) + rough * 0.5 * Math.sin(w * 0.5 + sub * Math.PI);
    const n = r() * 2 - 1, pulse = 0.6 + 0.4 * Math.sin(w);
    y += (n1.band(n) * 1.3 + n2.band(n)) * br * 7 * pulse;
    return Math.tanh(y * 0.42) * a * trill + (hiss ? hh.high(hs.peak(n, 0.8)) * hiss : 0);
  };
}

/** Repertoire. Contours are in Hz for slot 0; every call is under a second. */
export const MEOWS: Record<string, MeowSpec[]> = {
  /** Jump: a tiny rolled chirp, "mrrp". */
  mrrp: [
    { d: 0.2, f0: [[0, 420], [0.06, 470], [0.17, 800]], v: [[0, 'm', 0], [0.02, 'r', 0.7], [0.1, 'e', 1], [0.16, 'i', 0.6], [0.2, 'i', 0]], trill: [36, 0.65, 0.01, 0.1] },
    { d: 0.18, f0: [[0, 460], [0.05, 500], [0.15, 880]], v: [[0, 'm', 0], [0.02, 'r', 0.7], [0.09, 'e', 1], [0.14, 'i', 0.6], [0.18, 'i', 0]], trill: [40, 0.6, 0.01, 0.085] },
    { d: 0.22, f0: [[0, 400], [0.08, 480], [0.15, 740], [0.2, 700]], v: [[0, 'm', 0], [0.02, 'r', 0.7], [0.12, 'a', 1], [0.18, 'e', 0.5], [0.22, 'u', 0]], trill: [34, 0.65, 0.01, 0.11] },
  ],
  /** Hit: "mrOW!" */
  yelp: [
    { d: 0.46, f0: [[0, 480], [0.09, 1060], [0.17, 1120], [0.44, 430]], v: [[0, 'm', 0], [0.025, 'm', 0.6], [0.09, 'a', 1], [0.22, 'a', 0.95], [0.34, 'o', 0.6], [0.46, 'u', 0]], tilt: 0.6, rough: 0.22, jit: 0.02 },
    { d: 0.5, f0: [[0, 620], [0.06, 1230], [0.12, 980], [0.2, 1040], [0.48, 390]], v: [[0, 'e', 0], [0.03, 'e', 0.8], [0.12, 'a', 1], [0.28, 'a', 0.9], [0.4, 'o', 0.5], [0.5, 'u', 0]], tilt: 0.55, rough: 0.3, jit: 0.025 },
    { d: 0.4, f0: [[0, 700], [0.05, 1350], [0.14, 1180], [0.38, 640]], v: [[0, 'i', 0], [0.02, 'i', 0.9], [0.1, 'e', 1], [0.2, 'a', 0.95], [0.3, 'a', 0.5], [0.4, 'o', 0]], tilt: 0.55, rough: 0.16, jit: 0.02 },
  ],
  /** Cucumber: spit, then a leap. */
  fright: [
    { d: 0.62, f0: [[0, 700], [0.12, 760], [0.2, 1500], [0.32, 1350], [0.6, 620]], v: [[0, 'i', 0], [0.12, 'i', 0], [0.16, 'i', 0.9], [0.28, 'a', 1], [0.44, 'a', 0.7], [0.62, 'u', 0]], tilt: 0.5, rough: 0.3, jit: 0.03, hiss: [0.5, 0, 0.16] },
    { d: 0.6, f0: [[0, 800], [0.1, 900], [0.17, 1420], [0.24, 1180], [0.32, 1380], [0.58, 520]], v: [[0, 'e', 0], [0.1, 'e', 0], [0.14, 'i', 0.9], [0.26, 'a', 1], [0.42, 'a', 0.7], [0.6, 'o', 0]], tilt: 0.5, rough: 0.35, jit: 0.03, hiss: [0.5, 0, 0.13] },
  ],
  /** Falling out of the world: a long comic glide down. */
  fall: [{ d: 0.95, f0: [[0, 760], [0.12, 1120], [0.3, 1050], [0.92, 260]], v: [[0, 'm', 0], [0.05, 'i', 0.6], [0.16, 'a', 1], [0.5, 'a', 0.7], [0.78, 'o', 0.35], [0.95, 'u', 0]], tilt: 0.65, rough: 0.1, vib: [9, 60, 0.2] }],
  /** Respawn / select: a round, questioning "mew?" */
  mew: [
    { d: 0.36, f0: [[0, 560], [0.1, 700], [0.22, 660], [0.34, 880]], v: [[0, 'm', 0], [0.05, 'm', 0.5], [0.13, 'i', 1], [0.24, 'e', 0.8], [0.32, 'u', 0.45], [0.36, 'u', 0]], tilt: 0.95 },
    { d: 0.42, f0: [[0, 540], [0.12, 790], [0.24, 740], [0.4, 520]], v: [[0, 'm', 0], [0.05, 'm', 0.5], [0.14, 'i', 1], [0.26, 'a', 0.9], [0.36, 'u', 0.4], [0.42, 'u', 0]], tilt: 0.9 },
  ],
  /** Finish: a proud rolled "mrrr-yaow!" */
  proud: [{ d: 0.85, f0: [[0, 430], [0.2, 520], [0.34, 900], [0.52, 960], [0.82, 600]], v: [[0, 'm', 0], [0.04, 'r', 0.6], [0.22, 'r', 0.7], [0.32, 'i', 0.9], [0.46, 'a', 1], [0.66, 'o', 0.6], [0.85, 'u', 0]], trill: [30, 0.6, 0.02, 0.24], tilt: 0.75, vib: [7, 35, 0.45] }],
  /** Overtaken or last: a small sulky "mrew…" */
  sad: [{ d: 0.8, f0: [[0, 560], [0.14, 690], [0.4, 560], [0.78, 370]], v: [[0, 'm', 0], [0.06, 'm', 0.5], [0.2, 'e', 0.9], [0.42, 'e', 0.6], [0.62, 'u', 0.35], [0.8, 'u', 0]], tilt: 1, vib: [6, 40, 0.25] }],
  /** Pepped up: using an item. */
  hey: [
    { d: 0.3, f0: [[0, 600], [0.08, 860], [0.16, 900], [0.29, 720]], v: [[0, 'm', 0], [0.03, 'm', 0.5], [0.09, 'a', 1], [0.2, 'a', 0.7], [0.3, 'o', 0]], tilt: 0.8 },
    { d: 0.28, f0: [[0, 640], [0.06, 940], [0.14, 860], [0.27, 980]], v: [[0, 'r', 0], [0.03, 'r', 0.6], [0.09, 'e', 1], [0.18, 'i', 0.7], [0.28, 'i', 0]], tilt: 0.8, trill: [38, 0.5, 0, 0.07] },
  ],
};
