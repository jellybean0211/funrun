/** Pose functions. Angles in radians, lengths in units, model space (cat faces +z). Positive x-rotation leans forward; for a hanging arm it swings it back. */
import type { CatPose } from '../core/types';

const { sin, cos, abs, min, max, PI, exp, pow } = Math;
const TAU = PI * 2, clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x), mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const win = (t: number, a: number, b: number, f = 0.3) => ss(a, a + f, t) * (1 - ss(b - f, b, t)); // 0 → 1 → 0 window

export type ModeId = CatPose['mode'] | 'gallop' | 'finishRun';
export const MODES: ModeId[] = ['idle', 'run', 'gallop', 'jump', 'fall', 'slide', 'wall', 'hit', 'dead', 'finish', 'finishRun', 'menu', 'win', 'lose'];

const FIELDS = [
  'x', 'y', 'z', 'hipX', 'hipY', 'hipZ', 'spX', 'spY', 'spZ', 'chX', 'chY', 'chZ', 'headX', 'headY', 'headZ', 'headS', 'breath',
  'aLs', 'aLt', 'aLr', 'aLe', 'aLh', 'aRs', 'aRt', 'aRr', 'aRe', 'aRh',       // arms: swing, twist, raise, elbow, hand
  'fLx', 'fLy', 'fLz', 'fLp', 'fRx', 'fRy', 'fRz', 'fRp',                     // feet: offset from rest (x outward), pitch
  'earX', 'earZ', 'earL', 'earR', 'tailX', 'tailC', 'tailY', 'tailW', 'tailA', 'tailV', // ears back, ears out; tail base, curl, yaw, wave speed, side and vertical wave
  'lidL', 'lidR', 'happy', 'tilt', 'gx', 'gy', 'pupil', 'dizzy', 'mouth', 'smile', 'wide', 'cheek',
  'aLen', 'flat', 'face', 'spin', 'spinY', 'lift', 'sq',                                      // turn toward the camera, tumble, pirouette, hop, squash
] as const;
export type P = Record<(typeof FIELDS)[number], number>;
export const KEYS = FIELDS;
export const blank = (): P => Object.fromEntries(FIELDS.map(k => [k, 0])) as P;
export interface Clock { t: number; time: number; phase: number; speed: number; vx: number; vy: number; k: number; gallop: number; slope: number; seed: number }

const FACE = 0.52; // the body turns this far toward the camera while running
const arms = (p: P, s: number, r: number, e: number, h = 0, t = 0) => { p.aLs = p.aRs = s; p.aLr = p.aRr = r; p.aLe = p.aRe = e; p.aLh = p.aRh = h; p.aLt = p.aRt = t; };

/** One foot of the run: on the ground it moves back exactly with the track, then it kicks up behind and reaches forward. */
const foot = { y: 0, z: 0, p: 0 };
function step(ph: number, reach: number, stance: number, lift: number): void {
  ph -= Math.floor(ph);
  if (ph < stance) { const t = ph / stance; foot.z = reach * (1 - 2 * t); foot.y = 0; foot.p = mix(-0.25, 0.55, pow(t, 1.6)); return; }
  const t = (ph - stance) / (1 - stance), e = t * t * (3 - 2 * t);
  foot.z = -reach * (1 + 0.55 * sin(min(1, t * 1.6) * PI)) + 2 * reach * e; foot.y = lift * pow(sin(PI * pow(t, 0.72)), 1.15); foot.p = mix(0.55, 1.75, ss(0, 0.28, t)) - 2.0 * ss(0.3, 0.85, t);
}

