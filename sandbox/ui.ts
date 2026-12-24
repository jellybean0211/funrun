/** UI on its own: ?screen=home|cats|…|hud|loader &state=… &touch=1 &left=1 &play=1 (hand-animated race) &fish= &log=1 */
import type { ItemId, Level, Racer, RaceResult, RacerTag, SimEvent, World } from '../src/core/types';
import { createUi } from '../src/ui/index';
import { themeArt } from '../src/ui/art';
import { catFace } from '../src/ui/icons';
import { LEVELS } from '../src/levels/index';

const Q = new URLSearchParams(location.search), screen = Q.get('screen') ?? 'title', state = Q.get('state') ?? '', W = window as unknown as Record<string, unknown>;
const log: string[] = []; W.__log = log; const note = (...a: unknown[]) => { log.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); if (Q.has('log')) console.log(log[log.length - 1]); };
await Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('500 20px "Fredoka Variable"')]);
const bg = document.getElementById('bg')!;
const lv = LEVELS[Number(Q.get('level') ?? (screen === 'hud' && state === 'star' ? 2 : 0)) % LEVELS.length];
const land = innerWidth > innerHeight, menu = !['hud', 'pause', 'results'].includes(screen);
bg.innerHTML = themeArt(lv.theme) + (menu ? `<div id="cat" style="width:${land ? 46 : 36}vh;left:${land ? 71 : 50}%;top:${land ? 24 : 14}%;transform:translateX(-50%)">${catFace('mochi')}</div>` : screen === 'results' ? `<div id="cat" style="width:30vh;left:${land ? 24 : 50}%;top:${land ? 34 : 6}%;transform:translateX(-50%)">${catFace('mochi')}</div>` : '');

const looks: RacerTag[] = [{ slot: 0, name: 'Pumpkin', look: { cat: 'pumpkin', hat: 'cap' }, isPlayer: true }, { slot: 1, name: 'Duchess', look: { cat: 'duchess', hat: 'crown' }, isPlayer: false }, { slot: 2, name: 'Pepper', look: { cat: 'pepper', hat: 'none' }, isPlayer: false }, { slot: 3, name: 'Luna', look: { cat: 'luna', hat: 'wizard' }, isPlayer: false }];
const ui = createUi(document.getElementById('ui')!, {
  onLook: l => note('look', l), onStart: (m, id) => { note('start', m, id); if (Q.has('flow')) { ui.startHud(looks, lv, m, 1); } }, onPause: () => note('pause'), onResume: () => note('resume'), onRestart: () => note('restart'), onQuit: () => note('quit'), onNext: () => note('next'),
  onSettings: s => note('settings', s), onBuyHat: h => { note('buy', h); return true; }, onInput: i => note('input', i), onUiSound: k => note('snd', k), onScreen: s => note('screen', s),
}); W.__ui = ui;
ui.setProfile({ look: { cat: state === 'long' ? 'duchess' : 'pumpkin', hat: 'cap' }, fish: Number(Q.get('fish') ?? 1285), hats: ['none', 'cap', 'bow'], best: { [LEVELS[0].id]: 61.43, [LEVELS[1].id]: 74.9 }, cups: 1, settings: { music: .7, sfx: .9, quality: 'auto', shake: true, left: Q.has('left') } });
if (Q.has('touch')) document.querySelector('.zui')!.classList.add('touch'); if (Q.has('kbd')) document.querySelector('.zui')!.classList.add('kbd');

const span = lv.finishX - lv.startX, world: World = { level: lv, tick: 0, time: 0, raceTime: 0, phase: 'racing', racers: looks.map((_, i): Racer => ({ slot: i, isBot: i > 0, botSkill: .5, x: 0, y: 0, vx: 11, vy: 0, px: 0, py: 0, grounded: true, slope: 0, mode: 'run', modeTime: 0, coins: 0, item: null, roulette: 0, boost: 0, star: 0, bubble: 0, shrink: 0, invuln: 0, place: i + 1, finishTime: null, safeX: 0, safeY: 0, stats: { jumps: 0, hits: 0, hitsDealt: 0, itemsUsed: 0, topSpeed: 0, airTime: 0 } })), projectiles: [], traps: [], boxTimer: [], coinTimer: [], events: [], rng: 1, nextId: 1 };
const put = (p: number, places: number[], ks: number[]) => world.racers.forEach((r, i) => { r.x = lv.startX + span * (ks[i] ?? p); r.place = places[i]; });
const send = (e: SimEvent) => ui.handle(e, world), tick = () => { ui.updateHud(world, 0); ui.updateHud(world, .2); };
const me = world.racers[0];
W.__world = world; W.__send = send; W.__tick = tick;

