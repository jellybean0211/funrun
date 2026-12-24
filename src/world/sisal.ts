/** Scratching-post cladding: the game's sign for "you can climb this". */
import type { Ctx } from './ctx';
import { Geo, L, M, mixc } from './geo';
import { ICON, cell } from './textures';

const coil = '#8a5a34';
/** Rope-wound post, y0 up to y1, with padded end rings and scratch marks toward the viewer (+z) and `side`. */
export function sisalPost(c: Ctx, g: Geo, x: number, z: number, y0: number, y1: number, r: number, side = 0): void {
  const P = c.pal, n = c.lo ? 10 : 16, h = y1 - y0, prof: [number, number][] = []; const m = Math.max(2, Math.ceil(h / 1.5)); for (let i = 0; i <= m; i++) prof.push([r, h * i / m]);
  g.lathe(prof, n, M(x, y0, z), { c: mixc(P.sisal, coil, .18), c2: P.sisal, l: L.SISAL, r: .95, s: 3 });
  const ring = (y: number, k: number) => g.lathe([[r * .9, 0], [r * 1.22, .05], [r * 1.26, .15], [r * 1.22, .25], [r * .9, .3]], n, M(x, y, z, 0, 0, 0, 1, k, 1), { c: P.sisalTrim, r: .45, glow: c.theme === 'neon' ? .8 : 0 });
  ring(y1 - .3, 1); ring(y0, 1);
  for (let y = y0 + .9; y < y1 - .9; y += 1.7) scratches(g, x + side * r * .35, y, z + r * .96, r * .9, 0, P.sisal);
}
function scratches(g: Geo, x: number, y: number, z: number, s: number, ry: number, col: string): void {
  for (let i = -1; i <= 1; i++) g.box(.045 * s / .27, .62 * s / .27, .03, .014, M(x + Math.cos(ry) * i * .11 * s / .27, y + (i ? 0 : .06), z - Math.sin(ry) * i * .11 * s / .27, 0, ry, -.32), { c: mixc(col, '#7a4426', .72), r: .95, ao: .75 });
}
/** Padding on a vertical face at x; side = -1: the face looks toward -x. Sticks out less than 0.05. */
export function sisalWall(c: Ctx, g: Geo, x: number, side: number, y1: number, y0: number, footed: boolean, zf = 2.2, zb = -2.5): void {
  const P = c.pal, top = y1 - (c.theme === 'meadow' ? .5 : .2), h = top - y0, d = zf - zb - .35; if (h < .4) return;
  g.box(.14, h, d, .05, M(x - side * .025, y0 + h / 2, (zf - .35 + zb) / 2), { c: mixc(P.sisal, coil, .22), c2: P.sisal, l: L.SISAL, r: .95, s: 3, flip: h >= d, ao: .95 });
  for (const y of [top - .1, y0 + .1]) g.box(.2, .2, d + .1, .06, M(x - side * .045, y, (zf - .35 + zb) / 2), { c: P.sisalTrim, r: .45, glow: c.theme === 'neon' ? .8 : 0 });
  for (let i = 0, y = y0 + .8; y < top - .6; y += 1.25, i++) for (let k = -1; k <= 1; k++) g.box(.03, .6, .06, .012, M(x + side * .05, y, .2 + (i % 2 ? .75 : -.75) + k * .16, .32, 0, 0), { c: mixc(P.sisal, '#7a4426', .72), r: .95 });
  sisalPost(c, g, x - side * .21, zf + (c.theme === 'neon' ? .12 : .06), y0, top, .26, side);
  if (h > 2.3 && footed) { const s = .46, X = x - side * .98, Y = y0 + Math.min(h - .7, 2.3), z = zf + .2; g.box(s * 2 + .14, s * 2 + .14, .1, .06, M(X, Y, z), { c: c.theme === 'neon' ? '#4a3d92' : '#b4774a', c2: c.theme === 'neon' ? '#7a6cc8' : '#d99a5b', l: L.WOOD, r: .6 }); g.quad([X - s, Y - s, z + .056], [X + s, Y - s, z + .056], [X + s, Y + s, z + .056], [X - s, Y + s, z + .056], { c: '#d5d5d5', l: L.ICONS, r: .5, glow: c.theme === 'neon' ? 1.6 : 0 }, cell(ICON.UP)); }
}
