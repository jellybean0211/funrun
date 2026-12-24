/**
 * Fishbone Harbor, golden hour. Depth plan (z): −6…−18 fish quay (chunks), −24…−48 boats, −46…−68 container port, −62 lighthouse, −96 steamer,
 * −130 hill town, −200 islands, sky. In front: a low mooring rail. The sea lies at y −9 everywhere; the quay follows the height of the course.
 */
import * as THREE from 'three';
import { rng } from '../render/kit';
import type { EnvView } from '../core/types';
import { tier } from './props-lib';
import { finishEnv, margin, scatter, setRim, skyEnvMap, sunRig, type EnvCtx, type Item } from './common';
import { Geo, Glow, Strips, TILES, glowMaterial, layerArray, lodOf, sceneryMaterial, type Layer, type V3 } from './props-lib';
import { cloudTexture, paintedSky } from './props-sky';
import { water } from './harbor-water';
import * as P from './harbor-props';
import { T, WATER_Y, PALS } from './harbor-props';

const LEN = 36, DECK = 0.95;

// ───────────── signs ─────────────
function signLayer(rows: [string, string, string, string][]): Layer { // text, background, ink, icon
  return { sign: true, draw: (c, h, s) => rows.forEach(([txt, bg, ink, icon], i) => {
    const y = (i * s) / 4, H = s / 4, m = s * 0.012; c.fillStyle = bg; c.fillRect(0, y, s, H); c.strokeStyle = ink; c.lineWidth = s * 0.008; c.beginPath(); c.roundRect(m * 1.6, y + m * 1.6, s - m * 3.2, H - m * 3.2, s * 0.03); c.stroke();
    for (let k = 0; k < 30; k++) { c.fillStyle = `rgba(70,30,20,${0.03 + (k % 5) * 0.012})`; c.fillRect((k * 137) % s, y + ((k * 53) % H), s * 0.16, 1.5); }
    c.font = `${H * 0.6}px "Lilita One", "Arial Black", sans-serif`; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = ink;
    const cx = icon ? s * 0.57 : s * 0.5, w = s * (icon ? 0.7 : 0.86); c.save(); const tw = c.measureText(txt).width, k = Math.min(1, w / tw); c.translate(cx, y + H * 0.54); c.scale(k, 1); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillText(txt, s * 0.004, s * 0.007); c.fillStyle = ink; c.fillText(txt, 0, 0); c.restore();
    if (icon) { const x = s * 0.12, yy = y + H / 2, R = H * 0.27; c.fillStyle = ink; c.beginPath();
      if (icon === 'fish') { c.ellipse(x - R * 0.15, yy, R, R * 0.6, 0, 0, 7); c.moveTo(x + R * 0.6, yy); c.lineTo(x + R * 1.35, yy - R * 0.6); c.lineTo(x + R * 1.15, yy); c.lineTo(x + R * 1.35, yy + R * 0.6); c.fill(); c.fillStyle = bg; c.beginPath(); c.arc(x - R * 0.65, yy - R * 0.1, R * 0.12, 0, 7); c.fill(); }
      else if (icon === 'paw') { c.ellipse(x, yy + R * 0.35, R * 0.62, R * 0.5, 0, 0, 7); c.fill(); for (const [a, b] of [[-0.75, -0.2], [-0.28, -0.62], [0.28, -0.62], [0.75, -0.2]]) { c.beginPath(); c.ellipse(x + a * R, yy + b * R, R * 0.22, R * 0.3, 0, 0, 7); c.fill(); } }
      else { c.arc(x, yy, R * 0.8, 0, 7); c.fill(); for (const q of [-1, 1]) { c.beginPath(); c.moveTo(x + q * R * 0.78, yy - R * 0.1); c.lineTo(x + q * R * 0.72, yy - R * 1.15); c.lineTo(x + q * R * 0.1, yy - R * 0.72); c.fill(); c.fillStyle = bg; c.beginPath(); c.ellipse(x + q * R * 0.32, yy - R * 0.05, R * 0.11, R * 0.17, 0, 0, 7); c.fill(); c.fillStyle = ink; } } }
    h.fillStyle = '#fff'; h.fillRect(0, y, s, H);
  }) };
}
const LAYERS: Layer[] = [TILES.plain, TILES.planks, TILES.plaster, TILES.brick, TILES.corr, TILES.shingle, TILES.metal, TILES.concrete, TILES.plain, TILES.net, TILES.stripes,
  signLayer([['MEOW MARKET', '#fff0d6', '#d64f42', 'fish'], ['FISH & CHIRPS', '#2c8088', '#fff3de', 'fish'], ['BAIT & WAIT', '#f3b04a', '#6a2f2a', 'paw'], ['THE SALTY PAW', '#d9584a', '#fff3de', 'paw']]),
  signLayer([['NINE KNOTS', '#fff0d6', '#2c6f7c', 'cat'], ['CATNAP INN', '#3d6f8a', '#ffe2a0', 'cat'], ['PURR SEINE NETS', '#f7e2bd', '#8a4030', 'paw'], ['PORT OF FISHBONE', '#23606c', '#ffe6bd', 'fish']])];

