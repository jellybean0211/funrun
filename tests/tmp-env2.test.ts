import { test } from 'vitest'; import { LEVELS } from '../src/levels';
test('r', () => { for (const l of LEVELS) { const y = l.terrain.flatMap(t => t.points.map(p => p[1])); console.log(l.theme, l.name, l.finishX, l.killY, Math.min(...y), Math.max(...y), l.terrain.map(t => t.points[0].map(v => Math.round(v)).join(':')).join(' ')); } });