if (screen === 'loader') ui.setLoading(Number(Q.get('k') ?? .55), state === 'level' ? lv.name : 'Brushing fur');
else {
  ui.setLoading(1);
  if (screen === 'hud' || screen === 'pause') {
    ui.startHud(looks, lv, state === 'cup' ? 'cup' : 'race', 2); put(.4, [2, 1, 3, 4], [.42, .55, .33, .21]); world.raceTime = 38.27; me.coins = 6; tick();
    if (state !== 'intro' && state !== 'cup') document.querySelector('.intro')?.remove();
    const later = (ms: number, f: () => void) => setTimeout(() => { f(); tick(); }, ms);
    if (state === 'count3' || state === 'count2' || state === 'count1' || state === 'go') { world.raceTime = 0; put(0, [1, 2, 3, 4], [0, 0, 0, 0]); me.coins = 0; setTimeout(() => send({ t: 'count', n: { count3: 3, count2: 2, count1: 1, go: 0 }[state] as 3 }), 560); }
    if (state === 'items') { me.item = (Q.get('item') ?? 'storm') as ItemId; me.bubble = 6; world.projectiles.push({ id: 1, kind: 'mouse', owner: 2, x: me.x - 8, y: 0, px: 0, py: 0, vx: 20, vy: 0, age: 1, target: 0 }); later(700, () => { send({ t: 'hit', slot: 0, by: 2, cause: 'yarn', x: 0, y: 0 }); send({ t: 'swap', a: 0, b: 3, ax: 0, ay: 0, bx: 0, by: 0 }); }); }
    if (state === 'spin') { me.item = 'mouse'; me.roulette = .62; }
    if (state === 'star') { me.star = 4; me.item = null; me.place = 1; world.racers[1].place = 2; me.coins = 10; later(600, () => send({ t: 'hit', slot: 2, by: 0, cause: 'star', x: 0, y: 0 })); }
    if (state === 'third') { me.place = 3; world.racers[2].place = 2; me.item = 'zoomies'; }
    if (state === 'stretch') { me.x = lv.startX + span * .87; me.item = 'cucumber'; me.place = 4; world.racers[3].place = 2; }
    if (state === 'finish') later(300, () => { me.place = Number(Q.get('place') ?? 1); send({ t: 'finish', slot: 0, place: me.place, time: 64 }); });
    tick(); setTimeout(tick, 60); if (screen === 'pause') ui.show('pause');
    if (Q.has('play')) {
      const items: ItemId[] = ['zoomies', 'yarn', 'mouse', 'cucumber', 'bubble', 'storm', 'star', 'box']; let t = 0, n = 0, last = performance.now(), nextItem = 1; world.raceTime = 0;
      const loop = (now: number) => {
        const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; world.raceTime = Math.max(0, t - 3); const k = Math.max(0, t - 3) / 60;
        world.racers.forEach((r, i) => { r.x = lv.startX + span * Math.min(1, k * (1 + i * .01) + Math.sin(t * .5 + i * 2) * .025 * Math.min(1, k * 8)); }); [...world.racers].sort((a, b) => b.x - a.x).forEach((r, i) => { r.place = i + 1; });
        const c = Math.floor(t); if (c > n && c <= 3) { n = c; send({ t: 'count', n: (3 - c) as 0 }); }
        if (t > nextItem + 3) { nextItem = t; me.item = items[Math.floor(Math.random() * 8)]; me.roulette = 1.1; } me.roulette = Math.max(0, me.roulette - dt); me.coins = Math.floor(t) % 11; if (me.item && !me.roulette && t > nextItem + 2.4) me.item = null;
        ui.updateHud(world, dt); requestAnimationFrame(loop);
      }; requestAnimationFrame(loop);
    }
  } else if (screen === 'results') {
    const cup = state.startsWith('cup'), fin = state === 'cupfinal', rows: RaceResult[] = ([[1, 0, 64.21, 40], [2, 0, 66.08, 25], [0, 0, 71.9, 27], [3, 0, null, 8]] as [number, number, number | null, number][]).map(([slot, , time, fish], i) => ({ slot, name: looks[slot].name, look: looks[slot].look, isPlayer: slot === 0, place: i + 1, time, fish, points: cup ? [10, 7, 4, 2][i] : undefined, total: cup ? [14, 13, fin ? 24 : 11, 9][i] : undefined }));
    if (state === 'win') { const [x] = rows.splice(2, 1); rows.unshift(x); rows.forEach((r, i) => { r.place = i + 1; r.time = 61.2 + i * 2.3; }); }
    ui.results(rows, { mode: cup ? 'cup' : 'race', raceNo: fin ? 3 : 2, races: cup ? 3 : 1, newBest: state === 'win' || fin, fishEarned: fin ? 127 : 27, final: !cup || fin });
  } else {
    if (screen === 'tracks') { ui.show('home'); (document.querySelector(state === 'cup' ? '[data-act=cup]' : '[data-act=race]') as HTMLElement).click(); if (Q.has('pick')) (document.querySelectorAll('button.card')[Number(Q.get('pick'))] as HTMLElement).click(); }
    else ui.show(screen as 'home');
    if (state === 'hats' || state === 'buy' || state === 'poor') { (document.querySelector('[data-act=tab-hats]') as HTMLElement).click(); if (state !== 'hats') (document.querySelector(`[data-act="hat:${state === 'buy' ? 'wizard' : 'crown'}"]`) as HTMLElement).click(); }
  }
}
if (Q.has('real')) {   // the rendered portraits and items that the game supplies
  const { CATS, portrait } = await import('../src/cats/index'), p: Record<string, string> = {}; for (const c of CATS) p[c.id] = await portrait({ cat: c.id, hat: 'none' }, 192); ui.setPortraits(p);
  try { const fx = await import('../src/fx/index') as unknown as { renderItemIcons(r: unknown, n: number): Record<string, string> }, { createRenderer } = await import('../src/render/stage'); ui.setItemIcons(fx.renderItemIcons(createRenderer(document.createElement('canvas'), 'high'), 192)); } catch (e) { console.warn('no item renders', String(e)); }
}
W.__ready = true;
