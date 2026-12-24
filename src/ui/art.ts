/** Larger SVG pieces: the logo and the three track postcards. */
import type { ThemeId } from '../core/types';
import { INK } from './icons';

let uid = 0;
const uniq = (s: string) => { const u = '_a' + (++uid); return s.replace(/%/g, u); };

// ───────────── Logo ─────────────
interface Glyph { c: string; x: number; y: number; r: number; s: number; a: string; b: string; d: string }
const YEL = ['#fff27c', '#ffb51d', '#d9730c'], COR = ['#ff9f86', '#f7483f', '#ad1f42'], TUR = ['#86f5e2', '#12b8b0', '#0b7480'];
const g = (c: string, x: number, y: number, r: number, s: number, p: string[]): Glyph => ({ c, x, y, r, s, a: p[0], b: p[1], d: p[2] });
const GLYPHS = [g('Z', 78, 182, -9, 1.08, COR), g('M', 508, 178, -3, 1, TUR), g('I', 617, 181, 4, 1, YEL), g('E', 697, 184, -3, 1, COR), g('S', 793, 181, 5, 1.03, TUR), g('!', 878, 184, 11, 1.12, YEL)];
const EXT = 13;
/** Bubble-letter wordmark. The two O's are the eyes of a cat, with ears above. Needs the display font to be loaded. */
export function logoSvg(cls = 'logo'): string {
  const glyph = (o: Glyph, i: number, n: number, ink: boolean) => {
    const t = (extra: string, dy = 0) => `<text y="${dy}" ${extra}>${o.c}</text>`, big = 176 * o.s;
    let ext = ''; for (let k = EXT; k > 0; k -= 2) ext += t(`fill="${o.d}"`, k);
    return `<g transform="translate(${o.x} ${o.y}) rotate(${o.r})" font-size="${big.toFixed(0)}"><g class="lt" style="--i:${n}">${ink ? t(`fill="${INK}" stroke="${INK}" stroke-width="25" stroke-linejoin="round"`, EXT) + t(`fill="${INK}" stroke="${INK}" stroke-width="25" stroke-linejoin="round"`) + '</g></g>' : `${ext}
      <clipPath id="t${i}%"><text>${o.c}</text></clipPath>${t(`fill="url(#p${i}%)"`)}
      <g clip-path="url(#t${i}%)"><path d="M-90 -170H90V-92Q0 -58 -90 -84Z" fill="#fff" opacity=".34"/><text fill="none" stroke="#fff" stroke-width="7" opacity=".55" x="3" y="4">${o.c}</text><text fill="none" stroke="${o.d}" stroke-width="6" opacity=".5" x="-2" y="-4">${o.c}</text></g></g></g>`}`;
  };
  const eye = (x: number, y: number, rx: number, i: number, ink: boolean) => {
    const e = (dy: number, grow: number, f: string) => `<ellipse cx="0" cy="${dy}" rx="${rx + grow}" ry="${74 + grow}" fill="${f}"/>`;
    let ext = ''; for (let k = EXT; k > 0; k -= 3) ext += e(k, 0, YEL[2]);
    return `<g transform="translate(${x} ${y})"><g class="lt" style="--i:${i}">${ink ? e(EXT, 12.5, INK) + e(0, 12.5, INK) + '</g></g>' : `${ext}${e(0, 0, 'url(#o%)')}<path d="M${-rx + 9} -8C${-rx + 12} -46 -28 -65 4 -65" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".85"/>
      <ellipse rx="${rx - 21}" ry="50" fill="${INK}"/><ellipse cy="1" rx="${rx - 28}" ry="43" fill="url(#i%)"/><g class="pupil"><ellipse cx="6" cy="2" rx="15" ry="35" fill="#170b26"/><circle cx="16" cy="-18" r="11.500" fill="#fff"/><circle cx="-6" cy="22" r="5.500" fill="#fff" opacity=".9"/></g></g></g>`}`;
  };
  const ear = (flip: number, x: number, i: number) => `<g transform="translate(${x} 78) scale(${flip} 1)"><g class="lt" style="--i:${i}"><path d="M-46 14C-50 -26 -44 -58 -30 -72C-24 -78 -16 -76 -10 -70C14 -50 34 -26 44 6Z" fill="${YEL[1]}" stroke="${INK}" stroke-width="13" stroke-linejoin="round"/><path d="M-28 -4C-30 -28 -27 -42 -20 -52C-4 -38 8 -22 16 -6Z" fill="#ff8f9f"/></g></g>`;
  const grads = GLYPHS.map((o, i) => `<linearGradient id="p${i}%" x1="0" y1="0" x2="0" y2="1"><stop offset=".08" stop-color="${o.a}"/><stop offset=".72" stop-color="${o.b}"/></linearGradient>`).join('');
  return uniq(`<svg class="${cls}" viewBox="0 0 940 240" role="img" aria-label="Zoomies!"><defs>${grads}<linearGradient id="o%" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${YEL[0]}"/><stop offset=".8" stop-color="${YEL[1]}"/></linearGradient><radialGradient id="i%" cx=".5" cy=".7" r=".7"><stop offset="0" stop-color="#d8ff7a"/><stop offset="1" stop-color="#38b54a"/></radialGradient></defs>
    <g font-family="'Lilita One',sans-serif" text-anchor="middle">${ear(1, 198, 1)}${ear(-1, 353, 2)}${[true, false].map(k => eye(205, 120, 66, 1, k) + eye(349, 120, 66, 2, k) + GLYPHS.map((o, i) => glyph(o, i, i ? i + 2 : 0, k)).join('')).join('')}</g></svg>`);
}

