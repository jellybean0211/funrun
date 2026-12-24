/** Fishbone Harbor (difficulty 2): crates and awnings, ferry containers, the crane lift and a deck of swinging hooks. */
import { Track, finished } from './build';

export function harbor() {
  const t = new Track({
    id: 'harbor', name: 'Fishbone Harbor', theme: 'harbor', difficulty: 2, killY: -11.5,
    blurb: 'Hop the ferries, ride the crane and mind the swinging hooks.',
  });
  let a: number, y: number;

  // 0 ── Start.
  t.section('Pier one');
  t.flat(32 + 46); t.fish(16, 4); t.boxes(35, 4, undefined, 2);

  // 1 ── Teach: crate piles, a gap in the pier, awnings overhead.
  a = t.section('Fish market'); y = t.y;
  t.flat(46);
  t.crates(a + 4, 1, 2);
  t.plat(a + 12, y + 3.6, 8); t.fish(a + 14, 3, 2, y + 3.6);
  t.crates(a + 16, 1);
  t.plat(a + 23.5, y + 4.6, 8); t.pad(a + 25, y + 4.6);
  t.spikes(a + 26, 2); t.arc(a + 23.4, y, a + 30.4, y, 2.2, 3);
  t.plat(a + 38.5, y + 4.2, 7); t.boxes(a + 40.5, 2, y + 4.2, 2.6);
  t.crates(a + 37, 1);
  t.gap(5.5, -1); t.arc(t.x - 6.5, y, t.x + 1, y - 1, 2.5, 4);
  t.flat(8); t.ease(10, -2); t.flat(3); t.gap(6); t.flat(10);

  // 2 ── Teach and test: slide, hop, slide.
  a = t.section('Cold store'); y = t.y;
  t.flat(48);
  t.tunnel(a + 3, 8, 4.6); t.fish(a + 5, 3, 2, undefined, 0.45);
  t.spikes(a + 18.5, 2); t.arc(a + 15.9, y, a + 23.1, y, 2.2, 3);
  t.tunnel(a + 30, 11, 1.5); t.fish(a + 32, 4, 2, undefined, 0.45);
  t.pad(a + 33, y + 2.55); t.fish(a + 37, 2, 1.8, y + 2.55);

  // 3 ── Breather.
  a = t.section('Net loft'); y = t.y;
  t.flat(28); t.boxes(a + 11, 3, undefined, 2);
  t.crates(a + 4, 1); t.plat(a + 8, y + 3.4, 10); t.boxes(a + 12, 2, y + 3.4, 2.6);

  // 4 ── Twist: ferries. The containers drift; low pontoons catch those who miss.
  a = t.section('Ferries'); y = t.y;
  t.gap(43, 1);
  t.block(a + 4.5, y - 2.4, 7, 2.2, 'default', { dx: 0, dy: 1.2, period: 3 });
  t.block(a + 15.5, y - 2, 7, 2.2, 'default', { dx: 3, dy: 0, period: 4 });
  t.block(a + 30, y - 2.2, 7.5, 2.2, 'default', { dx: 0, dy: 1.6, period: 3.4, phase: 0.4 });
  t.arc(a - 1, y, a + 6, y, 2.4, 3); t.fish(a + 18.5, 2, 2, y + 0.2); t.arc(a + 24, y, a + 31, y, 2.4, 3);
  t.plat(a + 12.5, y + 2.7, 5.5); t.plat(a + 22, y + 4, 7.5); t.pad(a + 23.5, y + 4);
  t.plat(a + 2, y - 5.2, 18); t.plat(a + 22.5, y - 4.8, 18);

  // 5 ── The crane lift (or wall-jump the container stack).
  a = t.section('Crane lift'); y = t.y;
  t.flat(18); t.crates(a + 9, 1); t.arc(a + 6.2, y, a + 13.2, y, 2.2, 3);
  t.gap(4.3, 9); // the lift fills this slot: its top starts flush with the quay
  t.block(t.x - 4.2, y - 12.5, 4.1, 12.5, 'pillar', { dx: 0, dy: 9.4, period: 3.6 });
  t.column(t.x + 1.2, t.y + 0.85, 1); // the reward is up there

  // 6 ── Signature: the high deck. Hooks swing across the containers; the quay below is slower but calm.
  a = t.section('Hook deck'); y = t.y;
  t.flat(26); t.boxes(a + 7, 4, undefined, 2);
  t.swinger(a + 22.5, y, 0.95, 6, 1.0, 2.6);
  const low = y - 8;
  t.gap(0, -8); t.flat(80);
  const deck = (x: number, w: number, up = 0) => t.block(x, y - 2 + up, w, 2); // containers hung over the quay
  deck(a + 30.5, 14); deck(a + 50, 14, 1.2); deck(a + 69.5, 14);
  t.swinger(a + 39, y, 0.95, 6, 1.0, 2.6, 0.5); t.fish(a + 32, 2, 1.8, y);
  t.swinger(a + 57.5, y + 1.2, 0.95, 6, 1.0, 2.4, 0.25);
  t.pad(a + 71.5, y); t.fish(a + 77, 3, 1.8, y);
  t.arc(a + 43.5, y, a + 51, y + 1.2, 2.2, 3); t.arc(a + 63, y + 1.2, a + 70.5, y, 2.2, 3);
  t.crates(a + 40, 1); t.crates(a + 52, 1, 2); t.saw(a + 66, low + 0.1, 0.9); t.crates(a + 77, 1);
  t.boxes(a + 84, 2, low, 2); t.spring(a + 95, 27.5, low); t.plat(a + 88, y - 4.4, 5);
  t.step(9.5);

  // 7 ── Slipway: a long wet slide, a pad and a ramp over the trawler.
  a = t.section('Slipway'); y = t.y;
  t.flat(12); t.ease(30, -9.5); t.hills(16, 1.4, 1, -1); t.ease(16, -4); t.flat(8);
  t.fish(a + 16, 6, 2.6); t.fish(a + 46, 3, 2); 
  t.pad(t.x - 6, undefined, 3); t.kicker(8, 2.4);
  const lip = t.x, ly = t.y;
  t.gap(15, -1.6); t.arc(lip, ly, t.x + 1, t.y, 2.8, 5);
  t.block(lip + 4, ly - 7.5, 8.5, 3, 'default', { dx: 0, dy: 0.8, period: 3.4 }); // the trawler

  // 8 ── Breather, then up.
  a = t.section('Lighthouse steps'); y = t.y;
  t.flat(20); t.boxes(a + 9, 4, undefined, 2);
  t.step(2.2); t.flat(7); t.step(2.2); t.flat(11); t.step(5); t.flat(14);
  t.plat(t.x - 22, t.y - 2.5, 5); t.column(t.x - 15, t.y - 2.6, 2, 1.6); t.crates(t.x - 6, 1);

  // 9 ── Test: buoys under a hook.
  a = t.section('Buoy hop'); y = t.y;
  t.gap(34, -3);
  t.block(a + 5, y - 2.4, 5.5, 1.8, 'default', { dx: 0, dy: 0.7, period: 2.8 });
  t.block(a + 15, y - 3.2, 5.5, 1.8, 'default', { dx: 0, dy: 0.7, period: 2.8, phase: 0.33 });
  t.block(a + 25, y - 4, 5.5, 1.8, 'default', { dx: 0, dy: 0.7, period: 2.8, phase: 0.66 });
  t.swinger(a + 22.8, y - 2.5, 1.2, 6, 0.9, 2.6, 0.2);
  t.arc(a + 9.5, y - 0.6, a + 16, y - 1.4, 2.2, 3); t.arc(a - 1, y, a + 6, y - 0.6, 2.2, 3);
  t.plat(a + 2, y - 7.2, 14); t.plat(a + 18.5, y - 7, 14);

  // 10 ── Under and over: containers stacked two high. Low road slides, high road has the boxes.
  a = t.section('Container yard'); y = t.y;
  t.flat(52);
  t.crates(a + 8, 1, 2); t.block(a + 14, y + 1.05, 10, 2.1, 'ceiling'); t.fish(a + 16, 4, 2, undefined, 0.45);
  t.boxes(a + 16.5, 2, y + 3.15, 2.6);
  t.block(a + 29, y + 3.2, 9, 2, 'default'); t.pad(a + 31, y + 5.2); t.spikes(a + 33, 2);
  t.boxes(a + 42, 3, undefined, 2);

  // 11 ── Twist: the presses. Two, well apart, with a pad to dash through.
  a = t.section('Cannery'); y = t.y;
  t.flat(52); t.crusher(a + 12, 3.2, 2.4, 0);
  t.tunnel(a + 24, 6, 1.6); t.fish(a + 25.5, 2, 2, undefined, 0.45);
  t.pad(a + 35); t.crusher(a + 43, 3.2, 2.4, 0.5);

  // 12 ── Exam.
  a = t.section('Boardwalk'); y = t.y;
  t.gap(6, 1); t.flat(15); t.saw(t.x - 6, t.y + 0.1, 0.9); t.arc(t.x - 9.6, t.y, t.x - 2.4, t.y, 2.2, 3);
  t.gap(6, -1.5); t.flat(26); t.crates(t.x - 17, 1, 2);
  t.pad(t.x - 2.5); t.flat(24); t.fish(t.x - 20, 4, 2);
  return finished(t);
}
