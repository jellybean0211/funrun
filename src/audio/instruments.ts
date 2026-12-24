import { Osc, Pole, Svf, TAU, Tone, clamp, modes, perc, string } from './dsp';

/** Pitched instruments, sampled every third semitone. `r` = release time constant used by the player. */
export interface Inst extends Tone { rel: number }

const S = Math.sin;
/** Detuned sections of saws through an enveloped low-pass: brass, ensembles. */
function brass(o: { voices: number[]; att: number; bright: number; bite: number; body: [number, number][]; vib: number; scoop: number; breath: number }): Inst['make'] {
  return ({ sr, f, r, fit, nz }) => {
    const os = o.voices.map(() => new Osc(sr, r())), fs = o.voices.map(c => fit(f * 2 ** (c / 1200)) - f);
    const lp = new Svf(sr, 800, 0.75), lp2 = new Svf(sr, 800, 0.6), body = o.body.map(([fc]) => new Svf(sr, fc, 1.6)), gs = o.body.map(b => b[1]);
    const vr = fit(5.6), hp = new Svf(sr, f * 0.7, 0.7), nb = new Svf(sr, 2600, 1);
    return (t, i) => {
      const a = 1 - Math.exp(-t / o.att), vib = o.vib * clamp((t - 0.16) / 0.2, 0, 1) * S(TAU * vr * t), sc = -o.scoop * Math.exp(-t / 0.03);
      const k = 2 ** ((vib + sc) / 1200); let y = 0;
      for (let v = 0; v < os.length; v++) y += os[v].saw((f + fs[v]) * k);
      const fc = f * (1 + o.bright * a) + 380 + o.bite * Math.exp(-t / 0.09) * a; if ((i & 7) === 0) { lp.set(fc, 0.8); lp2.set(fc * 1.5, 0.6); }
      y = lp2.low(lp.low(y / os.length)); for (let b = 0; b < body.length; b++) y = body[b].peak(y, gs[b]);
      y += nb.band(nz(t, i)) * o.breath * (0.4 + 2 * Math.exp(-t / 0.03));
      return Math.tanh(hp.high(y) * 1.7) * (1 - Math.exp(-t / (o.att * 0.45)));
    };
  };
}
/** Struck bars: sine modes [ratio, gain, decay s]. */
function bar(ms: [number, number, number][], mallet: number, tone: number): Inst['make'] {
  return c => {
    const { sr, f } = c, k = (440 / f) ** 0.55, lp = new Svf(sr, tone, 0.7), y = modes(sr, f, ms.map(([q, g, d]) => [q, g, d * k]));
    return t => y() * Math.min(1, t / 0.0012) + (t < 0.05 ? lp.low(c.r() * 2 - 1) * mallet * Math.exp(-t / 0.006) : 0);
  };
}

