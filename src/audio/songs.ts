import type { Song } from './theory';

// Original tunes. All melodies are written out; bass lines and comping are chord-relative patterns.

/** Cosy, bouncy funk: electric piano, slap bass, whistle lead. F major, 112 bpm. */
const menu: Song = {
  id: 'menu', bpm: 112, key: 'F', swing: [16, 0.57], echo: 0.75,
  tracks: {
    drums: { inst: 'drums', g: -4.8, rev: 0.05 },
    perc: { inst: 'drums', g: -5.9, pan: 0.35, rev: 0.1 },
    bass: { inst: 'slap', g: -9.3, hp: 35, pk: [[700, 2, 1]] },
    ep: { inst: 'ep', g: -20.8, pan: -0.15, hp: 160, cho: 0.3, rev: 0.12, duck: 0.15 },
    gtr: { inst: 'mute', g: -11.3, pan: 0.45, hp: 300, rev: 0.06 },
    lead: { inst: 'whistle', g: -4.9, rev: 0.25, echo: 0.12, hp: 250 },
    mar: { inst: 'marimba', g: -6.5, pan: 0.25, rev: 0.18, hp: 200 },
    horns: { inst: 'brass', g: -8.2, pan: -0.2, rev: 0.2, hp: 200, lp: 6500 },
    str: { inst: 'strings', g: -12.7, rev: 0.3, hp: 260, lp: 5000, duck: 0.2 },
    bell: { inst: 'bell', g: -11.9, pan: 0.3, rev: 0.35, echo: 0.2, hp: 500 },
  },
  sections: {
    I: {
      chords: 'Bbmaj9 | Am7 D7 | Gm9 | C13',
      parts: [
        { tr: 'ep', comp: 'x--.x-.x--..x-..|x--.x-.x--..x-x.', lo: 54 },
        { tr: 'bass', bass: 'R---..R.--....^.|R---..R.R---..a.|R---..R.--....^.|R-..R-..R.^.R.a.', lo: 29 },
        { tr: 'drums', dr: { k: '................|................|X.....x.x.......|X.....x.x.....x.', x: '....x.......x...', h: 'x.o.x.o.x.o.x.oo', a: 'oxoxoxoxoxoxoxox' } },
        { tr: 'bell', m: 'D6/2 F6/2 A6/4 -/2 F6/2 D6/4 | C6/2 E6/2 G6/4 -/2 F#6/2 D6/4 | Bb5/2 D6/2 F6/4 -/2 A6/2 F6/4 | E6/2 D6/2 C6/4 -/8' },
      ],
      fill: { k: 'X.....x.x.......', s: '........x.oxx.xX', T: '............x...', h: 'x.o.x.o.........' },
    },
    A: {
      chords: 'Fmaj9 | Em7b5 A7 | Dm9 | Cm9 F13 | Bbmaj9 | Bbm6 | Am7 D7 | Gm9 C13',
      parts: [
        { tr: 'lead', m: '-/2 C5/1 D5/1 F5/2 A5/3! G5/1 F5/2 D5/2 C5/2 | E5/3 G5/3 Bb5/2 A5/3 G5/1 E5/2 C#5/2 | D5/3 F5/3 A5/4! -/2 A5/1 G5/1 F5/2 | Eb5/3 G5/3 D5/2 Eb5/2 C5/2 A4/2 C5/2 | D5/4 F5/2 A5/4! -/2 Bb5/2 A5/2 | G5/3 F5/3 Db5/2 -/2 Db5/2 F5/2 G5/2 | A5/3 G5/1 E5/4 F#5/3 A5/1 C6/4! | Bb5/3 A5/1 G5/2 D5/2 E5/2 D5/2 C5/2 -/2' },
        { tr: 'ep', comp: 'x--..x..-.x-..x.|x-..-.x-x-..-.x-', lo: 53 },
        { tr: 'bass', bass: 'R--,R.^.,.R.5.a.|R-.,R.^.R-.,^.a.|R--,R.^.,.R.5.*.|R-.,^.R.R-.,^.a.', lo: 29 },
        { tr: 'drums', dr: { k: 'X..x..x...x.....|X..x..x...x....x', s: '....X..,.,..X...|....X..,.,..X..o', h: 'x.xox.xox.xox.xo', H: '..............x.' } },
        { tr: 'perc', dr: { a: 'x,o,x,o,x,o,x,o,', i: '....x.......x...' } },
        { tr: 'gtr', comp: '..x..,x...x..,x.', lo: 60, n: 2, v: 0.8 },
      ],
    },
    B: {
      chords: 'Bbmaj9 | C13 | Am7 | Dm9 | Gm9 | C13 | Fmaj9 | F13',
      parts: [
        { tr: 'horns', m: 'F5/6 D5/2 F5/3 G5/3 A5/2 | G5/6 E5/2 D5/2 E5/2 G5/2 A5/2 | G5/3 E5/3 C5/6 C5/2 E5/2 | F5/3 E5/3 D5/2 -/2 A4/2 D5/2 F5/2 | Bb5/6! A5/2 G5/3 F5/3 D5/2 | E5/3 G5/3 Bb5/4 -/2 A5/2 G5/2 | A5/3 C6/3! A5/2 G5/3 F5/3 C5/2 | Eb5/3 F5/3 A5/2 -/2 C5/1 D5/1 Eb5/2 F5/2', harm: 1 },
        { tr: 'str', m: 'D5/16 | E5/8 D5/8 | C5/16 | A4/8 C5/8 | D5/16 | E5/8 D5/8 | C5/8 E5/8 | Eb5/8 A4/8', v: 0.9, harm: 1 },
        { tr: 'ep', comp: '..x-..x-..x-..x-|..x-..x-.x-...x-', lo: 53 },
        { tr: 'bass', bass: 'R--R--^.R--R^.R.|R--R--^.R.*.^.a.', lo: 29 },
        { tr: 'mar', arp: '....2.3.....4.3.|......5.4.2.....', lo: 65, v: 0.8 },
        { tr: 'drums', dr: { k: 'X.....x.X..x....|X.....x.X..x..x.', s: '....X.......X..,', c: '....o.......o...', h: 'o.x.o.x.o.x.o.x.', H: '..x...x...x...x.' }, v: 0.95 },
        { tr: 'perc', dr: { a: 'x,o,x,o,x,o,x,o,', o: '......x......x..', O: '...x......x.....' } },
      ],
      fill: { k: 'X.....x.X.......', s: '....X...x.x.xxXX', c: '....o...........', T: '..........x.....' },
    },
    C: {
      chords: 'Dbmaj9 | Dbmaj9 | Fmaj9 | Fmaj9 | Dbmaj9 | Eb13 | Gm9 | C13sus',
      parts: [
        { tr: 'mar', m: 'Ab5/2 F5/2 Eb5/2 F5/4 C5/2 Eb5/2 F5/2 | Eb5/2 C5/2 Ab4/2 C5/6 -/4 | A5/2 G5/2 E5/2 G5/4 C5/2 E5/2 G5/2 | A5/2 G5/2 E5/2 C5/6 -/4 | Ab5/2 F5/2 Eb5/2 F5/4 Ab5/2 Bb5/2 C6/2! | Bb5/2 G5/2 Db5/2 F5/4 G5/2 Bb5/2 C6/2 | D6/3! Bb5/3 A5/2 G5/3 F5/3 D5/2 | F5/4 -/2 G5/2 C6/2! -/2 C6/2! -/2', harm: 1 },
        { tr: 'str', comp: 'x---------------', lo: 56, n: 3 },
        { tr: 'ep', comp: 'x-------..x--...', lo: 53 },
        { tr: 'bell', m: '-/16 | -/8 F6/2 C6/2 Ab5/4 | -/16 | -/8 G6/2 E6/2 C6/4 | -/16 | -/8 G6/2 F6/2 Eb6/4 | -/16 | -/16' },
        { tr: 'bass', bass: 'R-----..R-....^.|R-----..v-..R.a.', lo: 29 },
        { tr: 'drums', dr: { k: 'X.........x.....', x: '........x.......', h: 'o.o.o.o.o.o.o.o.' } },
        { tr: 'perc', dr: { a: 'x,o,x,o,x,o,x,o,', o: '...x..x.......x.', O: '..........x.x...' } },
      ],
      fill: { k: 'X.......X...X...', c: '........X...X...', s: '..............xx', C: '................' },
    },
  },
  form: [
    { s: 'I' }, { s: 'A', add: [{ tr: 'drums', dr: { C: 'x...............|................|................|................|................|................|................|................' } }] },
    { s: 'A', add: [
      { tr: 'str', m: 'A5/16 | G5/8 G5/8 | F5/16 | Eb5/8 Eb5/8 | D5/16 | Db5/16 | C5/8 C5/8 | Bb4/8 Bb4/8' },
      { tr: 'horns', m: '-/16 | -/10 C#5/2\' -/2 E5/2\' | -/16 | -/10 A4/2\' -/2 Eb5/2\' | -/16 | -/8 Db5/2\' -/2 F5/2\' -/2 | -/16 | -/8 E5/2\' -/2 Bb5/4!', harm: 2, v: 0.9 },
      { tr: 'mar', arp: '0.2.3...4.......|................', lo: 65, v: 0.7 }], fill: { k: 'X..x..x...x.....', s: '....X...x.xxX.xX', h: 'x.xox.xo........', T: '.........x......' } },
    { s: 'B', add: [{ tr: 'drums', dr: { C: 'x...............|................|................|................|................|................|................|................' } }] }, { s: 'C' },
    { s: 'A', add: [
      { tr: 'mar', m: '-/2 C5/1 D5/1 F5/2 A5/3! G5/1 F5/2 D5/2 C5/2 | E5/3 G5/3 Bb5/2 A5/3 G5/1 E5/2 C#5/2 | D5/3 F5/3 A5/4! -/2 A5/1 G5/1 F5/2 | Eb5/3 G5/3 D5/2 Eb5/2 C5/2 A4/2 C5/2 | D5/4 F5/2 A5/4! -/2 Bb5/2 A5/2 | G5/3 F5/3 Db5/2 -/2 Db5/2 F5/2 G5/2 | A5/3 G5/1 E5/4 F#5/3 A5/1 C6/4! | Bb5/3 A5/1 G5/2 D5/2 E5/2 D5/2 C5/2 -/2', v: 0.8 },
      { tr: 'str', comp: 'x---------------', lo: 58, n: 3 }], fill: { k: 'X..x..x...x.....', s: '....X..,.,x.X.xx', h: 'x.xox.xox.......', T: '..........x.....', t: '............x...' } },
  ],
  loop: 1,
};

