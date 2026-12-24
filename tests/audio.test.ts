import { describe, expect, it } from 'vitest';
import { SONGS } from '../src/audio/songs';
import { compile, parseMelody } from '../src/audio/theory';

const LEADS = new Set(['lead', 'tpt', 'clar', 'xylo', 'acc', 'mar', 'surf', 'whistle', 'horns', 'bell', 'str', 'bone', 'arp']);
describe('scores', () => {
  for (const song of Object.values(SONGS)) {
    it(`${song.id}: parses, long enough, on the grid`, () => {
      const c = compile(song);
      if (['menu', 'meadow', 'harbor', 'neon'].includes(song.id)) expect(c.bars.length - c.loopBar).toBeGreaterThanOrEqual(32);
      for (const b of c.bars) for (const e of b) { expect(e.b).toBeGreaterThanOrEqual(0); expect(e.b).toBeLessThan(4); expect(e.d).toBeGreaterThan(0); }
    });
    it(`${song.id}: melodies fit the harmony and stay singable`, () => {
      const c = compile(song), bad: string[] = []; let strong = 0, chordal = 0;
      for (const { s, bar } of c.formBars) {
        const sec = song.sections[s], f = song.form[c.formBars.findIndex(x => x.bar === bar)];
        for (const p of [...sec.parts, ...(f.add ?? [])]) {
          if (!('m' in p) || !LEADS.has(p.tr)) continue;
          const { notes } = parseMelody(p.m);
          for (const n of notes) {
            const m = n.m + 12 * (p.oct ?? 0), b = bar + Math.floor(n.at / 16), ch = c.chords[b], k = ch[Math.floor((n.at % 16) / 16 * ch.length)], iv = (m - k.root + 120) % 12;
            const on = n.at % 8 === 0 || n.len >= 4;
            if (on) { strong++; if (k.iv.includes(iv)) chordal++; if (!k.iv.includes(iv) && !k.ten.includes(iv)) bad.push(`${s}.${p.tr} bar ${b - bar + 1} step ${n.at % 16}: ${m} on ${k.name}`); }
            if (['lead', 'tpt', 'clar', 'whistle', 'acc'].includes(p.tr)) { expect(m).toBeGreaterThanOrEqual(60); expect(m).toBeLessThanOrEqual(89); }
          }
        }
      }
      console.log(song.id, 'bars', c.bars.length, 'loop from', c.loopBar, 'strong notes', strong, 'chord tones', (chordal / strong * 100).toFixed(0) + '%', 'samples', c.needs.length);
      if (song.id !== 'lose') expect(bad).toEqual([]);          // the losing trombone slides on purpose
    });
  }
});