// ───────────── quay ─────────────
function deck(g: Geo, x0: number, x1: number, z0: number, z1: number, y = 0, tyres = true): void {
  const w = x1 - x0, d = z0 - z1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sec = Math.max(1, Math.round(w / 9));
  for (let i = 0; i < sec; i++) { const sw = w / sec; g.box(x0 + sw * (i + 0.5), y - 0.3, cz, d, 0.3, sw - 0.03, { c: '#8f6b52', t: g.pick(['#c59f78', '#cda680', '#bd9670']), L: T.planks, u: 0.3, r: 0.8 }, 0.04, Math.PI / 2); }
  g.boxc(cx, y - 0.42, z0 + 0.04, w, 0.62, 0.3, { c: '#6d4d3e', t: '#a87f5c', L: T.planks, u: 0.3 }, 0.06); g.boxc(cx, y + 0.06, z0 - 0.02, w, 0.16, 0.34, { c: '#e2c496', L: T.planks, u: 0.4 }, 0.05);
  const n = Math.max(1, Math.round(w / 4.5));
  for (let i = 0; i <= n; i++) {
    const x = x0 + 0.25 + (i / n) * (w - 0.5); P.piling(g, x, z0 + 0.28, y + (i % 2 ? 0.1 : 0.75), 24, 0.21); if (g.fine) P.piling(g, x, z1 + 0.5, y - 0.3, 24, 0.2, false);
    if (i < n) { const X = x + (w - 0.5) / n; for (const s of g.fine ? [0, 1] : [0]) g.rod(s ? x : X, y - 0.9, z0 + 0.22 - s * 0.2, s ? X : x, y - 4.4, z0 + 0.22 - s * 0.2, 0.09, { c: '#6d4d3e', t: '#8a6750' }, 5); g.boxc((x + X) / 2, y - 4.6, z0 + 0.1, X - x, 0.24, 0.2, { c: '#6d4d3e' }, 0.05); }
    if (tyres && i < n && g.rand() < 0.6) { const X = x + (w / n) * 0.5; P.tyre(g, X, y - 0.75, z0 + 0.36, 0.4); g.rod(X, y - 0.3, z0 + 0.3, X, y + 0.1, z0 + 0.12, 0.03, { c: '#d9bd8c' }, 4); }
  }
}
function stall(g: Geo, x: number, y: number, z: number, w: number, col: string, gl: Glow, sign?: string): void {
  g.in(x, y, z, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.cyl(sx * (w / 2 - 0.1), 0, sz * 0.95 - 0.1, 0.075, 0.065, sz > 0 ? 2.35 : 2.9, { c: '#8a5f45', t: '#c99a6e' }, 7);
    P.awning(g, 0, 2.95, -1.1, w + 0.2, 2.5, col, '#fff4e2', 0.62);
    g.box(0, 0, 0.35, w - 0.1, 0.85, 1.0, { c: '#3f8790', t: '#5fb0b0', L: T.planks, ao: 0.4, u: 0.45 }, 0.06); g.boxc(0, 0.9, 0.35, w + 0.05, 0.1, 1.14, { c: '#f0d2a0', L: T.planks }, 0.04);
    const n = Math.floor(w / 1.15); for (let i = 0; i < n; i++) P.fishCrate(g, (i + 0.5 - n / 2) * 1.12, 0.94, 0.42, 1.0, 0.85, 0, g.pick(['#7fb7c4', '#f0d2a0', '#e8806a']));
    for (let i = 0; i < n; i++) { const X = (i + 0.5 - n / 2) * 1.12; g.rod(X, 2.5, 0.2, X, 2.05, 0.2, 0.015, { c: '#5a4a48' }, 3); P.fish(g, X, 1.72, 0.2, 0.72, g.pick(['#ff9a78', '#8ccfd8', '#ffc574']), Math.PI / 2 + 3.14, 0, 0.03); }
    P.lantern(g, w / 2 - 0.35, 1.95, 0.8, 1); gl.halo(x + w / 2 - 0.35, y + 2, z + 0.95, 1.2, '#ffb050', 0.4); if (g.rand() < 0.8) P.mouse(g, w * 0.2, 0.62, -0.35, 1.4, 0.05);
    if (sign) P.sign(g, sign, 0, 3.3, -0.75, Math.min(3.4, w * 0.85));
  });
}
type ChunkFn = (g: Geo, gl: Glow) => void;
const Z0 = -6.2;
const QUAY: ChunkFn[] = [
  (g, gl) => { // fish market
    deck(g, 0.4, 25, Z0, -17); P.house(g, 5.2, 0, -14.2, { w: 6.6, h: 6.1, d: 4.6, pal: PALS[1], front: true, awn: true, shop: true, sign: 'market', ears: true }, gl);
    P.house(g, 21.4, 0, -14.6, { w: 4.8, h: 4.9, d: 4.4, pal: PALS[0], rise: 1.7, chimney: true, balcony: true }, gl);
    stall(g, 11.3, 0, -12.2, 4.0, '#ef6a55', gl); stall(g, 15.9, 0, -12.6, 3.6, '#2f9a9c', gl);
    P.lampPost(g, 13.7, 0, -8.8, 3.7, gl); P.lampPost(g, 0.8, 0, -8.6, 3.7, gl); P.stringLights(g, [1.3, 3.6, -8.7], [13.7, 3.6, -8.8], 0.8, gl, 11); P.stringLights(g, [13.7, 3.6, -8.8], [23.8, 4.7, -12.2], 0.7, gl, 10);
    for (const [x, z, s, r] of [[18.7, -9.8, 0.95, 0.2], [19.6, -10.1, 0.85, -0.1], [19.1, -9.9, 0.7, 0.5]] as const) P.crate(g, x, s === 0.7 ? 0.93 : 0, z, s, r); P.barrel(g, 9, 0, -10.6); P.barrel(g, 8.2, 0, -10.9, 1, '#5f9aa0'); P.fishCrate(g, 17.2, 0, -9.4, 1.1, 0.8, 0.2);
    P.crowd(g, 3, 9, 0, -7.9, 6); P.crowd(g, 15, 24, 0, -7.7, 7); P.bollard(g, 11, 0.1, Z0 - 0.7); P.gull(g, 5.2, 8.0, -11.9, 1.2, 0.3);
    g.in(30, WATER_Y + 7.4, -12, () => { /* mooring posts in the gap */ for (const x of [-1.6, 1.2, 2.6]) P.piling(g, x, g.r(-1, 1), g.r(-0.4, 1.4), 22, 0.22); });
  },
  (g, gl) => { // drying yard: low and open, the sea and the port show above it
    deck(g, -0.2, 36.2, Z0, -13.5); P.dryingRack(g, 5, 0, -10.6, 5.4, 2.5); P.dryingRack(g, 12.4, 0, -11.2, 4.6, 2.3); P.netRack(g, 19.4, 0, -10.4, 4.4, 1.9);
    P.house(g, 29.5, 0, -11.6, { w: 4.2, h: 2.9, d: 3.4, pal: PALS[2], front: true, rise: 1.9, ears: true, sign: 'net' }, gl);
    P.lampPost(g, 16, 0, -8.6, 3.7, gl); P.lampPost(g, 24.6, 0, -9, 3.7, gl); P.bunting(g, [16, 3.5, -8.6], [24.6, 3.5, -9], 0.7, 16); P.stringLights(g, [1, 3.4, -12.8], [16, 3.6, -8.7], 0.9, gl, 14); P.piling(g, 1, -12.8, 3.5, 4, 0.12);
    P.barrel(g, 23.2, 0, -10.8, 1, '#c9705a'); P.barrel(g, 22.5, 0, -10.2); P.coil(g, 8.8, 0, -8.4, 1.1); P.lifering(g, 24.6, 1.5, -8.86, 1); for (let i = 0; i < 4; i++) P.buoy(g, 33 + (i % 2) * 0.6, 0, -9.6 - i * 0.35, 0.95, i % 2 ? '#f5b84e' : '#ef5f4c', 0.15);
    P.crowd(g, 9, 15, 0, -7.8, 5); P.crowd(g, 25.6, 34, 0, -7.7, 7); P.gull(g, 7.8, 2.6, -10.6, 1.1, 2.6); P.gull(g, 20.4, 0.86, Z0 + 0.28, 1.1); P.bollard(g, 18, 0.1, Z0 - 0.7); P.crate(g, 34.8, 0, -11.6, 1, 0.3);
  },
  (g, gl) => { // tall narrow houses
    deck(g, 0.6, 31, Z0, -18.2); P.house(g, 4.4, 0, -14.6, { w: 4.4, h: 8.2, d: 4.6, pal: PALS[3], front: true, awn: true, sign: 'inn', ears: true }, gl); P.house(g, 9.3, 0, -15.2, { w: 4.6, h: 5.4, d: 4.4, pal: PALS[4], rise: 1.8, chimney: true }, gl);
    P.house(g, 14.2, 0, -14.4, { w: 4.4, h: 6.2, d: 4.6, pal: PALS[5], front: true, awn: true, shop: true, sign: 'rope' }, gl); P.house(g, 25.4, 0, -14.6, { w: 6.4, h: 4.6, d: 4.6, pal: PALS[0], rise: 2, ears: true, shop: true, awn: true, sign: 'chips' }, gl);
    P.stringLights(g, [6.4, 5.6, -11.8], [22.6, 4.6, -12], 1.1, gl, 15); P.lampPost(g, 19.4, 0, -9, 3.7, gl); P.bunting(g, [16.3, 5.2, -11.9], [22.3, 4.3, -12.1], 0.8, 11);
    P.barrel(g, 11.4, 0, -11.8); P.barrel(g, 12, 0, -11.2, 0.9, '#5f9aa0'); P.crate(g, 18.4, 0, -12.6, 1.1, 0.2); P.crate(g, 18.6, 1.1, -12.6, 0.8, -0.3); P.fishCrate(g, 20.6, 0, -9.8, 1.1, 0.8); P.fishCrate(g, 20.7, 0.43, -9.8, 1, 0.75, 0.15, '#e8806a'); P.coil(g, 29.8, 0, -8.2, 1.1);
    P.crowd(g, 2, 10, 0, -7.8, 8); P.crowd(g, 22, 30, 0, -7.8, 7); P.gull(g, 9.5, 7.5, -15.2, 1.2, 0.2); P.bollard(g, 15, 0.1, Z0 - 0.7); P.bollard(g, 20, 0.1, Z0 - 0.7);
  },
  (g, gl) => { // boat shed, two jetties, open water between
    deck(g, 0, 13.4, Z0, -16.4); P.house(g, 6.2, 0, -13.2, { w: 8.2, h: 3.6, d: 4.6, pal: PALS[2], front: true, rise: 2.6, shop: true, sign: 'bait', awn: true, ears: true }, gl); P.barrel(g, 12, 0, -9.8); P.crate(g, 1.2, 0, -9.4, 1, 0.2); P.crowd(g, 3, 11, 0, -7.7, 6);
    deck(g, 27.5, 36.2, Z0, -14, 0, true); P.netRack(g, 30.6, 0, -10.6, 4.2, 1.9); P.lampPost(g, 34.6, 0, -8.8, 3.7, gl); P.crowd(g, 29, 35, 0, -7.7, 4); P.dryingRack(g, 33.6, 0, -12.4, 3.4, 2.3); P.coil(g, 28.4, 0, -8.8);
    for (let i = 0; i < 7; i++) P.piling(g, 15.4 + i * 1.75, -8.2 - g.rand() * 4.5, g.r(-1.8, 1.0), 22, g.r(0.18, 0.27)); P.gull(g, 15.4, 1.1, -10.1, 1.1); g.rope([13.4, 0.2, -7], [27.5, 0.2, -7], 1.5, 0.05, { c: '#d9bd8c' }, 14, 5); for (let i = 0; i < 5; i++) P.buoy(g, 16 + i * 2.2, -1.15 - 0.8 * Math.sin(((i + 1) / 6) * 3.1), -7, 0.62, i % 2 ? '#f5b84e' : '#ef5f4c');
    P.lampPost(g, 12.6, 0, -8.4, 3.7, gl); P.stringLights(g, [12.6, 3.6, -8.4], [34.6, 3.6, -8.8], 1.9, gl, 20);
  },
  (g, gl) => { // stilt houses over the water with bridges
    for (const [x, y, p, w] of [[5.4, 0.2, 5, 5], [17, 0.7, 3, 5.6], [28.8, 0, 1, 5.2]] as const) { deck(g, x - w / 2 - 1.2, x + w / 2 + 1.2, -7.4, -16, y); P.house(g, x, y, -13.2, { w, h: x > 10 && x < 20 ? 5.3 : 3.4, d: 4.2, pal: PALS[p], front: x > 10 && x < 20, rise: 2, chimney: x < 10, ears: x > 10, awn: x > 10 && x < 20, balcony: x > 10 && x < 20 }, gl); }
    for (const [a, b, ya, yb] of [[9.1, 13, 0.2, 0.7], [21, 25, 0.7, 0]] as const) { const n = 9; for (let i = 0; i <= n; i++) { const k = i / n; g.boxc(a + (b - a) * k, ya + (yb - ya) * k - 0.6 * 4 * k * (1 - k) * 0.5, -9.4, 0.36, 0.09, 1.7, { c: '#d3ab82', L: T.planks, w: 0.02 }, 0.03); } for (const z of [-8.6, -10.2]) g.rope([a, ya + 0.95, z], [b, yb + 0.95, z], 0.4, 0.035, { c: '#d9bd8c' }, 8); }
    P.stringLights(g, [7.8, 3.3, -11], [14.4, 4.4, -11], 0.8, gl, 8); P.stringLights(g, [19.8, 4.4, -11], [26.6, 3.2, -11], 0.8, gl, 8);
    P.crowd(g, 3, 8.4, 0.2, -8.3, 4); P.crowd(g, 14.4, 20, 0.7, -8.3, 5); P.crowd(g, 26, 32, 0, -8.3, 5); P.netRack(g, 32.6, 0, -11.6, 1.6, 1.8); P.fishCrate(g, 3, 0.2, -9.8, 1.1, 0.8); P.barrel(g, 20.4, 0.7, -10.4, 1, '#5f9aa0'); P.buoy(g, 14.2, 0.7, -9.8, 1); for (const x of [10.4, 11.6, 22.4, 23.8]) P.piling(g, x, -12 + (x % 1), g.r(-2, 0.6), 22, 0.2);
  },
];
const PORT_Y = WATER_Y + 2.6, PLEN = 84;
const PORT: ChunkFn[] = [
  (g, gl) => { // container terminal with a crane
    pier(g, 4, 62, -46, -66); g.in(44, PORT_Y, -53, () => P.crane(g, '#ef6a55', 21));
    stacks(g, 9, 32, [3, 4, 2, 4]); stacks(g, 54, 60, [2]); g.in(70, 0, -56, () => silo(g)); g.in(77, 0, -58, () => silo(g, 0.8)); pier(g, 65, 82, -48, -64); gl.halo(44, PORT_Y + 27.3, -52.6, 5, '#ff5a4a', 0.5, 1.5);
  },
  (g, gl) => { // warehouses and a small crane
    pier(g, 0, 50, -48, -66); for (let i = 0; i < 3; i++) P.house(g, 9 + i * 12.4, PORT_Y, -57, { w: 11.5, h: 6.2 + (i % 2), d: 9, pal: PALS[[4, 0, 2][i]], front: true, rise: 3.2, tile: T.corr, ears: i === 1 }); P.sign(g, 'port', 21.4, PORT_Y + 6.2, -52.2, 8.4); g.in(44, PORT_Y, -54, () => P.crane(g, '#f0b04c', 17), 0.1); gl.halo(44, PORT_Y + 22, -53, 4, '#ff5a4a', 0.5, 1.5); stacks(g, 2, 14, [1, 2], -50.5);
  },
];
function pier(g: Geo, x0: number, x1: number, z0: number, z1: number): void {
  const w = x1 - x0, cx = (x0 + x1) / 2; g.box(cx, PORT_Y - 4.5, (z0 + z1) / 2, w, 4.5, z0 - z1, { c: '#6f665f', t: '#c7b6a0', L: T.concrete, u: 0.16 }, 0.25); g.boxc(cx, PORT_Y - 0.25, z0 + 0.1, w + 0.2, 0.6, 0.5, { c: '#f0d9b0' }, 0.12);
  for (let x = x0 + 2; x < x1; x += 4.5) { P.tyre(g, x, PORT_Y - 1.3, z0 + 0.25, 0.7); if (g.fine) P.bollard(g, x + 2, PORT_Y, z0 - 1, 1.4); }
}
function stacks(g: Geo, x0: number, x1: number, hs: number[], z = -52): void {
  const n = Math.floor((x1 - x0) / 6.4) + 1; for (const row of g.fine ? [0, 1] : [0]) for (let i = 0; i < n; i++) { const h = hs[(i + row * 2) % hs.length] + row; for (let k = 0; k < h; k++) P.container(g, x0 + i * 6.4 + g.r(-0.12, 0.12), PORT_Y + k * 2.44, z - row * 3, g.pick(P.BOXC), 6, 0, row === 0 && g.rand() < 0.4); }
}
function silo(g: Geo, s = 1): void { g.lathe(0, PORT_Y, 0, [[3 * s, 0], [3 * s, 9 * s], [2.4 * s, 10.4 * s], [0.6 * s, 11 * s], [0, 11 * s]], { c: '#e9d3b0', t: '#fff4e0', L: T.metal, u: 0.2, r: 0.5 }, 20); for (const y of [2, 5, 8]) g.lathe(0, PORT_Y + y * s, 0, [[3 * s, 0], [3.12 * s, 0.05], [3.12 * s, 0.4], [3 * s, 0.45]], { c: '#ef6a55' }, 20); g.in(0, PORT_Y + 6.4 * s, 3.02 * s, () => P.catFace(g, 0, 0, 0, 2.6 * s)); P.ears(g, 0, PORT_Y + 9.4 * s, 1 * s, 4.4 * s, '#fff4e0'); }

