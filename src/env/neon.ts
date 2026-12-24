/**
 * Neon Alley, rainy night. Depth plan (z): −6…−18 night-market walkway and its buildings (chunks, following the course), −21…−25 flyover with taxis,
 * −30…−48 middle blocks, −37 night train, −60…−80 and −110…−150 skyline, clouds, moon. In front: a low railing. Below everything glowing mist.
 */
import * as THREE from 'three';
import { rng } from '../render/kit';
import type { EnvView } from '../core/types';
import { finishEnv, margin, setRim, skyEnvMap, sunRig, type EnvCtx, type Item } from './common';
import { Geo, Glow, Strips, TILES, fishShape, glowMaterial, layerArray, lodOf, rrect, sceneryMaterial, tier, type Layer, type V3 } from './props-lib';
import { cloudTexture, paintedSky } from './props-sky';
import * as P from './neon-props';
import { AMBER, CREAM, CYAN, LIME, N, PINK, RED, VIOLET } from './neon-props';
import { holograms, rain, splashes, steam } from './neon-fx';
import { ears, gull } from './harbor-props';

const LEN = 36, DECK = 0.35;

// ───────────── textures ─────────────
type C2 = CanvasRenderingContext2D;
const FONT = '"Lilita One", "Arial Black", sans-serif';
/** Tube lettering: a coloured outline with a pale core; the same drawing in white is the glow mask. */
function neonText(c: C2, h: C2, t: string, x: number, y: number, px: number, w: number, col: string): void {
  for (const k of [c, h]) { k.save(); k.font = `${px}px ${FONT}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.lineJoin = 'round'; const tw = k.measureText(t).width; k.translate(x, y); k.scale(Math.min(1, w / tw), 1);
    if (k === c) { k.strokeStyle = '#07041a'; k.lineWidth = px * 0.2; k.strokeText(t, 0, 0); k.strokeStyle = col; k.lineWidth = px * 0.05; k.strokeText(t, 0, 0); k.fillStyle = col; k.fillText(t, 0, 0); k.strokeStyle = '#fff'; k.lineWidth = px * 0.02; k.globalAlpha = 0.6; k.strokeText(t, 0, 0); } else { k.strokeStyle = '#fff'; k.lineWidth = px * 0.05; k.strokeText(t, 0, 0); k.fillStyle = '#e8e8e8'; k.fillText(t, 0, 0); }
    k.restore(); }
}
function signRows(rows: [string, string, string][]): Layer { // text, tube, frame
  return { sign: true, draw: (c, h, s) => { c.fillStyle = '#150e30'; c.fillRect(0, 0, s, s); rows.forEach(([t, a, b], i) => { const y = (i * s) / 4, H = s / 4; for (const k of [c, h]) { k.strokeStyle = k === c ? b : '#aaa'; k.lineWidth = s * 0.008; k.beginPath(); k.roundRect(s * 0.018, y + s * 0.018, s * 0.964, H - s * 0.036, s * 0.035); k.stroke(); } neonText(c, h, t, s / 2, y + H * 0.55, H * 0.62, s * 0.86, a); }); } };
}
function signCols(cols: [string, string, string][]): Layer {
  return { sign: true, draw: (c, h, s) => { c.fillStyle = '#150e30'; c.fillRect(0, 0, s, s); cols.forEach(([t, a, b], i) => { const W = s / 4, x = i * W; for (const k of [c, h]) { k.strokeStyle = k === c ? b : '#aaa'; k.lineWidth = s * 0.008; k.beginPath(); k.roundRect(x + s * 0.016, s * 0.016, W - s * 0.032, s * 0.968, s * 0.05); k.stroke(); } const st = (s * 0.92) / t.length, px = Math.min(st * 1.05, W * 0.82); [...t].forEach((ch, j) => neonText(c, h, ch, x + W / 2, s * 0.04 + st * (j + 0.55), px, W * 0.7, a)); }); } };
}
/** 8 × 8 windows. */
function windows(lit: number, cols: string[], wall: string, wide: boolean): Layer {
  return { sign: true, draw: (c, h, s, r) => {
    c.fillStyle = wall; c.fillRect(0, 0, s, s); const q = s / 8;
    for (let j = 0; j < 8; j++) { c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(0, j * q, s, q * 0.08); for (let i = 0; i < 8; i++) {
      const on = r() < lit, x = i * q + q * (wide ? 0.08 : 0.2), y = j * q + q * 0.2, w = q * (wide ? 0.84 : 0.6), H = q * 0.6, k = 0.45 + r() * 0.55;
      c.fillStyle = on ? cols[Math.floor(r() * cols.length)] : r() < 0.5 ? '#1d1f4a' : '#2a2c62'; c.fillRect(x, y, w, H);
      if (on) { const gr = c.createLinearGradient(0, y, 0, y + H); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(90,20,60,.35)'); c.fillStyle = gr; c.fillRect(x, y, w, H); const v = Math.round(255 * k); h.fillStyle = `rgb(${v},${v},${v})`; h.fillRect(x, y, w, H);
        if (r() < 0.35) { c.fillStyle = 'rgba(60,20,70,.55)'; const a = r() < 0.5 ? x : x + w * 0.62; c.fillRect(a, y, w * 0.38, H); }
        if (r() < 0.12) { c.fillStyle = '#2a1a44'; const cx = x + w * 0.5, cy = y + H * 0.72, R = q * 0.13; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill(); for (const e of [-1, 1]) { c.beginPath(); c.moveTo(cx + e * R, cy); c.lineTo(cx + e * R * 0.9, cy - R * 1.7); c.lineTo(cx + e * R * 0.1, cy - R * 0.8); c.fill(); } } }
      c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x, y + H, w, q * 0.04); if (!wide) { c.fillStyle = 'rgba(10,8,30,.5)'; c.fillRect(x + w * 0.48, y, w * 0.05, H); }
    } } } };
}
const poster: Layer = { sign: true, draw: (c, h, s) => { // four ads
  const ad = (i: number, bg: [string, string], f: (k: C2) => void) => { const x = (i % 2) * s / 2, y = Math.floor(i / 2) * s / 2, g = c.createLinearGradient(x, y, x + s / 4, y + s / 2); g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]); c.fillStyle = g; c.fillRect(x, y, s / 2, s / 2); h.fillStyle = '#b0b0b0'; h.fillRect(x, y, s / 2, s / 2); c.save(); c.translate(x + s / 4, y + s / 4); c.scale(s / 512, s / 512); f(c); c.restore(); };
  const txt = (k: C2, t: string, y: number, px: number, col: string) => { k.font = `${px}px ${FONT}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = 'rgba(20,0,40,.45)'; k.fillText(t, 3, y + 4); k.fillStyle = col; k.fillText(t, 0, y); };
  const cat = (k: C2, x: number, y: number, R: number, col: string) => { k.fillStyle = col; k.beginPath(); k.ellipse(x, y, R * 1.12, R, 0, 0, 7); k.fill(); for (const e of [-1, 1]) { k.beginPath(); k.moveTo(x + e * R * 1.05, y - R * 0.2); k.lineTo(x + e * R * 0.95, y - R * 1.45); k.lineTo(x + e * R * 0.2, y - R * 0.85); k.fill(); } k.fillStyle = '#2a1238'; for (const e of [-1, 1]) { k.beginPath(); k.ellipse(x + e * R * 0.42, y, R * 0.13, R * 0.2, 0, 0, 7); k.fill(); } k.fillStyle = '#ff7a9a'; k.beginPath(); k.ellipse(x, y + R * 0.3, R * 0.1, R * 0.07, 0, 0, 7); k.fill(); };
  ad(0, ['#ff4fa0', '#7a2fd0'], k => { cat(k, 0, 25, 62, '#fff0dc'); txt(k, 'NAP', -78, 62, '#ffe76a'); txt(k, 'MORE', 100, 34, '#fff'); });
  ad(1, ['#1fd0e0', '#2050c0'], k => { k.fillStyle = '#ffe9c4'; k.save(); k.scale(190, 190); k.beginPath(); fishShape(1).forEach((p, i) => (i ? k.lineTo(p[0], p[1]) : k.moveTo(p[0], p[1]))); k.fill(); k.restore(); txt(k, 'TUNA 24H', -84, 42, '#fff'); txt(k, 'FRESH-ISH', 88, 34, '#ffe76a'); });
  ad(2, ['#ffb03a', '#e0406a'], k => { k.fillStyle = '#fff4dc'; k.beginPath(); k.arc(0, 20, 72, 0, Math.PI); k.fill(); k.strokeStyle = '#ffd36a'; k.lineWidth = 9; for (let i = -2; i <= 2; i++) { k.beginPath(); k.moveTo(i * 22, 18); k.bezierCurveTo(i * 22 + 18, -8, i * 22 - 18, -20, i * 22, -48); k.stroke(); } txt(k, 'SLURP', -88, 48, '#fff'); });
  ad(3, ['#5a3ff0', '#12b0a0'], k => { cat(k, -34, 34, 44, '#3a2a60'); cat(k, 42, 44, 36, '#ffd0a0'); txt(k, 'LATE', -76, 56, '#9dff5a'); txt(k, 'ZOOMIES', -26, 38, '#fff'); });
} };
const LAYERS: Layer[] = [TILES.plain, TILES.planks, TILES.plaster, TILES.brick, TILES.corr, TILES.shingle, TILES.metal, TILES.concrete, TILES.plain, TILES.net, TILES.stripes,
  signRows([['PAWN SHOP', AMBER, PINK], ['MEOW MART', CYAN, AMBER], ['9 LIVES CLUB', PINK, CYAN], ['FISH & CHILL', '#7dffb0', VIOLET]]),
  signRows([['YAPPY HOUR', AMBER, CYAN], ['CATNIP COLA', LIME, PINK], ['THE PURRLOR', PINK, AMBER], ['ARCADE', CYAN, PINK]]),
  signCols([['HOTEL', PINK, CYAN], ['RAMEOW', AMBER, RED], ['NAPS', CYAN, VIOLET], ['TUNA', LIME, CYAN]]),
  windows(0.5, ['#ffb45a', '#ffd48a', '#ff8f6a', '#ffe6b0', '#7fd8f0'], '#37306a', false), windows(0.62, ['#7fe0ff', '#b8f0ff', '#8fa8ff', '#ffd48a'], '#2c3468', true), windows(0.36, ['#ffc070', '#ff9fc0', '#9fd8ff', '#ffe0a0'], '#322c62', false), poster];