function run(p: P, c: Clock): void {
  const k = clamp(c.k, 0, 1.35), L = 0.8 + 1.65 * min(1.45, c.speed / 11), ph = c.phase, go = ss(0.02, 0.3, c.k), reach = mix(0.1, 0.215, min(1, k)) * go, st = clamp((reach * 2) / L, 0.12, 0.5) ;
  step(ph, reach, st, (0.10 + 0.10 * k) * go); p.fLy = foot.y; p.fLz = foot.z - 0.02; p.fLp = foot.p * go;
  step(ph + 0.5, reach, st, (0.10 + 0.10 * k) * go); p.fRy = foot.y; p.fRz = foot.z - 0.02; p.fRp = foot.p * go;
  p.fLx = p.fRx = -0.045 * k;
  const a = TAU * (ph - st / 2), s1 = sin(a + PI / 2), bob = -cos(2 * a); // bob: −1 mid-stance, +1 mid-flight
  p.y = 0.03 * k + bob * 0.046 * go; p.sq = 1 + bob * 0.035 * go;
  p.hipX = 0.10 + 0.13 * k; p.hipY = -s1 * 0.22 * go; p.hipZ = s1 * 0.07 * go; p.spX = 0.05 * k; p.chY = s1 * 0.42 * go; p.chZ = -s1 * 0.05; p.chX = 0.04 * k;
  const sw = 1.15 * go; p.aLs = s1 * sw - 0.15; p.aRs = -s1 * sw - 0.15; p.aLr = p.aRr = -0.10; p.aLe = 1.25 + s1 * -0.35; p.aRe = 1.25 + s1 * 0.35; p.aLt = p.aRt = 0.1; p.aLh = p.aRh = -0.25;
  p.headX = -0.17 - 0.12 * k - bob * 0.04; p.headY = -0.34 - s1 * 0.10; p.headZ = s1 * 0.055 * go;
  p.earX = -0.28 * k; p.earZ = 0.05; p.tailX = 0.30 * k; p.tailC = -0.03 + 0.0 * k; p.tailW = 15; p.tailA = 0.16; p.tailV = 0.2;
  p.mouth = 0.34 * ss(0.5, 1, k); p.smile = 1; p.wide = 0.3; p.face = FACE; p.gx = 0.42; p.gy = 0.05; p.pupil = 1.02; p.tilt = 0.12;
}

/** Flat out on all fours. */
function gallop(p: P, c: Clock): void {
  const a = TAU * c.phase * 0.95, s = sin(a), co = cos(a), f = 0.5 + 0.5 * s; // s: +1 gathered, −1 stretched
  p.hipX = 1.13 + s * 0.12; p.y = 0.07 + co * 0.05; p.z = -0.30 - s * 0.03; p.spX = 0.14 + s * 0.30; p.chX = -0.02 + s * 0.12;
  p.headX = -1.22 - s * 0.34; p.headY = -0.55; p.headZ = 0.04;
  const l = (o: number) => { const q = a + o; return { sw: sin(q), up: max(0, cos(q)) }; };
  { const q = a; p.aLs = -1.42 - sin(q + PI) * 1.0; p.aRs = -1.42 - sin(q + PI - 0.55) * 1.0; p.aLe = 0.25 + 1.0 * max(0, cos(q)); p.aRe = 0.25 + 1.0 * max(0, cos(q - 0.55)); p.aLr = p.aRr = -0.38; p.aLh = p.aRh = 0.3; }
  void l;
  for (let i = 0; i < 2; i++) { const q = a - i * 0.5, z = sin(q) * 0.33 - 0.32, y = 0.16 * max(0, cos(q)) + 0.02, pt = 0.7 - sin(q) * 0.8 + 0.7 * max(0, cos(q)); if (i) { p.fRz = z; p.fRy = y; p.fRp = pt; } else { p.fLz = z; p.fLy = y; p.fLp = pt; } }
  p.earX = -0.7; p.earZ = 0.12; p.tailX = -0.55; p.tailC = -0.17; p.tailW = 20; p.tailA = 0.12; p.tailV = 0.9; p.aLen = 0.35; void f;
  p.mouth = 0.75; p.smile = 1; p.wide = 0.8; p.face = 0.42; p.gx = 0.4; p.pupil = 1.05; p.tilt = 0.3; p.lidL = p.lidR = 0.04; p.sq = 1 - s * 0.03;
}

