/** Catnip Meadows (difficulty 1): rolling hills, a windmill climb, and the Big Roll: a long downhill that ends in a launch over a gorge. */
import { Track, finished } from './build';

export function meadow() {
  const t = new Track({
    id: 'meadow', name: 'Catnip Meadows', theme: 'meadow', difficulty: 1, killY: -17,
    blurb: 'Rolling hills, bouncy flowers and one enormous downhill.',
  });
  let a: number, y: number;

  // 0 ── Start: flat and safe, one box each.
  t.section('Start lawn');
  t.flat(32 + 47);
  t.fish(16, 4);
  t.boxes(35, 4, undefined, 2);

  // 1 ── Teach: one crate, two rollers, one small gap.
  a = t.section('Daisy hops');
  t.flat(11);
  t.crates(a + 5, 1); t.arc(a + 2.2, 0, a + 9.2, 0, 2.2, 4);
  t.hills(28, 2.2, 2, 1);
  t.fish(a + 14.5, 3, 1.8); t.fish(a + 29, 3, 1.8);
  t.flat(8); y = t.y; t.gap(4.5, -0.6); t.arc(t.x - 5.8, y, t.x + 1.3, y - 0.6, 2.4, 4);
  t.flat(8); t.ease(10, -2); t.flat(5); t.crates(t.x - 2, 1);

  // 2 ── Teach: the slide. The hedge can also be run along the top, where the pads are.
  a = t.section('Hedge tunnels'); y = t.y;
  t.flat(20);
  t.tunnel(a + 8, 9); t.fish(a + 9.5, 4, 2, undefined, 0.45);
  t.pad(a + 10, y + 2.55);
  t.ease(12, 2.2); t.flat(26); y = t.y;
  t.plat(a + 23.5, y + 2.3, 8); t.fish(a + 26, 3, 1.8, y + 2.3);
  t.tunnel(a + 37, 11); t.fish(a + 38.5, 5, 2, undefined, 0.45);
  t.pad(a + 40, y + 2.55);
  t.crates(a + 55, 1);

  // 3 ── Breather and boxes, on the ground and on the log.
  a = t.section('Picnic'); y = t.y;
  t.flat(26);
  t.boxes(a + 11, 3, undefined, 2);
  t.plat(a + 8, y + 2.7, 10); t.boxes(a + 12, 2, y + 2.7, 2.6);

  // 4 ── Test: bounce to the treetops (pads, fish) or run the thorny ground.
  a = t.section('Bouncy flowers'); y = t.y;
  t.flat(18); t.hills(22, 1.8, 1, -1.5); t.flat(36);
  t.spring(a + 6, 27);
  t.plat(a + 11, y + 5.4, 9); t.fish(a + 13, 3, 2, y + 5.4);
  t.plat(a + 24.5, y + 6, 9); t.pad(a + 26, y + 6);
  t.plat(a + 42, y + 4.4, 11); t.arc(a + 33.5, y + 6, a + 42, y + 4.4, 2, 3); t.fish(a + 45, 3, 2, y + 4.4);
  t.spikes(a + 14, 2); t.spikes(a + 45, 2.2); t.arc(a + 42.5, t.y, a + 49.7, t.y, 2, 3);
  t.crates(a + 57, 1); t.crates(a + 68, 1);

  // 5 ── Climb: steps, then a tall wall with a ladder of planks in front (or wall-jump it).
  a = t.section('Windmill climb'); y = t.y;
  t.flat(5); t.ease(16, 5); t.flat(6); t.step(2); t.flat(11); t.step(2.2); t.flat(18);
  t.fish(a + 9, 4, 2.2);
  y = t.y;
  t.plat(t.x - 11, y + 2.6, 6); t.boxes(t.x - 9, 2, y + 2.6, 2.4); t.column(t.x - 1, y + 2.4, 2, 1.8);
  t.step(5.2); y = t.y;
  t.ease(12, 1.5); t.flat(20);
  t.boxes(t.x - 16, 4, undefined, 2);

  // 6 ── Twist: moving planks over a hollow. Falling costs time, not a life: the hollow has its own way out.
  a = t.section('Windmill planks'); y = t.y;
  t.gap(0, -7); t.flat(13); t.hills(16, 1.6, 1); t.flat(15);
  t.plat(a + 4, y - 0.6, 6.5, { dx: 0, dy: 2, period: 3.2 });
  t.plat(a + 16.5, y + 0.8, 8); t.pad(a + 18, y + 0.8);
  t.plat(a + 31, y - 0.6, 7, { dx: 0, dy: 2.2, period: 3.2, phase: 0.5 });
  t.fish(a + 6, 2, 2, y + 1.4); t.fish(a + 21.5, 2, 1.8, y + 0.8); t.fish(a + 33.5, 2, 2, y + 1.6);
  t.crates(a + 9.5, 1, 2); t.crates(a + 30.5, 1); t.spring(a + 38, 27.5);
  t.step(7);

  // 7 ── Signature: the Big Roll. Slide it for speed; the ramp throws you over the gorge.
  a = t.section('Big Roll'); y = t.y;
  t.flat(14); t.boxes(a + 5, 3, undefined, 2);
  t.ease(28, -7.5); t.hills(18, 2, 1, -1); t.ease(32, -8); t.hills(18, 1.6, 1, -1); t.ease(18, -3);
  for (const [o, n, d] of [[19, 6, 2.4], [66, 6, 2.6]] as const) t.fish(a + o, n, d);
  t.crates(a + 49.4, 1); t.boxes(a + 97.5, 3, undefined, 2);
  t.flat(12); t.pad(t.x - 10, undefined, 3); t.kicker(8, 2.4);
  const lip = t.x, ly = t.y;
  t.section('The gorge');
  t.gap(15.5, -1.4);
  t.arc(lip, ly, t.x + 1, t.y, 2.8, 6);
  t.plat(lip + 2.5, ly - 5.5, 5); t.plat(lip + 9, ly - 4.6, 5.5); // short of the far side: islands, then up the wall
  t.fish(lip + 10.5, 2, 2, ly - 4.6);

  // 8 ── Breather.
  a = t.section('Far meadow'); y = t.y;
  t.flat(32);
  t.boxes(a + 18, 4, undefined, 2);
  t.plat(a + 16, y + 2.7, 9); t.boxes(a + 19, 2, y + 2.7, 2.6);

  // 9 ── Test: saws you can see coming; the upper planks avoid them.
  a = t.section('Sawmill'); y = t.y;
  t.ease(12, 2.5); t.flat(52); y = t.y;
  t.saw(a + 21, y + 0.1, 0.9); t.arc(a + 17.4, y, a + 24.6, y, 2.2, 3);
  t.plat(a + 26, y + 2.7, 8);
  t.saw(a + 32, y + 0.1, 0.8, { dx: 4, dy: 0, period: 3 });
  t.plat(a + 38, y + 4.6, 9); t.pad(a + 39.5, y + 4.6); t.fish(a + 43, 2, 1.8, y + 4.6);
  t.tunnel(a + 46, 7, 1.6); t.fish(a + 47.5, 2, 2.5, undefined, 0.45);
  t.crates(a + 59, 1);

  // 10 ── A calm ridge with a choice: over the bridge of planks or through the dip and its flower.
  a = t.section('Orchard'); y = t.y;
  t.flat(5); t.ease(12, -4); t.flat(9); t.ease(12, 4.5); t.flat(14);
  t.plat(a + 7, y + 1.2, 6.5); t.plat(a + 17.5, y + 2, 6.5); t.pad(a + 19, y + 2); t.fish(a + 9, 2, 2, y + 1.2);
  t.spikes(a + 20, 2); t.spring(a + 25, 26); t.crates(a + 45, 1);

  // 11 ── Exam: everything once more, fast.
  a = t.section('Last leap'); y = t.y;
  t.flat(6); t.gap(5.5, -1.5); t.flat(16); t.gap(5.5, 0.8); t.flat(15); t.crates(t.x - 8, 1); t.gap(6, -1.3);
  t.arc(t.x - 7, t.y + 1.3, t.x + 1, t.y, 2.6, 4);
  t.flat(12); t.pad(t.x - 8, undefined, 3); t.hills(22, 2, 1); t.fish(t.x - 17, 5, 2.4); t.flat(20);
  return finished(t);
}