// ───────────── night market ─────────────
function walkway(g: Geo, x0: number, x1: number, z0: number, z1: number, glow: string): void {
  const w = x1 - x0, cx = (x0 + x1) / 2, d = z0 - z1, n = Math.max(1, Math.round(w / 6));
  for (let i = 0; i < n; i++) g.box(x0 + (w / n) * (i + 0.5), -0.35, (z0 + z1) / 2, w / n - 0.05, 0.35, d, { c: '#3f3868', t: g.pick(['#5a5290', '#544c88', '#625a98']), L: N.concrete, u: 0.34, r: 0.55 }, 0.05);
  g.boxc(cx, -0.3, z0 + 0.05, w, 0.72, 0.3, { c: '#3a3068', t: '#7468b0', L: N.metal, u: 0.4, r: 0.4 }, 0.07); g.boxc(cx, -0.52, z0 + 0.22, w, 0.07, 0.07, { c: glow, e: 2.4 }, 0); P.railing(g, x0 + 0.1, x1 - 0.1, 0.02, z0 - 0.12, 0.62, '#8478c0');
  for (let x = x0 + 1; x < x1; x += 5.5) { g.rod(x, -0.6, z0 - 0.3, x, -5, z1 + 0.6, 0.12, { c: '#4a3f7c' }, 5); g.boxc(x, -0.55, (z0 + z1) / 2, 0.3, 0.4, d, { c: '#4a3f7c' }, 0); }
}
type ChunkFn = (g: Geo, gl: Glow) => void;
const Z0 = -6.2, ZF = -12.2;
const MARKET: ChunkFn[] = [
  (g, gl) => { // Meow Mart corner
    walkway(g, 0, 26.5, Z0, ZF - 0.3, PINK); P.building(g, 4.4, ZF - 3, { w: 7.6, h: 6.0, k: 1, shop: CYAN, tower: true }, gl); P.building(g, 12.2, ZF - 3.2, { w: 6.4, h: 10.4, k: 0, escape: true, shop: PINK }, gl); P.building(g, 23, ZF - 3, { w: 6.4, h: 4.6, k: 5, shop: AMBER }, gl);
    P.textSign(g, 'mart', 4.4, 3.55, ZF + 0.35, 5.4, CYAN, gl, { ear: true }); P.textSign(g, 'pawn', 12.0, 3.4, ZF + 0.15, 4.4, AMBER, gl); P.textSign(g, 'hotel', 8.62, 6.6, ZF + 0.9, 1.15, PINK, gl); P.textSign(g, 'chill', 23, 3.5, ZF + 0.35, 4.6, '#7dffb0', gl, { ear: true }); P.neonSign(g, 'fish', 23, 6.0, ZF - 0.6, 1.25, gl, { a: CYAN, b: PINK }); for (const s of [-1, 1]) g.rod(23 + s * 0.8, 4.6, ZF - 0.7, 23 + s * 0.8, 5.6, ZF - 0.7, 0.06, { c: '#5a4f8c' }, 4);
    P.noodleCart(g, 17.7, 0, -9.8, gl); P.lampN(g, 8.2, 0, -7.2, 2.7, CYAN, gl); P.lanternRow(g, [15.4, 4.4, ZF + 0.4], [19.9, 3.9, ZF + 0.4], 0.4, 5, gl); P.vending(g, 9.6, 0, ZF + 0.75, '#d8486e', gl); P.vending(g, 26, 0, ZF + 0.7, '#3a78c8', gl);
    P.crowdN(g, 1, 7, 0, -7.7, 4); P.crowdN(g, 11, 15, 0, -7.7, 3); P.crowdN(g, 20.5, 25.5, 0, -7.7, 4); P.bulbRow(g, [0.4, 3.0, -7], [8.2, 2.9, -7.2], 0.5, 9, gl); P.bulbRow(g, [8.2, 2.9, -7.2], [15.6, 3.2, ZF + 0.4], 0.6, 9, gl);
  },
  (g, gl) => { // hologram plaza: open to the skyline
    walkway(g, -0.2, 36.2, Z0, -11, CYAN); P.building(g, 32.4, ZF - 2.6, { w: 6.2, h: 7.6, k: 2, balcony: true, shop: LIME }, gl); P.textSign(g, 'cola', 32.4, 3.5, ZF + 0.55, 4.8, LIME, gl);
    // projector
    g.cyl(13.5, 0, -10, 2.4, 2.2, 0.35, { c: '#4a3f7c', t: '#8478c0', r: 0.35 }, 22, 0.08); g.torus(13.5, 0.36, -10, 1.95, 0.05, { c: CYAN, e: 2.8 }, 22, 5, Math.PI / 2); g.cyl(13.5, 0.34, -10, 1.7, 1.5, 0.1, { c: '#bff6ff', e: 1.4 }, 20, 0.02); gl.beam([13.5, 0.4, -10], [13.5, 6.6, -10], 1.6, 2.6, CYAN, 0.16, 1.2); gl.pool(13.5, 0.03, -9, 3.6, 1.8, CYAN, 0.35);
    P.building(g, 3.2, ZF - 2.4, { w: 5.6, h: 3.4, k: 4, shop: PINK, gear: false }, gl); P.neonSign(g, 'tea', 3.2, 5.0, ZF - 0.4, 1.25, gl, { a: PINK, b: LIME }); P.waterTower(g, 5.0, 3.5, ZF - 3.4, 0.7);
    P.vending(g, 8.1, 0, -10.2, '#7a4fd0', gl); P.vending(g, 9.4, 0, -10.2, '#2f9a8c', gl); P.lampN(g, 19.8, 0, -7.2, 2.7, PINK, gl); P.lampN(g, 7.0, 0, -7.2, 2.7, PINK, gl); P.bulbRow(g, [7, 2.9, -7.2], [19.8, 2.9, -7.2], 0.7, 14, gl); P.lanternRow(g, [19.8, 3.3, -7.4], [29.2, 4.6, ZF + 0.6], 0.8, 8, gl, [AMBER, PINK]);
    g.boxc(24, 1.3, -10.4, 3.4, 2.2, 0.2, { c: '#3a3068', t: '#7468b0' }, 0.08); g.face(23.2, 1.35, -10.28, 1.5, 1.9, { c: '#ffffff', L: N.poster, e: 0.9 }, [0, 0.5, 0.5, 1]); g.face(24.85, 1.35, -10.28, 1.5, 1.9, { c: '#ffffff', L: N.poster, e: 0.9 }, [0.5, 0, 1, 0.5]); P.crowdN(g, 9, 18, 0, -7.7, 7); P.crowdN(g, 21, 28, 0, -7.7, 5);
  },
  (g, gl) => { // Nine Lives Club
    walkway(g, 0, 30.5, Z0, ZF - 0.3, VIOLET); P.building(g, 7, ZF - 3.2, { w: 9.4, h: 5.7, k: 2, shop: PINK }, gl); P.building(g, 15.6, ZF - 3.4, { w: 6.2, h: 12.4, k: 3, escape: true, gear: true }, gl); P.building(g, 27, ZF - 3, { w: 6.4, h: 5.2, k: 4, shop: AMBER, tower: true }, gl);
    P.textSign(g, 'club', 7, 3.7, ZF + 0.3, 6.8, PINK, gl); P.neonSign(g, 'cat', 7, 7.15, ZF + 0.1, 1.25, gl, { a: PINK, b: CYAN }); for (const s of [-1, 1]) g.rod(7 + s * 0.8, 5.7, ZF - 0.1, 7 + s * 0.8, 6.8, ZF - 0.1, 0.07, { c: '#5a4f8c' }, 4); P.arrows(g, 2.9, 2.2, ZF + 0.35, 4, 0.7, AMBER, 1);
    P.textSign(g, 'naps', 11.9, 6.6, ZF + 0.9, 1.1, CYAN, gl); P.textSign(g, 'purrlor', 27, 3.6, ZF + 0.3, 4.9, PINK, gl); P.neonSign(g, 'heart', 21.4, 3.2, -11.6, 0.9, gl, { a: RED, b: PINK, bl: 1.4 }); g.rod(21.4, 0, -11.7, 21.4, 2.4, -11.7, 0.08, { c: '#5a4f8c' }, 5);
    for (let i = 0; i < 4; i++) { g.cyl(4.8 + i * 1.5, 0, -8.6, 0.13, 0.13, 0.08, { c: AMBER, r: 0.3 }, 8); g.rod(4.8 + i * 1.5, 0, -8.6, 4.8 + i * 1.5, 0.95, -8.6, 0.05, { c: AMBER, r: 0.3 }, 6); g.ball(4.8 + i * 1.5, 1, -8.6, 0.08, 0.08, 0.08, { c: AMBER, r: 0.3 }, 6, 4); if (i < 3) g.rope([4.8 + i * 1.5, 0.88, -8.6], [6.3 + i * 1.5, 0.88, -8.6], 0.28, 0.05, { c: '#d8486e' }, 6, 5); }
    P.lampN(g, 19.6, 0, -7.2, 2.7, AMBER, gl); P.lampN(g, 1.2, 0, -7.2, 2.7, AMBER, gl); P.lanternRow(g, [18.8, 4.6, ZF + 0.3], [23.8, 4.3, ZF + 0.3], 0.4, 6, gl); P.crowdN(g, 3, 11, 0, -7.6, 7); P.crowdN(g, 22, 29, 0, -7.7, 5); P.vending(g, 13.5, 0, ZF + 0.5, '#3a78c8', gl);
  },
  (g, gl) => { // low roofs: tanks, ducts, washing, the moon behind
    walkway(g, 0, 9, Z0, -11.2, AMBER); P.building(g, 15, ZF - 1.5, { w: 9.6, h: 0.2, k: 3, d: 8, gear: false }, gl); P.waterTower(g, 12.8, 0.3, ZF - 2, 1.25); P.roofGear(g, 13.5, 19.5, 0.3, ZF - 1, gl); P.building(g, 4.4, ZF - 3, { w: 7.2, h: 5.4, k: 5, shop: RED }, gl); P.textSign(g, 'rameow', 8.35, 4.3, ZF + 0.8, 1.05, AMBER, gl); P.neonSign(g, 'bowl', 3.9, 4.0, ZF + 0.25, 1.0, gl, { a: RED, b: CYAN });
    walkway(g, 25.4, 36.2, Z0, ZF - 0.3, PINK); P.building(g, 31.4, ZF - 3.2, { w: 7.4, h: 8.6, k: 0, balcony: true, shop: VIOLET, escape: true }, gl); P.textSign(g, 'hour', 31.4, 3.5, ZF + 0.35, 5.6, AMBER, gl); P.neonSign(g, 'moon', 27.0, 6.6, ZF + 0.9, 0.9, gl, { a: AMBER, b: AMBER }); g.boxc(27.4, 6.6, ZF + 0.6, 0.12, 0.12, 0.9, { c: '#5a4f8c' }, 0);
    for (let i = 0; i < 2; i++) g.rod(20.6 + i * 3.2, -0.2, -9.5, 20.6 + i * 3.2, 2.1, -9.5, 0.06, { c: '#8478c0' }, 5); P.lanternRow(g, [9, 3.4, -9], [25.6, 3.4, -9], 1.2, 12, gl); P.crowdN(g, 1, 8, 0, -7.7, 5); P.crowdN(g, 27, 35, 0, -7.7, 6); P.lampN(g, 25.9, 0, -7.2, 2.7, CYAN, gl); gull(g, 17.6, 0.35, -9.4, 1.1, 0.4);
    const t: V3[] = [[19.4, -0.6, -10], [22, -0.6, -10], [22, -0.6, -10.8], [25.6, -0.6, -10.8]]; g.tube(t, 0.32, { c: '#5a6490', t: '#97a4cc', r: 0.35 }, 9); for (const x of [20.4, 23.4, 24.6]) g.lathe(x, -0.6, x < 22 ? -10 : -10.8, [[0.33, -0.1], [0.4, -0.08], [0.4, 0.08], [0.33, 0.1]], { c: '#c4cee6' }, 10, 0, 0, Math.PI / 2);
  },
  (g, gl) => { // arcade and noodle row
    walkway(g, 0, 35.8, Z0, ZF - 0.3, LIME); P.building(g, 7.4, ZF - 3, { w: 8.6, h: 5.6, k: 3, shop: CYAN }, gl); P.building(g, 17.6, ZF - 3.2, { w: 6.0, h: 8.6, k: 5, balcony: true, shop: AMBER, tower: true }, gl); P.building(g, 32, ZF - 3, { w: 6.6, h: 11, k: 1, escape: true, shop: PINK }, gl);
    P.textSign(g, 'arcade', 7.4, 3.6, ZF + 0.3, 6.0, CYAN, gl, { ear: true, bl: 1.3 }); P.neonSign(g, 'paw', 7.4, 6.9, ZF - 0.2, 1.35, gl, { a: PINK, b: AMBER }); P.textSign(g, 'tuna', 13.4, 5.2, ZF + 0.8, 1.05, LIME, gl); P.arrows(g, 32, 3.6, ZF + 0.35, 6, 0.85, PINK, -1); P.neonSign(g, 'fish', 17.6, 3.6, ZF + 0.3, 0.95, gl, { a: AMBER, b: RED });
    g.boxc(24.8, 4.6, -13.6, 5.6, 3.6, 0.3, { c: '#3a3068', t: '#6a5fa8' }, 0.1); g.face(24.8, 4.6, -13.42, 5.2, 3.2, { c: '#ffffff', L: N.poster, e: 1.1 }, [0.5, 0.5, 1, 1]); for (const s of [-1, 1]) g.rod(24.8 + s * 2, 2.8, -13.7, 24.8 + s * 2, -8, -13.7, 0.16, { c: '#5a4f8c' }, 6); for (const s of [-1, 0, 1]) { g.rod(24.8 + s * 1.7, 2.75, -13.4, 24.8 + s * 1.7, 2.6, -12.8, 0.04, { c: '#8478c0' }, 4); g.ball(24.8 + s * 1.7, 2.6, -12.8, 0.1, 0.07, 0.1, { c: CREAM, e: 3 }, 6, 4); } gl.halo(24.8, 4.6, -13, 3.6, CYAN, 0.16);
    P.noodleCart(g, 24.6, 0, -9.8, gl); P.lampN(g, 12.4, 0, -7.2, 2.7, PINK, gl); P.lampN(g, 28.4, 0, -7.2, 2.7, CYAN, gl); P.bulbRow(g, [12.4, 2.9, -7.2], [28.4, 2.9, -7.2], 0.9, 16, gl); P.lanternRow(g, [20.8, 3.2, ZF + 0.3], [28.8, 3.4, ZF + 0.3], 0.5, 7, gl); P.crowdN(g, 2, 11, 0, -7.6, 7); P.crowdN(g, 14, 20, 0, -7.7, 4); P.crowdN(g, 29.6, 35, 0, -7.7, 4); P.vending(g, 2.0, 0, ZF + 0.5, '#d8486e', gl);
  },
];