function hillTown(g: Geo, seed: number): void { // 150 long at z ≈ −130
  const f = (x: number) => 9 * Math.pow(Math.sin((x / 150) * Math.PI), 0.7) * (0.65 + 0.35 * Math.sin(x * 0.075 + seed * 2)) - 1.2, prof = (x: number, v: number) => WATER_Y - 0.5 + (f(x) + 1.5) * Math.pow(Math.sin(v * Math.PI * 0.5), 0.75) * 1.35;
  g.sheet((u, v) => [u * 150, prof(u * 150, v), -112 - v * 34], g.fine ? 36 : 20, g.fine ? 7 : 4, { c: '#7c8a5c', t: '#b9b87a', L: T.concrete, r: 0.95 }, 16, 4);
  const rows = g.fine ? 4 : 2;
  for (let r = 0; r < rows; r++) for (let x = 16 + g.rand() * 6; x < 136; x += g.r(4.2, 8)) {
    const v = 0.12 + r * (g.fine ? 0.2 : 0.34), y = prof(x, v) - 0.4; if (y < WATER_Y + 1) continue; const w = g.r(3, 4.6), h = g.r(2.6, 5), p = g.pick(PALS), z = -112 - v * 34;
    g.box(x, y, z, w, h, 3.4, { c: p.wall, t: p.wallTop, ao: 0.3 }, 0); const rs = 1.5; for (const s of [-1, 1]) g.boxc(x + s * w * 0.27, y + h + rs * 0.42, z, w * 0.68, 0.3, 4, { c: p.roof, t: p.roofTop }, 0, 0, -s * 0.62); g.slab([[-w / 2, 0], [w / 2, 0], [0, rs]], 3.2, { c: p.wallTop }, 0, x, y + h, z);
    for (let i = 0; i < 2; i++) for (let k = 0; k < Math.floor(h / 1.7); k++) g.face(x + (i - 0.5) * w * 0.45, y + 1.1 + k * 1.6, z + 1.75, 0.7, 0.9, { c: '#ffb860', e: g.rand() < 0.6 ? 1.4 : 0.1 });
    if (g.rand() < (g.fine ? 0.5 : 0.2)) P.tree(g, x + 3.2, y + 0.2, z + 1, g.r(1.6, 2.6));
  }
}
function islands(g: Geo): void { for (const [x, s, h] of [[0, 34, 9], [46, 20, 6], [-38, 24, 13]] as const) for (let i = 0; i < 6; i++) { const k = i / 6; g.ball(x + (k - 0.5) * s * 1.7 + g.r(-2, 2), -1.5, -g.r(0, 14), s * g.r(0.3, 0.55), h * g.r(0.5, 1.1), 10, { c: '#6a7f78', t: '#9aa07c' }, 11, 6); } }

