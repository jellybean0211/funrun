/** Names and numbers the UI shows about cats, hats, items and tracks. */
import type { CatId, ItemId, ThemeId } from '../core/types';
import { CATS, HATS } from '../cats/index';
import { LEVELS } from '../levels/index';

export { CATS, HATS };
export interface TrackInfo { id: string; name: string; theme: ThemeId; blurb: string; difficulty: 1 | 2 | 3 }
export const TRACKS: TrackInfo[] = LEVELS;

export const ITEM_INFO: Record<ItemId, { name: string; does: string }> = {
  zoomies: { name: 'Catnip Zoomies', does: 'A big burst of speed.' },
  yarn: { name: 'Yarn Ball', does: 'Rolls ahead and bowls over a cat.' },
  mouse: { name: 'Wind-up Mouse', does: 'Chases the next cat in front.' },
  cucumber: { name: 'Cucumber', does: 'Drops behind you. Cats panic.' },
  bubble: { name: 'Bubble', does: 'Blocks one hit.' },
  storm: { name: 'Storm Cloud', does: 'Shrinks every cat in front.' },
  star: { name: 'Golden Bell', does: 'Fast and unstoppable.' },
  box: { name: 'Cardboard Box', does: 'Swaps you with the cat in front.' },
};
export const TIPS = [
  'Hold up for a higher jump.', 'Jump again on a wall to climb it.', 'Press down in the air to dive.', 'Slide downhill to go faster.',
  'Fish make you a little faster.', 'Cats at the back find stronger items.', 'Keep a Bubble for the last stretch.', 'Slide under low ceilings.',
];
export const ordinal = (n: number): string => ['th', 'st', 'nd', 'rd'][n > 3 ? 0 : n];
export function clock(t: number | null | undefined): string {
  if (t === null || t === undefined || !isFinite(t)) return '--:--.--';
  const c = Math.floor(t * 100 + 1e-6); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`;
}
export const catColor = (id: CatId): string => CATS.find(c => c.id === id)?.color ?? '#ffc629';