export const INSTRUMENTS: Record<string, Inst> = {
  /** FM electric piano: soft body pair + bell tine, a touch of bark on the attack. */
  ep: { d: 1.9, ch: 2, rel: 0.09, fade: 0.4, make: ({ sr, f, ch, r }) => {
    const det = ch ? 1.0011 : 0.9989, ph = r() * 0.3, k = (262 / f) ** 0.35, ti = f * 14 < sr * 0.45 ? 14 : 7, no = new Svf(sr, 1800, 1.2);
    return t => {
      const w = TAU * f * t, e = Math.exp(-t / (0.85 * k)), I = 1.7 * k * Math.exp(-t / 0.3) + 0.4 * e;
      const body = S(w * det + I * S(w + ph)) * e, body2 = S(w * 2 * det + 0.5 * I * S(w * 2)) * Math.exp(-t / (0.3 * k)) * 0.16;
      const tine = S(w * det + 0.8 * S(w * ti) * Math.exp(-t / 0.16)) * Math.exp(-t / 0.5) * 0.6;
      return Math.tanh((body + body2 + tine) * 1.25) * Math.min(1, t / 0.0025) + no.band(r() * 2 - 1) * 0.12 * Math.exp(-t / 0.008);
    };
  } },
  /** Slap bass: thumb. */
  slap: { d: 1.5, rel: 0.035, fade: 0.2, make: c => {
    const { sr, f, r } = c, st = string(sr, f, r, { decay: 2.2, bright: 0.8, pick: 0.11, tone: 5200 }), lp = new Svf(sr, 3200, 0.8), pk = new Svf(sr, 900, 1.2), hp = new Svf(sr, 28, 0.7), ck = new Svf(sr, 2600, 1.1);
    return t => { const y = st(t, 0) * 1.5, sub = S(TAU * f * t + 0.6 * S(TAU * f * t) * Math.exp(-t / 0.1)) * Math.exp(-t / 0.55); if (((t * sr) & 15) === 0) lp.set(500 + 4200 * Math.exp(-t / 0.16), 0.8); return hp.high(Math.tanh(pk.peak(lp.low(y), 0.6) + sub * 0.75)) * Math.min(1, t / 0.002) + ck.band(r() * 2 - 1) * 0.3 * Math.exp(-t / 0.006); };
  } },
  /** Slap bass: popped string, bright and short. */
  pop: { d: 0.7, rel: 0.03, fade: 0.1, make: c => {
    const { sr, f, r } = c, st = string(sr, f, r, { decay: 1.1, bright: 0.93, pick: 0.07, tone: 9000 }), pk = new Svf(sr, 2300, 1.0), hp = new Svf(sr, 70, 0.7), lp = new Svf(sr, 6500, 0.7);
    return t => { const sub = S(TAU * f * t) * Math.exp(-t / 0.16); return lp.low(hp.high(Math.tanh((pk.peak(st(t, 0) * 1.5, 1.1) + sub * 0.7) * 1.4))) * Math.min(1, t / 0.0008); };
  } },
  /** Upright bass for walking lines. */
  upright: { d: 1.3, rel: 0.05, fade: 0.2, make: c => {
    const { sr, f, r } = c, st = string(sr, f, r, { decay: 1.7, bright: 0.72, pick: 0.21, tone: 2600 }), b1 = new Svf(sr, 98, 1.4), b2 = new Svf(sr, 230, 1.6), gr = new Svf(sr, 850, 0.9), lp = new Svf(sr, 2800, 0.7), hp = new Svf(sr, 32, 0.7), fg = new Svf(sr, 700, 1);
    return t => { const y = st(t, 0) * 1.6 + 0.8 * S(TAU * f * t + 0.7 * Math.exp(-t / 0.06) * S(TAU * 2 * f * t)) * Math.exp(-t / 0.4); return hp.high(lp.low(Math.tanh(gr.peak(b2.peak(b1.peak(y, 0.3), 0.9), 1.6) * 1.1))) * Math.min(1, t / 0.004) + fg.band(r() * 2 - 1) * 0.35 * Math.exp(-t / 0.012); };
  } },
  /** Electro synth bass. */
  synbass: { d: 1.2, rel: 0.03, fade: 0.1, make: c => {
    const { sr, f } = c, a = new Osc(sr), b = new Osc(sr, 0.3), lp = new Svf(sr, 400, 1.6), hp = new Svf(sr, 26, 0.7);
    return (t, i) => { if ((i & 7) === 0) lp.set(f * 1.6 + 2600 * Math.exp(-t / 0.09), 1.7); return hp.high(Math.tanh(1.5 * lp.low(a.saw(f) * 0.6 + b.pulse(f * 1.004, 0.4) * 0.4) + 0.7 * S(TAU * f * t))) * Math.min(1, t / 0.002) * Math.exp(-t / 1.1); };
  } },
  /** Horn section stab / swell. */
  brass: { d: 1, hold: [0.45, 0.9], ch: 2, rms: true, rel: 0.05, make: c => brass({ voices: c.ch ? [-7, 5, 13] : [-12, -3, 8], att: 0.028, bright: 5.2, bite: 2600, body: [[1150, 0.5], [2300, 0.35]], vib: 5, scoop: 45, breath: 0.05 })(c) },
  /** Solo trumpet. */
  tpt: { d: 1, hold: [0.45, 1.1], rms: true, rel: 0.05, make: brass({ voices: [-2, 3], att: 0.02, bright: 6.5, bite: 2200, body: [[1300, 0.9], [2700, 0.6]], vib: 16, scoop: 35, breath: 0.05 }) },
  /** Trombone / low brass. */
  bone: { d: 1, hold: [0.45, 1.0], rms: true, rel: 0.06, make: brass({ voices: [-4, 4], att: 0.032, bright: 6, bite: 1300, body: [[520, 0.7], [1500, 0.3]], vib: 9, scoop: 70, breath: 0.05 }) },
  /** Clarinet: odd harmonics that open up with the attack. */
  clar: { d: 1, hold: [0.45, 1.1], rms: true, rel: 0.06, make: ({ sr, f, fit, nz }) => {
    const o = new Osc(sr), lp = new Svf(sr, 1500, 0.7), pk = new Svf(sr, 1500, 1.5), hp = new Svf(sr, f * 0.8, 0.7), nb = new Svf(sr, 3000, 1), vr = fit(5.2);
    return (t, i) => { const a = 1 - Math.exp(-t / 0.03); if ((i & 7) === 0) lp.set(f * 1.5 + 1500 * a, 0.7); const k = 2 ** ((8 * clamp((t - 0.2) / 0.2, 0, 1) * S(TAU * vr * t) - 25 * Math.exp(-t / 0.02)) / 1200); return hp.high(pk.peak(lp.low(o.pulse(f * k, 0.48)), 0.4)) * a + nb.band(nz(t, i)) * 0.035 * a; };
  } },
  /** Whistle: a breathy ocarina-like tone. */
  whistle: { d: 1, hold: [0.45, 1.1], rms: true, rel: 0.06, make: ({ sr, f, fit, nz }) => {
    const vr = fit(5.4), nb = new Svf(sr, f, 6), nb2 = new Svf(sr, f * 2, 3); let p = 0;
    return (t, i) => { const a = 1 - Math.exp(-t / 0.022), v = 15 * clamp((t - 0.14) / 0.2, 0, 1) * S(TAU * vr * t) - 90 * Math.exp(-t / 0.022); p += TAU * f * 2 ** (v / 1200) / sr; const n = nz(t, i), trem = 1 + 0.05 * S(TAU * vr * t + 1); return (S(p) + 0.17 * S(2 * p + 0.4) + 0.07 * S(3 * p)) * a * trem + (nb.band(n) * 0.5 + nb2.band(n) * 0.18) * (0.35 * a + 1.4 * Math.exp(-t / 0.02)); };
  } },
  /** Accordion, two musette-tuned reeds plus a low one, through the box. */
  accordion: { d: 1, hold: [0.3, 1.6], ch: 2, rms: true, rel: 0.05, make: ({ sr, f, fit, ch, r, nz }) => {
    const a = new Osc(sr, r()), b = new Osc(sr, r()), l = new Osc(sr, r()), f1 = fit(f * (ch ? 0.9985 : 0.9993)), f2 = fit(f + (ch ? 3.4 : 2.7)), fl = fit(f / 2), b1 = new Svf(sr, 720, 1.4), b2 = new Svf(sr, 1900, 1.3), lp = new Svf(sr, 5200, 0.7), hp = new Svf(sr, 170, 0.7), wob = fit(1.25);
    return (t, i) => { const e = 1 - Math.exp(-t / 0.018), y = a.pulse(f1, 0.24) + 0.85 * b.pulse(f2, 0.27) + 0.35 * l.pulse(fl, 0.3); return hp.high(lp.low(b2.peak(b1.peak(y * 0.4, 0.7), 0.8))) * e * (1 + 0.05 * S(TAU * wob * t)) + nz(t, i) * 0.01 * Math.exp(-t / 0.02); };
  } },
  /** Drawbar organ with a rotating-speaker shimmer. */
  organ: { d: 1, hold: [0.25, 1.4], ch: 2, rms: true, rel: 0.03, make: ({ sr, f, fit, ch }) => {
    const bars: [number, number][] = [[0.5, 0.5], [1, 1], [1.5, 0.35], [2, 0.55], [3, 0.3], [4, 0.22], [6, 0.1]], fs = bars.filter(b => b[0] * f < sr * 0.4).map(b => [fit(b[0] * f), b[1]]), ro = fit(6.3), q = ch ? Math.PI * 0.6 : 0;
    return t => { let y = 0; const m = 0.35 * S(TAU * ro * t + q); for (const [h, g] of fs) y += g * S(TAU * h * t + m * h / f); return Math.tanh(y * 0.75) * (1 + 0.16 * S(TAU * ro * t + q + 1)) * Math.min(1, t / 0.004) + 0.5 * S(TAU * f * 3 * t) * Math.exp(-t / 0.07); };
  } },
  /** Seven detuned saws in stereo. */
  pad: { d: 1, hold: [0.4, 1.7], ch: 2, rms: true, rel: 0.22, make: ({ sr, f, fit, ch, r }) => {
    const cs = ch ? [-15, -8, -1, 6, 12] : [-12, -5, 2, 9, 16], os = cs.map(() => new Osc(sr, r())), fs = cs.map(c => fit(f * 2 ** (c / 1200))), lp = new Svf(sr, 3000, 0.7), hp = new Svf(sr, f * 0.8, 0.7);
    return t => { let y = 0; for (let k = 0; k < 5; k++) y += os[k].saw(fs[k]); return hp.high(lp.low(y * 0.3)) * (1 - Math.exp(-t / 0.07)); };
  } },
  /** String ensemble, softer than the pad. */
  strings: { d: 1, hold: [0.3, 1.4], ch: 2, rms: true, rel: 0.14, make: ({ sr, f, fit, ch, r }) => {
    const cs = ch ? [-9, 0, 7] : [-5, 3, 11], os = cs.map(() => new Osc(sr, r())), fs = cs.map(c => fit(f * 2 ** (c / 1200))), lp = new Svf(sr, 2600, 0.7), pk = new Svf(sr, 1100, 1.2), pk2 = new Svf(sr, 420, 1.2), hp = new Svf(sr, f * 0.8, 0.7), v = cs.map((_, k) => fit(5 + k * 0.6));
    return t => { let y = 0; for (let k = 0; k < 3; k++) y += os[k].saw(fs[k] * (1 + 0.0035 * S(TAU * v[k] * t + k * 2))); return hp.high(pk2.peak(pk.peak(lp.low(y * 0.4), 0.4), 0.3)) * (1 - Math.exp(-t / 0.05)); };
  } },
  /** Synth lead: two pulses with moving width and a filter that opens. */
  lead: { d: 1, hold: [0.5, 1.4], rms: true, rel: 0.06, make: ({ sr, f, fit }) => {
    const a = new Osc(sr), b = new Osc(sr, 0.4), s = new Osc(sr, 0.7), lp = new Svf(sr, 3000, 1.1), lp2 = new Svf(sr, 6000, 0.7), hp = new Svf(sr, f * 0.7, 0.7), f2 = fit(f * 1.0035), w = fit(0.8), vr = fit(5.6);
    return (t, i) => { const k = 2 ** ((14 * clamp((t - 0.2) / 0.25, 0, 1) * S(TAU * vr * t) - 60 * Math.exp(-t / 0.018)) / 1200); if ((i & 7) === 0) { const fc = 1500 + f * 2.2 + 2600 * Math.exp(-t / 0.14); lp.set(fc, 1.1); lp2.set(fc * 1.8, 0.7); } const y = a.pulse(f * k, 0.5 + 0.18 * S(TAU * w * t)) * 0.5 + b.saw(f2 * k) * 0.5 + s.pulse(f * k * 0.5, 0.5) * 0.16; return Math.tanh(hp.high(lp2.low(lp.low(y))) * 1.2) * (1 - Math.exp(-t / 0.004)); };
  } },
  marimba: { d: 1.3, rel: 0.12, fade: 0.3, make: bar([[1, 1, 0.34], [3.95, 0.34, 0.075], [9.3, 0.13, 0.03], [2.01, 0.05, 0.12]], 0.5, 1900) },
  xylo: { d: 0.9, rel: 0.1, fade: 0.2, make: bar([[1, 1, 0.2], [3, 0.5, 0.09], [6.1, 0.3, 0.05], [10.2, 0.14, 0.03]], 0.7, 4800) },
  /** Glockenspiel / celesta sparkle. */
  bell: { d: 2.2, rel: 0.3, fade: 0.4, make: bar([[1, 1, 0.75], [2.76, 0.42, 0.34], [5.4, 0.22, 0.16], [8.93, 0.1, 0.08], [1.003, 0.4, 0.9]], 0.25, 7000) },
  /** Glassy digital pluck. */
  pluck: { d: 1.1, ch: 2, rel: 0.1, fade: 0.2, make: ({ sr, f, ch, r }) => {
    const a = new Osc(sr, r()), b = new Osc(sr, r()), lp = new Svf(sr, 4000, 1.3), dt = ch ? 1.004 : 0.996;
    return (t, i) => { if ((i & 7) === 0) lp.set(f * 1.2 + 5200 * Math.exp(-t / 0.07), 1.5); return lp.low(a.saw(f * dt) * 0.5 + b.pulse(f, 0.3) * 0.4) * Math.min(1, t / 0.0015) * Math.exp(-t / 0.2); };
  } },
  /** Nylon guitar. */
  nylon: { d: 1.8, rel: 0.08, fade: 0.3, make: c => { const st = string(c.sr, c.f, c.r, { decay: 2.4, bright: 0.72, pick: 0.24, tone: 3600 }), b = new Svf(c.sr, 110, 2), b2 = new Svf(c.sr, 230, 2); return (t, i) => b2.peak(b.peak(st(t, i), 0.6), 0.6) * Math.min(1, t / 0.001); } },
  /** Bright surf electric, bridge pickup, a little tube warmth. */
  surf: { d: 1.6, rel: 0.05, fade: 0.2, make: c => { const st = string(c.sr, c.f, c.r, { decay: 2.6, bright: 0.92, pick: 0.09, tone: 7000 }), pk = new Svf(c.sr, 2500, 1.1), lp = new Svf(c.sr, 5500, 0.8), hp = new Svf(c.sr, 110, 0.7); return (t, i) => hp.high(lp.low(Math.tanh(pk.peak(st(t, i), 1.2) * 2))) * Math.min(1, t / 0.0008); } },
  /** Palm-muted funk guitar. */
  mute: { d: 0.45, rel: 0.03, fade: 0.08, make: c => { const st = string(c.sr, c.f, c.r, { decay: 0.42, bright: 0.85, pick: 0.12, tone: 6000 }), pk = new Svf(c.sr, 1700, 1.4), hp = new Svf(c.sr, 180, 0.7); return (t, i) => hp.high(Math.tanh(pk.peak(st(t, i), 1.6) * 1.8)) * Math.min(1, t / 0.0008); } },
  /** Off-beat ska guitar chop. */
  chop: { d: 0.5, rel: 0.022, fade: 0.08, make: c => { const st = string(c.sr, c.f, c.r, { decay: 0.7, bright: 0.93, pick: 0.13, tone: 8000 }), hp = new Svf(c.sr, 260, 0.7), pk = new Svf(c.sr, 3100, 1); return (t, i) => hp.high(pk.peak(st(t, i), 0.9)) * Math.min(1, t / 0.0008); } },
};