// ───────────── behind ─────────────
const MID = 72, BASE = -34;
function midBlock(g: Geo, gl: Glow, seed: number): void { // z −30…−48
  let x = 1; const TC: [string, string][] = [['#2c2766', '#4c4596'], ['#27386e', '#416298'], ['#43286a', '#70489a'], ['#243f66', '#3f7490']]; let i = 0;
  while (x < MID - 4) {
    const w = g.r(7, 12), h = 34 + (i % 4 === seed % 4 ? g.r(7, 10.5) : g.r(-3, 3.2)), z = -34 - g.r(0, 8), [c, t] = g.pick(TC), X = x + w / 2, top = BASE + h;
    P.tower(g, X, z, BASE, w, h, 8, { c, t, L: g.pick([N.winA, N.winA, N.winB, N.winC]), e: 1.15, crown: [0, 2, 4, 0][i % 4], cell: 1.45 });
    if (i % 2 === 0) P.waterTower(g, X - w * 0.2, top + 0.3, z, 0.9 + g.rand() * 0.5); else P.roofGear(g, X - w / 2 + 0.5, X + w / 2 - 0.5, top + 0.2, z + 1.5, gl);
    const s = g.rand(); if (s < 0.4) P.textSign(g, g.pick(['hotel', 'naps', 'tuna', 'rameow']), X + w / 2 - 1.3, top - 4.6, z + 4.5, 1.9, g.pick([PINK, CYAN]), gl); else if (s < 0.7) { P.neonSign(g, g.pick(['paw', 'cat', 'fish', 'moon', 'tea'] as const), X, top + 2.2, z + 3.2, 1.9, gl, { a: g.pick([PINK, AMBER]), b: CYAN, bl: g.rand() < 0.4 ? 0.3 + g.rand() * 0.5 : 0 }); } else { g.boxc(X, top + 1.9, z + 2.6, 6.6, 3.4, 0.3, { c: '#2c2766' }, 0.1); const u = g.pick([0, 0.5]), v = g.pick([0, 0.5]); g.face(X, top + 1.9, z + 2.8, 6.2, 3.0, { c: '#ffffff', L: N.poster, e: 1.1 }, [u, v + 0.06, u + 0.5, v + 0.44]); }
    x += w + (g.rand() < 0.4 ? g.r(4, 9) : g.r(0.4, 1.4)); i++;
  }
}
function skyline(g: Geo, len: number, z: number, depth: number, hs: [number, number], tall: number, ws: [number, number], cell: number, cols: [string, string][], gl: Glow | null): void {
  let x = 0, i = 0; while (x < len) { const w = g.r(ws[0], ws[1]), big = g.rand() < tall, h = -BASE + (big ? g.r(hs[1] * 0.8, hs[1] * 1.15) : g.r(hs[0], hs[1] * 0.6)), [c, t] = g.pick(cols), Z = z - g.rand() * depth; P.tower(g, x + w / 2, Z, BASE, w, h, w * 0.8, { c, t, L: g.pick([N.winA, N.winB, N.winC, N.winC]), e: 1.25, crown: big ? g.pick([1, 2, 3]) : g.pick([0, 0, 4, 2]), cell }); if (big && gl) gl.halo(x + w / 2, BASE + h, Z + w * 0.5, w * 1.4, g.pick([PINK, CYAN]), 0.16); x += w * g.r(0.8, 1.15); i++; } void i;
}

