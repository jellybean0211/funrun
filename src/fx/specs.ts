/** Particle looks. Colours are display-referred sRGB hex; the second argument of col() lifts them into bloom. */
import type { ThemeId } from '../core/types';
import { CELL as K } from './atlas';
import { col, type Spec } from './batch';

const W = col('#ffffff'), WB = col('#ffffff', 1.8);
export const P = {
  glint: { cell: K.glint, life: 0.45, size: 0.6, a: WB, b: col('#ffe27a', 1.3), pop: 0.25, shrink: 0.3, rotVar: 0.3, spin: 1.5, add: 0.8, drag: 2.5 } as Spec,
  gold: { cell: K.glint, life: 0.55, size: 0.55, a: col('#fff3a0', 1.9), b: col('#ff9a1a', 1.4), pop: 0.2, shrink: 0.3, rotVar: 0.4, spin: 3, add: 0.7, drag: 3.2, g: 3 } as Spec,
  rainbow: { cell: K.glint, life: 0.6, size: 0.62, a: WB, b: W, pop: 0.2, shrink: 0.35, rotVar: 0.4, spin: 2, add: 0.6, drag: 2.5 } as Spec,
  smoke: { cell: K.puff, vary: 4, life: 0.55, size: 0.9, a: W, b: col('#b9b4dd'), pop: 0.25, grow: 1.35, erode: 0.35, drag: 4, spin: 0.5, rotVar: 0.4, bias: 0.8 } as Spec,
  smokeBig: { cell: K.puff, vary: 4, life: 0.75, size: 1.5, a: W, b: col('#a9a3da'), pop: 0.2, grow: 1.4, erode: 0.32, drag: 4.5, spin: 0.4, rotVar: 0.4, g: -1.5, bias: 0.8 } as Spec,
  flash: { cell: K.glow, life: 0.15, lifeVar: 0, size: 2.7, sizeVar: 0, a: col('#fff4c8', 1.8), b: W, grow: 1.3, fade: 0, add: 0.95, rotVar: 0 } as Spec,
  ring: { cell: K.ring, life: 0.38, lifeVar: 0, size: 1.1, sizeVar: 0, a: col('#fff2a8', 1.6), b: col('#ff9a2a', 1.2), grow: 2.7, fade: 0.3, add: 0.6, rotVar: 0, pop: 0 } as Spec,
  ringFollow: { cell: K.ring, life: 0.45, lifeVar: 0, size: 1.2, sizeVar: 0, a: col('#fff2a8', 1.6), b: col('#ff9a2a', 1.2), grow: 2.4, fade: 0.2, add: 0.6, rotVar: 0, follow: true } as Spec,
  shock: { cell: K.shock, life: 0.34, lifeVar: 0, size: 1.6, sizeVar: 0, a: col('#ffffff', 1.05), b: col('#ffb14a'), grow: 2.2, fade: 0.25, alpha: 0.8, add: 0.3, spin: 0 } as Spec,
  burst: { cell: K.burst, life: 0.34, lifeVar: 0, size: 3.1, sizeVar: 0.05, a: col('#ffd21f', 1.25), b: col('#ff5a1f', 1.05), pop: 0.35, grow: 1.15, erode: 0.45, spin: 0.6 } as Spec,
  burst2: { cell: K.burst2, life: 0.26, lifeVar: 0, size: 2.4, sizeVar: 0.05, a: W, b: col('#ffe16b'), pop: 0.35, grow: 1.2, erode: 0.4, spin: 0.6 } as Spec,
  streak: { cell: K.streak, life: 0.3, size: 0.16, aspect: 6, stretch: 0.03, align: true, a: col('#fff7c0', 1.7), b: col('#ffb02a', 1.2), shrink: 0.4, drag: 4, add: 0.7 } as Spec,
  speed: { cell: K.streak, life: 0.22, size: 0.1, aspect: 14, a: col('#ffffff', 1.3), b: col('#a8e6ff'), rot: 0, rotVar: 0, fade: 0.2, add: 0.6, alpha: 0.8 } as Spec,
  flame: { cell: K.flame, life: 0.34, size: 0.72, align: true, rot: Math.PI / 2, rotVar: 0.35, a: col('#ffc21a', 1.5), b: col('#ff4a12', 1.2), pop: 0.2, grow: 0.7, erode: 0.35, add: 0.35, drag: 2.5 } as Spec,
  leaf: { cell: K.leaf, life: 0.9, size: 0.42, a: col('#a4ef4a'), b: col('#1f8f3c'), pop: 0.15, shrink: 0.7, spin: 5, flip: 9, drag: 2, g: 5, sway: 1.4 } as Spec,
  tuft: { cell: K.tuft, life: 1.15, lifeVar: 0.1, size: 0.78, a: col('#fff1dd'), b: col('#a07a58'), pop: 0.12, shrink: 0.75, spin: 2.4, drag: 2.6, g: 5, sway: 1.8, rotVar: 0.8 } as Spec,
  star: { cell: K.star, life: 0.6, size: 0.42, a: col('#ffe04a', 1.25), b: col('#ff9a1a'), pop: 0.15, shrink: 0.55, spin: 7, drag: 1.8, g: 9 } as Spec,
  shard: { cell: K.shard, vary: 2, life: 0.75, size: 0.42, a: W, b: W, pop: 0.08, shrink: 0.6, spin: 9, flip: 13, g: 20, drag: 1.2, bounce: 0.4 } as Spec,
  dot: { cell: K.ball, life: 0.5, size: 0.2, a: W, b: W, pop: 0.1, shrink: 0.45, g: 10, drag: 2.5 } as Spec,
  drop: { cell: K.drop, life: 0.5, size: 0.24, align: true, rot: Math.PI / 2 * -1 + Math.PI, a: col('#e8fbff', 1.1), b: col('#59b8ee'), shrink: 0.55, g: 22, drag: 0.6 } as Spec,
  rain: { cell: K.drop, life: 0.34, size: 0.15, a: col('#d9f3ff', 1.1), b: col('#57a8f0'), rotVar: 0, shrink: 0.8, follow: true } as Spec,
  crown: { cell: K.crown, life: 0.26, size: 0.75, a: col('#eafcff'), b: col('#4fa6de'), rotVar: 0.08, pop: 0.35, grow: 1.1, erode: 0.35, alpha: 0.92 } as Spec,
  ripple: { cell: K.ring, life: 0.5, size: 0.5, a: col('#bff2ff', 1.1), b: col('#5aa8ff'), rotVar: 0, grow: 2.4, fade: 0.1, add: 0.6, alpha: 0.7 } as Spec,
  spark: { cell: K.streak, life: 0.28, size: 0.09, aspect: 3.4, stretch: 0.05, align: true, a: col('#fff6b0', 2.2), b: col('#ff8a1a', 1.7), g: 16, drag: 1.4, add: 0.75, shrink: 0.4 } as Spec,
  chevron: { cell: K.chevron, life: 0.42, lifeVar: 0, size: 0.95, sizeVar: 0, a: col('#ffe23a', 1.4), b: col('#ff7a1a'), rot: -Math.PI / 2, rotVar: 0, pop: 0.3, fade: 0.5, follow: true, add: 0.1 } as Spec,
  up: { cell: K.chevron, life: 0.7, lifeVar: 0.1, size: 0.72, sizeVar: 0.2, a: col('#8dff5a', 1.3), b: col('#0fae5c'), rotVar: 0, pop: 0.25, fade: 0.55, follow: true, drag: 2.5 } as Spec,
  fish: { cell: K.fish, aspect: -1, life: 0.4, lifeVar: 0, size: 0.75, sizeVar: 0, a: col('#ffe24a', 1.3), b: col('#ff9a1a'), rotVar: 0, pop: 0.2, shrink: 0.45, flip: 22, follow: true, drag: 5 } as Spec,
  paw: { cell: K.paw, life: 0.55, lifeVar: 0, size: 1.0, sizeVar: 0, a: W, b: col('#ff8fc0', 1.2), rotVar: 0.15, pop: 0.25, grow: 1.5, erode: 0.5, g: -1.2 } as Spec,
  note: { cell: K.note, life: 0.8, size: 0.5, a: col('#fff2a0', 1.3), b: col('#ff9a2a'), rotVar: 0.25, pop: 0.2, shrink: 0.7, g: -2, drag: 2, sway: 1.2 } as Spec,
  arc: { cell: K.arc, life: 0.32, size: 0.9, align: true, rot: -Math.PI / 2, a: col('#ffffff', 1.2), b: col('#8fd8ff'), shrink: 0.4, drag: 5, alpha: 0.95 } as Spec,
  slice: { cell: K.slice, life: 0.9, size: 0.5, a: col('#eaffc0'), b: col('#2f9a3a'), pop: 0.1, shrink: 0.75, spin: 6, flip: 8, g: 22, bounce: 0.45, drag: 0.6 } as Spec,
  curl: { cell: K.curl, life: 0.7, size: 0.7, a: col('#ff9ab0'), b: col('#d02a5c'), pop: 0.1, shrink: 0.6, spin: 6, g: 14, drag: 1.5 } as Spec,
  gear: { cell: K.gear, life: 0.8, size: 0.34, a: col('#ffd95a'), b: col('#c26a12'), pop: 0.1, shrink: 0.7, spin: 9, g: 22, bounce: 0.45, drag: 0.6 } as Spec,
  spring: { cell: K.spring, life: 0.8, size: 0.46, a: col('#e8ecff'), b: col('#7a80a8'), pop: 0.1, shrink: 0.7, spin: 9, g: 22, bounce: 0.6, drag: 0.6 } as Spec,
  confetti: { cell: K.confetti, life: 3.0, lifeVar: 0.3, size: 0.26, sizeVar: 0.35, a: W, b: W, pop: 0.03, shrink: 0.88, spin: 3, flip: 12, g: 7, drag: 1.7, sway: 1.5, bounce: 0 } as Spec,
  streamer: { cell: K.curl, life: 2.6, lifeVar: 0.25, size: 0.95, sizeVar: 0.3, aspect: 0.62, a: W, b: W, pop: 0.06, shrink: 0.85, spin: 1.6, flip: 5, g: 6, drag: 1.6, sway: 1.1 } as Spec,
  fire: { cell: K.streak, life: 0.95, lifeVar: 0.2, size: 0.3, aspect: 1.5, stretch: 0.11, align: true, a: W, b: W, g: 3.2, drag: 2.6, shrink: 0.45, add: 0.5 } as Spec,
  rocket: { cell: K.streak, life: 0.5, lifeVar: 0, size: 0.2, aspect: 5, align: true, a: col('#fff3c0', 2), b: col('#ffb03a', 1.6), add: 0.7, drag: 1, shrink: 0.7 } as Spec,
};
export const RAIN = ['#ff4d5e', '#ff9a2a', '#ffdf33', '#4fe06a', '#35c8ff', '#6a7bff', '#d05cff', '#ff6fc0'].map(c => ({ a: col(c, 1.3), b: col(c, 0.55), hot: col(c, 2.1) }));

