import { describe, expect, it } from 'vitest';
import { LEVELS, levelById } from '../src/levels/index';
import { validate } from '../src/levels/validate';

describe('levels', () => {
  it('are three, in cup order', () => {
    expect(LEVELS.map(l => l.id)).toEqual(['meadow', 'harbor', 'neon']);
    expect(LEVELS.map(l => l.theme)).toEqual(['meadow', 'harbor', 'neon']);
    expect(LEVELS.map(l => l.difficulty)).toEqual([1, 2, 3]);
    expect(levelById('neon')).toBe(LEVELS[2]);
  });
  it.each(LEVELS.map(l => [l.id, l] as const))('%s is well-formed', (_, l) => { expect(validate(l)).toEqual([]); });
});