export function createHarbor(ctx: EnvCtx): EnvView {
  const Q = lodOf(ctx.quality), key = new THREE.Vector3(0.52, 0.72, 0.62), sx = 0.2, sy = 0.052;
  const u = ctx.u, haze = '#f4c0ae'; u.hazeColor.value.set('#efb9ae'); u.hazeSun.value.set('#ffd2a4'); u.hazeSunDir.value.set(sx, sy, -1).normalize(); u.haze.value.set(24, 135, 0.94, 0.25); u.mistColor.value.set('#e9c3ae'); u.mist.value.set(-60, -50, 0, 0); u.blur.value.set(56, 170, 0.85, 0);
  setRim('#ffd09a', 0.55, 2.4);
  paintedSky(ctx, { ramp: [[0, '#ffcfa8'], [0.03, '#ffba98'], [0.062, '#f0b0a4'], [0.1, '#9cc3c4'], [0.17, '#3f9fb4']], sun: { x: sx, y: sy, r: 0.034, color: '#ffe6b4', power: 3, glow: 0.42 },
    clouds: cloudTexture(2048, 256, 5, [0.5, 0.35], { banks: 17, size: [0.1, 0.3], base: [0.16, 0.62] }), lit: '#ffe0c4', shade: '#cf9aa8', edge: '#ffd08a', edgePower: 1.1, cover: 0.95, rise: 0.17 });
  water(ctx, { y: WATER_Y, deep: '#0b7482', shallow: '#33b8ac', horizon: '#f9bd94', sky: '#6fb6bc', sun: { x: sx, color: '#ffc887' }, foam: '#eafff4' });
  const arr = layerArray(LAYERS, Q.tex); ctx.own(arr.tex); if (typeof document !== 'undefined' && document.fonts && !document.fonts.check('32px "Lilita One"')) document.fonts.load('32px "Lilita One"').then(() => arr.redraw(), () => {});
  const opt = { signFrom: 11, cut: 9, bump: ctx.low ? 0 : 0.03, env: 1 };
  const mat = ctx.own(sceneryMaterial(ctx, arr.tex, opt)), matFar = ctx.own(sceneryMaterial(ctx, arr.tex, { ...opt, bump: 0, haze: 0.8 })), glow = ctx.own(glowMaterial(ctx));
  const bob = ctx.own(sceneryMaterial(ctx, arr.tex, { ...opt, vert: 'float bp = uTime * 1.05 + seed * 6.283; float ra = sin(bp * 0.83) * 0.035; vec3 bd = wp.xyz - ip; wp.x += -bd.y * ra; wp.y += bd.x * ra + sin(bp) * 0.16;' }));
  const S = new Strips(ctx.root), rand = rng(3);

  // fish quay, following the course
  const geos = QUAY.map((f, i) => { const g = new Geo(Q.seg * 0.85, Q.fine, 100 + i), gl = new Glow(); f(g, gl); return [g.build(), gl.build()] as const; });
  const seq = [0, 1, 2, 3, 4, 1, 0, 4, 2, 3, 1], from = -72, to = ctx.length + 90;
  const rows = [S.add(geos.map(q => q[0]), mat, LEN, from, to, -18, { cast: true, receive: true, seq, name: 'quay' }), S.add(geos.map(q => q[1]), glow, LEN, from, to, -18, { seq, order: 60 })];
  for (const r of rows) for (const m of r) { m.position.y = Math.max(WATER_Y + 3.4, tier(ctx, m.position.x, LEN) - DECK); m.updateMatrix(); }

  // port
  { const gs = PORT.map((f, i) => { const g = new Geo(Q.seg * 0.8, Q.fine, 200 + i), gl = new Glow(); f(g, gl); return [g.build(), gl.build()] as const; }), a = -margin(-66), b = ctx.length + margin(-66); S.add(gs.map(q => q[0]), matFar, PLEN, a, b, -68, { name: 'port' }); S.add(gs.map(q => q[1]), glow, PLEN, a, b, -68, { order: 60 }); }
  // hill town, islands
  { const gs = [1, 2].map(i => { const g = new Geo(Q.seg, Q.fine, 300 + i); hillTown(g, i); return g.build(); }); S.add([gs[0], null, gs[1], null], matFar, 125, -margin(-146) - 40, ctx.length + margin(-146), -146, { name: 'town' }); }

  // lighthouse with a turning beam, steamer
  const inst = (geo: THREE.BufferGeometry, mt: THREE.Material, list: V3[], ry: (i: number) => number = () => 0, s = 1, name = 'boats') => scatter(ctx, geo, mt, list.map((p, i) => ({ x: p[0], y: p[1], z: p[2], ry: ry(i), s })), { name });
  const spread = (z: number, x0: number, step: number, jit: number): V3[] => { const o: V3[] = []; const m = margin(z); for (let x = x0; x > -m; x -= step) o.unshift([x, WATER_Y, z]); for (let x = x0 + step; x < ctx.length + m; x += step) o.push([x, WATER_Y, z]); return o.map(p => [p[0] + (rand() - 0.5) * jit, p[1], p[2] + (rand() - 0.5) * jit * 0.2] as V3); };
  { const g = new Geo(Q.seg, Q.fine, 7); islands(g); inst(g.build(), matFar, spread(-225, 60, 150, 50), i => (i % 2 ? Math.PI : 0), 1, 'islands'); }
  const lightAt = spread(-72, 34, 190, 0);
  { const g = new Geo(Q.seg, Q.fine, 41), y = P.lighthouse(g); inst(g.build(), matFar, lightAt);
    const b = new Glow(); for (const s of [1, -1]) { b.beam([0, 0, 0], [46 * s, -1.5, 0], 0.7, 6, '#ffe2a0', 0.5); } b.halo(0, 0, 0.5, 6, '#ffd890', 0.9); const bg = b.build()!; const beams = lightAt.map(p => { const m = new THREE.Mesh(bg, glow); m.position.set(p[0], p[1] + y, p[2]); m.renderOrder = 61; ctx.root.add(m); return m; }); ctx.onUpdate((_d, t) => { for (let i = 0; i < beams.length; i++) beams[i].rotation.y = t * 0.55 + i; }); }
  { const g = new Geo(Q.seg, Q.fine, 42); P.steamer(g); inst(g.build(), bob, spread(-98, 78, 230, 10), () => 0); }
  // boats
  { const g = new Geo(Q.seg, Q.fine, 43); P.fishingBoat(g, '#fff6ea', '#ef6a55'); inst(g.build(), bob, spread(-29, 10, 56, 16), i => (i % 2 ? Math.PI + 0.2 : -0.15), 1.25); }
  { const g = new Geo(Q.seg, Q.fine, 44); P.fishingBoat(g, '#2f8f98', '#f5b84e'); inst(g.build(), bob, spread(-38, 41, 78, 20), i => (i % 2 ? -0.2 : Math.PI + 0.15), 1.4); }
  { const g = new Geo(Q.seg, Q.fine, 45); P.tug(g); inst(g.build(), bob, spread(-35, 66, 96, 18), i => (i % 2 ? Math.PI : 0.12), 1.35); }
  { const g = new Geo(Q.seg, Q.fine, 46); P.rowboat(g); inst(g.build(), bob, spread(-21.5, 27, 47, 14), i => i * 2.1, 1.15); }

  gulls(ctx, sceneryMaterial(ctx, arr.tex, { ...opt, side: THREE.DoubleSide, vert: 'float fl = abs(transformed.z); wp.y += sin(uTime * 7.0 + seed * 40.0) * fl * fl * 0.32 * smoothstep(-0.3, 0.5, sin(uTime * 0.7 + seed * 20.0)) + fl * 0.12;' }), Q.seg);
  smoke(ctx, matFar, spread(-98, 78, 230, 10));
  foreground(ctx, S, mat, Q);
  ctx.onUpdate((_d, _t, _f, cam) => S.cull(cam));

  const sun = sunRig(ctx, { dir: key, color: '#ffe8cc', intensity: 2.85, sky: '#cfdcff', floor: '#a08a88', fill: 0.85 });
  const envMap = skyEnvMap(ctx, { top: '#7fc0d0', horizon: '#ffc9a0', floor: '#5a8a8a', sunDir: key, sunColor: '#ffe0b0', panels: [{ dir: [0.4, 0.15, -1], size: 2.4, color: '#ffb878', power: 1.6 }] });
  return finishEnv(ctx, { sun, envMap, fog: new THREE.Fog(haze, 60, 420), look: { exposure: 1, bloom: 0.5, bloomThreshold: 1.05, saturation: 1.08, contrast: 1.05, vignette: 0.22, lift: '#05060c', gain: '#fffaf4' } });
}