const drumsSwing = { r: 'x...x..,x...x..,|x...x..,x..,x..,', p: '....x.......x...', k: 'x.......x.......|x.......x.....o.', s: '....x.......x...|....x..,....x...' };
const chart = 'Bb6 | G7 | C9 | F7 | Bb6 | Bb7 | Eb6 Edim7 | ';
/** Sunny ska / big-band swing. Bb major, 160 bpm. */
const meadow: Song = {
  id: 'meadow', bpm: 160, key: 'Bb', swing: [8, 0.61], echo: 0.5,
  tracks: {
    drums: { inst: 'drums', g: -3.6, rev: 0.07 },
    perc: { inst: 'drums', g: -5.3, pan: -0.4, rev: 0.08 },
    bass: { inst: 'upright', g: -11.2, hp: 38, pk: [[800, 3, 1]] },
    chop: { inst: 'chop', g: -9.6, pan: 0.4, hp: 320, rev: 0.08 },
    organ: { inst: 'organ', g: -12.7, pan: -0.35, hp: 260, rev: 0.12 },
    tpt: { inst: 'tpt', g: -3, pan: 0.05, rev: 0.2, hp: 250 },
    horns: { inst: 'brass', g: -6, pan: -0.15, rev: 0.2, hp: 170, lp: 8000 },
    bone: { inst: 'bone', g: -5.6, pan: 0.25, rev: 0.16, hp: 90 },
    clar: { inst: 'clar', g: -1.1, pan: -0.1, rev: 0.22, hp: 220 },
    xylo: { inst: 'xylo', g: -6.4, pan: 0.2, rev: 0.16, hp: 300 },
  },
  sections: {
    I: {
      chords: 'Bb6 | G7 | C9 | F7',
      parts: [
        { tr: 'horns', m: "Bb4/2' D5/2' F5/2 G5/4! F5/2 D5/4 | B4/2' D5/2' F5/2 G5/4! F5/2 D5/4 | C5/2' E5/2' G5/2 Bb5/4! G5/2 E5/4 | F5/4! Eb5/2' C5/2' A5/2'! -/2 A5/2'! -/2", harm: 2 },
        { tr: 'bone', m: "Bb2/4 -/4 F3/4 -/4 | G2/4 -/4 D3/4 -/4 | C3/4 -/4 G3/4 -/4 | F2/4 -/4 F3/2'! -/2 F3/2'! -/2", oct: 1 },
        { tr: 'bass', bass: 'R---..5-R---5---|R---..5-R---a---|R---..5-R---5---|R---..5-R...R...', lo: 31 },
        { tr: 'chop', comp: '..x...x...x...x.', lo: 58, n: 3 },
        { tr: 'drums', dr: { ...drumsSwing, C: 'X...............|................|................|................' } },
      ],
      fill: { k: 'x.......X...X...', s: '....x.x.X.x.X.xX', C: '................' },
    },
    A: {
      chords: chart + 'Bb6 F7',
      parts: [
        { tr: 'tpt', m: 'F5/2 D5/2 F5/2 Bb5/4! G5/2 F5/4 | D5/2 F5/2 G5/2 B5/4! A5/2 G5/4 | E5/2 G5/2 Bb5/2 D6/4! C6/2 Bb5/2 G5/2 | A5/4 C6/2 A5/2 F5/2 Eb5/2 C5/4 | D5/2 F5/2 D5/2 Bb5/4! A5/2 Bb5/4 | Ab5/2 F5/2 D5/2 Ab5/4! G5/2 F5/4 | G5/2 Bb5/2 G5/4 Bb5/2 G5/2 E5/4 | F5/2 D5/2 Bb4/4 C5/2 Eb5/2 A5/4!' },
        { tr: 'bass', bass: 'R---3---5---a---|R---5---3---a---|R---3---5---6---|R---7---5---a---', lo: 31 },
        { tr: 'chop', comp: '..x...x...x...x.', lo: 58, n: 3 },
        { tr: 'organ', comp: '..x.....,.x.....', lo: 53, n: 3 },
        { tr: 'drums', dr: drumsSwing },
      ],
      fill: { k: 'x.......x.......', s: '....x..,x.x.xxxx', r: 'x...x...........' },
    },
    B: {
      chords: 'Gm6 | D7 | Gm6 | G7 | Cm7 | F7 | Dm7 G7 | C9 F7',
      parts: [
        { tr: 'clar', m: "D5/4 G5/4 Bb5/6! A5/2 | A5/4 F#5/4 D5/6 C5/2 | Bb4/4 D5/4 G5/4 E5/4 | F5/6! D5/2 B4/2 D5/2 F5/2 G5/2 | Eb5/4 G5/4 Bb5/6! C6/2 | A5/4 C6/4 Eb6/4! D6/2 C6/2 | A5/2 F5/2 D5/2 A5/2 B5/2 G5/2 F5/2 D5/2 | E5/2 G5/2 Bb5/4 A5/4 F5/2' -/2" },
        { tr: 'horns', m: "-/4 Bb4/2' -/2 Bb4/2' -/6 | -/4 C5/2' -/2 C5/2' -/6 | -/4 Bb4/2' -/2 Bb4/2' -/6 | -/4 B4/2' -/2 B4/2' -/2 D5/4! | -/4 Bb4/2' -/2 Bb4/2' -/6 | -/4 A4/2' -/2 A4/2' -/2 C5/4! | C5/8 B4/8 | Bb4/8 A4/4 -/4", harm: 2, v: 0.8 },
        { tr: 'bass', bass: 'R---..5-R---5---|R---..5-R---a---', lo: 31 },
        { tr: 'chop', comp: '..x...x...x...x.', lo: 58, n: 3 },
        { tr: 'drums', dr: { k: 'x.......x.......', x: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', W: '..o...o...o...o.' } },
        { tr: 'perc', dr: { i: '..x...x...x...x.' } },
      ],
      fill: { k: 'x.......x...x...', s: '....x...x.x.x.xX', h: 'x.x.x...........' },
    },
    C: {
      chords: 'Eb6 | Eb6 | Bb6 | Bb6 | C9 | C9 | F7 | F7',
      parts: [
        { tr: 'horns', m: "G5/2'! -/2 G5/2 Bb5/4 C6/2 Bb5/2 G5/2 | -/2 G5/2 Bb5/2 C6/2 Bb5/4 -/4 | F5/2'! -/2 F5/2 G5/4 Bb5/2 G5/2 F5/2 | -/2 D5/2 F5/2 G5/2 F5/4 -/4 | E5/2'! -/2 E5/2 G5/4 Bb5/2 G5/2 E5/2 | -/2 G5/2 Bb5/2 D6/2 C6/4 Bb5/4 | A5/2'! -/2 A5/2 C6/4 Eb6/2 C6/2 A5/2 | F5/2 G5/2 A5/2 C6/2 Eb6/2'! -/2 C6/2'! -/2", harm: 2 },
        { tr: 'clar', m: '-/16 | -/10 Eb6/2 D6/2 C6/2 | -/16 | -/10 D6/2 C6/2 Bb5/2 | -/16 | -/16 | -/16 | -/16' },
        { tr: 'bone', m: "Eb3/2' -/2 Bb3/2 G3/2 Eb3/4 -/4 | Eb3/4 G3/4 Bb3/4 Eb4/4 | Bb2/2' -/2 F3/2 D3/2 Bb2/4 -/4 | Bb2/4 D3/4 F3/4 Bb3/4 | C3/2' -/2 G3/2 E3/2 C3/4 -/4 | C3/4 E3/4 G3/4 Bb3/4 | F3/2' -/2 C4/2 A3/2 F3/4 -/4 | F3/4 A3/4 C4/2' -/2 F3/2' -/2" },
        { tr: 'bass', bass: 'R---3---5---6---|8---6---5---3---', lo: 31 },
        { tr: 'chop', comp: '..x...x...x...x.', lo: 58, n: 3 },
        { tr: 'organ', comp: 'x---------------', lo: 58, n: 3, v: 0.8 },
        { tr: 'drums', dr: { ...drumsSwing, s: '....X.......X...|....X..,....X.o.', C: 'x...............|................' } },
        { tr: 'perc', dr: { i: 'o.x.o.x.o.x.o.x.' } },
      ],
      fill: { k: 'x.......X...X...', s: 'x.xxx.xxX.x.X.xx', C: '........x...x...', T: '..............x.' },
    },
    D: {
      chords: chart + 'F7 Bb6',
      parts: [
        { tr: 'xylo', m: 'Bb5/2 F5/2 G5/2 F5/2 D5/2 F5/2 Bb5/2 D6/2! | B5/2 G5/2 F5/2 D5/2 B4/2 D5/2 F5/2 G5/2 | E5/2 G5/2 Bb5/2 C6/2 D6/2! C6/2 Bb5/2 G5/2 | A5/2 F5/2 Eb5/2 C5/2 A4/2 C5/2 Eb5/2 F5/2 | D5/2 Eb5/2 E5/2 F5/2 Bb5/2! F5/2 G5/2 F5/2 | Ab5/2 F5/2 D5/2 F5/2 Ab5/2 Bb5/2 C6/2 D6/2! | Eb6/2 C6/2 Bb5/2 G5/2 E5/2 G5/2 Bb5/2 Db6/2 | C6/2 A5/2 F5/2 Eb5/2 D5/4 Bb5/2\'! -/2' },
        { tr: 'clar', m: 'D5/16, | F5/8, B4/8, | E5/16, | Eb5/8, C5/8, | D5/16, | Ab5/8, F5/8, | G5/8, E5/8, | F5/8, D5/4, -/4' },
        { tr: 'bass', bass: 'R---3---5---a---|R---5---3---a---|R---3---5---6---|R---7---5---a---', lo: 31 },
        { tr: 'chop', comp: '..x...x...x...x.', lo: 58, n: 3 },
        { tr: 'drums', dr: { r: 'x...x..,x...x..,', p: '....x.......x...', k: 'x...............', x: '....x.......x...' } },
        { tr: 'perc', dr: { W: '..o...x...o...x.' } },
      ],
      fill: { k: 'x.......x...x...', s: 'o.x.o.x.x.xxX...', r: 'x...x...........' },
    },
  },
  form: [
    { s: 'I' }, { s: 'A', add: [{ tr: 'drums', dr: { C: 'x...............|................|................|................|................|................|................|................' } }] },
    { s: 'A', add: [
      { tr: 'horns', m: "-/10 D5/2' -/2 F5/2' | -/10 F5/2' -/2 D5/2' | -/10 E5/2' -/2 G5/2' | -/8 Eb5/2' -/2 Eb5/2' -/2 | -/10 D5/2' -/2 F5/2' | -/10 D5/2' -/2 Ab5/2' | Eb5/8 E5/8 | D5/6 -/2 Eb5/2' -/2 F5/2'! -/2", harm: 2, v: 0.85 },
      { tr: 'bone', m: 'Bb3/8 D4/8 | F4/8 D4/8 | E4/8 C4/8 | Eb4/8 A3/8 | Bb3/8 D4/8 | Ab3/8 D4/8 | G3/8 G3/8 | F3/8 Eb3/8' }] },
    { s: 'B' },
    { s: 'A', drop: ['tpt'], add: [
      { tr: 'xylo', m: 'F5/2 D5/2 F5/2 Bb5/4! G5/2 F5/4 | D5/2 F5/2 G5/2 B5/4! A5/2 G5/4 | E5/2 G5/2 Bb5/2 D6/4! C6/2 Bb5/2 G5/2 | A5/4 C6/2 A5/2 F5/2 Eb5/2 C5/4 | D5/2 F5/2 D5/2 Bb5/4! A5/2 Bb5/4 | Ab5/2 F5/2 D5/2 Ab5/4! G5/2 F5/4 | G5/2 Bb5/2 G5/4 Bb5/2 G5/2 E5/4 | F5/2 D5/2 Bb4/4 C5/2 Eb5/2 A5/4!' },
      { tr: 'clar', m: 'F5/2 D5/2 F5/2 Bb5/4! G5/2 F5/4 | D5/2 F5/2 G5/2 B5/4! A5/2 G5/4 | E5/2 G5/2 Bb5/2 D6/4! C6/2 Bb5/2 G5/2 | A5/4 C6/2 A5/2 F5/2 Eb5/2 C5/4 | D5/2 F5/2 D5/2 Bb5/4! A5/2 Bb5/4 | Ab5/2 F5/2 D5/2 Ab5/4! G5/2 F5/4 | G5/2 Bb5/2 G5/4 Bb5/2 G5/2 E5/4 | F5/2 D5/2 Bb4/4 C5/2 Eb5/2 A5/4!', harm: 1, v: 0.75 }] },
    { s: 'C' }, { s: 'D' },
    { s: 'A', add: [
      { tr: 'horns', m: 'D5/6 F5/2 -/8 | F5/6 G5/2 -/8 | G5/6 Bb5/2 -/8 | Eb5/6 C5/2 -/8 | D5/6 F5/2 -/8 | F5/6 Ab5/2 -/8 | G5/8 Db5/8 | D5/6 -/2 Eb5/2\' -/2 F5/2\'! -/2', harm: 2, v: 0.8 },
      { tr: 'perc', dr: { i: 'o.x.o.x.o.x.o.x.' } }], fill: { k: 'x.......X...X...', s: 'x.x.xxx.x.xxX.xX', T: '....x...........', t: '..........x.....' } },
  ],
  loop: 1,
};

/** Sea shanty meets latin surf: accordion, marimba, tremolo guitar. D minor, 150 bpm. */
const harbor: Song = {
  id: 'harbor', bpm: 150, key: 'Dm', echo: 0.5,
  tracks: {
    drums: { inst: 'drums', g: -6.5, rev: 0.06 },
    perc: { inst: 'drums', g: -2, pan: 0.35, rev: 0.12 },
    perc2: { inst: 'drums', g: -9.7, pan: -0.4, rev: 0.1 },
    bass: { inst: 'upright', g: -10.5, hp: 38, pk: [[800, 3, 1]] },
    acc: { inst: 'accordion', g: -2.2, pan: -0.08, hp: 200, rev: 0.16 },
    box: { inst: 'accordion', g: -14.6, pan: 0.3, hp: 260, lp: 4200, rev: 0.12, duck: 0.2 },
    mar: { inst: 'marimba', g: -5.6, pan: 0.22, rev: 0.16, hp: 180 },
    gtr: { inst: 'nylon', g: -13, pan: -0.42, hp: 200, rev: 0.1 },
    surf: { inst: 'surf', g: -9.9, pan: 0.1, hp: 100, rev: 0.32, echo: 0.1 },
    horns: { inst: 'brass', g: -4.8, pan: -0.2, rev: 0.18, hp: 180, lp: 8000 },
  },
  sections: {
    I: {
      chords: 'Dm | Dm | Bb | A7',
      parts: [
        { tr: 'surf', m: 'D4/1 D4/1 D4/1 D4/1 F4/1 F4/1 F4/1 F4/1 A4/1 A4/1 A4/1 A4/1 D5/1 D5/1 D5/1 D5/1 | F5/1 F5/1 F5/1 F5/1 D5/1 D5/1 D5/1 D5/1 A4/4 D5/4 | Bb4/1 Bb4/1 Bb4/1 Bb4/1 D5/1 D5/1 D5/1 D5/1 F5/1 F5/1 F5/1 F5/1 D5/1 D5/1 D5/1 D5/1 | C#5/4! -/2 E5/2 A5/2! -/2 A5/2! -/2', v: 0.9 },
        { tr: 'bass', bass: 'R-....R-..R-....|R-....R-..R-..a-|R-....R-..R-..a-|R-..R-..R-..R-..', lo: 31 },
        { tr: 'drums', dr: { k: 'X.....x...x.....', f: '............x.x.', w: 'x..x..x...x.x...' } },
        { tr: 'perc', dr: { a: 'x.oxx.oxx.oxx.ox' } },
      ],
      fill: { k: 'X.......X...X...', m: 'x...x.x.X...X...', C: '................', s: '..............xx' },
    },
    A: {
      chords: 'Dm | Dm | C | Dm | F | C | Gm A7 | Dm',
      parts: [
        { tr: 'acc', m: 'D5/3 E5/1 F5/2 D5/2 A5/4! A5/2 G5/2 | F5/2 G5/2 A5/2 F5/2 D5/4 -/2 D5/2 | E5/3 F5/1 G5/2! E5/2 C5/4 C5/2 D5/2 | E5/2 F5/2 E5/2 C5/2 D5/4 A4/4 | A5/3 Bb5/1 A5/2 F5/2 C6/4! A5/2 F5/2 | G5/3 A5/1 G5/2 E5/2 C5/4 E5/2 G5/2 | Bb5/2! A5/2 G5/2 D5/2 C#5/2 E5/2 G5/2 A5/2 | F5/3 E5/1 D5/4 D5/4 -/4' },
        { tr: 'bass', bass: 'R-....5-..R-....|R-....5-..R-..a-', lo: 31 },
        { tr: 'gtr', comp: '..x.x...x.x...x.|..x.x..xx.x...x.', lo: 55, n: 3 },
        { tr: 'mar', arp: '0..2..3...4.3.2.|3..2..0...2.3...', lo: 60, v: 0.75 },
        { tr: 'drums', dr: { k: 'X.....x.X.....x.', x: '...x..x.....x...', h: 'x.o.x.o.x.o.x.o.' } },
        { tr: 'perc', dr: { o: '......x.......xx', q: '....x.......x...', O: '..........o.....' } },
        { tr: 'perc2', dr: { a: 'xooxxooxxooxxoox', w: 'x..x..x...x.x...' } },
      ],
      fill: { k: 'X.....x.X...X...', m: '..x.x.xxx.x.X...', s: '.............xxX' },
    },
    B: {
      chords: 'Bbmaj7 | C | Am7 | Dm7 | Gm7 | C7 | Fmaj7 | A7',
      parts: [
        { tr: 'mar', m: "-/2 F5/2 D5/2 F5/4! Bb5/2 A5/2 F5/2 | G5/6 E5/2 C5/2 E5/2 G5/4 | -/2 E5/2 C5/2 E5/4! A5/2 G5/2 E5/2 | F5/6 D5/2 A4/2 D5/2 F5/4 | -/2 D5/2 Bb4/2 D5/4! G5/2 A5/2 Bb5/2 | C6/3! Bb5/3 G5/2 E5/2 G5/2 Bb5/2 G5/2 | A5/6 G5/2 F5/2 E5/2 C5/4 | C#5/2 E5/2 G5/2 A5/4! -/2 A5/2'! -/2", harm: 1 },
        { tr: 'horns', m: "Bb4/8 D5/8 | E5/8 C5/8 | C5/8 E5/8 | D5/8 A4/8 | Bb4/8 D5/8 | E5/6 -/2 Bb4/2' -/2 E5/2' -/2 | A4/8 C5/8 | E5/6 -/6 E5/2'! -/2", harm: 1, v: 0.85 },
        { tr: 'bass', bass: 'R-....5-..8-....|R-....5-..R-..a-', lo: 31 },
        { tr: 'gtr', comp: 'x..x..x...x.x...', lo: 55, n: 3 },
        { tr: 'box', comp: '..x-..x-..x-..x-', lo: 60, n: 3 },
        { tr: 'drums', dr: { k: 'X..x....X..x....', s: '...........,....', x: '....x..x....x..x', h: 'x.x.x.x.x.x.x.x.', H: '..............x.' } },
        { tr: 'perc', dr: { o: '..x...xx..x...xx', q: 'x...x...x...x...', l: 'x...x...x...x...' } },
        { tr: 'perc2', dr: { a: 'xooxxooxxooxxoox' } },
      ],
      fill: { k: 'X..x....X.......', m: '........x.x.X...', s: '....x..xxxx.X.xX' },
    },
    C: {
      chords: 'Dm | C | Bb | A7 | Dm | C | Bb A7 | Dm',
      parts: [
        { tr: 'surf', m: "D4/2! D4/1 D4/1 F4/2 A4/2 D5/4! C5/2 A4/2 | C5/2! C5/1 C5/1 G4/2 E4/2 C4/4 E4/2 G4/2 | Bb4/2! Bb4/1 Bb4/1 F4/2 D4/2 Bb4/4 C5/2 D5/2 | C#5/2! C#5/1 C#5/1 E5/2 G5/2 E5/4 C#5/2 A4/2 | D5/2! D5/1 D5/1 F5/2 D5/2 A5/4! G5/2 F5/2 | E5/2! E5/1 E5/1 G5/2 E5/2 C5/4 D5/2 E5/2 | F5/2 D5/2 Bb4/2 D5/2 E5/2 C#5/2 A4/2 C#5/2 | D5/4! -/2 D5/2'! D5/2'! -/2 D5/2'! -/2" },
        { tr: 'surf', m: 'D4/8, A3/8, | G3/8, C4/8, | F3/8, Bb3/8, | E4/8, A3/8, | D4/8, A3/8, | G3/8, C4/8, | Bb3/8, A3/8, | D4/4, -/12', v: 0.7 },
        { tr: 'box', comp: 'x---------------', lo: 57, n: 3, v: 0.9 },
        { tr: 'horns', m: "-/16 | -/12 G5/2' E5/2' | -/16 | -/12 A5/2' E5/2' | -/16 | -/12 G5/2' E5/2' | F5/8 E5/8 | D5/4! -/2 D5/2' D5/2' -/2 D5/2'! -/2", harm: 1 },
        { tr: 'bass', bass: 'R-R-R-R-R-R-5-a-', lo: 31 },
        { tr: 'drums', dr: { k: 'X.......X.x.....', s: '....X.xx....X...', r: 'x.x.x.x.x.x.x.x.', C: 'x...............|................|................|................' } },
        { tr: 'perc2', dr: { a: 'xooxxooxxooxxoox', i: '....x.......x...' } },
      ],
      fill: { k: 'X.....x.x...x...', s: 'x.xx..x.x.xxX.xx', C: 'x...............', f: '.........x......' },
    },
    D: {
      chords: 'Gm7 | A7 | Dm7 | D7 | Gm7 | A7 | Dm7 | A7',
      parts: [
        { tr: 'mar', m: "D5/2 F5/2 Bb5/2 A5/4! G5/2 F5/2 D5/2 | E5/2 G5/2 C#5/2 E5/4! A4/2 C#5/2 E5/2 | F5/2 A5/2 D5/2 F5/4! C5/2 D5/2 F5/2 | F#5/2 A5/2 C6/2 A5/4! F#5/2 D5/2 F#5/2 | G5/2 Bb5/2 D6/2 Bb5/4! A5/2 G5/2 F5/2 | E5/2 G5/2 A5/2 C#6/4! A5/2 G5/2 E5/2 | F5/3 E5/3 D5/2 A5/3 G5/3 F5/2 | E5/2 -/2 E5/2 G5/2 A5/2'! A5/2'! C#6/4!" },
        { tr: 'acc', m: 'Bb4/12, A4/4, | G4/12, A4/4, | A4/12, C5/4, | A4/8, C5/8, | D5/12, Bb4/4, | C#5/12, E5/4, | D5/8, F5/8, | E5/8, G5/4, -/4', harm: 1, v: 0.9 },
        { tr: 'bass', bass: 'R-....5-..8-..a-', lo: 31 },
        { tr: 'gtr', comp: 'x..x..x...x.x...', lo: 55, n: 3 },
        { tr: 'drums', dr: { k: 'X.....x.X.....x.', c: '....x.......x...', h: '..o...o...o...o.' } },
        { tr: 'perc', dr: { o: '..x...xx..x...xx', q: 'x...x...x...x...', O: '.....x....x.....' } },
        { tr: 'perc2', dr: { a: 'xooxxooxxooxxoox', w: 'x..x..x...x.x...', G: '........x.......' } },
      ],
      fill: { k: 'X...x...X...X...', c: '........X.X.X...', m: '..x...x.........', s: '.............xxx' },
    },
  },
  form: [
    { s: 'I' }, { s: 'A' },
    { s: 'A', add: [
      { tr: 'horns', m: "-/8 F5/2' -/2 A5/2' -/2 | -/16 | -/8 E5/2' -/2 G5/2' -/2 | -/8 F5/2' -/2 D5/2' -/2 | -/8 F5/2' -/2 A5/2' -/2 | -/8 E5/2' -/2 G5/2' -/2 | D5/8 E5/8 | D5/4 -/4 A5/2'! -/2 D5/2'! -/2", harm: 2, v: 0.9 },
      { tr: 'acc', m: 'F4/12 E4/4 | D4/12 F4/4 | G4/12 E4/4 | F4/12 D4/4 | C5/12 A4/4 | E4/12 G4/4 | G4/8 C#5/8 | A4/12 -/4', v: 0.65 },
      { tr: 'perc2', dr: { i: '....x.......x...' } }] },
    { s: 'B' }, { s: 'C' }, { s: 'D' },
    { s: 'A', add: [
      { tr: 'surf', m: 'D5/3 E5/1 F5/2 D5/2 A5/4! A5/2 G5/2 | F5/2 G5/2 A5/2 F5/2 D5/4 -/2 D5/2 | E5/3 F5/1 G5/2! E5/2 C5/4 C5/2 D5/2 | E5/2 F5/2 E5/2 C5/2 D5/4 A4/4 | A5/3 Bb5/1 A5/2 F5/2 C6/4! A5/2 F5/2 | G5/3 A5/1 G5/2 E5/2 C5/4 E5/2 G5/2 | Bb5/2! A5/2 G5/2 D5/2 C#5/2 E5/2 G5/2 A5/2 | F5/3 E5/1 D5/4 D5/4 -/4', v: 0.7 },
      { tr: 'horns', comp: '......X.......x.|................', lo: 60, n: 3, v: 0.8 },
      { tr: 'perc2', dr: { i: '..x...x...x...x.' } }], fill: { k: 'X.....x.X...X...', s: 'x.x.xxx.x.xxX.xX', m: '..x.....x.......', C: '................' } },
  ],
  loop: 1,
};

/** City-pop / electro funk on a wet rooftop. F minor / Ab, 136 bpm. */
const neon: Song = {
  id: 'neon', bpm: 136, key: 'Ab', swing: [16, 0.54], echo: 0.75,
  tracks: {
    drums: { inst: 'drums', g: -6.7, rev: 0.06 },
    perc: { inst: 'drums', g: -8.7, pan: 0.4, rev: 0.12 },
    bass: { inst: 'synbass', g: -8.7, hp: 34, pk: [[900, 2, 1]] },
    ep: { inst: 'ep', g: -23, pan: -0.2, hp: 200, cho: 0.45, rev: 0.14, duck: 0.35 },
    pad: { inst: 'pad', g: -13.9, hp: 250, lp: 6000, cho: 0.3, rev: 0.25, duck: 0.7 },
    gtr: { inst: 'mute', g: -14.7, pan: 0.5, hp: 350, cho: 0.2, rev: 0.08 },
    lead: { inst: 'lead', g: -4.7, rev: 0.18, echo: 0.22, hp: 220 },
    arp: { inst: 'pluck', g: -9, pan: -0.3, hp: 350, rev: 0.2, echo: 0.25, duck: 0.4 },
    bell: { inst: 'bell', g: -8.8, pan: 0.3, rev: 0.3, echo: 0.3, hp: 500 },
    horns: { inst: 'brass', g: -5, pan: 0.1, rev: 0.22, hp: 220, lp: 9000 },
  },
  sections: {
    I: {
      chords: 'Dbmaj9 | Eb13 | Cm7 | Fm9',
      parts: [
        { tr: 'pad', comp: 'x---------------', lo: 57, n: 3 },
        { tr: 'arp', arp: '0.2.4.3.5.4.3.2.', lo: 60 },
        { tr: 'bass', bass: 'R.............^.|R.............^.|R...R...R...R.^.|R.R.R.R.R.R.R.R.', lo: 29 },
        { tr: 'drums', dr: { K: 'X...............|X...............|X...X...X...X...|X...X...X...X...', h: '..o...o...o...o.', a: 'ooxoooxoooxoooxo' } },
      ],
      fill: { K: 'X...X...X...X...', S: '........x.x.xxXX', h: '..o...o.........', R: '..x.............' },
    },
    V: {
      chords: 'Fm9 | Fm9 | Bbm9 | Eb13 | Abmaj9 | Dbmaj9 | Gm7b5 | C7',
      parts: [
        { tr: 'bell', m: "-/2 C6/1 C6/1 Eb6/2 F6/3! Ab6/1 G6/2 Eb6/2 C6/2 | -/2 C6/1 C6/1 Eb6/2 F6/6 -/4 | -/2 Db6/1 Db6/1 F6/2 Ab6/3! C7/1 Bb6/2 Ab6/2 F6/2 | G6/3 F6/3 Db6/2 Eb6/4 -/4 | -/2 C6/1 C6/1 Eb6/2 G6/3! Bb6/1 Ab6/2 G6/2 Eb6/2 | F6/3 Eb6/3 C6/2 Ab5/4 C6/2 F6/2 | Bb6/3 Ab6/1 F6/2 Db6/2 F6/3 Ab6/1 G6/2 F6/2 | E6/2 G6/2 Bb6/2 Db7/2 C7/2' -/2 C7/2' -/2", v: 0.8 },
        { tr: 'lead', m: "-/2 C5/1 C5/1 Eb5/2 F5/3! Ab5/1 G5/2 Eb5/2 C5/2 | -/2 C5/1 C5/1 Eb5/2 F5/6 -/4 | -/2 Db5/1 Db5/1 F5/2 Ab5/3! C6/1 Bb5/2 Ab5/2 F5/2 | G5/3 F5/3 Db5/2 Eb5/4 -/4 | -/2 C5/1 C5/1 Eb5/2 G5/3! Bb5/1 Ab5/2 G5/2 Eb5/2 | F5/3 Eb5/3 C5/2 Ab4/4 C5/2 F5/2 | Bb5/3 Ab5/1 F5/2 Db5/2 F5/3 Ab5/1 G5/2 F5/2 | E5/2 G5/2 Bb5/2 Db6/2! C6/2' -/2 C6/2' -/2", v: 0.8 },
        { tr: 'ep', comp: 'x-....x-....x-..|..x-..x-..x...x.', lo: 55, n: 3 },
        { tr: 'bass', bass: 'R.R.^.R..R^.R.*.|R.R.^.R..R^.5.a.', lo: 29 },
        { tr: 'gtr', comp: 'x,.x,.x,.,x.x,x,', lo: 60, n: 2 },
        { tr: 'drums', dr: { K: 'X.....x...x.....|X.....x...x..x..', S: '....X.......X...', h: 'xoxoxoxoxoxoxoxo', H: '..............x.' } },
        { tr: 'perc', dr: { a: 'ooxoooxoooxoooxo', c: '....x.......x...' } },
      ],
      fill: { K: 'X.....x.X...X...', S: '....X...x.xxX.xx', h: 'xoxoxoxo........', T: '.........x......' },
    },
    A: {
      chords: 'Dbmaj9 | Eb13 | Cm7 | Fm9 | Dbmaj9 | Eb13 | Abmaj9 | C7',
      parts: [
        { tr: 'lead', m: 'F5/3 Ab5/3 C6/4! Bb5/2 Ab5/2 F5/2 | G5/3 Bb5/3 Eb5/4 -/2 Eb5/2 F5/2 | G5/3 Eb5/3 Bb5/4! G5/2 F5/2 Eb5/2 | F5/3 G5/3 Ab5/4 -/2 C5/2 Eb5/2 | F5/3 Ab5/3 C6/4! Eb6/2! C6/2 Ab5/2 | Bb5/3 G5/3 Eb5/2 F5/2 G5/2 Bb5/4 | C6/3! Bb5/3 G5/2 Eb5/4 C5/2 Eb5/2 | E5/3 G5/3 Bb5/2 C6/4! -/2 C5/2' },
        { tr: 'pad', comp: 'x---------------', lo: 57, n: 3 },
        { tr: 'ep', comp: 'x--x--x---x--x-.|x--x--x---x-x-x.', lo: 55, n: 3 },
        { tr: 'bass', bass: 'R.^.R.^.R.^.R.^.|R.^.R.^.R.^.*.a.', lo: 29 },
        { tr: 'arp', arp: '4.3.2.4.3.2.4.3.', lo: 60, v: 0.8 },
        { tr: 'gtr', comp: '..x,..x,..x,..x,', lo: 60, n: 2 },
        { tr: 'drums', dr: { K: 'X...X...X...X...', S: '....X.......X...', c: '....x.......x...', h: 'o...o...o...o...', H: '..x...x...x...x.', C: 'x...............|................|................|................' } },
        { tr: 'perc', dr: { a: 'xoxoxoxoxoxoxoxo', i: '..x...x...x...x.' } },
      ],
      fill: { K: 'X...X...X.......', S: '....X...x.xxXxXX', c: '....x...........', T: '.........x......', t: '...........x....', H: '..x...x.........' },
    },
    C: {
      chords: 'Bbm9 | Eb13 | Abmaj9 | Fm9 | Bbm9 | Gm7b5 C7 | Fm9 | C7',
      parts: [
        { tr: 'lead', m: 'Db5/6 F5/2 C6/8! | Bb5/6 G5/2 F5/4 Db5/4 | C5/6 Eb5/2 Bb5/8! | Ab5/6 G5/2 Eb5/4 C5/4 | Db5/4 F5/4 Ab5/4 C6/4 | Db6/4! Bb5/4 G5/4 E5/4 | F5/3 Ab5/3 C6/4 Eb6/6! | E6/4! C6/4 Bb5/2 G5/2 E5/2 C5/2', v: 0.9 },
        { tr: 'horns', m: 'Ab4/16 | G4/8 Db5/8 | G4/16 | Ab4/16 | F4/8 Ab4/8 | Bb4/8 G4/8 | Ab4/8 C5/8 | Bb4/8 E5/8', harm: 1, v: 0.7 },
        { tr: 'pad', comp: 'x---------------', lo: 57, n: 3 },
        { tr: 'arp', arp: '0123432101234321', lo: 60, v: 0.75 },
        { tr: 'bass', bass: 'R-----..R-....^.|R-----..R-..*.a.', lo: 29 },
        { tr: 'drums', dr: { K: 'X.........x.....', S: '........X.......', h: 'o.o.o.o.o.o.o.o.' } },
        { tr: 'perc', dr: { a: 'xoxoxoxoxoxoxoxo', o: '...x......x.....' } },
      ],
      fill: { K: 'X.......X...X...', S: 'x...x...x.x.xxxx', R: '..x.............' },
    },
    D: {
      chords: 'Fm9 | Fm9 | Dbmaj9 | Eb13 | Fm9 | Fm9 | Dbmaj9 | C7',
      parts: [
        { tr: 'bass', bass: 'R.,R^.,R*.^.R,^.|R.,R^.,*^.R.7.8.', lo: 29 },
        { tr: 'horns', m: "C5/2'! -/4 C5/2'! -/8 | -/8 Eb5/2' -/2 F5/4! | C5/2'! -/4 C5/2'! -/8 | -/8 Bb4/2' -/2 Db5/4! | C5/2'! -/4 C5/2'! -/8 | -/8 Eb5/2' -/2 F5/4! | F5/2'! -/4 Ab5/2'! -/8 | G5/2'! -/2 G5/2'! -/2 Bb5/8!", harm: 2 },
        { tr: 'gtr', comp: 'x,.x,.x,.,x.x,x,', lo: 60, n: 2 },
        { tr: 'arp', m: "-/8 F5/1 Ab5/1 C6/1 Eb6/1 F6/4 | -/16 | -/8 F5/1 Ab5/1 C6/1 Eb6/1 F6/4 | G6/2 F6/2 Db6/2 Bb5/2 -/8 | -/8 F5/1 Ab5/1 C6/1 Eb6/1 F6/4 | -/16 | -/8 Ab5/1 C6/1 Eb6/1 F6/1 Ab6/4 | G6/2 E6/2 C6/2 Bb5/2 -/8", v: 1 },
        { tr: 'drums', dr: { K: 'X.....x.x.......|X..x..x.x.......', S: '....X..,.,..X...|....X..,.,..X.xx', h: 'xoxoxoxoxoxoxoxo' } },
        { tr: 'perc', dr: { l: 'x.x.x.x.x.x.x.x.', c: '....x.......x...' }, v: 0.8 },
      ],
      fill: { K: 'X...X...X...X...', S: 'x.x.x.x.xxxxXXXX', R: '..x.............' },
    },
  },
  form: [
    { s: 'I' }, { s: 'V' },
    { s: 'V', drop: ['bell'], add: [{ tr: 'pad', comp: 'x---------------', lo: 57, n: 3 }, { tr: 'horns', m: "-/16 | -/10 C5/2' Eb5/2' -/2 | -/16 | -/10 Bb4/2' Db5/2' -/2 | -/16 | -/10 C5/2' Eb5/2' -/2 | Bb4/8 Db5/8 | Bb4/8 E5/2'! -/2 E5/2'! -/2", harm: 2, v: 0.9 }] },
    { s: 'A' },
    { s: 'A', add: [{ tr: 'horns', m: "Ab5/4 -/2 F5/2' -/8 | -/8 G5/2' -/2 Bb5/4! | G5/4 -/2 Eb5/2' -/8 | -/8 Ab5/2' -/2 C6/4! | Ab5/4 -/2 F5/2' -/8 | -/8 G5/2' -/2 Bb5/4! | G5/8 C5/8 | E5/6 -/2 G5/2'! -/2 Bb5/2'! -/2", harm: 2, v: 0.85 }, { tr: 'bell', m: 'C6/6 -/10 | -/6 Bb5/2 G5/2 Eb5/6 | Eb6/6 -/10 | -/6 C6/2 Ab5/2 G5/6 | C6/6 -/10 | -/6 G6/2 F6/2 Db6/6 | G6/6 -/10 | -/6 E6/2 C6/2 Bb5/6', v: 0.9 }] },
    { s: 'C' }, { s: 'D' },
    { s: 'A', add: [{ tr: 'lead', m: 'Db5/3 F5/3 Ab5/4 F5/2 F5/2 Db5/2 | Db5/3 G5/3 C5/4 -/2 C5/2 Db5/2 | Eb5/3 C5/3 G5/4 Eb5/2 C5/2 C5/2 | C5/3 Eb5/3 F5/4 -/2 Ab4/2 C5/2 | Db5/3 F5/3 Ab5/4 C6/2 Ab5/2 F5/2 | G5/3 Eb5/3 C5/2 Db5/2 Eb5/2 G5/4 | Ab5/3 G5/3 Eb5/2 C5/4 G4/2 C5/2 | C5/3 E5/3 G5/2 G5/4 -/2 G4/2', v: 0.6 }, { tr: 'horns', m: "Ab4/16 | G4/8 Bb4/8 | Bb4/16 | Ab4/8 C5/8 | Ab4/16 | Bb4/8 G4/8 | C5/16 | Bb4/8 E5/2'! -/2 G5/2'! -/2", harm: 1, v: 0.8 }] },
  ],
  loop: 1,
};

/** Results: a proud little parade that loops. C major, 126 bpm. */
const results: Song = {
  id: 'results', bpm: 126, key: 'C', swing: [16, 0.56], echo: 0.75,
  tracks: {
    drums: { inst: 'drums', g: -5.5, rev: 0.07 }, perc: { inst: 'drums', g: -9.3, pan: 0.35, rev: 0.1 },
    bass: { inst: 'slap', g: -9.3, hp: 35 }, ep: { inst: 'ep', g: -23.5, pan: -0.15, cho: 0.3, rev: 0.12, hp: 170 },
    tpt: { inst: 'tpt', g: -6.1, rev: 0.22, hp: 250 }, horns: { inst: 'brass', g: -4.6, pan: -0.15, rev: 0.2, hp: 180, lp: 8500 },
    bell: { inst: 'bell', g: -4.2, pan: 0.3, rev: 0.3, hp: 500, echo: 0.15 }, whistle: { inst: 'whistle', g: -6, rev: 0.25, hp: 250, echo: 0.1 }, str: { inst: 'strings', g: -11.8, rev: 0.25, hp: 220, duck: 0.2 },
  },
  sections: {
    I: { chords: 'F | G7', parts: [
      { tr: 'horns', m: "F5/2'! F5/1' F5/1' A5/4! C6/4 A5/4 | B5/2'! B5/1' B5/1' D6/8! -/4", harm: 2 }, { tr: 'bass', bass: 'R...R...R...R...|R...R-------....', lo: 29 },
      { tr: 'drums', dr: { k: 'X...X...X...X...', s: 'X.xxX...X...X...|X.xxX.......xxXX', C: '................|....x...........' } }, { tr: 'str', comp: 'x---------------', lo: 60, n: 3 }] },
    A: { chords: 'C | Am7 | Dm7 | G7 | C | F | Dm7 G7 | C', parts: [
      { tr: 'tpt', m: "G4/2 C5/2 E5/2 G5/4! E5/2 G5/4 | A5/3! G5/3 E5/2 C5/4 D5/2 E5/2 | F5/3 E5/3 D5/2 A5/4! F5/2 D5/2 | G5/3 A5/3 B5/2 D6/4! B5/2 G5/2 | C6/3! B5/1 C6/4 G5/4 E5/2 G5/2 | A5/3 G5/3 F5/2 C6/4! A5/2 F5/2 | D5/2 F5/2 A5/4 G5/2 B5/2 D6/4! | C6/4! G5/2 E5/2 C5/2' -/2 G4/2' -/2" },
      { tr: 'horns', m: "-/8 E5/2' -/2 C5/2' -/2 | -/8 G5/2' -/2 E5/2' -/2 | -/8 F5/2' -/2 A5/2' -/2 | -/8 F5/2' -/2 G5/2' -/2 | -/8 E5/2' -/2 G5/2' -/2 | -/8 A5/2' -/2 F5/2' -/2 | F5/8 F5/8 | E5/4 -/4 C5/2'! -/2 G5/2'! -/2", harm: 2, v: 0.85 },
      { tr: 'ep', comp: '..x-..x-..x-..x-', lo: 53 }, { tr: 'bass', bass: 'R-..^.R.5-..R.a.|R-.,^.R.R-..*.a.', lo: 29 },
      { tr: 'drums', dr: { k: 'X.....x.X..x....', s: '....X..,....X..,', h: 'x.x.x.x.x.x.x.x.', C: 'x...............|................|................|................' } }, { tr: 'perc', dr: { a: 'x,o,x,o,x,o,x,o,', i: '....x.......x...', c: '....x.......x...' } }],
      fill: { k: 'X.....x.X.......', s: '....X...x.xxX.xx', h: 'x.x.x.x.........' } },
    B: { chords: 'Fmaj9 | G | Em7 | Am7 | Dm9 | G7 | Cmaj9 | Dm7 G7', parts: [
      { tr: 'whistle', m: "A5/6 G5/2 E5/4 C5/4 | D5/6 G5/2 B5/8! | G5/6 E5/2 B4/4 D5/4 | E5/6 C5/2 A5/8! | F5/4 A5/2 C6/2 E6/4! C6/4 | D6/4 B5/2 G5/2 F5/4 D5/4 | E5/3 G5/3 B5/2 D6/4! B5/4 | A5/4 F5/4 B5/2'! -/2 D6/2'! -/2" },
      { tr: 'bell', arp: '..2.3.4.....4.3.|......4.3.2.....', lo: 72, v: 0.8 }, { tr: 'str', comp: 'x---------------', lo: 58, n: 3 },
      { tr: 'ep', comp: 'x-...x-...x-..x.', lo: 53 }, { tr: 'bass', bass: 'R--R..^.R--R^.a.', lo: 29 },
      { tr: 'drums', dr: { k: 'X.....x.X..x....', x: '....x.......x...', h: 'x.o.x.o.x.o.x.o.' } }, { tr: 'perc', dr: { a: 'x,o,x,o,x,o,x,o,', o: '......x......x..', O: '...x............' } }],
      fill: { k: 'X.......X...X...', s: 'x.x.x.xxX.xxX.xX', T: '....x...........' } },
  },
  form: [{ s: 'I' }, { s: 'A' }, { s: 'A', add: [{ tr: 'str', m: 'E5/16 | G5/8 E5/8 | F5/16 | F5/8 D5/8 | E5/8 G5/8 | A5/8 C6/8 | A5/8 B5/8 | G5/8 -/8' }, { tr: 'bell', arp: '..2.3.4.....4.3.', lo: 72, v: 0.6 }] }, { s: 'B' }],
  loop: 1,
};

/** Star layer: blistering sparkle funk, two four-bar phrases of STAR_TIME each. D major, 175 bpm. */
const star: Song = {
  id: 'star', bpm: 175, key: 'D', echo: 0.5,
  tracks: {
    drums: { inst: 'drums', g: -9.2, rev: 0.05 }, perc: { inst: 'drums', g: -12.3, pan: 0.3, rev: 0.08 },
    bass: { inst: 'synbass', g: -10, hp: 36 }, arp: { inst: 'pluck', g: -13.4, pan: -0.3, hp: 350, rev: 0.15, echo: 0.15, duck: 0.4 },
    lead: { inst: 'lead', g: -7.2, rev: 0.15, hp: 250 }, bell: { inst: 'bell', g: -8.8, pan: 0.2, rev: 0.25, hp: 500 },
    horns: { inst: 'brass', g: -5, rev: 0.18, hp: 200, lp: 9000 }, pad: { inst: 'pad', g: -12.9, hp: 280, rev: 0.2, duck: 0.6 },
  },
  sections: { A: {
    chords: 'D | Bm7 | G | A7 | D | F#m7 | Em7 A7 | D',
    parts: [
      ...(['lead', 'bell'] as const).map(tr => ({ tr, oct: tr === 'bell' ? 1 : 0, v: tr === 'bell' ? 0.8 : 1, m: "D5/2! A4/2 D5/2 F#5/4! E5/2 D5/2 F#5/2 | A5/2! F#5/2 D5/2 F#5/4! B5/2 A5/4 | G5/2! D5/2 G5/2 B5/4! A5/2 G5/2 B5/2 | C#6/2! A5/2 G5/2 E5/4! G5/2 A5/4 | D6/2! A5/2 F#5/2 A5/4! D6/2 A5/4 | C#6/2! A5/2 F#5/2 A5/4! E5/2 F#5/4 | G5/2 B5/2 D6/2! B5/2 C#6/2! A5/2 E5/2 G5/2 | F#5/4! A5/2 D6/4! -/2 D6/2'! -/2" })),
      { tr: 'horns', comp: 'X.....x...x.....|X.....x.......x.', lo: 62, n: 3 }, { tr: 'arp', arp: '0123432101234321', lo: 62 }, { tr: 'pad', comp: 'x---------------', lo: 57, n: 3 },
      { tr: 'bass', bass: 'R.8.R.8.R.8.R.8.|R.8.R.8.R.8.5.a.', lo: 31 },
      { tr: 'drums', dr: { K: 'X...X...X...X...', S: '....X.......X...|....X.......X.xx', h: 'x.o.x.o.x.o.x.o.', H: '..x...x...x...x.', C: 'X...............|................|................|................' } },
      { tr: 'perc', dr: { i: 'xoxoxoxoxoxoxoxo', c: '....x.......x...' } }] } },
  form: [{ s: 'A' }], loop: 0,
};

const jingleTracks: Song['tracks'] = {
  drums: { inst: 'drums', g: -5, rev: 0.12 }, bass: { inst: 'slap', g: -6 }, horns: { inst: 'brass', g: -10, rev: 0.25, hp: 180 }, tpt: { inst: 'tpt', g: -10, rev: 0.25, hp: 220 },
  bell: { inst: 'bell', g: -12, rev: 0.35, hp: 400 }, str: { inst: 'strings', g: -15, rev: 0.3 }, bone: { inst: 'bone', g: -9, rev: 0.25 }, mar: { inst: 'marimba', g: -7, rev: 0.2 },
};
/** Finish: first place. */
const win1: Song = { id: 'win1', bpm: 150, key: 'C', tracks: jingleTracks, form: [{ s: 'A' }], loop: -1, sections: { A: { chords: 'C | Ab Bb | C | C', parts: [
  { tr: 'tpt', m: "G4/2' C5/2' E5/2' G5/2! ~/4 E5/2' G5/2' | Ab5/4! C6/4 Bb5/4! D6/4 | E6/12! -/4 | E6/2'! -/14" },
  { tr: 'horns', m: "E4/2' G4/2' C5/2' E5/2 ~/4 C5/2' E5/2' | Eb5/8! F5/8! | G5/12! -/4 | G5/2'! -/14", harm: 2 }, { tr: 'bone', m: "C3/8 C3/8 | Ab2/8 Bb2/8 | C3/12 -/4 | C3/2'! -/14" },
  { tr: 'bell', m: '-/16 | -/16 | C6/1 E6/1 G6/1 C7/1 E6/1 G6/1 C7/1 E7/1 C7/8 | -/16' }, { tr: 'str', comp: 'x---------------|x-------x-------|x-----------....|x-..............', lo: 60, n: 3 },
  { tr: 'bass', bass: 'R.R.R.R-....R.R.|R-..R-..R-..R-..|R-----------....|R-..............', lo: 29 },
  { tr: 'drums', dr: { k: 'X.x.x.X.....x.x.|X...x...X...x...|X...............|X...............', s: 'x.x.x.X.....x.xx|X..xX..xX.xxXXXX|X.......o.o.xxXX|X...............', C: '......x.........|................|X...............|X...............' } }] } } };
/** Finish: on the podium. */
const win2: Song = { id: 'win2', bpm: 144, key: 'C', tracks: jingleTracks, form: [{ s: 'A' }], loop: -1, sections: { A: { chords: 'F G | C | C', parts: [
  { tr: 'tpt', m: "A4/2' C5/2' F5/4! B4/2' D5/2' G5/4! | E5/3! G5/3 C6/10! | -/16" }, { tr: 'horns', m: "F4/2' A4/2' C5/4 G4/2' B4/2' D5/4 | C5/3 E5/3 G5/10! | -/16", harm: 1 },
  { tr: 'mar', m: '-/16 | -/8 G5/2 E5/2 C5/2 E5/2 | G5/4 -/12' }, { tr: 'bass', bass: 'R...R...R...R...|R-------........|................', lo: 29 },
  { tr: 'drums', dr: { k: 'X...x...X...x...|X.....x.........|................', s: '....x.......x.xx|X.....X.........|................', C: '................|......x.........|................' } }] } } };
/** Finish: last place, a comic slide. */
const lose: Song = { id: 'lose', bpm: 108, key: 'C', swing: [8, 0.62], tracks: jingleTracks, form: [{ s: 'A' }], loop: -1, sections: { A: { chords: 'Fm6 | Dm7b5 G7 | C6', parts: [
  { tr: 'bone', m: "Ab3/4 G3/4 Gb3/4 F3/4 | ~/4 -/4 G3/2' G3/2' -/4 | C3/4! -/12", oct: 0 }, { tr: 'mar', m: "-/16 | -/8 B4/2' D5/2' -/4 | E5/4! -/12", harm: 1 },
  { tr: 'bass', bass: 'R---............|........R.R.....|R---............', lo: 29 }, { tr: 'drums', dr: { x: '....x.......x...|....x...x.x.....|................', k: '................|................|x...............', C: '................|................|o...............' } }] } } };

export const SONGS: Record<string, Song> = { menu, meadow, harbor, neon, results, star, win1, win2, lose };

/** Extra percussion for the final stretch, added on top of any song's groove. */
export const HOT: Record<string, Record<string, string>> = {
  meadow: { i: 'x.x.x.x.x.x.x.x.', c: '....x.......x...' }, harbor: { m: '..x...xx..x...x.', c: '....x.......x...', l: 'x...x...x...x...' }, neon: { i: 'xoxoxoxoxoxoxoxo', l: '..x...x...x...x.', s: 'ooooooooooooooox' },
  menu: { i: 'x.x.x.x.x.x.x.x.' }, results: { i: 'x.x.x.x.x.x.x.x.' }, star: {},
};
