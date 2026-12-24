import type { EnvView, ThemeId } from '../core/types';
import { makeCtx, type EnvOpts } from './common';
import { createMeadow } from './meadow';
import { createHarbor } from './harbor';
import { createNeon } from './neon';

export type { EnvOpts } from './common';
/** `level` is optional: with it the scenery right behind the track follows the height of the course. */
export function createEnv(theme: ThemeId, opts: EnvOpts): EnvView {
  const ctx = makeCtx(opts);
  return theme === 'harbor' ? createHarbor(ctx) : theme === 'neon' ? createNeon(ctx) : createMeadow(ctx);
}
