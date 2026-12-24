import type { TrackSpec } from './theory';
import type { Sample } from './bank';

export const db = (x: number) => 10 ** (x / 20);
const ramp = (p: AudioParam, v: number, t: number, tau: number) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tau); };

/** Soft clipper: straight up to `knee`, then bends into the ceiling. */
function ceiling(knee: number, top: number): Float32Array<ArrayBuffer> {
  const n = 4097, c = new Float32Array(n), range = 2.5;
  for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * range, a = Math.abs(x); c[i] = Math.sign(x) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee))); }
  return c;
}

/**
 * music players → [pause low-pass → duck] → glue compressor → volume ┐
 * effects ─────────────────────────────────────────────────→ volume ─┼→ limiter → ceiling → out
 * sends → room (one convolver) ──────────────────────────────────────┘        (chorus and echo return into the music)
 */
export class Mixer {
  readonly music: GainNode; readonly sfx: GainNode; readonly musicRev: GainNode; readonly sfxRev: GainNode; readonly chorus: GainNode; readonly echo: GainNode;
  private duckG: GainNode; private dipG: GainNode; private lp: BiquadFilterNode; private mv: GainNode; private sv: GainNode; private mrv: GainNode; private srv: GainNode; private conv: ConvolverNode;
  private dl: DelayNode; private dr: DelayNode; private vol = [1, 1];
  constructor(readonly ctx: BaseAudioContext) {
    const c = ctx, g = (v = 1) => { const n = c.createGain(); n.gain.value = v; return n; };
    this.music = g(); this.sfx = g(); this.musicRev = g(); this.sfxRev = g(); this.chorus = g(); this.echo = g(); this.duckG = g(); this.dipG = g(); this.mv = g(); this.sv = g(); this.mrv = g(); this.srv = g();
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = 0.3;
    const glue = c.createDynamicsCompressor(); glue.threshold.value = -20; glue.ratio.value = 2.2; glue.knee.value = 12; glue.attack.value = 0.012; glue.release.value = 0.18;
    const post = g(db(-6.6));                                        // takes back the compressor's built-in make-up gain
    const mud = c.createBiquadFilter(), airy = c.createBiquadFilter(); mud.type = 'peaking'; mud.frequency.value = 260; mud.Q.value = 0.7; mud.gain.value = -1.5; airy.type = 'highshelf'; airy.frequency.value = 5200; airy.gain.value = 3.5;
    this.music.connect(mud).connect(airy).connect(this.lp).connect(this.duckG).connect(this.dipG).connect(glue).connect(post).connect(this.mv);
    this.conv = c.createConvolver(); const wet = g(0.9); this.musicRev.connect(this.mrv).connect(this.conv); this.sfxRev.connect(this.srv).connect(this.conv); this.conv.connect(wet);
    // chorus: two modulated taps
    for (const [d, rate, pan] of [[0.013, 0.63, -0.8], [0.019, 0.81, 0.8]]) {
      const dn = c.createDelay(0.05), lfo = c.createOscillator(), dep = g(0.0022), out = g(0.8); dn.delayTime.value = d; lfo.frequency.value = rate; lfo.connect(dep).connect(dn.delayTime); lfo.start();
      this.chorus.connect(dn).connect(out); this.panTo(out, pan, this.music);
    }
    // ping-pong echo, darker with every bounce
    this.dl = c.createDelay(1.5); this.dr = c.createDelay(1.5); const fb = g(0.42), hf = c.createBiquadFilter(), lf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 3200; lf.type = 'highpass'; lf.frequency.value = 350;
    this.echo.connect(lf).connect(this.dl).connect(hf).connect(this.dr).connect(fb).connect(this.dl); this.panTo(hf, -0.6, this.music); this.panTo(this.dr, 0.6, this.music);
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.ratio.value = 12; lim.knee.value = 4; lim.attack.value = 0.002; lim.release.value = 0.11;
    const lpost = g(db(-3.4)), clip = c.createWaveShaper(); clip.curve = ceiling(0.62, 0.86);
    const inS = g(1 / 2.5);                                          // the curve spans ±2.5
    this.mv.connect(lim); this.sfx.connect(this.sv).connect(lim); wet.connect(lim); lim.connect(lpost).connect(inS).connect(clip).connect(c.destination);
  }
  private panTo(n: AudioNode, pan: number, to: AudioNode): void { if (this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; n.connect(p).connect(to); } else n.connect(to); }
  setRoom(s: Sample): void {                                         // a convolver insists on the context's own rate
    const b = s.buf, r = this.ctx.sampleRate, o = b.sampleRate === r ? b : new AudioBuffer({ length: b.length, numberOfChannels: 2, sampleRate: r }); if (o !== b) for (let c = 0; c < 2; c++) o.copyToChannel(b.getChannelData(c), c);
    this.conv.buffer = o;
  }
  setEcho(sec: number): void { const t = this.ctx.currentTime; this.dl.delayTime.setTargetAtTime(Math.min(1.4, sec), t, 0.05); this.dr.delayTime.setTargetAtTime(Math.min(1.4, sec), t, 0.05); }
  setVolumes(m: number, s: number): void {
    const t = this.ctx.currentTime, c = (x: number) => Math.min(1, Math.max(0, x)) ** 1.6; this.vol = [c(m), c(s)];
    ramp(this.mv.gain, this.vol[0], t, 0.03); ramp(this.mrv.gain, this.vol[0], t, 0.03); ramp(this.sv.gain, this.vol[1], t, 0.03); ramp(this.srv.gain, this.vol[1], t, 0.03);
  }
  /** Pause: the music steps into the next room. */
  duck(on: boolean): void { const t = this.ctx.currentTime; ramp(this.lp.frequency, on ? 700 : 20000, t, on ? 0.06 : 0.12); ramp(this.duckG.gain, on ? db(-7) : 1, t, 0.08); }
  /** Music makes room for a moment. */
  dip(gainDb: number, hold: number, back = 0.25): void { const t = this.ctx.currentTime, p = this.dipG.gain; ramp(p, db(gainDb), t, 0.02); if (hold < 1e3) p.setTargetAtTime(1, t + hold, back); }
  undip(): void { ramp(this.dipG.gain, 1, this.ctx.currentTime, 0.1); }

