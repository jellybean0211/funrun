/**
 * Procedural material textures packed into two 2D-array textures (one layer per material):
 *   albedo  rgb = colour multiplier (sRGB, average lifted to a constant so that vertex colours stay true)
 *   detail  rg = tangent normal, b = roughness multiplier / 2, a = emission mask
 * One layer tile covers 4 × 4 world units unless the style says otherwise: 128 texels per unit at high.
 */
import * as THREE from 'three';
import type { Quality, ThemeId } from '../core/types';
import { rng } from '../render/kit';
import { L, LAYERS } from './geo';

export interface TexSet { albedo: THREE.DataArrayTexture; detail: THREE.DataArrayTexture; dispose(): void }

const N = 256, F: Float32Array[] = [];
/** Tileable value-noise fbm, 0..1, precomputed once: F[0] = big blobs, F[1] = medium, F[2] = fine grain. */
function noise(): Float32Array[] {
  if (F.length) return F;
  const r = rng(91);
  for (const [base, oct] of [[4, 4], [16, 3], [64, 2]]) {
    const out = new Float32Array(N * N); let amp = 1, sum = 0;
    for (let o = 0; o < oct; o++) {
      const g = base << o, lat = Float32Array.from({ length: g * g }, r);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / N * g, fy = y / N * g, x0 = fx | 0, y0 = fy | 0; let tx = fx - x0, ty = fy - y0; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        const x1 = (x0 + 1) % g, y1 = (y0 + 1) % g, a = lat[y0 * g + x0], b = lat[y0 * g + x1], c = lat[y1 * g + x0], d = lat[y1 * g + x1];
        out[y * N + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
      }
      sum += amp; amp *= .5;
    }
    for (let i = 0; i < out.length; i++) out[i] /= sum;
    F.push(out);
  }
  return F;
}
/** u, v in tiles, any value; bilinear. */
function sn(f: Float32Array, u: number, v: number): number {
  const x = (u - Math.floor(u)) * N, y = (v - Math.floor(v)) * N, x0 = x | 0, y0 = y | 0, tx = x - x0, ty = y - y0, a = x0 & 255, b = (x0 + 1) & 255, c = (y0 & 255) * N, d = ((y0 + 1) & 255) * N;
  return (f[c + a] * (1 - tx) + f[c + b] * tx) * (1 - ty) + (f[d + a] * (1 - tx) + f[d + b] * tx) * ty;
}
const st = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

interface Px { r: number; g: number; b: number; h: number; ro: number; em: number }   // linear-ish 0..1.3 multipliers, height 0..1
type Fn = (u: number, v: number, o: Px) => void;

function canvas(s: number, draw: (c: CanvasRenderingContext2D, s: number) => void, bg?: string): Uint8ClampedArray {
  const c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', { willReadFrequently: true })!;
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, s, s); } draw(x, s); return x.getImageData(0, 0, s, s).data;
}

export const ICON = { ARROW: 0, PAW: 1, FISH: 2, UP: 3, DUCK: 4, WARN: 5, HEART: 6, BELL: 7, YARN: 8, MEOW: 9, OPEN: 10, CAT: 11, ANCHOR: 12, MILK: 13, CHEV: 14, BONE: 15 } as const;
/** Texture rectangle of an icon cell (4 × 4 atlas), for Geo.quad(). */
export function cell(i: number, pad = .004): [number, number, number, number] { const x = i % 4, y = 3 - (i >> 2); return [x / 4 + pad, y / 4 + pad, x / 4 + .25 - pad, y / 4 + .25 - pad]; }

