import type { Input } from './types';

type Key = keyof Input;
const MAP: Record<string, Key> = {
  ArrowUp: 'up', KeyW: 'up', KeyZ: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'use', Enter: 'use', ArrowRight: 'use', KeyD: 'use', KeyX: 'use', ShiftLeft: 'use', ShiftRight: 'use',
};
/** Keyboard and touch merged. A tap shorter than one tick still reaches the sim for one tick. */
export class Controls {
  private keys: Input = { up: false, down: false, use: false };
  private touch: Input = { up: false, down: false, use: false };
  private latch: Input = { up: false, down: false, use: false };
  private out: Input = { up: false, down: false, use: false };
  enabled = false;
  constructor() {
    addEventListener('keydown', e => {
      const k = MAP[e.code]; if (!k || !this.enabled) return;
      e.preventDefault(); if (!e.repeat) { this.keys[k] = true; this.latch[k] = true; }
    });
    addEventListener('keyup', e => { const k = MAP[e.code]; if (k) this.keys[k] = false; });
    addEventListener('blur', () => this.clear());
  }
  set(i: Partial<Input>): void {
    for (const k of ['up', 'down', 'use'] as Key[]) { const v = i[k]; if (v === undefined) continue; this.touch[k] = v; if (v) this.latch[k] = true; }
  }
  clear(): void { for (const o of [this.keys, this.touch, this.latch]) o.up = o.down = o.use = false; }
  /** Call once per sim tick. */
  read(): Input {
    for (const k of ['up', 'down', 'use'] as Key[]) { this.out[k] = this.enabled && (this.keys[k] || this.touch[k] || this.latch[k]); this.latch[k] = false; }
    return this.out;
  }
}