export function createNeon(ctx: EnvCtx): EnvView {
  const Q = lodOf(ctx.quality), key = new THREE.Vector3(0.42, 0.78, 0.62), mx = 0.19, my = 0.082, u = ctx.u, haze = '#4b3796';
  u.hazeColor.value.set(haze); u.hazeSun.value.set('#7a6ad0'); u.hazeSunDir.value.set(mx, my, -1).normalize(); u.haze.value.set(22, 120, 0.9, 0.12); u.mistColor.value.set('#7b3c9e'); u.mist.value.set(-26, -8, 0.92, 0); u.blur.value.set(52, 170, 0.8, 0);
  setRim('#d79bff', 0.62, 2.3);
  paintedSky(ctx, { ramp: [[0, '#8a4bb0'], [0.03, '#6a44ae'], [0.07, '#40379a'], [0.11, '#29297a'], [0.18, '#171a54']], sun: { x: mx, y: my, r: 0.047, color: '#dfe6ff', power: 0.98, glow: 0.4, moon: true },
    clouds: cloudTexture(2048, 256, 8, [0.45, 0.6], { banks: 13, size: [0.1, 0.24], base: [0.2, 0.75] }), lit: '#8f86dc', shade: '#3c3084', edge: '#b9c4ff', edgePower: 0.5, cover: 0.85, rise: 0.17, stars: 0.9 });
  const arr = layerArray(LAYERS, Q.tex); ctx.own(arr.tex); if (typeof document !== 'undefined' && document.fonts && !document.fonts.check('32px "Lilita One"')) document.fonts.load('32px "Lilita One"').then(() => arr.redraw(), () => {});
  const opt = { signFrom: 11, cut: N.grate, bump: ctx.low ? 0 : 0.028, env: 1.1 }, mat = ctx.own(sceneryMaterial(ctx, arr.tex, { ...opt, wet: 0.9 })), far = ctx.own(sceneryMaterial(ctx, arr.tex, { ...opt, bump: 0 })), glow = ctx.own(glowMaterial(ctx));
  const S = new Strips(ctx.root), r = rng(12);

  // night market, following the course
  const gs = MARKET.map((f, i) => { const g = new Geo(Q.seg * 0.8, Q.fine, 100 + i), gl = new Glow(); f(g, gl); return [g.build(), gl.build()] as const; });
  const seq = [0, 1, 2, 3, 4, 1, 0, 3, 2, 1, 4, 3], from = -72, to = ctx.length + 90;
  const rows = [S.add(gs.map(q => q[0]), mat, LEN, from, to, -18, { cast: true, receive: true, seq, name: 'market' }), S.add(gs.map(q => q[1]), glow, LEN, from, to, -18, { seq, order: 60, name: 'glow' })];
  const holo: Item[] = [], vent: Item[] = [], splash: Item[] = [];
  rows.forEach((row, k) => row.forEach((m, i) => {
    m.position.y = tier(ctx, m.position.x, LEN) - DECK; m.updateMatrix(); if (k) return; const c = seq[i % seq.length], X = m.position.x, Y = m.position.y;
    if (c === 1) holo.push({ x: X + 13.5, y: Y + 3.9, z: -10, s: [4.2, 6, 1] }); if (c === 3) for (let q = 0; q < 4; q++) vent.push({ x: X + 17.5 + q * 0.03, y: Y + 1.2, z: -12.6 - q * 0.05, s: 1.1 }); if (c === 0 || c === 4) for (let q = 0; q < 4; q++) vent.push({ x: X + (c ? 23.9 : 17) + q * 0.03, y: Y + 1.9, z: -9.9 - q * 0.05, s: 0.7 });
    for (let q = 0; q < (ctx.low ? 14 : 34); q++) if (c !== 3) splash.push({ x: X + r() * 26, y: Y + 0.03, z: -6.6 - r() * 4 });
  }));
  if (ctx.level) for (const t of ctx.level.terrain) for (let i = 0; i + 1 < t.points.length; i++) { const [ax, ay] = t.points[i], [bx, by] = t.points[i + 1]; for (let x = ax + r() * 0.5; x < bx; x += ctx.low ? 0.9 : 0.4) splash.push({ x, y: ay + ((by - ay) * (x - ax)) / (bx - ax) + 0.03, z: -2.3 + r() * 4.2 }); }
  holograms(ctx, holo); steam(ctx, vent, '#a58fd8'); splashes(ctx, splash, '#6f7fd0'); rain(ctx, '#7f92e0');

  // everything further back drifts gently with the height of the course, so that it always fills the frame
  const back = new THREE.Group(); ctx.root.add(back); let by = NaN, bx = 0; ctx.onUpdate((dt, _t, _f, cam) => { const x = cam.position.x, want = ctx.ground(x) * 0.72, jump = Math.abs(x - bx) > 12; bx = x; by = Number.isNaN(by) || jump ? want : by + (want - by) * Math.min(1, dt * 0.8); back.position.y = by; });
  flyover(ctx, S, back, far, glow, Q);
  { const q = [1, 2, 3].map(i => { const g = new Geo(Q.seg * 0.7, Q.fine, 200 + i), gl = new Glow(); midBlock(g, gl, i); return [g.build(), gl.build()] as const; }), a = -margin(-46), b = ctx.length + margin(-46); S.add(q.map(k => k[0]), far, MID, a, b, -48, { parent: back, name: 'mid' }); S.add(q.map(k => k[1]), glow, MID, a, b, -48, { parent: back, order: 60, name: 'glow' }); }
  { const q = [1, 2].map(i => { const g = new Geo(Q.seg * 0.7, Q.fine, 300 + i), gl = new Glow(); skyline(g, 110, -66, 14, [-3, 13], 0.2, [7, 13], 1.9, [['#2c2468', '#4a3f94'], ['#25306c', '#3f5a98'], ['#3a2468', '#63429a']], gl); return [g.build(), gl.build()] as const; }), a = -margin(-80), b = ctx.length + margin(-80); S.add(q.map(k => k[0]), far, 110, a, b, -82, { parent: back, name: 'sky1' }); S.add(q.map(k => k[1]), glow, 110, a, b, -82, { parent: back, order: 60, name: 'glow' }); }
  { const g = new Geo(Q.seg * 0.7, false, 311); skyline(g, 190, -120, 26, [-2, 21], 0.26, [10, 20], 3.2, [['#2c2468', '#4a3f94'], ['#25306c', '#3f5a98']], null); S.add([g.build()], far, 190, -margin(-150), ctx.length + margin(-150), -150, { parent: back, name: 'sky2' }); }
  life(ctx, far, back, Q.seg, arr.tex);
  // searchlights
  { const gl = new Glow(); gl.beam([0, 0, 0], [0, 60, 0], 0.5, 5.5, '#8fa8ff', 0.3); const bg = gl.build()!, n = Math.ceil(ctx.length / 75) + 2; const L: THREE.Mesh[] = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(bg, glow); m.position.set(-60 + i * 75 + (i % 2) * 18, -8, -96); m.renderOrder = 59; m.name = 'beam'; back.add(m); L.push(m); } ctx.onUpdate((_d, t) => { for (let i = 0; i < L.length; i++) L[i].rotation.z = Math.sin(t * 0.32 + i * 1.9) * 0.5; }); }
  foreground(ctx, S, mat, Q);
  ctx.onUpdate((_d, _t, _f, cam) => S.cull(cam));

  const sun = sunRig(ctx, { dir: key, color: '#d3dcff', intensity: 2.5, sky: '#8f8cf0', floor: '#a04a98', fill: 0.95 });
  const m1 = new THREE.DirectionalLight('#ff4fb4', 1.5), m2 = new THREE.DirectionalLight('#35d8ff', 1.35); m1.position.set(-8, 3.5, -5); m2.position.set(9, 2.5, -4); ctx.root.add(m1); if (!ctx.low) ctx.root.add(m2); // unshadowed rims: magenta from behind left, cyan from behind right
  const envMap = skyEnvMap(ctx, { top: '#3a3a98', horizon: '#a05cd0', floor: '#4a2f78', sunDir: key, sunColor: '#dfe8ff', level: 0.4, key: 4.5, panels: [{ dir: [-1, 0.12, -0.4], size: 1.5, color: PINK, power: 3 }, { dir: [1, 0.1, -0.5], size: 1.3, color: CYAN, power: 2.6 }, { dir: [0.2, 0.08, -1], size: 1.2, color: AMBER, power: 1.8 }] });
  return finishEnv(ctx, { sun, envMap, fog: new THREE.Fog(haze, 60, 420), look: { exposure: 1, bloom: 0.75, bloomThreshold: 1.0, saturation: 1.1, contrast: 1.06, vignette: 0.3, lift: '#0a0618', gain: '#ffffff' } });
}