// ───────────── Track postcards ─────────────
function rnd(seed: number) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const cloud = (x: number, y: number, s: number, o = 1, c = '#fff', sh = '#d5f1fb') => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}"><path d="M-46 16C-64 16 -64 -6 -46 -8C-46 -28 -18 -34 -8 -20C2 -38 36 -34 36 -10C56 -12 60 16 40 16Z" fill="${c}"/><path d="M-46 16C-56 16 -60 9 -58 3C-40 12 30 12 53 2C55 10 50 16 40 16Z" fill="${sh}"/></g>`;
const boxCube = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(-8)"><rect x="-19" y="-19" width="38" height="38" rx="10" fill="#ffc629" stroke="${INK}" stroke-width="4"/><rect x="-14" y="-14" width="28" height="28" rx="6" fill="#ffe48a"/><g fill="#fff" stroke="${INK}" stroke-width="2.500"><path d="M0 0C6 0 10 5 10 9C10 13 5 12 0 11C-5 12 -10 13 -10 9C-10 5 -6 0 0 0Z"/><circle cx="-9" cy="-3" r="3.300"/><circle cx="-3.500" cy="-8" r="3.500"/><circle cx="3.500" cy="-8" r="3.500"/><circle cx="9" cy="-3" r="3.300"/></g></g>`;
const fish = (x: number, y: number, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-14 0C-8 -10 4 -10 9 -1L18 -8V9L9 2C4 10 -8 10 -14 0Z" fill="#ffc22e" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="-6" cy="-1.500" r="1.800" fill="${INK}"/><path d="M-6 -6C-2 -8 2 -7 4 -5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;

function meadow(): string {
  const r = rnd(41); let tufts = '', flowers = '', fence = '';
  for (let i = 0; i < 26; i++) { const x = i * 17 - 4 + r() * 8; tufts += `<path d="M${x} 214q-3 -9 -7 -10q5 0 8 4q0 -7 3 -11q2 6 2 11q3 -4 8 -4q-5 3 -6 10Z"/>`; }
  for (let i = 0; i < 13; i++) { const x = 12 + r() * 380, y = 170 + r() * 26, c = ['#fff', '#ffd84a', '#ff8f9f'][i % 3]; flowers += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${(.6 + r() * .5).toFixed(2)})"><g fill="${c}"><circle cy="-4" r="3.400"/><circle cx="4" r="3.400"/><circle cy="4" r="3.400"/><circle cx="-4" r="3.400"/></g><circle r="2.600" fill="#ff9b1f"/></g>`; }
  for (let i = 0; i < 9; i++) fence += `<rect x="${206 + i * 22}" y="${150 - i * .6}" width="6" height="24" rx="3"/>`;
  const blade = [0, 90, 180, 270].map(a => `<g transform="rotate(${a + 20})"><rect x="-2" y="-46" width="4" height="46" fill="#a5562c"/><rect x="2" y="-44" width="12" height="32" rx="2.500" fill="#fff6e4" stroke="#d9b98c" stroke-width="2"/></g>`).join('');
  return `<defs><linearGradient id="s%" x2="0" y2="1"><stop stop-color="#25b7dd"/><stop offset=".7" stop-color="#b6f0ee"/></linearGradient><linearGradient id="a%" x2="0" y2="1"><stop stop-color="#c3ec57"/><stop offset="1" stop-color="#5fbf3a"/></linearGradient><linearGradient id="b%" x2="0" y2="1"><stop stop-color="#a5e6a0"/><stop offset="1" stop-color="#7bd17c"/></linearGradient><linearGradient id="d%" x2="0" y2="1"><stop stop-color="#ffe9bd"/><stop offset="1" stop-color="#e0a765"/></linearGradient><radialGradient id="u%"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="#fff6b8" stop-opacity=".7"/><stop offset="1" stop-color="#fff6b8" stop-opacity="0"/></radialGradient></defs>
  <rect width="400" height="260" fill="url(#s%)"/><circle cx="318" cy="48" r="86" fill="url(#u%)"/><circle cx="318" cy="48" r="25" fill="#fff8c9"/>
  ${cloud(76, 52, .95)}${cloud(220, 34, .55, .9)}${cloud(196, 88, .42, .8)}
  <path d="M0 134C50 104 90 112 130 128C180 96 240 98 290 122C330 104 370 106 400 118V200H0Z" fill="#a9e6da"/><path d="M0 152C60 122 130 126 180 150C240 120 330 120 400 146V210H0Z" fill="url(#b%)"/>
  <g fill="#5fbf77"><circle cx="30" cy="136" r="13"/><circle cx="46" cy="131" r="16"/><circle cx="62" cy="138" r="12"/></g><g fill="#85d98a"><circle cx="42" cy="126" r="8"/></g>
  <path d="M0 186C70 150 140 160 200 176C270 150 340 152 400 170V226H0Z" fill="url(#a%)"/><path d="M0 186C70 150 140 160 200 176C270 150 340 152 400 170" fill="none" stroke="#e6ff94" stroke-width="4" opacity=".8"/>
  <g transform="translate(118 150)"><path d="M-17 14L-11 -46H11L17 14Z" fill="#fff6e4" stroke="${INK}" stroke-width="3.500"/><path d="M4 -46H11L17 14H7Z" fill="#e7cfa6"/><path d="M-15 -45L0 -66L15 -45Z" fill="#ff6b57" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/><path d="M-6 14V0C-6 -8 6 -8 6 0V14Z" fill="#8a4a2b"/><circle cy="-24" r="4.500" fill="#4ac7dc" stroke="${INK}" stroke-width="2.500"/><g transform="translate(0 -46)">${blade}<circle r="5.500" fill="#ffc629" stroke="${INK}" stroke-width="3"/></g></g>
  <g fill="#fff6e4" stroke="${INK}" stroke-width="2.500">${fence}<path d="M202 157H394V161H202Z" transform="rotate(-1.500 300 160)"/></g>${flowers}
  <path d="M0 214H400V260H0Z" fill="url(#d%)"/><g fill="#c98c4c" opacity=".55"><ellipse cx="50" cy="242" rx="12" ry="4"/><ellipse cx="142" cy="250" rx="16" ry="4"/><ellipse cx="258" cy="240" rx="10" ry="3.500"/><ellipse cx="350" cy="250" rx="15" ry="4"/></g>
  <path d="M0 208H400V222Q390 231 380 222T360 222T340 222T320 222T300 222T280 222T260 222T240 222T220 222T200 222T180 222T160 222T140 222T120 222T100 222T80 222T60 222T40 222T20 222T0 222Z" fill="#7bd441" stroke="${INK}" stroke-width="3.500"/><path d="M0 211H400" stroke="#d7ff7c" stroke-width="4"/><g fill="#5db835">${tufts}</g>
  <g transform="translate(330 208)"><circle cy="-27" r="28" fill="#ff6b57" stroke="${INK}" stroke-width="4"/><path d="M-25 -36C-10 -54 14 -54 25 -40M-27 -26C-10 -46 16 -44 27 -28M-22 -12C-8 -34 14 -34 24 -16M-8 -1C-8 -18 4 -26 18 -26" fill="none" stroke="#b92446" stroke-width="3" stroke-linecap="round"/><ellipse cx="-11" cy="-41" rx="6" ry="3.500" transform="rotate(-35 -11 -41)" fill="#fff" opacity=".85"/><path d="M20 -6C34 6 48 -8 62 -2" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M20 -6C34 6 48 -8 62 -2" fill="none" stroke="#ff6b57" stroke-width="3.500" stroke-linecap="round"/></g>
  ${boxCube(232, 170, .85)}${fish(36, 186)}${fish(68, 172)}${fish(160, 184)}`;
}
function harbor(): string {
  let refl = '', planks = '', crates = '', flags = '';
  [[0, 78, 5], [9, 56, 4.500], [18, 66, 4], [27, 38, 4], [36, 48, 3.500], [45, 24, 3]].forEach(([dy, w, h]) => { refl += `<rect x="${216 - w / 2}" y="${142 + dy}" width="${w}" height="${h}" rx="2"/>`; });
  for (let i = 0; i < 11; i++) planks += `<path d="M${i * 40 - 8} 214V258" />`;
  const crate = (x: number, y: number, s: number, c = '#d9924a') => `<g transform="translate(${x} ${y}) scale(${s})"><rect width="44" height="44" rx="5" fill="${c}" stroke="${INK}" stroke-width="4"/><path d="M7 8H37V36H7Z" fill="none" stroke="#8d4f24" stroke-width="4"/><path d="M8 35L36 9" stroke="#8d4f24" stroke-width="5"/><path d="M5 5H39" stroke="#ffdca0" stroke-width="3" stroke-linecap="round"/></g>`;
  crates = crate(18, 170, 1) + crate(62, 170, 1, '#e8a55c') + crate(38, 130, .93, '#efb36c');
  for (let i = 0; i < 11; i++) { const t = i / 10, x = 170 + t * 240, y = 26 + Math.sin(t * Math.PI) * 26; flags += `<path d="M${x - 8} ${y}L${x + 8} ${y}L${x} ${y + 17}Z" fill="${['#ff6b57', '#fff6e4', '#1fc4b8', '#ffc629'][i % 4]}" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"/>`; }
  let awn = ''; for (let i = 0; i < 6; i++) awn += `<path d="M${252 + i * 25} 140H${277 + i * 25}V166Q${264.5 + i * 25} 180 ${252 + i * 25} 166Z" fill="${i % 2 ? '#fff6e4' : '#ff6b57'}" stroke="${INK}" stroke-width="3"/>`;
  return `<defs><linearGradient id="s%" x2="0" y2="1"><stop stop-color="#ff8f72"/><stop offset=".55" stop-color="#ffc07a"/><stop offset="1" stop-color="#ffe9ae"/></linearGradient><linearGradient id="w%" x2="0" y2="1"><stop stop-color="#5ed0c0"/><stop offset="1" stop-color="#0d8089"/></linearGradient><linearGradient id="d%" x2="0" y2="1"><stop stop-color="#f0b06a"/><stop offset="1" stop-color="#a85f30"/></linearGradient><linearGradient id="m%"><stop stop-color="#fff6b8" stop-opacity=".8"/><stop offset="1" stop-color="#fff6b8" stop-opacity="0"/></linearGradient><radialGradient id="u%"><stop stop-color="#fffbe0"/><stop offset=".3" stop-color="#ffeeb0" stop-opacity=".75"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient></defs>
  <rect width="400" height="150" fill="url(#s%)"/>${cloud(300, 74, .6, .75, '#ffe3c2', '#ffb48f')}${cloud(150, 40, .7, .7, '#ffe3c2', '#ffb48f')}${cloud(120, 92, .4, .6, '#ffe3c2', '#ffb48f')}
  <circle cx="216" cy="118" r="110" fill="url(#u%)"/><circle cx="216" cy="118" r="34" fill="#fffbdf"/>
  <path d="M250 142C280 116 330 112 400 120V146H250Z" fill="#e58f78"/><path d="M0 142C20 128 50 126 78 142Z" fill="#e58f78"/>
  <rect y="138" width="400" height="80" fill="url(#w%)"/><g fill="#fff2b8" opacity=".95">${refl}</g><g stroke="#a6f0de" stroke-width="3" stroke-linecap="round" opacity=".7"><path d="M20 156H46M92 150H112M120 176H150M282 154H300M330 190H372M150 198H170M60 188H84"/></g>
  <path d="M70 146C84 130 142 130 156 146Z" fill="#7c5570"/><g transform="translate(112 134)"><path d="M-14 2L-9 -72H9L14 2Z" fill="#fff6e4" stroke="${INK}" stroke-width="3.500"/><path d="M-12.800 -16L-11.600 -34H11.600L12.800 -16ZM-10.400 -51L-9.300 -68H9.300L10.400 -51Z" fill="#ff5d52"/><rect x="-14" y="-78" width="28" height="7" rx="3" fill="#ffc629" stroke="${INK}" stroke-width="3"/><rect x="-8" y="-93" width="16" height="15" fill="#fff6b8" stroke="${INK}" stroke-width="3"/><path d="M-12 -92L0 -106L12 -92Z" fill="#ff5d52" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M9 -90L110 -114V-66Z" fill="url(#m%)"/></g>
  <g transform="translate(196 172)"><path d="M2 -6V-62L36 -12Z" fill="#fff6e4" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/><path d="M-4 -10V-52L-28 -12Z" fill="#ff8f72" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/><path d="M-36 -6H42C38 8 28 14 16 14H-14C-26 14 -34 6 -36 -6Z" fill="#fff" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/><path d="M-33 1H38" stroke="#1b9a94" stroke-width="5"/></g>
  <g fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M42 60q7 -8 12 0q6 -8 13 0M68 82q5 -6 9 0q4 -6 10 0"/></g>
  <path d="M170 24Q290 82 412 22" fill="none" stroke="${INK}" stroke-width="3"/>${flags}
  <path d="M258 160H396V216H258Z" fill="#b8683c" stroke="${INK}" stroke-width="3.500"/><path d="M270 176H340V216H270Z" fill="#6b3b30"/><path d="M278 204a9 9 0 0 1 18 0zM298 204a9 9 0 0 1 18 0zM318 204a9 9 0 0 1 18 0z" fill="#ff8a4a" stroke="${INK}" stroke-width="2.500"/><path d="M266 203H344V216H266Z" fill="#e8a55c" stroke="${INK}" stroke-width="3"/>${awn}
  ${crates}<path d="M0 212H400V260H0Z" fill="url(#d%)" stroke="${INK}" stroke-width="3.500"/><path d="M0 216H400" stroke="#ffd9a0" stroke-width="4.500"/><g stroke="#7d4322" stroke-width="3" opacity=".75">${planks}<path d="M0 236H400" stroke-width="4"/></g><g fill="#7d4322"><circle cx="10" cy="226" r="2"/><circle cx="90" cy="226" r="2"/><circle cx="170" cy="226" r="2"/><circle cx="250" cy="226" r="2"/><circle cx="330" cy="226" r="2"/></g>
  ${boxCube(228, 190, .8)}${fish(136, 190)}${fish(168, 184, .95)}`;
}
function neon(): string {
  const r = rnd(97); let far = '', mid = '', rain = '', refl = '';
  for (let x = -6; x < 400;) { const w = 24 + r() * 26, h = 60 + r() * 74; far += `<rect x="${x.toFixed(0)}" y="${(212 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" rx="2"/>`; x += w; }
  const bld = (x: number, w: number, h: number, c: string, top = '') => { let s = `<g><rect x="${x}" y="${216 - h}" width="${w}" height="${h}" rx="4" fill="${c}" stroke="#160d33" stroke-width="3"/>${top}`; for (let i = 0; i < Math.floor((w - 12) / 13); i++) for (let j = 0; j < Math.floor((h - 14) / 17); j++) { const q = r(); if (q < .62) s += `<rect x="${x + 9 + i * 13}" y="${216 - h + 11 + j * 17}" width="7.500" height="10" rx="1.500" fill="${q < .2 ? '#ffcf5a' : q < .34 ? '#5ef0ee' : q < .44 ? '#ff7fc4' : '#46378f'}" opacity="${q < .44 ? .95 : .8}"/>`; } return s + '</g>'; };
  mid = bld(-10, 66, 128, '#2e2270') + bld(62, 50, 88, '#3a2a86') + bld(292, 58, 152, '#2b1f6b') + bld(346, 64, 104, '#3b2b8a') + bld(196, 56, 98, '#33257a') + bld(118, 40, 116, '#291d66');
  for (let i = 0; i < 46; i++) { const x = r() * 430, y = r() * 230; rain += `M${x.toFixed(0)} ${y.toFixed(0)}l-5 ${(14 + r() * 8).toFixed(0)}`; }
  ([[86, '#ff4fb4', 46], [160, '#46f2ee', 34], [226, '#ffb63a', 40], [318, '#ff4fb4', 40], [368, '#46f2ee', 34]] as [number, string, number][]).forEach(([x, c, w]) => { refl += `<g fill="${c}"><rect x="${x - w / 2}" y="222" width="${w}" height="4" rx="2" opacity=".85"/><rect x="${x - w * .36}" y="230" width="${w * .72}" height="3.500" rx="2" opacity=".55"/><rect x="${x - w * .24}" y="238" width="${w * .48}" height="3" rx="1.500" opacity=".35"/></g>`; });
  const tube = (d: string, c: string, w = 4.500) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${c}" stroke-width="${w * 4.500}" opacity=".16"/><path d="${d}" stroke="${c}" stroke-width="${w * 2.300}" opacity=".32"/><path d="${d}" stroke="${c}" stroke-width="${w}"/><path d="${d}" stroke="#fff" stroke-width="${w * .36}" opacity=".9"/></g>`;
  return `<defs><linearGradient id="s%" x2="0" y2="1"><stop stop-color="#160f45"/><stop offset=".55" stop-color="#4a2596"/><stop offset="1" stop-color="#d8409f"/></linearGradient><radialGradient id="u%"><stop stop-color="#fff3d8"/><stop offset=".34" stop-color="#ffc3e2"/><stop offset=".36" stop-color="#ff7fd0" stop-opacity=".45"/><stop offset="1" stop-color="#ff5fc0" stop-opacity="0"/></radialGradient><linearGradient id="d%" x2="0" y2="1"><stop stop-color="#4b3aa3"/><stop offset="1" stop-color="#1d1450"/></linearGradient></defs>
  <rect width="400" height="260" fill="url(#s%)"/><g fill="#fff"><circle cx="40" cy="26" r="1.600"/><circle cx="108" cy="16" r="1.300"/><circle cx="150" cy="40" r="1.700"/><circle cx="280" cy="20" r="1.500"/><circle cx="370" cy="34" r="1.700"/><circle cx="330" cy="14" r="1.200"/></g>
  <circle cx="212" cy="76" r="104" fill="url(#u%)"/><path d="M190 74C205 70 215 82 236 72M196 90C206 88 212 94 224 91" stroke="#f79fd0" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6"/>
  <g fill="#6f35ab" opacity=".75">${far}</g>${mid}
  <g transform="translate(322 40)"><rect x="-26" y="14" width="4" height="14" fill="#160d33"/><rect x="22" y="14" width="4" height="14" fill="#160d33"/>${tube('M-22 6C-24 -8 -22 -18 -19 -25L-8 -16C-3 -18 3 -18 8 -16L19 -25C22 -18 24 -8 22 6C20 18 10 22 0 22C-10 22 -20 18 -22 6ZM-9 -1V5M9 -1V5M-4 11Q0 15 4 11', '#ff4fb4')}</g>
  <g transform="translate(86 112)">${tube('M-24 0C-14 -16 6 -16 14 -2L28 -12V14L14 4C6 18 -14 18 -24 0Z', '#46f2ee')}<circle cx="-11" cy="-2" r="2.400" fill="#fff"/></g>
  <g transform="translate(226 146)"><rect x="-13" y="-26" width="26" height="56" rx="6" fill="#1a1046" stroke="#ffb63a" stroke-width="3.500"/>${tube('M0 -17V4M-7 -4L0 4L7 -4M-7 8L0 16L7 8', '#ffb63a', 4)}</g>
  <path d="M26 88V64M20 70H32M22 64H30" stroke="#160d33" stroke-width="4" stroke-linecap="round"/><circle cx="26" cy="61" r="3" fill="#ff5a5a"/>
  <g transform="translate(372 112)"><path d="M-14 0L-12 -26H12L14 0Z" fill="#7a4b9c" stroke="#160d33" stroke-width="3"/><path d="M-17 -26L0 -40L17 -26Z" fill="#a35fc0" stroke="#160d33" stroke-width="3" stroke-linejoin="round"/><path d="M-13 -9H13M-12.500 -18H12.500" stroke="#160d33" stroke-width="2.500" opacity=".6"/></g>
  <path d="M0 212H400V260H0Z" fill="url(#d%)" stroke="#160d33" stroke-width="3.500"/><path d="M0 215.500H400" stroke="#7ff6f2" stroke-width="4.500"/>${refl}
  <path d="${rain}" stroke="#bfe6ff" stroke-width="1.800" stroke-linecap="round" opacity=".45"/>
  ${boxCube(162, 178, .85)}${fish(36, 190)}${fish(272, 190)}${fish(302, 178)}`;
}
export function themeArt(t: ThemeId): string {
  const body = { meadow, harbor, neon }[t]();
  return uniq(`<svg class="art" viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${body}</svg>`);
}