// ───────────── Drums ─────────────
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800, 1131, 1377];
function metal(fm: number, hp: number, env: (t: number) => number, ns: number): Tone['make'] {
  return c => {                                                     // plain squares: the aliases only add to the clang
    const ph = METAL.map(() => c.r()), inc = METAL.map(f => f * fm / c.sr), h = new Svf(c.sr, hp, 0.8), h2 = new Svf(c.sr, hp * 0.8, 0.7), n = new Svf(c.sr, hp * 1.3, 0.8);
    return t => { let y = 0; for (let k = 0; k < 8; k++) { let p = ph[k] + inc[k]; if (p >= 1) p -= 1; ph[k] = p; y += p < 0.5 ? 1 : -1; } return (h2.high(h.high(y * 0.16)) + n.high(c.r() * 2 - 1) * ns) * env(t); };
  };
}
const sweep = (f0: number, f1: number, k: number) => (t: number) => TAU * (f1 * t + (f0 - f1) * k * (1 - Math.exp(-t / k)));
function tom(f: number, d: number): Tone { const ph = sweep(f * 1.6, f, 0.045), p2 = sweep(f * 2.5, f * 1.58, 0.03); return { d: d * 3, fade: 0.08, make: c => { const n = new Svf(c.sr, 1500, 0.8); return t => S(ph(t)) * perc(t, 0.001, d) + 0.35 * S(p2(t)) * perc(t, 0.001, d * 0.4) + n.low(c.r() * 2 - 1) * 1.5 * perc(t, 0.0005, 0.014); } }; }
function skin(f: number, d: number, slap: number, bend = 1.25): Tone { const ph = sweep(f * bend, f, 0.02); return { lv: 0.6, d: Math.max(0.16, d * 4), fade: 0.05, make: c => { const n = new Svf(c.sr, 2300, 1), m = new Svf(c.sr, 900, 2); return t => S(ph(t)) * perc(t, 0.0008, d) + 0.3 * S(TAU * f * 1.9 * t) * perc(t, 0.0008, d * 0.35) + (n.band(c.r() * 2 - 1) * slap * 3 + m.band(c.r() * 2 - 1) * 0.9) * perc(t, 0.0004, 0.014); } }; }
function snare(body: number, bd: number, nd: number, wires: number, ring: number): Tone {
  const a = sweep(body * 1.5, body, 0.012), b = sweep(body * 2.3, body * 1.72, 0.012);
  return { d: Math.max(0.3, nd * 4.5), ch: 2, fade: 0.06, make: c => { const hp = new Svf(c.sr, 1700, 0.7), pk = new Svf(c.sr, 4200, 0.9), lp = new Svf(c.sr, 11000, 0.7), ck = new Svf(c.sr, 3300, 1.1); return t => Math.tanh(1.3 * (S(a(t)) * perc(t, 0.0006, bd) * 0.9 + S(b(t)) * perc(t, 0.0006, bd * 0.6) * 0.5 + ring * S(TAU * body * 3.17 * t) * perc(t, 0.0005, 0.05) + ck.band(c.r() * 2 - 1) * 0.9 * perc(t, 0.0002, 0.005))) + lp.low(pk.peak(hp.high(c.r() * 2 - 1), 0.7)) * wires * (0.75 * perc(t, 0.0006, nd) + 0.4 * perc(t, 0.001, nd * 0.3)); } };
}