/** Raised road with taxis, and the night train behind it. */
function flyover(ctx: EnvCtx, S: Strips, back: THREE.Object3D, mat: THREE.Material, glow: THREE.Material, Q: { seg: number; fine: boolean }): void {
  const RY = -2.7, TY = 1.6, L = 48;
  const g = new Geo(Q.seg * 0.7, Q.fine, 61), gl = new Glow();
  g.boxc(L / 2, RY - 0.35, -22.6, L, 0.7, 5.2, { c: '#3a3068', t: '#5a5090', L: N.concrete, u: 0.2, r: 0.4 }, 0.12); for (const z of [-20.1, -25.1]) { g.boxc(L / 2, RY + 0.25, z, L, 0.5, 0.22, { c: '#6a5fa8', t: '#9a8fd8' }, 0.05); g.boxc(L / 2, RY + 0.54, z + 0.02, L, 0.06, 0.06, { c: z > -22 ? PINK : CYAN, e: 1.8 }, 0); }
  for (let i = 0; i < 12; i++) g.boxc(i * 4 + 2, RY + 0.01, -22.6, 1.6, 0.03, 0.12, { c: '#ffe9c4', e: 0.6 }, 0); for (let i = 0; i < 3; i++) { const x = i * 16 + 8; g.box(x, -30, -22.6, 1.5, 26.7, 2.2, { c: '#241c50', t: '#4a4288', L: N.concrete, u: 0.2 }, 0.2); g.tube([[x, RY + 0.4, -25], [x, RY + 4.4, -25], [x, RY + 5, -24.6], [x, RY + 5.1, -23.4]], 0.09, { c: '#6a5fa8' }, 5); g.boxc(x, RY + 5.02, -23.4, 0.35, 0.12, 0.9, { c: AMBER, e: 2.6 }, 0); gl.halo(x, RY + 4.9, -23.3, 1.6, AMBER, 0.4); gl.beam([x, RY + 4.9, -23.3], [x, RY, -23.3], 0.3, 1.9, AMBER, 0.16); gl.pool(x, RY + 0.05, -22.8, 2.6, 1.5, AMBER, 0.3); }
  // train line on slim arches
  g.boxc(L / 2, TY - 0.4, -28.8, L, 0.5, 3.4, { c: '#30285f', t: '#6a5fa8', L: N.metal, u: 0.2, r: 0.4 }, 0.08); g.boxc(L / 2, TY + 0.15, -27.2, L, 0.6, 0.16, { c: '#4a4288', t: '#8478c0' }, 0.05); for (let i = 0; i < 4; i++) { const x = i * 12 + 6; g.box(x, -30, -28.8, 0.9, 30.9, 1.6, { c: '#241c50', t: '#5a5098' }, 0.12); for (const s of [-1, 1]) g.rod(x, TY - 3, -28, x + s * 3.4, TY - 0.6, -28, 0.16, { c: '#5a5098' }, 5); }
  for (let i = 0; i < 6; i++) { const x = i * 8 + 1; g.rod(x, TY, -30.2, x, TY + 4.6, -30.2, 0.07, { c: '#5a5098' }, 4); g.boxc(x, TY + 4.5, -29.4, 0.08, 0.08, 1.7, { c: '#5a5098' }, 0); } g.boxc(L / 2, TY + 4.3, -28.8, L, 0.03, 0.03, { c: '#8478c0' }, 0);
  S.add([g.build()], mat, L, -margin(-30), ctx.length + margin(-30), -31, { parent: back, name: 'flyover' }); S.add([gl.build()], glow, L, -margin(-30), ctx.length + margin(-30), -31, { parent: back, order: 60, name: 'glow' });

  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), wrap = (v: number, c: number, s: number) => c + ((((v - c) % s) + s * 1.5) % s) - s / 2;
  const tg = new Geo(Q.seg * 0.7, true, 5); P.taxi(tg); const n = ctx.low ? 8 : 14, cars = new THREE.InstancedMesh(tg.build(), mat, n), C = ['#ffc23a', '#f04f7a', '#46c8e0', '#ffc23a', '#c8b8ff', '#5fd89a'], col = new THREE.Color(); for (let i = 0; i < n; i++) cars.setColorAt(i, col.set(C[i % C.length])); cars.frustumCulled = false; cars.name = 'cars'; back.add(cars);
  const hg = new Geo(Q.seg * 0.8, true, 6); P.trainCar(hg, true); const cg = new Geo(Q.seg * 0.8, true, 7); P.trainCar(cg, false); const head = new THREE.Mesh(hg.build(), mat), rest = new THREE.InstancedMesh(cg.build(), mat, ctx.low ? 3 : 4); for (let i = 0; i < rest.count; i++) rest.setMatrixAt(i, M.makeTranslation(-13.3 * (i + 1), 0, 0)); const train = new THREE.Group(); train.add(head, rest); rest.frustumCulled = false; head.name = rest.name = 'train'; back.add(train);
  const tl = new Glow(); tl.halo(7.6, 1.2, 0, 3, CREAM, 0.7); tl.beam([7.4, 1.2, 0], [24, 0.6, 0], 0.4, 2.4, CREAM, 0.35); const lm = new THREE.Mesh(tl.build()!, glow); lm.renderOrder = 60; lm.name = 'glow'; train.add(lm);
  ctx.onUpdate((_d, t, _f, cam) => {
    for (let i = 0; i < n; i++) { const dir = i % 2 ? -1 : 1; p.set(wrap(i * 9.7 + t * dir * (8 + (i % 3) * 1.1), cam.position.x, n * 9.7), RY + 0.02, i % 2 ? -23.9 : -21.5); cars.setMatrixAt(i, M.compose(p, q.setFromAxisAngle(up, dir < 0 ? Math.PI : 0), one)); } cars.instanceMatrix.needsUpdate = true;
    train.position.set(wrap(t * 24 + 60, cam.position.x + 20, 300), TY - 0.05, -28.8);
  });
}
/** Delivery drones and sky lanterns. */
function life(ctx: EnvCtx, mat: THREE.Material, back: THREE.Object3D, seg: number, tex: THREE.DataArrayTexture): void {
  const g = new Geo(seg * 0.8, true, 3); P.drone(g); const n = ctx.low ? 3 : 5, im = new THREE.InstancedMesh(g.build(), mat, n), M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(); im.frustumCulled = false; im.name = 'drones'; ctx.root.add(im);
  ctx.onUpdate((_d, t, f, cam) => { for (let i = 0; i < n; i++) { const z = -13 - i * 4.5, span = 70, X = i * (70 / n) + t * (i % 2 ? 2.4 : -1.6), x = cam.position.x + ((((X - cam.position.x) % span) + span * 1.5) % span) - span / 2; p.set(x, f.y + 5.3 + (i % 3) * 0.9 + Math.sin(t * 1.3 + i * 2) * 0.35 + i * 0.35, z); e.set(0, Math.sin(t * 0.4 + i) * 0.5, (i % 2 ? -1 : 1) * 0.12 + Math.sin(t * 1.7 + i) * 0.05); im.setMatrixAt(i, M.compose(p, q.setFromEuler(e), s.setScalar(1.15))); } im.instanceMatrix.needsUpdate = true; });
  const lg = new Geo(seg * 0.7, false, 4); lg.lathe(0, -0.5, 0, [[0.34, 0], [0.5, 0.5], [0.46, 0.85], [0.2, 1.05], [0, 1.08]], { c: '#ff8a3a', t: '#ffd48a', e: 1.9 }, 9); const k = ctx.low ? 12 : 26, r = rng(21);
  const lm = ctx.own(sceneryMaterial(ctx, tex, { vert: 'float lt = fract(uTime * 0.012 + seed); wp.y += lt * 34.0 - 14.0; wp.x += sin(uTime * 0.3 + seed * 30.0) * 1.4; { float hw = 58.0; float lx = mod(ip.x + uTime * 0.35 - cameraPosition.x + hw, hw * 2.0) - hw + cameraPosition.x; wp.x += lx - ip.x; }', haze: 0.6 })), li = new THREE.InstancedMesh(lg.build(), lm, k);
  for (let i = 0; i < k; i++) li.setMatrixAt(i, M.compose(p.set(r() * 116, 2, -30 - r() * 44), q.identity(), s.setScalar(0.7 + r() * 0.7))); li.frustumCulled = false; li.name = 'lanterns'; back.add(li);
}
function foreground(ctx: EnvCtx, S: Strips, mat: THREE.Material, Q: { seg: number; fine: boolean }): void {
  const grp = new THREE.Group(); ctx.root.add(grp);
  const gs = [1, 2, 3].map(k => { const g = new Geo(Q.seg, Q.fine, 500 + k); for (let i = 0; i < 2; i++) { const x = 5 + i * 15; g.box(x, -4, 0, 0.3, 3.85, 0.3, { c: '#1f1a44', t: '#3a3270', r: 0.35 }, 0.06); ears(g, x, -0.18, 0, 0.42, '#3a3270', i ? CYAN : PINK, 0.2, 0.12); g.boxc(x, -0.55, 0.16, 0.08, 0.3, 0.03, { c: i ? CYAN : PINK, e: 2 }, 0); }
    g.rope([5, -0.7, 0], [20, -0.75, 0], 0.55, 0.045, { c: '#2a2358' }, 14, 5); g.rope([5, -0.85, 0.05], [20, -0.7, 0.05], 0.9, 0.03, { c: '#2a2358' }, 14, 4); if (k === 2) { g.slab(rrect(1.9, 0.62, 0.12), 0.12, { c: '#2a2358', t: '#4a4288' }, 0.04, 12.4, -1.55, 0.1); } return g.build(); });
  S.add(gs, mat, 34, -60, ctx.length + 60, 6.4, { parent: grp, name: 'front' });
  ctx.onUpdate((_d, _t, _f, cam) => { grp.position.set(0, cam.position.y - 0.345 * (cam.position.z - 6.4), 6.4); });
}