  strip(s: TrackSpec, out: AudioNode): Strip {
    const c = this.ctx, input = c.createGain(), nodes: AudioNode[] = [input]; input.gain.value = db(s.g); let n: AudioNode = input;
    const bq = (type: BiquadFilterType, f: number, q: number, gain = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; n.connect(b); n = b; nodes.push(b); };
    if (s.hp) bq('highpass', s.hp, 0.5); if (s.lp) bq('lowpass', s.lp, 0.5); for (const [f, g, q] of s.pk ?? []) bq('peaking', f, q, g);
    let duck: GainNode | null = null; if (s.duck) { duck = c.createGain(); n.connect(duck); n = duck; nodes.push(duck); }
    for (const [amt, bus] of [[s.rev, this.musicRev], [s.cho, this.chorus], [s.echo, this.echo]] as const) if (amt) { const g = c.createGain(); g.gain.value = amt; n.connect(g).connect(bus); nodes.push(g); }
    if (s.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = s.pan; n.connect(p); n = p; nodes.push(p); }
    n.connect(out);
    return { input, duck, depth: s.duck ?? 0, free: () => nodes.forEach(x => x.disconnect()) };
  }
}
export interface Strip { input: GainNode; duck: GainNode | null; depth: number; free(): void }

export interface Voice { src: AudioBufferSourceNode; g: GainNode; pan: StereoPannerNode | null; at: number; end: number; pr: number; tag: string; owner: unknown }
export interface PlayOpts { at: number; rate: number; gain: number; to: AudioNode; send?: [AudioNode, number]; pan?: number; dur?: number; rel?: number; pr?: number; tag?: string; owner?: unknown; offset?: number }

/** A polyphony budget. New sounds push out the least important one that is closest to its end. */
export class Voices {
  readonly list: Voice[] = []; stolen = 0; peak = 0;
  constructor(private ctx: BaseAudioContext, readonly cap: number) {}
  prune(now: number): void { const l = this.list; let j = 0; for (let i = 0; i < l.length; i++) if (l[i].end > now) l[j++] = l[i]; l.length = j; }
  count(at: number, f?: (v: Voice) => boolean): number { let n = 0; for (const v of this.list) if (v.end > at && v.at <= at + 0.02 && (!f || f(v))) n++; return n; }
  play(s: Sample, o: PlayOpts): Voice | null {
    const c = this.ctx, at = Math.max(o.at, c.currentTime), pr = o.pr ?? 1; let n = this.count(at);
    while (n >= this.cap) {
      let w: Voice | null = null; for (const v of this.list) if (v.end > at && v.at <= at + 0.02 && v.pr <= pr && (!w || v.pr < w.pr || (v.pr === w.pr && v.end < w.end))) w = v;
      if (!w) return null; this.cut(w, at, 0.006); this.stolen++; n--;
    }
    this.peak = Math.max(this.peak, n + 1);
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = s.buf; src.playbackRate.value = o.rate; if (s.loop) { src.loop = true; src.loopStart = s.loop[0]; src.loopEnd = s.loop[1]; }
    const rel = o.rel ?? 0.05, full = s.loop ? Infinity : (s.buf.duration - (o.offset ?? 0)) / o.rate; let end = at + full;
    g.gain.setValueAtTime(o.gain, at); if (o.dur !== undefined && o.dur < full) { g.gain.setTargetAtTime(0, at + o.dur, rel); end = Math.min(end, at + o.dur + rel * 6); }
    const stop = end; if (o.dur !== undefined && o.dur < full) end = Math.min(end, at + o.dur + rel * 2.5);      // a fading tail no longer counts
    src.connect(g); let out: AudioNode = g, pan: StereoPannerNode | null = null; if (o.pan && c.createStereoPanner) { pan = c.createStereoPanner(); pan.pan.value = o.pan; g.connect(pan); out = pan; }
    out.connect(o.to); if (o.send && o.send[1] > 0) { const sg = c.createGain(); sg.gain.value = o.send[1]; out.connect(sg).connect(o.send[0]); }
    src.start(at, o.offset ?? 0); if (stop < Infinity) src.stop(stop + 0.01);
    const v: Voice = { src, g, pan, at, end: end === Infinity ? 1e9 : end, pr, tag: o.tag ?? '', owner: o.owner };
    src.onended = () => { g.disconnect(); pan?.disconnect(); }; this.list.push(v); return v;
  }
  cut(v: Voice, at: number, tau: number): void {
    const t = Math.max(at, this.ctx.currentTime); if (v.end <= t) return;
    if (v.at >= t) { v.g.gain.cancelScheduledValues(0); v.g.gain.setValueAtTime(0, 0); try { v.src.stop(v.at); } catch { /* already stopped */ } v.end = 0; return; }
    v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tau); v.end = t; try { v.src.stop(t + tau * 7); } catch { /* already stopped */ }
  }
  cutOwner(owner: unknown, at: number, tau: number): void { for (const v of this.list) if (v.owner === owner) this.cut(v, at, tau); }
}
