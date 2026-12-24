/** The shipped tracks, in cup order. */
import type { Level } from '../core/types';
import { harbor } from './harbor';
import { meadow } from './meadow';
import { neon } from './neon';

export const LEVELS: Level[] = [meadow(), harbor(), neon()];
export function levelById(id: string): Level {
  const l = LEVELS.find(v => v.id === id);
  if (!l) throw new Error('unknown level ' + id);
  return l;
}
