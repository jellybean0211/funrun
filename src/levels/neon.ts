/** Neon Alley (difficulty 3): wet rooftops, a wall-jump tower, a billboard slide and the crusher corridor. */
import { Track, finished } from './build';

export function neon() {
  const t = new Track({
    id: 'neon', name: 'Neon Alley', theme: 'neon', difficulty: 3, killY: -17,
    blurb: 'Rooftops after midnight. Climb the tower, ride the billboard, beat the presses.',
  });
  let a: number, y: number;

  // 0 ── Start.
  t.section('Night market');
  t.flat(32 + 46); t.fish(16, 4); t.boxes(35, 4, undefined, 2);

  // 1 ── Rooftops at three heights, signs above.
  a = t.section('Rooftops'); y = t.y;
  t.flat(10); t.crates(a + 1, 1); t.arc(a - 1.8, y, a + 5.2, y, 2.2, 3); t.gap(5.5, 1.4); t.arc(a + 9, y, a + 16.5, y + 1.4, 2.4, 3);
  t.flat(15); t.crates(t.x - 7, 1, 2); t.gap(6, -1.4); t.flat(16); t.spikes(t.x - 9, 2); t.gap(5.5, 1.8); t.flat(12);
  t.plat(a + 27.5, y + 4.8, 7); t.pad(a + 29, y + 4.8);
  t.plat(a + 42, y + 5, 8); t.fish(a + 44, 3, 2, y + 5);
  t.plat(a + 55, y + 4.8, 7); t.fish(a + 57, 2, 2, y + 4.8);

  // 2 ── Slides and saws, close together.
  a = t.section('Vent run'); y = t.y;
  t.flat(60);
  t.tunnel(a + 4, 7, 4.4); t.fish(a + 5.5, 3, 2, undefined, 0.45);
  t.saw(a + 19, y + 0.1, 0.9); t.arc(a + 15.4, y, a + 22.6, y, 2.2, 3);
  t.tunnel(a + 28, 9, 1.5); t.fish(a + 30, 3, 2.2, undefined, 0.45); t.pad(a + 30, y + 2.55);
  t.saw(a + 43, y + 0.1, 0.9, { dx: 4, dy: 0, period: 2.6 });
  t.plat(a + 40, y + 2.8, 9); t.fish(a + 42.5, 3, 2, y + 2.8);
  t.crates(a + 56, 1);

  // 3 ── Breather.
  a = t.section('Noodle bar'); y = t.y;
  t.flat(28); t.boxes(a + 12, 3, undefined, 2);
  t.plat(a + 9, y + 2.7, 10); t.boxes(a + 13, 2, y + 2.7, 2.6);

  // 4 ── Lifts and a swinging sign over the avenue; the street below leads back up.
  a = t.section('Avenue'); y = t.y;
  t.gap(0, -5.5); t.flat(50);
  t.plat(a + 4.5, y - 0.6, 5.5, { dx: 0, dy: 2, period: 2.8 });
  t.plat(a + 14.5, y + 0.8, 5.5, { dx: 4, dy: 0, period: 3.2 });
  t.plat(a + 28.5, y + 1, 7.5); t.pad(a + 30, y + 1); t.fish(a + 33, 2, 1.6, y + 1);
  t.swinger(a + 25, y + 1, 1.4, 6, 1.0, 2.6);
  t.plat(a + 41, y + 0.2, 6, { dx: 0, dy: 2, period: 2.8, phase: 0.5 });
  t.fish(a + 6, 2, 1.8, y + 0.8); t.fish(a + 18, 2, 1.8, y + 0.8); t.fish(a + 43, 2, 1.8, y + 1.6);
  t.saw(a + 16, y - 5.4, 0.9); t.crates(a + 26, 1, 2); t.spikes(a + 36, 2);
  t.spring(a + 45.5, 26);
  t.step(5.5);

  // 5 ── Signature: the tower. A shaft of two walls; zigzag up, or wall-jump the right one all the way.
  a = t.section('Tower'); y = t.y;
  t.flat(28); t.crates(a + 11, 1); t.arc(a + 8.2, y, a + 15.2, y, 2.2, 3);
  t.block(t.x - 5.4, y + 3.2, 1.6, 8.6, 'pillar');            // left wall of the shaft, open at the bottom
  t.column(t.x - 1.9, y + 2.5, 5, 2.2);
  t.step(12.5); y = t.y;
  t.flat(26); t.boxes(a + 38, 4, undefined, 2);

  // 6 ── Skyline: small high roofs and springs. A slip lands on the terrace below, not in the street.
  a = t.section('Skyline'); y = t.y;
  t.gap(0, -7); t.flat(64);
  const roof = (x: number, w: number, up: number) => t.block(x, y + up - 1.6, w, 1.6);
  roof(a + 5, 9, 0.6); roof(a + 19.5, 10, 1.2); roof(a + 35, 7, 2.2); roof(a + 48, 11, 0.4);
  t.saw(a + 25, y + 1.3, 0.8); t.arc(a + 13, y + 0.6, a + 20.5, y + 1.2, 2.4, 3);
  t.spring(a + 39, 24, y + 2.2); t.arc(a + 39.5, y + 2.2, a + 50, y + 0.4, 6, 4);
  t.pad(a + 51, y + 0.4); t.fish(a + 55, 2, 1.8, y + 0.4);
  t.crates(a + 14, 1); t.tunnel(a + 25, 7, 1.6); t.spikes(a + 43, 2); t.fish(a + 26.5, 3, 2, undefined, 0.45);
  t.spring(a + 59, 27.5);
  t.step(7); y = t.y;

  // 7 ── The billboard: a long slide under low signs, then a launch across the street.
  a = t.section('Billboard slide'); y = t.y;
  t.flat(16); t.boxes(a + 6, 3, undefined, 2);
  t.ease(32, -9.5); t.flat(8); t.ease(30, -8); t.flat(9);
  t.fish(a + 20, 5, 2.8); t.fish(a + 60, 5, 2.6);
  t.block(a + 49, y - 9.5 + 1.05, 6, 4.4, 'ceiling'); t.fish(a + 50, 3, 1.8, y - 9.5, 0.45);
  t.pad(t.x - 6, undefined, 3); t.kicker(8, 2.6);
  const lip = t.x, ly = t.y;
  t.gap(15, -1); t.arc(lip, ly, t.x + 1, t.y, 3, 5);
  t.plat(lip + 2, ly - 6, 5); t.plat(lip + 8.5, ly - 5, 5.5);

  // 8 ── Breather.
  a = t.section('Arcade'); y = t.y;
  t.flat(30); t.boxes(a + 13, 4, undefined, 2);
  t.plat(a + 11, y + 2.7, 9); t.boxes(a + 14, 2, y + 2.7, 2.6);

  // 9 ── Ride the roofs of the night trains; the tracks underneath are the slow way.
  a = t.section('Night trains'); y = t.y;
  t.gap(0, -4); t.flat(48);
  t.block(a + 3.5, y - 1.9, 14, 1.7, 'default', { dx: 5, dy: 0, period: 4.4 });
  t.block(a + 27, y - 1.5, 14, 1.7, 'default', { dx: 4, dy: 0, period: 3.8, phase: 0.5 });
  t.plat(a + 17, y + 3, 7); t.pad(a + 18.5, y + 3); t.fish(a + 8.5, 3, 2, y - 0.2); t.fish(a + 32, 3, 2, y + 0.2);
  t.spikes(a + 24, 2); t.spring(a + 44, 25);
  t.step(4);

  // 10 ── Pendulums over gaps.
  a = t.section('Neon pendulums'); y = t.y;
  t.gap(5.5, 1); t.flat(13); t.gap(5.5, 1); t.flat(13); t.gap(6, -2); t.flat(10);
  t.swinger(a + 13, y + 1, 0.95, 6, 1.05, 2.4); t.swinger(a + 31.5, y + 2, 0.95, 6, 1.05, 2.4, 0.4);
  t.arc(a - 1, y, a + 6.5, y + 1, 2.4, 3); t.arc(a + 17.5, y + 1, a + 25, y + 2, 2.4, 3); t.arc(a + 36, y + 2, a + 44, y, 2.4, 3);

  // 11 ── Up the fire escape: planks for the nimble, a spring further on for everyone.
  a = t.section('Fire escape'); y = t.y;
  t.flat(30); t.plat(a + 8, y + 2.7, 5); t.plat(a + 16, y + 5.2, 5); t.spikes(a + 17, 2);
  t.fish(a + 9.5, 2, 2, y + 2.7); t.spring(a + 25, 27.5);
  t.step(6.5); t.flat(16); t.boxes(t.x - 11, 3, undefined, 2);

  // 12 ── Signature: the presses fall in a wave. Dash with it.
  a = t.section('Crusher corridor'); y = t.y;
  t.ease(12, -3); t.flat(72); a += 12;
  for (let i = 0; i < 5; i++) t.crusher(a + 7 + i * 13, 3, 2.4, -i * 0.42);
  t.pad(a + 14); t.pad(a + 40); t.pad(a + 66);
  t.fish(a + 28, 3, 2); t.fish(a + 53, 3, 2);

  // 13 ── Finale: pads and one last long jump.
  a = t.section('Last lights'); y = t.y;
  t.kicker(8, 2); t.gap(9, -2); t.arc(a + 8, y + 2, t.x + 1, t.y, 3, 4); t.flat(14); t.crates(t.x - 5, 1);
  t.flat(12); t.pad(t.x - 6, undefined, 3); t.flat(24); t.fish(t.x - 20, 4, 2);
  return finished(t);
}