export function pawPath(x: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  x.beginPath(); x.ellipse(cx, cy + s * .2, s * .34, s * .27, 0, 0, 7); x.fill();
  for (const [dx, dy, a] of [[-.4, -.08, -.4], [-.15, -.34, -.12], [.15, -.34, .12], [.4, -.08, .4]]) { x.beginPath(); x.ellipse(cx + dx * s, cy + dy * s, s * .115, s * .155, a, 0, 7); x.fill(); }
}
export function fishPath(x: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  x.beginPath(); x.ellipse(cx - s * .08, cy, s * .34, s * .22, 0, 0, 7); x.fill();
  x.beginPath(); x.moveTo(cx + s * .18, cy); x.quadraticCurveTo(cx + s * .34, cy - s * .06, cx + s * .46, cy - s * .22); x.quadraticCurveTo(cx + s * .38, cy, cx + s * .46, cy + s * .22); x.quadraticCurveTo(cx + s * .34, cy + s * .06, cx + s * .18, cy); x.fill();
}
export function catHead(x: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  x.beginPath(); x.ellipse(cx, cy + s * .08, s * .38, s * .31, 0, 0, 7); x.fill();
  for (const d of [-1, 1]) { x.beginPath(); x.moveTo(cx + d * s * .36, cy + s * .02); x.quadraticCurveTo(cx + d * s * .37, cy - s * .3, cx + d * s * .32, cy - s * .42); x.quadraticCurveTo(cx + d * s * .2, cy - s * .34, cx + d * s * .06, cy - s * .18); x.fill(); }
}
function arrow(x: CanvasRenderingContext2D, cx: number, cy: number, s: number, a: number): void {
  x.save(); x.translate(cx, cy); x.rotate(a); x.beginPath(); x.moveTo(s * .42, 0); x.lineTo(s * .02, -s * .36); x.lineTo(s * .02, -s * .14); x.lineTo(-s * .4, -s * .14); x.lineTo(-s * .4, s * .14); x.lineTo(s * .02, s * .14); x.lineTo(s * .02, s * .36); x.closePath(); x.lineJoin = 'round'; x.lineWidth = s * .09; x.stroke(); x.fill(); x.restore();
}