function gulls(ctx: EnvCtx, mat: THREE.Material, seg: number): void {
  const n = ctx.low ? 5 : 11, g = new Geo(seg, true, 5); P.flyingGull(g); const im = new THREE.InstancedMesh(g.build(), ctx.own(mat), n), r = rng(9), M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1);
  const A = Array.from({ length: n }, (_, i) => ({ x: (r() - 0.5) * 60, y: 5.2 + r() * 4, z: -15 - r() * 34, R: 4 + r() * 7, w: (0.18 + r() * 0.16) * (i % 2 ? 1 : -1), f: r() * 6.28, s: 0.9 + r() * 0.6, d: 0.4 + r() * 0.5 }));
  im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ctx.root.add(im);
  ctx.onUpdate((_d, t, focus, cam) => { for (let i = 0; i < n; i++) { const a = A[i], k = a.f + t * a.w, span = 90, X = a.x + t * a.d, wx = cam.position.x + ((((X - cam.position.x) % span) + span * 1.5) % span) - span / 2; p.set(wx + Math.cos(k) * a.R, focus.y + a.y + Math.max(0, -a.z - 20) * 0.05 + Math.sin(t * 0.6 + a.f) * 0.5, a.z + Math.sin(k) * a.R * 0.5); e.set(-Math.sign(a.w) * 0.35, -k - (a.w > 0 ? Math.PI / 2 : -Math.PI / 2), 0); s.setScalar(a.s); im.setMatrixAt(i, M.compose(p, q.setFromEuler(e), s)); } im.instanceMatrix.needsUpdate = true; });
}
/** Puffs from the steamer's funnels, looping in the shader. */
function smoke(ctx: EnvCtx, base: THREE.MeshStandardMaterial, ships: V3[]): void {
  void base; const g = new Geo(1, true, 6); g.ball(0, 0, 0, 1, 0.9, 1, { c: '#e4bcbc', t: '#fff0e4', r: 1, e: 0.3 }, 9, 6); g.ball(0.7, 0.2, 0.1, 0.7, 0.65, 0.7, { c: '#e4bcbc', t: '#fff0e4', r: 1, e: 0.3 }, 8, 5); g.ball(-0.6, 0.15, 0.2, 0.65, 0.6, 0.7, { c: '#e4bcbc', t: '#fff0e4', r: 1, e: 0.3 }, 8, 5);
  const per = ctx.low ? 5 : 9, tex = layerArray([TILES.plain], 4).tex; ctx.own(tex);
  const mat = ctx.own(sceneryMaterial(ctx, tex, { rim: 1.5, vert: 'float st = fract(uTime * 0.045 + seed); float ss = (0.5 + 2.6 * sqrt(st)) * smoothstep(0.0, 0.06, st) * smoothstep(1.0, 0.7, st); wp.xyz = ip + (wp.xyz - ip) * ss + vec3(-st * 17.0, st * 8.5 + sin(st * 9.0 + seed * 30.0) * 0.6, seed * 2.0);' }));
  const it: Item[] = []; for (const s of ships) for (let f = 0; f < 3; f++) for (let k = 0; k < per; k++) it.push({ x: s[0] - 10 + f * 6 + k * 0.013, y: s[1] + 15.8, z: s[2] + k * 0.017 }); scatter(ctx, g.build(), mat, it, { pad: 22, name: 'smoke' });
}
/** Mooring rail along the bottom edge: keeps to the lowest tenth of the frame whatever the camera does. */
function foreground(ctx: EnvCtx, S: Strips, mat: THREE.Material, Q: { seg: number; fine: boolean }): void {
  const grp = new THREE.Group(); ctx.root.add(grp); const c = { c: '#4a3038', t: '#8a5648' };
  const gs = [1, 2, 3].map(k => { const g = new Geo(Q.seg, Q.fine, 500 + k); for (let i = 0; i < 2; i++) { const x = 6 + i * 13 + g.r(-2, 2); g.cyl(x, -4, 0, 0.26, 0.23, 3.7, { ...c, L: T.planks, u: 0.8 }, 9); g.cyl(x, -0.32, 0, 0.27, 0.22, 0.12, { c: '#c99a6e' }, 9, 0.05); g.torus(x, -0.75, 0, 0.27, 0.06, { c: '#c9a878' }, 12, 5, Math.PI / 2); g.torus(x, -0.88, 0, 0.27, 0.06, { c: '#c9a878' }, 12, 5, Math.PI / 2 + 0.08); }
    g.rope([6, -0.8, 0.1], [19, -0.8, 0.1], 0.7, 0.05, { c: '#b8966a' }, 12, 5); if (k === 1) P.gull(g, 6 + 0.0, -0.95, 0.9, 0.9); if (k === 2) { P.buoy(g, 12, -1.9, 0.1, 1.05, '#d9503f', 0.2); } return g.build(); });
  S.add(gs, mat, 30, -60, ctx.length + 60, 6.4, { parent: grp, name: 'front' });
  ctx.onUpdate((_d, _t, _f, cam) => { grp.position.set(0, cam.position.y - 0.345 * (cam.position.z - 6.4), 6.4); });
}