export const DRUMS: Record<string, Tone> = {
  k: { d: 0.42, fade: 0.08, make: c => { const ph = sweep(165, 52, 0.032), n = new Svf(c.sr, 3400, 0.7), hp = new Svf(c.sr, 30, 0.7); return t => hp.high(Math.tanh(1.7 * S(ph(t)) * perc(t, 0.0012, 0.105)) + n.low(c.r() * 2 - 1) * 1.5 * perc(t, 0.0003, 0.006) + 0.5 * S(TAU * 1150 * t) * perc(t, 0.0003, 0.008) + 0.3 * S(TAU * 210 * t) * perc(t, 0.001, 0.03)); } },
  K: { d: 0.5, fade: 0.1, make: c => { const ph = sweep(260, 47, 0.026), hp = new Svf(c.sr, 28, 0.7), n = new Svf(c.sr, 5200, 0.9); return t => hp.high(Math.tanh(2.4 * S(ph(t)) * perc(t, 0.0008, 0.15)) + n.band(c.r() * 2 - 1) * 1.6 * perc(t, 0.0003, 0.006) + 0.35 * S(TAU * 1700 * t) * perc(t, 0.0002, 0.006)); } },
  s: snare(192, 0.045, 0.095, 1.25, 0.12),
  S: { ...snare(176, 0.06, 0.14, 1.7, 0.05), d: 0.34, fade: 0.05 },                       // big gated snare
  g: { ...snare(200, 0.025, 0.055, 1.0, 0.05), lv: 0.5 },                                      // ghost
  x: { d: 0.14, fade: 0.03, make: c => { const b = new Svf(c.sr, 2100, 2.2); return t => S(TAU * 820 * t) * perc(t, 0.0003, 0.014) + 0.6 * S(TAU * 1730 * t) * perc(t, 0.0003, 0.01) + b.band(c.r() * 2 - 1) * 0.8 * perc(t, 0.0003, 0.012) + 0.3 * S(TAU * 390 * t) * perc(t, 0.0005, 0.02); } }, // side stick
  h: { d: 0.11, fade: 0.02, lv: 0.7, make: metal(1.42, 7600, t => perc(t, 0.0004, 0.02) + 0.35 * perc(t, 0.0004, 0.045), 0.5) },
  H: { d: 0.5, fade: 0.12, lv: 0.7, make: metal(1.42, 7000, t => perc(t, 0.0006, 0.15), 0.55) },
  p: { d: 0.13, fade: 0.03, lv: 0.6, make: metal(1.3, 5600, t => perc(t, 0.004, 0.026), 0.4) }, // pedal
  r: { d: 1.0, fade: 0.3, lv: 0.6, make: c => { const m = metal(1.95, 5200, t => 0.55 * perc(t, 0.0005, 0.26) + 0.6 * perc(t, 0.0004, 0.02), 0.13)(c); return (t, i) => m(t, i) + (0.1 * S(TAU * 3310 * t) + 0.08 * S(TAU * 4687 * t)) * perc(t, 0.0004, 0.12); } },
  C: { d: 2.0, ch: 2, fade: 0.7, make: c => { const m = metal(1.63, 3600, t => perc(t, 0.0012, 0.5) + 0.5 * perc(t, 0.001, 0.07), 0.8)(c), lp = new Pole(c.sr, 11000); return (t, i) => lp.run(m(t, i)); } },
  T: tom(168, 0.13), t: tom(122, 0.16), f: tom(84, 0.2),
  c: { d: 0.32, ch: 2, fade: 0.08, make: c => { const b = new Svf(c.sr, 1250, 0.9), h = new Svf(c.sr, 700, 0.7), o = c.ch * 0.0016; return t => { const n = h.high(b.band(c.r() * 2 - 1)); let e = 0; for (const [d, g] of [[0, 0.7], [0.0095, 0.6], [0.0185, 0.75]]) { const u = t - d - o; if (u >= 0 && u < 0.0092) e += g * Math.exp(-u / 0.0032); } const u = t - 0.0275 - o; if (u >= 0) e += Math.exp(-u / 0.045); return n * e; }; } },
  a: { d: 0.13, fade: 0.03, lv: 0.8, make: c => { const b = new Svf(c.sr, 6200, 1.1), h = new Svf(c.sr, 3000, 0.7); return t => h.high(b.band(c.r() * 2 - 1)) * (perc(t, 0.022, 0.022)); } },
  i: { d: 0.28, fade: 0.06, lv: 0.7, make: c => { const b = new Svf(c.sr, 8200, 1.4), m = metal(3.1, 7000, () => 1, 0)(c); return (t, i) => (b.band(c.r() * 2 - 1) * 0.8 + m(t, i) * 0.8) * (perc(t, 0.002, 0.02) + 0.45 * perc(t - 0.018, 0.004, 0.06)); } }, // tambourine
  o: skin(292, 0.09, 0.35), O: skin(196, 0.13, 0.3), q: skin(310, 0.028, 1.4),             // conga open hi / lo / slap
  b: skin(430, 0.05, 0.5), B: skin(318, 0.065, 0.4),                                         // bongos
  w: { d: 0.13, fade: 0.03, make: () => t => S(TAU * 2480 * t) * perc(t, 0.0004, 0.02) + 0.3 * S(TAU * 3790 * t) * perc(t, 0.0003, 0.008) }, // clave
  W: { d: 0.13, fade: 0.03, make: () => t => S(TAU * 905 * t) * perc(t, 0.0004, 0.022) + 0.4 * S(TAU * 1510 * t) * perc(t, 0.0003, 0.01) },   // wood block
  l: { d: 0.32, fade: 0.08, lv: 0.7, make: c => { const a = new Osc(c.sr), b = new Osc(c.sr, 0.3), f = new Svf(c.sr, 1500, 1); return t => f.band(a.pulse(562, 0.5) + b.pulse(845, 0.5)) * (0.7 * perc(t, 0.0006, 0.02) + 0.4 * perc(t, 0.0006, 0.08)); } }, // cowbell
  m: { d: 0.4, fade: 0.1, make: c => { const n = new Svf(c.sr, 3800, 0.8), ph = sweep(470, 405, 0.02); return t => S(ph(t)) * perc(t, 0.0005, 0.07) + 0.55 * S(TAU * 1090 * t) * perc(t, 0.0005, 0.045) + 0.35 * S(TAU * 1720 * t) * perc(t, 0.0005, 0.06) + n.band(c.r() * 2 - 1) * 0.5 * perc(t, 0.0003, 0.02); } }, // timbale
  G: { d: 0.16, fade: 0.05, lv: 0.6, make: c => { const h = new Svf(c.sr, 4200, 0.8); return t => h.high(c.r() * 2 - 1) * (((t * 74) % 1) < 0.45 ? 1 : 0.15) * win3(t); } }, // guiro scrape
  R: { d: 1.5, ch: 2, fade: 0.01, lv: 0.8, make: c => { const m = metal(1.63, 3600, t => (t / 1.5) ** 3, 0.9)(c); return m; } },                                   // reversed cymbal
};
const win3 = (t: number) => Math.min(1, t / 0.03) * Math.max(0, 1 - t / 0.15);