export interface ThemeFx { dust: Spec; land: Spec; bit: Spec; bitB: Spec; bits: number; wet: boolean; ink: ReturnType<typeof col> }
export function themeFx(t: ThemeId): ThemeFx {
  const puff = (a: string, b: string, alpha = 1): Spec => ({ cell: K.puff, vary: 4, life: 0.5, size: 0.66, a: col(a), b: col(b), alpha, pop: 0.22, grow: 1.7, erode: 0.3, drag: 3.2, g: -1.2, spin: 0.5, rotVar: 0.4, bias: 0.8 });
  const big = (s: Spec): Spec => ({ ...s, size: 0.72, life: 0.55, drag: 5 });
  if (t === 'harbor') { const d = puff('#fff0d8', '#d29a72'); return { dust: d, land: big(d), wet: false, bits: 0.5, ink: col('#7a4a2c'),
    bit: { cell: K.chip, life: 0.5, size: 0.24, a: col('#f0b878'), b: col('#8f5a34'), spin: 10, g: 24, bounce: 0.35, shrink: 0.6, drag: 0.8 }, bitB: { cell: K.chip, life: 0.45, size: 0.17, a: col('#ffd9a0'), b: col('#b0713e'), spin: 12, g: 24, bounce: 0.35, shrink: 0.6, drag: 0.8 } }; }
  if (t === 'neon') { const d = puff('#e6f4ff', '#6f78d8', 0.8); return { dust: { ...d, size: 0.4, life: 0.36 }, land: { ...big(d), size: 0.6 }, wet: true, bits: 1.6, ink: col('#2a2a7a'),
    bit: { ...P.drop, size: 0.2, a: col('#dffaff', 1.25), b: col('#35b8ff', 1.1) }, bitB: { ...P.drop, size: 0.17, a: col('#ffd6f4', 1.25), b: col('#ff4fc4', 1.1) } }; }
  const d = puff('#fffaf0', '#e0bd8e'); return { dust: d, land: big(d), wet: false, bits: 0.8, ink: col('#7a5a2c'),
    bit: { cell: K.blade, life: 0.6, size: 0.4, a: col('#a8ec4c'), b: col('#3f9a2e'), spin: 8, g: 20, shrink: 0.55, drag: 1.2 }, bitB: { cell: K.leaf, life: 0.6, size: 0.2, a: col('#c4f26a'), b: col('#57ad35'), spin: 8, flip: 9, g: 14, shrink: 0.55, drag: 1.6 } };
}
