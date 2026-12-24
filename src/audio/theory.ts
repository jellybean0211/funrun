import { hash, rng } from './dsp';

/**
 * Compact score format.
 * Melody:  "C5/2 D#5/1! -/4 ~/2 | …"   note/length in 16ths ('-' rest, '~' tie, '!' accent, ',' soft, "'" staccato); every bar must add up to 16.
 * Rhythm:  16 characters per bar, '|' between bars, cycled: X accent, x normal, o soft, ',' ghost, '-' hold, '.' rest.
 * Bass:    R 3 5 6 7 8 = chord degrees, v = fifth below, a / A = half step below / above the next root, ^ and * = popped octave / seventh, ',' = dead note.
 * Arp:     digits pick notes of the chord, stacked upward.
 */
export type Part =
  | { tr: string; m: string; oct?: number; v?: number; harm?: number; hot?: boolean }
  | { tr: string; comp: string; lo: number; n?: number; v?: number; hot?: boolean }
  | { tr: string; bass: string; lo: number; v?: number; hot?: boolean }
  | { tr: string; arp: string; lo: number; v?: number; hot?: boolean }
  | { tr: string; dr: Record<string, string>; v?: number; hot?: boolean };
export interface TrackSpec {
  inst: string; g: number /* dB */; pan?: number; hp?: number; lp?: number; pk?: [number, number, number][] /* Hz, dB, Q */;
  rev?: number; cho?: number; echo?: number; duck?: number /* sidechain depth 0..1 */; gate?: number;
}
export interface Section { chords: string; parts: Part[]; fill?: Record<string, string> /* replaces the drums of the last bar */ }
export interface Song {
  id: string; bpm: number; key: string; swing?: [8 | 16, number]; g?: number; echo?: number /* beats */;
  tracks: Record<string, TrackSpec>; sections: Record<string, Section>;
  form: { s: string; add?: Part[]; drop?: string[]; fill?: Record<string, string> }[]; loop: number /* index in form where the loop starts, -1 = one-shot */;
}
export interface Ev { b: number; tr: number; inst: string; m: number; d: number; v: number; hot: boolean }
export interface Compiled { song: Song; bars: Ev[][]; loopBar: number; trackNames: string[]; needs: string[]; chords: Chord[][]; formBars: { s: string; bar: number }[] }

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pcOf = (s: string) => (PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? 11 : 0)) % 12;
export function midiOf(s: string): number { const m = /^([A-G][b#]?)(-?\d)$/.exec(s); if (!m) throw new Error('note ' + s); return PC[m[1][0]] + (m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0) + 12 * (Number(m[2]) + 1); }

export interface Chord { name: string; root: number; bass: number; iv: number[]; /** extra notes a melody may lean on */ ten: number[] }
const Q: Record<string, [number[], number[]]> = {
  '': [[0, 4, 7], [2, 9, 11]], m: [[0, 3, 7], [2, 5, 10]], '6': [[0, 4, 7, 9], [2, 11]], m6: [[0, 3, 7, 9], [2, 5, 11]], add9: [[0, 4, 7, 2], [9, 11]],
  '7': [[0, 4, 7, 10], [2, 9]], maj7: [[0, 4, 7, 11], [2, 9, 6]], m7: [[0, 3, 7, 10], [2, 5]], '9': [[0, 4, 7, 10, 2], [9]], maj9: [[0, 4, 7, 11, 2], [9, 6]],
  m9: [[0, 3, 7, 10, 2], [5]], '13': [[0, 4, 10, 2, 9], [7]], m7b5: [[0, 3, 6, 10], [5, 8]], dim7: [[0, 3, 6, 9], [2, 5]], '7b9': [[0, 4, 7, 10, 1], [8]], sus: [[0, 5, 7, 10], [2, 9]], '13sus': [[0, 5, 10, 2, 9], [7, 4]],
};
export function chordOf(name: string): Chord {
  const m = /^([A-G][b#]?)([^/]*)(?:\/([A-G][b#]?))?$/.exec(name), q = m && Q[m[2]]; if (!m || !q) throw new Error('chord ' + name);
  return { name, root: pcOf(m[1]), bass: pcOf(m[3] ?? m[1]), iv: q[0], ten: q[1] };
}
export const parseChords = (s: string): Chord[][] => s.split('|').map(b => b.trim().split(/\s+/).map(chordOf));

interface Note { at: number; len: number; m: number; v: number; st: boolean }
export function parseMelody(s: string): { notes: Note[]; bars: number } {
  const notes: Note[] = []; let bar = 0;
  for (const b of s.split('|')) {
    let p = 0;
    for (const tok of b.trim().split(/\s+/)) {
      const m = /^([^/]+)\/(\d+)([!,']*)$/.exec(tok); if (!m) throw new Error('token ' + tok);
      const len = Number(m[2]);
      if (m[1] === '~') { const l = notes[notes.length - 1]; l.len += len; } else if (m[1] !== '-') notes.push({ at: bar * 16 + p, len, m: midiOf(m[1]), v: m[3].includes('!') ? 1 : m[3].includes(',') ? 0.6 : 0.82, st: m[3].includes("'") });
      p += len;
    }
    if (p !== 16) throw new Error(`bar ${bar + 1} has ${p}/16: ${b}`); bar++;
  }
  return { notes, bars: bar };
}
const bars16 = (s: string) => s.split('|').map(b => { const r = b.replace(/\s/g, ''); if (r.length !== 16) throw new Error(`pattern of ${r.length}: ${r}`); return r; });
export const VEL: Record<string, number> = { X: 1, x: 0.8, o: 0.55, ',': 0.32 };

/** Close voicing nearest to the previous one. */
function voicing(c: Chord, n: number, lo: number, prev: number[] | null): number[] {
  let iv = c.iv; if (iv.length > n) iv = iv.filter(x => x !== 0); if (iv.length > n) iv = iv.filter(x => x !== 7); iv = iv.slice(0, n);
  const pcs = iv.map(x => (c.root + x) % 12); let best: number[] = [], cost = 1e9;
  for (let base = lo; base < lo + 12; base++) {
    if (!pcs.includes(base % 12)) continue;
    const v = pcs.map(p => base + ((p - base) % 12 + 12) % 12).sort((a, b) => a - b); while (v.length < n) v.push(v[v.length - pcs.length] + 12);
    let k = 0; for (let i = 0; i < n; i++) k += prev ? Math.abs(v[i] - prev[i]) : Math.abs(v[i] - lo - 3 - i * 3);
    k += Math.abs(v[0] - lo - 4) * 0.35; for (let i = 1; i < n; i++) if (v[i] - v[i - 1] === 1) k += i === n - 1 ? 6 : 0.5;
    if (k < cost) { cost = k; best = v; }
  }
  return best;
}

/** 16th steps → beats, with the song's swing. */
export function warper(song: Song): (steps: number) => number {
  const [div, sr] = song.swing ?? [8, 0.5], unit = div === 8 ? 1 : 0.5;        // length in beats of the pair that swings
  return steps => { const beat = steps / 4, p = Math.floor(beat / unit + 1e-9), u = beat / unit - p; return (p + (u < 0.5 ? u * 2 * sr : sr + (u - 0.5) * 2 * (1 - sr))) * unit; };
}
export function compile(song: Song): Compiled {
  const names = Object.keys(song.tracks), bars: Ev[][] = [], chordsAll: Chord[][] = [], formBars: { s: string; bar: number }[] = [], needs = new Set<string>(), R = rng(hash(song.id));
  const warp = warper(song);
  let loopBar = -1;
  song.form.forEach((f, fi) => {
    const sec = song.sections[f.s], ch = parseChords(sec.chords), nb = ch.length, at = bars.length; formBars.push({ s: f.s, bar: at }); if (fi === song.loop) loopBar = at;
    for (let i = 0; i < nb; i++) { bars.push([]); chordsAll.push(ch[i]); }
    const chordAt = (step: number) => { const b = ch[Math.floor(step / 16) % nb]; return b[Math.floor((step % 16) / 16 * b.length)]; };
    const nextRoot = (step: number) => { const c = chordAt(step); for (let k = step + 1; k <= step + 17; k++) { const d = k >= nb * 16 ? (song.sections[song.form[(fi + 1) % song.form.length].s] ? parseChords(song.sections[song.form[(fi + 1) % song.form.length].s].chords)[0][0] : c) : chordAt(k); if (d !== c) return d.bass; } return c.bass; };
    const put = (tr: string, step: number, m: number, len: number, v: number, hot: boolean, inst?: string) => {
      if (f.drop?.includes(tr)) return; const ti = names.indexOf(tr); if (ti < 0) throw new Error('track ' + tr);
      const bi = Math.floor(step / 16), a = warp(step % 16), t = song.tracks[tr], e = warp(step % 16 + len) - a, name = inst ?? t.inst;
      bars[at + bi].push({ b: a, tr: ti, inst: name, m, d: e * (t.gate ?? 0.94), v: v * (0.95 + R() * 0.1), hot }); needs.add(name + '@' + (t.inst === 'drums' ? 0 : m));
    };
    for (const p of [...sec.parts, ...(f.add ?? [])]) {
      const V = p.v ?? 1, hot = !!p.hot, bi = names.indexOf(p.tr); if (bi < 0) throw new Error('track ' + p.tr);
      if ('m' in p) {
        const { notes, bars: mb } = parseMelody(p.m); if (mb !== nb) throw new Error(`${song.id}.${f.s}.${p.tr}: ${mb} bars, chords ${nb}`);
        for (const n of notes) {
          const m = n.m + 12 * (p.oct ?? 0); put(p.tr, n.at, m, n.st ? n.len * 0.5 : n.len, n.v * V, hot);
          let below = m; const c = chordAt(n.at), pcs = c.iv.map(x => (c.root + x) % 12);
          for (let h = 0; h < (p.harm ?? 0); h++) { let q = below - 3; while (!pcs.includes(q % 12)) q--; below = q; put(p.tr, n.at, q, n.st ? n.len * 0.5 : n.len, n.v * V * 0.72, hot); }
        }
      } else if ('dr' in p) {
        const fill = p.hot || p.tr !== 'drums' ? undefined : f.fill ?? sec.fill, keys = new Set([...Object.keys(p.dr), ...Object.keys(fill ?? {})]);
        for (const k of keys) {
          const pat = p.dr[k] ? bars16(p.dr[k]) : null, fl = fill?.[k] ? bars16(fill[k]) : null;
          for (let b = 0; b < nb; b++) { let s = pat ? pat[b % pat.length] : ''; if (fill && b >= nb - 1) s = fl ? fl[0] : ''; for (let i = 0; i < s.length; i++) { const v = VEL[s[i]]; if (v) put(p.tr, b * 16 + i, 0, 1, v * V, hot, k); } }
        }
      } else {
        const pat = bars16('comp' in p ? p.comp : 'bass' in p ? p.bass : p.arp); let prev: number[] | null = null, last: Chord | null = null;
        for (let b = 0; b < nb; b++) {
          const s = pat[b % pat.length];
          for (let i = 0; i < 16; i++) {
            const k = s[i]; if (k === '.' || k === '-') continue; let len = 1; while (i + len < 16 && s[i + len] === '-') len++;
            const st = b * 16 + i, c = chordAt(st);
            if ('comp' in p) { if (c !== last) { prev = voicing(c, p.n ?? 4, p.lo, prev); last = c; } for (const m of prev!) put(p.tr, st, m, len, VEL[k] * V, hot); }
            else if ('arp' in p) { const j = Number(k), pcs = [...c.iv].sort((x, y) => x - y), base = p.lo + ((c.root - p.lo) % 12 + 12) % 12; put(p.tr, st, base + pcs[j % pcs.length] + 12 * Math.floor(j / pcs.length), len, (i % 4 ? 0.7 : 0.9) * V, hot); }
            else {
              const root = p.lo + ((c.bass - p.lo) % 12 + 12) % 12, cr = root + ((c.root - c.bass) % 12 + 12) % 12, iv = (q: number[]) => c.iv.find(x => q.includes(x)) ?? q[0]; let m = root, v = 0.88, inst: string | undefined;
              if (k === '3') m = cr + iv([4, 3, 5]); else if (k === '5') m = cr + iv([7, 6, 7]); else if (k === '6') m = cr + 9; else if (k === '7') m = cr + iv([10, 11, 9]); else if (k === '8') m = root + 12; else if (k === '9') m = cr + 14;
              else if (k === 'v') m = cr + iv([7, 6]) - 12; else if (k === '^') { m = root + 12; inst = 'pop'; v = 0.8; } else if (k === '*') { m = cr + iv([10, 11, 9]); inst = 'pop'; v = 0.72; }
              else if (k === ',') { inst = 'pop'; v = 0.25; } else if (k === 'a' || k === 'A') { const r = nextRoot(st), t = p.lo + ((r - p.lo) % 12 + 12) % 12 + (k === 'a' ? -1 : 1); m = t; v = 0.8; } else if (k !== 'R') throw new Error('bass ' + k);
              if (m - root > 14) m -= 12; if (k === ',') len = 0.5;
              put(p.tr, st, m, len, v * V, hot, inst);
            }
          }
        }
      }
    }
  });
  for (const b of bars) b.sort((x, y) => x.b - y.b);
  return { song, bars, loopBar, trackNames: names, needs: [...needs], chords: chordsAll, formBars };
}
