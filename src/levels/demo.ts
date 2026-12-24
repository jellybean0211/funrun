/** Small level with one of everything. For sandboxes and tests, not shipped in LEVELS. Any theme can be applied. */
import type { Level, ThemeId } from '../core/types';
export function demoLevel(theme: ThemeId = 'meadow'): Level {
  const hill: [number, number][] = [];
  for (let i = 0; i <= 24; i++) hill.push([58 + i, 1.5 * (1 - Math.cos((i / 24) * Math.PI * 2))]);
  return {
    id: 'demo-' + theme, name: 'Demo', theme, blurb: 'One of everything', difficulty: 1,
    startX: 0, finishX: 150, killY: -14,
    terrain: [
      { points: [[-20, 0], [30, 0]], bottom: -8 },
      { points: [[35, 0], [46, 0]], bottom: -8 },
      { points: [[46, 2], [58, 0], ...hill.slice(1), [100, 0]], bottom: -8 },   // 2-high wall at x=46, then downhill, then a hill
      { points: [[106, 0], [180, 0]], bottom: -8 },
    ],
    blocks: [
      { x: 90, y: 1.05, w: 6, h: 1.2, look: 'ceiling' },                        // slide under
      { x: 116, y: 0, w: 3, h: 5, look: 'pillar' },                             // wall-jump
      { x: 101.5, y: -1.5, w: 3, h: 1, motion: { dx: 0, dy: 1.6, period: 3 } }, // lift
      { x: 24, y: 0, w: 1.4, h: 1.4, look: 'crate' },
    ],
    platforms: [{ x: 14, y: 2.4, w: 6 }, { x: 36, y: 3, w: 5, motion: { dx: 3, dy: 0, period: 4 } }],
    hazards: [
      { kind: 'saw', x: 41, y: 0.2, r: 0.8, motion: { dx: 3, dy: 0, period: 2.4 } },
      { kind: 'spikes', x: 84, y: 0, w: 2, dir: 'up' },
      { kind: 'crusher', x: 124, y: 4, w: 2.4, h: 2, drop: 4, period: 2.2 },
      { kind: 'swinger', x: 134, y: 7, len: 5.4, r: 0.8, arc: 1.0, period: 2.6 },
    ],
    pads: [{ x: 9, y: 0, w: 2.5 }, { x: 108, y: 0, w: 2.5 }],
    springs: [{ x: 112, y: 0, vy: 26 }],
    boxes: [{ x: 21, y: 1.2 }, { x: 17, y: 3.7 }, { x: 69.5, y: 4.2 }, { x: 128, y: 1.2 }],
    coins: [...Array(5)].map((_, i) => ({ x: 14.5 + i * 1.3, y: 0.9 })).concat([...Array(6)].map((_, i) => ({ x: 60 + i * 1.5, y: 1.5 * (1 - Math.cos(((2 + i * 1.5) / 24) * Math.PI * 2)) + 0.9 }))),
  };
}