function jump(p: P, c: Clock): void {
  const up = clamp(c.vy / 17, -0.4, 1), t = c.t, r = ss(0.0, 0.10, t);
  p.hipX = 0.12 + 0.1 * up; p.chX = -0.12; p.headX = -0.24 * up - 0.06; p.headY = -0.40; p.headZ = 0.08; p.hipZ = -0.04;
  // one paw punches the sky, the other trails; knees staggered
  p.aRs = mix(-0.6, -0.55, r); p.aRr = mix(0, 1.32, r); p.aRe = 0.1; p.aLs = -0.5; p.aLr = 1.0; p.aLe = 0.1; p.aLh = -0.3; p.aRh = -0.3; p.aLen = 0.38;
  p.fLy = 0.20; p.fLz = 0.15; p.fLp = 0.15; p.fRy = mix(0.04, 0.10, 1 - up); p.fRz = -0.17; p.fRp = 1.15; p.y = 0.03;
  p.earX = -0.12; p.earZ = -0.05; p.tailX = -0.35 * up; p.tailC = -0.02; p.tailW = 9; p.tailA = 0.10; p.mouth = 0.62; p.smile = 1; p.wide = 0.5; p.face = FACE + 0.08; p.gx = 0.3; p.gy = 0.35; p.pupil = 1.06; p.sq = 1 + 0.06 * up;
}
function fall(p: P, c: Clock): void {
  const w = sin(c.time * 26), v = clamp(-c.vy / 22, 0, 1.2), d = ss(0.9, 1.05, v);
  p.hipX = 0.06 + 0.1 * v; p.headX = 0.10 + 0.08 * v; p.headY = -0.38; p.headZ = -0.06;
  arms(p, -0.45, 1.08 + 0.3 * v, 0.1, -0.2); p.aLen = 0.38; p.aLr += w * 0.22 * (0.5 + v); p.aRr -= w * 0.22 * (0.5 + v); p.aLs += w * 0.15;
  p.fLy = 0.09 + w * 0.03; p.fLz = 0.13; p.fLp = -0.35; p.fRy = 0.05 - w * 0.03; p.fRz = 0.0; p.fRp = 0.1; p.fLx = p.fRx = 0.03;
  p.earX = 0.05; p.earZ = -0.12; p.tailX = 0.35; p.tailC = 0.1; p.tailW = 16; p.tailA = 0.14; p.mouth = 0.45 + 0.3 * d; p.smile = mix(0.9, 0.35, d); p.wide = 0.1; p.pupil = 0.92 - 0.2 * d; p.face = FACE + 0.05; p.gx = 0.3; p.gy = -0.35; p.sq = 1.03;
}
/** Penguin slide: flat on the belly, chin on the ground, ears pinned back. */
function slide(p: P, c: Clock): void {
  const j = sin(c.time * 34) * 0.008, w = sin(c.time * 13);
  p.hipX = 1.50; p.y = -0.105 + j; p.flat = 1; p.z = -0.42; p.spX = 0.22; p.chX = 0.20; p.headX = -1.70; p.aLen = 0.3; p.headY = -0.56; p.headZ = 0.03 + w * 0.02; p.headS = 0.75;
  arms(p, -2.45, 0.1, 0.15, -0.3); p.aLr += 0.35 + w * 0.08; p.aRr += 0.35 - w * 0.08;
  p.fLz = p.fRz = -0.66; p.fLy = 0.045 + w * 0.03; p.fRy = 0.045 - w * 0.03; p.fLp = 2.5; p.fRp = 2.5; p.fLx = p.fRx = 0.07;
  p.earX = -1.25; p.earZ = 0.35; p.tailX = -1.0; p.tailC = -0.33; p.tailW = 14; p.tailA = 0.17; p.tailV = 0.25; p.mouth = 0.42; p.smile = 1; p.wide = 0.7; p.happy = 0.0; p.face = 0.40; p.gx = 0.4; p.tilt = 0.06; p.pupil = 1.05;
}
function wall(p: P, c: Clock): void {
  const a = c.time * 17, s = sin(a), slip = clamp(-c.vy / 5, 0, 1);
  p.z = -0.06; p.y = 0.05; p.hipX = 0.02; p.chX = 0.05; p.headX = -0.22; p.headY = -0.78; p.headZ = -0.12;
  p.aLs = -2.15 + s * 0.35 * slip; p.aRs = -2.15 - s * 0.35 * slip; p.aLr = p.aRr = 0.15; p.aLe = 0.15; p.aRe = 0.15; p.aLh = p.aRh = 0.75; p.aLen = 0.35;
  p.fLy = 0.20 + s * 0.07 * slip; p.fRy = 0.10 - s * 0.07 * slip; p.fLz = 0.21; p.fRz = 0.21; p.fLp = p.fRp = -1.15; p.fLx = p.fRx = 0.04;
  p.earX = -0.45; p.earZ = 0.18; p.tailX = 0.15; p.tailC = -0.05; p.tailW = 19; p.tailA = 0.34; p.mouth = 0.22 + 0.15 * slip; p.smile = 0.15; p.wide = 0.6; p.face = 0.38; p.gx = 0.1; p.gy = 0.45; p.pupil = 0.78; p.tilt = -0.25; p.sq = 1.02;
}
function hit(p: P, c: Clock): void {
  const t = c.t, e = 1 - pow(1 - clamp(t / 0.72, 0, 1), 2.1), air = 1 - ss(0.5, 0.72, t), w = sin(c.time * 24), sit = 1 - air, r = c.time * 7.5;
  p.spin = e * TAU * 2; p.lift = 0.26 * (1 - cos(p.spin)) + 0.22 * sin(PI * clamp(t / 0.66, 0, 1)); p.aLen = 0.25 * air;
  arms(p, mix(0.2, -0.6, air), mix(-0.15, 1.1, air), mix(0.3, 0.2, air)); p.aLr += w * 0.4 * air; p.aRr -= w * 0.4 * air;
  p.y = -0.17 * sit; p.hipX = -0.16 * sit; p.fLz = mix(0.26, 0.1, air); p.fRz = mix(0.26, -0.05, air); p.fLy = mix(0.02, 0.10 + w * 0.05, air); p.fRy = mix(0.02, 0.10 - w * 0.05, air); p.fLx = p.fRx = mix(0.07, 0.10, air); p.fLp = p.fRp = mix(-1.1, 0.2, air);
  p.headX = 0.06 + 0.13 * sin(r) * sit; p.headZ = 0.16 * cos(r) * sit; p.headY = -0.35; p.earX = -0.2; p.earZ = 0.45; p.tailX = 0.2; p.tailC = 0.05; p.tailW = 22; p.tailA = 0.3 * air; p.mouth = mix(0.28, 0.8, air); p.smile = 0; p.wide = -0.6; p.dizzy = 1; p.face = FACE;
}
function idle(p: P, c: Clock): void { // on the grid: bouncing on the toes, eager
  const a = c.time * 7.2 + c.seed, b = abs(sin(a / 2)), s = sin(a / 2), look = ss(0.55, 0.75, sin(c.time * 0.9 + c.seed * 3));
  p.y = -0.05 + b * 0.055; p.sq = 0.97 + b * 0.05; p.hipX = 0.16; p.hipZ = s * 0.06; p.spX = 0.06; p.chY = s * 0.12; p.headX = -0.16 + (1 - b) * 0.05; p.headY = mix(-0.18, -0.62, look); p.headZ = -s * 0.07; p.breath = 0.012 * sin(c.time * 3);
  p.aLs = -0.55 - s * 0.35; p.aRs = -0.55 + s * 0.35; p.aLr = p.aRr = -0.18; p.aLe = p.aRe = 1.35; p.fLz = 0.07; p.fRz = -0.10; p.fRp = 0.35 * b; p.fRy = 0.02 * b; p.fLy = 0.0;
  p.tailX = 0.0; p.tailC = 0.0; p.tailW = 5.2; p.tailA = 0.20; p.mouth = 0.12 * look; p.smile = 1; p.face = FACE; p.gx = mix(0.55, 0.05, look); p.tilt = mix(0.3, 0.05, look); p.earX = 0.04;
}
function cheer(p: P, c: Clock, still: number): void {
  const a = c.time * 8.6, b = abs(sin(a / 2)), s = sin(a / 2);
  p.lift = b * 0.24 * still; p.y = -0.035 * (1 - b) * still; p.sq = mix(1, 0.93 + 0.11 * b, still); arms(p, -0.45, 1.08 + 0.3 * b, 0.1, -0.2); p.aLen = 0.42; p.aLr += s * 0.22; p.aRr -= s * 0.22; p.headX = -0.14; p.headZ = s * 0.11; p.headY = -0.35;
  p.happy = 1; p.mouth = 0.85; p.smile = 1; p.wide = 0.6; p.earX = 0.05; p.tailX = 0.05; p.tailW = 12; p.tailA = 0.24; p.face = 0.72; p.cheek = 0.5;
}
function finish(p: P, c: Clock): void {
  cheer(p, c, 1); const hop = p.lift / 0.24, w = sin(c.time * 4.3); p.fLx = p.fRx = 0.03 + 0.03 * hop; p.fLp = p.fRp = 0.5 * hop; p.fLy = p.fRy = 0.03 * hop; p.hipZ = w * 0.05;
  const q = (c.t % 2.9) / 0.73; p.spinY = q < 1 && c.t > 0.8 ? -TAU * ss(0, 1, q) : 0;
}
const scratch = blank();
function finishRun(p: P, c: Clock): void {
  run(p, c); for (let i = 0; i < KEYS.length; i++) scratch[KEYS[i]] = 0; cheer(scratch, c, 0);
  p.aLs = scratch.aLs; p.aRs = scratch.aRs; p.aLr = scratch.aLr; p.aRr = scratch.aRr; p.aLe = scratch.aLe; p.aRe = scratch.aRe; p.aLen = scratch.aLen; p.happy = 1; p.mouth = 0.85; p.wide = 0.6; p.headZ += scratch.headZ * 0.6; p.chX = -0.12; p.face = 0.62;
}
/** The show-off loop in the menu (16 s): wave, look around, lick a paw, big stretch. */
function menu(p: P, c: Clock): void {
  const T = c.time, t = T % 17, br = sin(T * 2.2), sw = sin(T * 1.1);
  p.y = -0.008 + br * 0.006; p.breath = 0.018 * br; p.hipZ = sw * 0.035; p.chZ = -sw * 0.03; p.hipY = sw * 0.03; p.headZ = -sw * 0.05 + 0.02; p.headX = -0.03 + br * 0.018; p.headY = 0.10 * sin(T * 0.63); arms(p, -0.12, -0.28 + br * 0.03, 0.45, -0.1);
  p.tailX = 0.02; p.tailC = 0.02; p.tailW = 2.6; p.tailA = 0.17; p.smile = 1; p.gx = 0.25 * sin(T * 0.63 + 0.6); p.pupil = 1.04; p.earL = 0.16 * win(t, 9.4, 9.75, 0.12); p.earR = 0.16 * win(t, 5.3, 5.65, 0.12);
  { const k = win(t, 1.6, 4.3, 0.35), w = sin(T * 13); p.aLs = mix(p.aLs, -0.35, k); p.aLr = mix(p.aLr, 1.2 + w * 0.32, k); p.aLen += 0.42 * k; p.aLe = mix(p.aLe, 0.25, k); p.aLt = mix(0, -0.2, k); p.headZ = mix(p.headZ, -0.17, k); p.mouth += 0.72 * k; p.happy += ss(2.0, 2.3, t) * (1 - ss(3.8, 4.1, t)); p.hipZ += 0.06 * k; p.wide += 0.4 * k; p.y += abs(sin(T * 6.5)) * 0.018 * k; }
  { const k = win(t, 6.6, 10.0, 0.45), l = sin(T * 9); p.aRs = mix(p.aRs, -1.55, k); p.aRr = mix(p.aRr, -0.55, k); p.aRt = mix(0, 0.35, k); p.aRe = mix(p.aRe, 1.45 + l * 0.14, k); p.aRh = mix(p.aRh, -0.5, k); p.headX += (0.16 + l * 0.05) * k; p.headY = mix(p.headY, -0.24, k); p.headZ = mix(p.headZ, 0.10, k); p.lidL = p.lidR = k; p.mouth += (0.13 + 0.10 * l) * k; }
  { const k = win(t, 12.2, 15.0, 0.6), w = sin(T * 22) * 0.02 * k; p.aLen += 0.45 * k; p.aLs = mix(p.aLs, -0.2, k); p.aRs = mix(p.aRs, -0.2, k); p.aLr = mix(p.aLr, 1.3 + w, k); p.aRr = mix(p.aRr, 1.3 - w, k); p.aLe = mix(p.aLe, 0.15, k); p.aRe = mix(p.aRe, 0.15, k); p.sq = 1 + 0.07 * k; p.chX -= 0.16 * k; p.headX -= 0.10 * k; p.mouth += 0.62 * k; p.lidL = max(p.lidL, k); p.lidR = max(p.lidR, k); p.smile = mix(1, 0.4, k); p.wide -= 0.2 * k; p.earX = -0.35 * k; p.earZ = 0.12 * k; p.tailX -= 0.1 * k; p.fLp = p.fRp = 0.0; p.breath += 0.02 * k; }
}
function win_(p: P, c: Clock): void { // podium dance: hip swings, paws up, a twirl every four bars
  const a = c.time * 7.6, s = sin(a / 2), b = abs(cos(a / 2)), d = s > 0 ? 1 : -1, e = pow(abs(s), 0.7) * d, bar = c.t % 6.6, q = (bar - 5.0) / 0.8, tw = clamp(q, 0, 1);
  p.lift = 0.05 * (1 - b) + 0.22 * sin(PI * tw); p.x = e * 0.055; p.hipZ = -e * 0.17; p.spZ = e * 0.10; p.chZ = e * 0.13; p.y = -0.03 * b; p.sq = 1 + 0.03 * (1 - b) - 0.02; p.headZ = -e * 0.15; p.headX = -0.10; p.breath = 0.01;
  p.aLs = -0.3; p.aRs = -0.3; p.aLr = 1.2 + e * 0.5; p.aRr = 1.2 - e * 0.5; p.aLen = 0.35; p.aLe = 0.7 - e * 0.4; p.aRe = 0.7 + e * 0.4; p.fLy = max(0, e) * 0.055; p.fRy = max(0, -e) * 0.055; p.fLp = max(0, e) * 0.35; p.fRp = max(0, -e) * 0.35;
  p.happy = 1 - win(bar, 2.4, 4.4, 0.2); p.mouth = 0.7; p.smile = 1; p.wide = 0.6; p.tailW = 7.6; p.tailA = 0.30; p.earL = max(0, e) * 0.1; p.earR = max(0, -e) * 0.1; p.spinY = tw > 0 && tw < 1 ? TAU * ss(0, 1, tw) : 0; p.pupil = 1.08; p.cheek = 0.5; p.face = 1.3; // to the audience
}
function lose(p: P, c: Clock): void { // sulking on the bottom, with a sigh now and then
  const T = c.time, br = sin(T * 1.7), sigh = win(T % 6.2, 2.4, 4.2, 0.6), sn = win(T % 6.2, 5.0, 5.35, 0.12);
  p.y = -0.175 - sigh * 0.01; p.z = -0.06; p.hipX = 0.02; p.spX = 0.14; p.chX = 0.14 - sigh * 0.12; p.headX = 0.20 - sigh * 0.12 + br * 0.012 + sn * -0.06; p.headZ = 0.10 + 0.02 * br; p.headY = 0.12 * sin(T * 0.5); p.breath = 0.02 * br + 0.04 * sigh;
  arms(p, -0.45, -0.52, 0.55, 0.1); p.aLs -= 0.1; p.fLz = p.fRz = 0.24; p.fLy = p.fRy = 0.03; p.fLp = p.fRp = -1.0; p.fLx = p.fRx = 0.05;
  p.earX = -0.25; p.earZ = 0.62; p.tailX = -0.10; p.tailC = -0.17; p.tailW = 1.3; p.tailA = 0.10; p.tilt = -0.85; p.lidL = p.lidR = 0.20 + 0.25 * sigh; p.smile = -0.5; p.mouth = 0.10 * sigh; p.wide = -0.2; p.gy = -0.45; p.gx = 0.2 * sin(T * 0.5); p.pupil = 1.1; p.cheek = -0.3; p.face = 1.15;
}
void exp;
export const POSES: Record<ModeId, (p: P, c: Clock) => void> = { idle, run, gallop, jump, fall, slide, wall, hit, dead: idle, finish, finishRun, menu, win: win_, lose };