function icons(theme: ThemeId, x: CanvasRenderingContext2D, S: number): void {
  const c = S / 4, neon = theme === 'neon';
  const bgs = neon ? ['#2a1a5a', '#3a1450', '#13335a', '#3a1450', '#5a3a08', '#5a1020', '#5a1040', '#4a3408', '#2a1a5a', '#3a0f4a', '#0f3a4a', '#2a1a5a', '#13335a', '#0f3a4a', '#2a1a5a', '#13335a']
    : theme === 'harbor' ? ['#fff3dc', '#ff7a66', '#1f8f95', '#fff3dc', '#ffc93a', '#ff5a48', '#fff3dc', '#1f8f95', '#fff3dc', '#ff7a66', '#1f8f95', '#fff3dc', '#1c5f7a', '#fff3dc', '#ffc93a', '#1f8f95']
      : ['#fff3dc', '#ff6a5a', '#35b9d6', '#fff3dc', '#ffcf3a', '#ff5a48', '#fff3dc', '#5cc04a', '#fff3dc', '#ff8a5a', '#35b9d6', '#fff3dc', '#35b9d6', '#fff3dc', '#ffcf3a', '#5cc04a'];
  const fg = neon ? ['#ffd24a', '#ff6ad5', '#5af0ff', '#7dff9a', '#ffd24a', '#ff5a6a', '#ff6ad5', '#ffd24a', '#c58aff', '#ff6ad5', '#5af0ff', '#ffd24a', '#5af0ff', '#e8f6ff', '#ff6ad5', '#5af0ff']
    : theme === 'harbor' ? ['#ff6a55', '#fff8ea', '#fff8ea', '#1f8f95', '#4a2c1c', '#fff8ea', '#ff6a55', '#ffd45a', '#ff8a5a', '#fff8ea', '#fff8ea', '#c25a3a', '#fff8ea', '#3aa0c8', '#4a2c1c', '#fff8ea']
      : ['#f0503c', '#fff8ea', '#fff8ea', '#3fa53a', '#4a2c1c', '#fff8ea', '#ff5a6a', '#ffe06a', '#ff7ab0', '#fff8ea', '#fff8ea', '#c2703a', '#fff8ea', '#3aa0c8', '#4a2c1c', '#fff8ea'];
  for (let i = 0; i < 16; i++) {
    const X = (i % 4) * c, Y = (i >> 2) * c, cx = X + c / 2, cy = Y + c / 2, s = c * .74;
    x.fillStyle = bgs[i]; x.fillRect(X, Y, c, c);
    x.strokeStyle = neon ? fg[i] : 'rgba(255,255,255,.55)'; x.lineWidth = c * .035; x.strokeRect(X + c * .06, Y + c * .06, c * .88, c * .88);
    x.save(); x.beginPath(); x.rect(X, Y, c, c); x.clip();
    if (neon) { x.shadowColor = fg[i]; x.shadowBlur = c * .1; }
    x.fillStyle = x.strokeStyle = fg[i];
    const text = (t: string, k: number) => { x.font = `${c * k}px "Lilita One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, cx, cy + c * .02, c * .8); };
    switch (i) {
      case 0: arrow(x, cx, cy, s, 0); break; case 1: pawPath(x, cx, cy, s); break; case 2: fishPath(x, cx, cy, s * 1.05); x.fillStyle = bgs[i]; x.beginPath(); x.arc(cx - s * .28, cy - s * .04, s * .035, 0, 7); x.fill(); break;
      case 3: arrow(x, cx, cy, s, -Math.PI / 2); break; case 4: arrow(x, cx, cy, s, Math.PI / 2); break;
      case 5: text('!', .85); break;
      case 6: x.beginPath(); x.moveTo(cx, cy + s * .38); x.bezierCurveTo(cx - s * .75, cy - s * .1, cx - s * .3, cy - s * .55, cx, cy - s * .16); x.bezierCurveTo(cx + s * .3, cy - s * .55, cx + s * .75, cy - s * .1, cx, cy + s * .38); x.fill(); break;
      case 7: x.beginPath(); x.arc(cx, cy, s * .36, 0, 7); x.fill(); x.fillStyle = bgs[i]; x.fillRect(cx - s * .36, cy - s * .05, s * .72, s * .07); x.beginPath(); x.arc(cx, cy + s * .14, s * .07, 0, 7); x.fill(); break;
      case 8: x.beginPath(); x.arc(cx, cy, s * .4, 0, 7); x.fill(); x.strokeStyle = bgs[i]; x.lineWidth = s * .05; for (let k = -2; k <= 2; k++) { x.beginPath(); x.ellipse(cx + k * s * .04, cy + k * s * .11, s * .42, s * .16, .5, 0, 7); x.stroke(); } break;
      case 9: text('MEOW', .3); break; case 10: text(neon ? 'OPEN' : 'FISH', .32); break;
      case 11: catHead(x, cx, cy, s); x.fillStyle = bgs[i]; for (const d of [-1, 1]) { x.beginPath(); x.ellipse(cx + d * s * .16, cy + s * .06, s * .045, s * .07, 0, 0, 7); x.fill(); } break;
      case 12: x.lineWidth = s * .1; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy - s * .22); x.lineTo(cx, cy + s * .38); x.moveTo(cx - s * .18, cy - s * .1); x.lineTo(cx + s * .18, cy - s * .1); x.stroke(); x.beginPath(); x.arc(cx, cy + s * .02, s * .36, .35, Math.PI - .35); x.stroke(); x.beginPath(); x.arc(cx, cy - s * .3, s * .09, 0, 7); x.stroke(); break;
      case 13: x.fillRect(cx - s * .2, cy - s * .08, s * .4, s * .46); x.beginPath(); x.moveTo(cx - s * .2, cy - s * .08); x.lineTo(cx, cy - s * .38); x.lineTo(cx + s * .2, cy - s * .08); x.fill(); x.fillStyle = bgs[i]; pawPath(x, cx, cy + s * .14, s * .3); break;
      case 14: x.lineWidth = s * .16; x.lineJoin = 'round'; for (const d of [-.26, .1]) { x.beginPath(); x.moveTo(cx + d * s, cy - s * .32); x.lineTo(cx + (d + .26) * s, cy); x.lineTo(cx + d * s, cy + s * .32); x.stroke(); } break;
      case 15: x.lineWidth = s * .07; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - s * .2, cy); x.lineTo(cx + s * .32, cy); for (let k = 0; k < 4; k++) { const q = cx - s * .08 + k * s * .1, h = s * (.2 - k * .03); x.moveTo(q, cy - h); x.lineTo(q + s * .04, cy + h); } x.moveTo(cx + s * .42, cy - s * .17); x.lineTo(cx + s * .32, cy); x.lineTo(cx + s * .42, cy + s * .17); x.stroke(); x.beginPath(); x.ellipse(cx - s * .3, cy, s * .15, s * .17, 0, 0, 7); x.fill(); break;
    }
    x.restore();
  }
}
/** 16 window panes: lit rooms with curtains, plants and cats, some dark ones. Bright pixels glow. */
function windows(x: CanvasRenderingContext2D, S: number): void {
  const c = S / 4, warm = ['#ffc65a', '#ffb04a', '#ffd98a', '#ff9a5a'];
  for (let i = 0; i < 16; i++) {
    const X = (i % 4) * c, Y = (i >> 2) * c; x.save(); x.beginPath(); x.rect(X, Y, c, c); x.clip(); x.translate(X, Y);
    if (i >= 10) {
      const g = x.createLinearGradient(0, 0, c, c); g.addColorStop(0, '#2a2f6a'); g.addColorStop(.45, '#1a1c48'); g.addColorStop(.5, '#3a3f86'); g.addColorStop(.6, '#1c1e4c'); g.addColorStop(1, '#141438'); x.fillStyle = g; x.fillRect(0, 0, c, c);
      if (i > 12) { x.fillStyle = 'rgba(120,130,210,.25)'; for (let k = 0; k < 9; k++) x.fillRect(0, k * c / 9, c, c / 22); }
    } else {
      const w = i === 7 ? '#ff7ad0' : i === 8 ? '#6ae8ff' : warm[i % 4], g = x.createLinearGradient(0, 0, 0, c); g.addColorStop(0, w); g.addColorStop(1, i % 2 ? '#e8803a' : '#ffe2a0'); if (i === 7 || i === 8) { g.addColorStop(1, w); } x.fillStyle = g; x.fillRect(0, 0, c, c);
      x.fillStyle = 'rgba(90,40,40,.35)'; if (i % 3 === 0) { x.fillRect(c * .58, c * .2, c * .26, c * .2); x.fillRect(c * .1, c * .62, c * .3, c * .06); }
      const cur = ['rgba(190,60,80,.75)', 'rgba(70,60,150,.7)', 'rgba(240,220,190,.6)'][i % 3];
      if (i % 4 !== 3) { x.fillStyle = cur; for (const d of [0, 1]) { x.beginPath(); x.moveTo(d * c, 0); x.quadraticCurveTo(d ? c * .72 : c * .28, c * .5, d ? c * .84 : c * .16, c); x.lineTo(d * c, c); x.fill(); } x.fillRect(0, 0, c, c * .08); }
      else { x.fillStyle = 'rgba(80,50,70,.55)'; for (let k = 0; k < 5; k++) x.fillRect(0, k * c * .085, c, c * .045); }
      x.fillStyle = '#3a2038';
      if (i === 1 || i === 4 || i === 8) { const k = c * .5; catHead(x, c * .5, c * .58, k); x.beginPath(); x.ellipse(c * .5, c * 1.02, k * .4, k * .5, 0, 0, 7); x.fill(); x.strokeStyle = '#3a2038'; x.lineWidth = c * .05; x.lineCap = 'round'; x.beginPath(); x.moveTo(c * .66, c * .98); x.quadraticCurveTo(c * .92, c * .95, c * .84, c * .7); x.stroke(); x.fillStyle = '#ffe27a'; for (const d of [-1, 1]) { x.beginPath(); x.arc(c * .5 + d * k * .15, c * .6, c * .025, 0, 7); x.fill(); } }
      else if (i === 2 || i === 6) { for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? '#2f7a4c' : '#3f9a5c'; x.save(); x.translate(c * .5, c * .8); x.rotate((k - 2.5) * .5); x.beginPath(); x.ellipse(0, -c * .15, c * .075, c * .15, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = '#e0705a'; x.beginPath(); x.moveTo(c * .37, c * .78); x.lineTo(c * .63, c * .78); x.lineTo(c * .59, c); x.lineTo(c * .41, c); x.fill(); x.fillStyle = '#ff9a80'; x.fillRect(c * .35, c * .76, c * .3, c * .06); }
    }
    x.restore();
  }
}

function build(theme: ThemeId, S: number, detail: boolean): { a: Uint8Array; d: Uint8Array } {
  const [A, B, C] = noise(), a = new Uint8Array(S * S * 4 * LAYERS), d = new Uint8Array(S * S * 4 * LAYERS), H = new Float32Array(S * S), n2 = S * S;
  const o: Px = { r: 1, g: 1, b: 1, h: .5, ro: 1, em: 1 }, enc = new Uint8Array(1025); for (let i = 0; i <= 1024; i++) { const v = i / 1024; enc[i] = Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055)); }
  const e = (v: number) => enc[v <= 0 ? 0 : v >= 1 ? 1024 : (v * 1024) | 0];
  /** raw: colours are final (icons, checker), else the layer's mean is normalised to 2/3. bump = normal strength (height units × texels). */
  const layer = (id: number, f: Fn, bump: number, raw = false) => {
    const off = id * n2 * 4, col = new Float32Array(n2 * 3); let sr = 0, sg = 0, sb = 0;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      o.r = o.g = o.b = 1; o.h = .5; o.ro = 1; o.em = 1; f((x + .5) / S, (y + .5) / S, o); H[i] = o.h; col[i * 3] = o.r; col[i * 3 + 1] = o.g; col[i * 3 + 2] = o.b; sr += o.r; sg += o.g; sb += o.b;
      d[off + i * 4 + 2] = Math.min(255, Math.max(0, o.ro * 127.5)); d[off + i * 4 + 3] = Math.min(255, Math.max(0, o.em * 255));
    }
    const k = raw ? 1 : .667 / ((sr + sg + sb) / 3 / n2);
    const q = bump * S / 512;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const j = off + i * 4; a[j] = e(col[i * 3] * k); a[j + 1] = e(col[i * 3 + 1] * k); a[j + 2] = e(col[i * 3 + 2] * k); a[j + 3] = 255;
      if (detail) { const dx = (H[y * S + (x + 1) % S] - H[y * S + (x + S - 1) % S]) * q, dy = (H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x]) * q, h = 127 / Math.sqrt(dx * dx + dy * dy + 1); d[j] = 128 - dx * h; d[j + 1] = 128 - dy * h; }
      else { d[j] = d[j + 1] = 128; }
    }
  };
  const gray = (v: number, h: number, ro = 1) => { o.r = o.g = o.b = v; o.h = h; o.ro = ro; };

  layer(L.GRAIN, (u, v) => { const n = sn(C, u, v), b = sn(A, u, v); gray(.93 + .07 * n + .1 * (b - .5), n * .5 + sn(B, u, v) * .5, .9 + .3 * b); }, 1.4);
  if (theme !== 'neon' || true) layer(L.WOOD, (u, v, p) => {
    const w = sn(A, u * .5, v) * 2.2, g = sn(B, u * .25, v * 1 + w * .02), s = sn(C, u * .125, v * 2), ring = .5 + .5 * Math.sin((v * 26 + w * 3.2 + g * 2) * Math.PI * 2);
    const k = .86 + .1 * ring + .16 * (s - .5) + .12 * (g - .5), pore = st(.72, .8, sn(C, u * .125, v * 2 + .31)) * .18;
    p.r = k - pore * .8; p.g = k * .985 - pore; p.b = k * .95 - pore; p.h = ring * .35 + s * .5 - pore * 1.5; p.ro = 1.05 - .15 * ring;
  }, 1.6);
  if (theme === 'meadow') {
    const img = canvas(S, (x, s) => { // grass blades as wrapped strokes
      const r = rng(3); x.fillStyle = '#808080'; x.fillRect(0, 0, s, s); x.lineCap = 'round';
      for (let i = 0; i < 5200; i++) { const X = r() * s, Y = r() * s, l = s * (.02 + r() * .035), dx = (r() - .5) * l * .9, g = Math.floor(70 + 120 * r()); x.strokeStyle = `rgba(${g},${g},${g},.75)`; x.lineWidth = s * (.0025 + r() * .003); for (const [ox, oy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) { if (X + ox < -l || X + ox > s + l || Y + oy < -l || Y + oy > s + l) continue; x.beginPath(); x.moveTo(X + ox, Y + oy); x.lineTo(X + ox + dx, Y + oy - l); x.stroke(); } }
    });
    layer(L.TURF, (u, v, p) => {
      const g = img[(((v * S) | 0) * S + ((u * S) | 0)) * 4] / 255, n = sn(A, u, v), t = ((u * 2 + v * .5) % 1 + 1) % 1, stripe = st(0, .03, t) - st(.5, .53, t), k = .8 + .42 * (g - .5) + .2 * (n - .5) + .2 * stripe;
      p.r = k * (.98 + .2 * stripe + .25 * (n - .5)); p.g = k * 1.06; p.b = k * (.9 - .12 * stripe); p.h = g; p.ro = 1.15 - .1 * stripe;
    }, 3);
    const peb = canvas(S, (x, s) => { const r = rng(8); x.fillStyle = '#000'; x.fillRect(0, 0, s, s); for (let i = 0; i < 90; i++) { const X = r() * s, Y = r() * s, q = s * (.004 + r() * r() * .016), g = 120 + r() * 135 | 0, w = .6 + r() * .4, a = r() * 3; for (const ox of [0, s, -s]) for (const oy of [0, s, -s]) { const gr = x.createRadialGradient(X + ox - q * .3, Y + oy + q * .3, 0, X + ox, Y + oy, q * 1.05); gr.addColorStop(0, `rgb(255,${g},255)`); gr.addColorStop(.75, `rgb(190,${g},255)`); gr.addColorStop(1, `rgb(60,${g},255)`); x.fillStyle = gr; x.beginPath(); x.ellipse(X + ox, Y + oy, q, q * w, a, 0, 7); x.fill(); } } });
    layer(L.SOIL, (u, v, p) => {
      const i = (((v * S) | 0) * S + ((u * S) | 0)) * 4, n = sn(A, u, v), m = sn(B, u, v), g = sn(C, u, v), str = .5 + .5 * Math.sin((v * 12 + n * 1.6) * Math.PI * 2), pit = st(.35, .22, sn(B, u + .4, v + .2));
      const k = .82 + .12 * (n - .5) + .16 * (m - .5) + .08 * (g - .5) + .05 * str - .14 * pit; p.r = k * 1.02; p.g = k; p.b = k * .97; p.h = .3 + m * .35 + g * .2 + str * .1 - pit * .4; p.ro = 1.25;
      if (peb[i + 2] > 128) { const q = .75 + .35 * peb[i + 1] / 255; p.r = q; p.g = q * .98; p.b = q * .96; p.h = .5 + peb[i] / 255 * .7; p.ro = 1; }
    }, 3.2);
  }
  if (theme !== 'neon' || true) layer(L.STONE, (u, v, p) => { const n = sn(A, u, v), m = sn(B, u, v), g = sn(C, u, v), pit = st(.3, .2, sn(B, u + .5, v + .3)) + .7 * st(.26, .18, sn(C, u + .1, v)); const k = .88 + .22 * (n - .5) + .16 * (m - .5) + .08 * (g - .5) - .13 * pit; p.r = k * 1.01; p.g = k; p.b = k * (.98 + .05 * (n - .5)); p.h = m * .5 + g * .25 - pit * .5; p.ro = 1.05 + .3 * (m - .5); }, 2.6);
  if (theme === 'neon') {
    const R = rng(17), tone = Float32Array.from({ length: 16 * 8 }, R);
    layer(L.BRICK, (u, v, p) => {
      const row = Math.floor(v * 16), sh = row % 2 * .5, bx = u * 8 + sh, cx = Math.floor(bx) % 8, fx = bx - Math.floor(bx), fy = v * 16 - row, n = sn(B, u, v), g = sn(C, u, v), t = tone[row * 8 + cx];
      const m = st(.0, .055, fx) * st(1, .945, fx) * st(0, .11, fy) * st(1, .89, fy), k = .72 + .26 * t + .16 * (n - .5) + .1 * (g - .5);
      p.r = m * k * (1 + .12 * (t - .5)) + (1 - m) * .5; p.g = m * k * .98 + (1 - m) * .5; p.b = m * k * (1.02 - .1 * (t - .5)) + (1 - m) * .56; p.h = m * (.8 + .15 * t) + .12 * n; p.ro = .85 + .5 * n * m + (1 - m) * .3;
    }, 4);
    layer(L.ROOF, (u, v, p) => {
      const fx = u * 2 % 1, fy = v * 2 % 1, j = st(0, .018, fx) * st(1, .982, fx) * st(0, .018, fy) * st(1, .982, fy), c = ((Math.floor(u * 2) + Math.floor(v * 2)) & 1), n = sn(A, u, v), m = sn(B, u, v), g = sn(C, u, v), wet = st(.49, .63, n + .05 * (m - .5) + (1 - j) * .06);
      const k = (.86 + .09 * c + .2 * (m - .5) + .22 * (g - .5)) * (.5 + .5 * j) * (1 - .4 * wet); p.r = k; p.g = k; p.b = k * (1 + .08 * wet); p.h = (.4 + .3 * g + .15 * m) * (1 - wet) * (.3 + .7 * j) + wet * .3; p.ro = 1.1 - .98 * wet - .12 * (1 - n); p.em = wet * j;
    }, 2.4);
    const w = canvas(S, windows); layer(L.WINDOWS, (u, v, p) => { const i = ((S - 1 - ((v * S) | 0)) * S + ((u * S) | 0)) * 4, q = (z: number) => Math.pow(w[i + z] / 255, 2.2); p.r = q(0); p.g = q(1); p.b = q(2); p.h = 0; p.ro = .5; p.em = st(.18, .4, q(0) * .5 + q(1) * .6 + q(2) * .2); }, 0, true);
  }
  layer(L.SISAL, (u, v, p) => {
    const n = sn(B, u, v), row = v * 24, fy = row - Math.floor(row), rope = Math.sqrt(Math.max(0, 1 - (fy * 2 - 1) ** 2)), tw = .5 + .5 * Math.sin((u * 40 + (fy - .5) * 1.1) * Math.PI * 2), g = sn(C, u, v * 1.5), fuzz = sn(C, u * 2, v * 4);
    const k = (.5 + .5 * rope) * (.84 + .16 * tw) + .18 * (g - .5) + .12 * (fuzz - .5) + .1 * (n - .5); p.r = k * 1.02; p.g = k; p.b = k * .93; p.h = rope * .9 + tw * .22 * rope + fuzz * .1; p.ro = 1.4;
  }, 4.2);
  layer(L.METAL, (u, v, p) => { const s = sn(C, u * .125, v * 2), n = sn(A, u, v), g = sn(C, u, v), scr = st(.8, .86, sn(B, u * .25, v + .3)); const k = .9 + .08 * (s - .5) + .1 * (n - .5) + .1 * scr * .5; p.r = k; p.g = k; p.b = k * 1.01; p.h = s * .25 + g * .1; p.ro = .95 + .5 * (n - .5) + .2 * (s - .5) + .15 * scr; }, .8);
  const aa = (x: number, w: number) => { const f = x - Math.floor(x); return st(0, w, f) - st(.5, .5 + w, f); };
  layer(L.STRIPES, (u, v, p) => { const k = aa(u * 4 + v * 4, .02), n = sn(B, u, v), c = .06 + .94 * k; p.r = c * .667 + .03 * (n - .5); p.g = c * .667 + .03 * (n - .5); p.b = (c * .667 + (1 - k) * .03) + .03 * (n - .5); p.h = n * .3; p.ro = .9; p.em = k; }, .8, true);
  layer(L.CHECKER, (u, v, p) => { const c = Math.abs(aa(u * 4, .012) - aa(v * 4, .012)), n = sn(B, u, v), m = sn(A, u, v), k = .03 + .637 * c; p.r = k + .05 * (n - .5) * c + .05 * (m - .5) * c; p.g = p.r; p.b = p.r + (1 - c) * .015; p.h = n * .3 + c * .15; p.ro = .75 + .3 * m; p.em = c; }, 1, true);
  const ic = canvas(S, (x, s) => icons(theme, x, s)); layer(L.ICONS, (u, v, p) => { const i = ((S - 1 - ((v * S) | 0)) * S + ((u * S) | 0)) * 4, q = (z: number) => Math.pow(ic[i + z] / 255, 2.2) * .667; p.r = q(0); p.g = q(1); p.b = q(2); p.h = 0; p.ro = .8; p.em = st(.12, .3, p.r + p.g + p.b); }, 0, true);
  return { a, d };
}

let cache: { key: string; set: TexSet } | null = null;
export function textures(theme: ThemeId, q: Quality): TexSet {
  const S = q === 'low' ? 256 : 512, key = theme + S; if (cache?.key === key) return cache.set;
  const { a, d } = build(theme, S, q !== 'low');
  const mk = (data: Uint8Array, cs: string) => { const t = new THREE.DataArrayTexture(data as Uint8Array<ArrayBuffer>, S, S, LAYERS); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = cs as THREE.ColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = q === 'high' ? 8 : q === 'medium' ? 4 : 2; t.needsUpdate = true; return t; };
  const albedo = mk(a, THREE.SRGBColorSpace), det = mk(d, THREE.NoColorSpace), set: TexSet = { albedo, detail: det, dispose() { albedo.dispose(); det.dispose(); } };
  cache?.set.dispose(); cache = { key, set }; return set;
}

/** Big lettering for the arches: "ZOOMIES!" above "FINISH". */
export function bannerTexture(theme: ThemeId, q: Quality): THREE.CanvasTexture {
  const W = q === 'low' ? 512 : 1024, H = W / 2, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!;
  const pal = theme === 'neon' ? [['#2b1163', '#5a1a8f', '#5af0ff'], ['#3a0f55', '#8a1a6a', '#ffd24a']] : theme === 'harbor' ? [['#ff7a5e', '#e2503f', '#fff3dc'], ['#1b8a93', '#12616f', '#ffe08a']] : [['#ff5d4f', '#e0352f', '#fff6e2'], ['#2fae4e', '#1c8a45', '#ffe26a']];
  ['ZOOMIES!', 'FINISH'].forEach((t, i) => {
    const y = i * H / 2, h = H / 2, g = x.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, pal[i][0]); g.addColorStop(1, pal[i][1]); x.fillStyle = g; x.fillRect(0, y, W, h);
    x.save(); x.beginPath(); x.rect(0, y, W, h); x.clip();
    x.globalAlpha = .13; x.fillStyle = '#fff'; for (let k = -2; k < 26; k += 2) { x.beginPath(); x.moveTo(k * W / 24, y); x.lineTo((k + 1) * W / 24, y); x.lineTo((k + 3) * W / 24, y + h); x.lineTo((k + 2) * W / 24, y + h); x.fill(); } x.globalAlpha = 1;
    x.font = `${h * .7}px "Lilita One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; (x as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${W * .008}px`; const cy = y + h * .53, fw = W * .74;
    x.lineJoin = 'round'; x.lineWidth = h * .17; x.strokeStyle = theme === 'neon' ? '#170838' : '#4a1c22'; x.strokeText(t, W / 2, cy + h * .045, fw); x.strokeText(t, W / 2, cy, fw);
    const tg = x.createLinearGradient(0, y + h * .2, 0, y + h * .85); tg.addColorStop(0, '#fff'); tg.addColorStop(.5, pal[i][2]); tg.addColorStop(1, theme === 'neon' ? '#ff7adf' : '#ffc93a'); x.fillStyle = tg; x.fillText(t, W / 2, cy, fw);
    x.fillStyle = pal[i][2]; for (const d of [.065, .935]) pawPath(x, W * d, y + h * .52, h * .42);
    x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
