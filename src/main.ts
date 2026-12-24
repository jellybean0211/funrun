import * as THREE from 'three';
import '@fontsource/lilita-one';
import '@fontsource-variable/fredoka';
import type { CatId, CatLook, Profile, Quality, RaceResult, RacerTag, ScreenId, SimEvent } from './core/types';
import { createRenderer } from './render/stage';
import { Controls } from './core/input';
import { loadProfile, saveProfile } from './core/profile';
import { Race } from './core/race';
import { Showroom } from './core/showroom';
import { CATS, HATS, preloadCats, portrait } from './cats/index';
import { LEVELS } from './levels/index';
import { createUi } from './ui/index';
import { createAudio } from './audio/index';
import { renderItemIcons } from './fx/index';
import { progress } from './sim/index';

const Q = new URLSearchParams(location.search);
const canvas = document.getElementById('game') as HTMLCanvasElement;
const profile: Profile = loadProfile(), controls = new Controls(), audio = createAudio();
const PRIZE = [40, 25, 15, 8], POINTS = [10, 7, 4, 2], SKILL = { 1: [0.32, 0.5, 0.68], 2: [0.42, 0.6, 0.78], 3: [0.5, 0.68, 0.86] };

function autoQuality(): Quality {
  const touch = matchMedia('(pointer: coarse)').matches, n = navigator as Navigator & { deviceMemory?: number };
  if (!touch) return (n.hardwareConcurrency ?? 8) >= 6 ? 'high' : 'medium';
  return (n.deviceMemory ?? 6) >= 4 && (n.hardwareConcurrency ?? 6) >= 6 ? 'medium' : 'low';
}
const asked = Q.get('q') as Quality | null;
let quality: Quality = asked ?? (profile.settings.quality === 'auto' ? autoQuality() : profile.settings.quality);
const renderer = createRenderer(canvas, quality); renderer.info.autoReset = false;

let room: Showroom | null = null, race: Race | null = null, state: 'menu' | 'loading' | 'intro' | 'race' | 'after' | 'podium' = 'loading';
let paused = false, introT = 0, afterT = 0, slow = 0, skipAfter = false;
let mode: 'race' | 'cup' = 'race', levelId = LEVELS[0].id, raceNo = 1, looks: CatLook[] = [], totals = [0, 0, 0, 0], loadToken = 0;

// ── size and adaptive resolution ──
let scale = 1, aspect = 1, W = 0, H = 0, sizeKey = '';
const cap = () => ({ high: 2, medium: 1.5, low: 1.2 }[quality]);
function resize(): void {
  W = innerWidth; H = innerHeight; aspect = W / Math.max(1, H);
  const pr = Math.min(devicePixelRatio || 1, cap()) * scale, key = `${W}x${H}@${pr}`;
  const post = race?.post ?? room?.post; if (!post) return;
  renderer.setPixelRatio(pr); renderer.setSize(W, H, false); post.setSize(W, H, pr); sizeKey = key;
}
addEventListener('resize', () => resize()); addEventListener('orientationchange', () => setTimeout(resize, 200));
/** Lowers the resolution while frames run long. If that does not help (a 30 fps power-saving cap, a slow CPU) it gives the sharpness back and stops. */
let sum = 0, count = 0, before = 0, useless = 0;
function adapt(ms: number): void {
  if (Q.has('manual') || ms > 250 || useless >= 2) { sum = count = 0; return; }
  sum += ms; if (++count < 50) return;
  const avg = sum / count; sum = count = 0;
  if (before) { useless = avg > before * 0.94 ? useless + 1 : 0; before = 0; if (useless >= 2) { scale = Math.max(scale, 0.85); resize(); return; } }
  if (avg > 20.5 && scale > 0.55) { before = avg; scale = Math.max(0.55, scale * 0.85); resize(); }
}

// ── UI ──
const ui = createUi(document.getElementById('ui')!, {
  onLook(l) {
    room?.setLook(l);
    // a hat that is only being tried on is shown but not kept
    if (profile.hats.includes(l.hat) || HATS.find(h => h.id === l.hat)?.price === 0) { profile.look = { ...l }; saveProfile(profile); }
  },
  onStart(m, id) { mode = m; raceNo = 1; totals = [0, 0, 0, 0]; levelId = m === 'cup' ? LEVELS[0].id : id; pickRivals(); void startRace(); },
  onPause() { if (state === 'race' || state === 'intro') { paused = true; controls.enabled = false; controls.clear(); audio.duck(true); ui.show('pause'); } },
  onResume() { paused = false; controls.clear(); controls.enabled = true; audio.duck(false); ui.show('hud'); last = performance.now(); },
  onRestart() { audio.duck(false); paused = false; if (mode === 'cup') totals = totals.slice(); void startRace(); },
  onQuit() { audio.duck(false); paused = false; toMenu(); },
  onNext() {
    if (mode === 'cup' && raceNo < LEVELS.length) { raceNo++; levelId = LEVELS[raceNo - 1].id; void startRace(); }
    else toMenu();
  },
  onSettings(s) {
    profile.settings = { ...s }; saveProfile(profile); audio.setVolumes(s.music, s.sfx); if (race) race.rig.shakeOn = s.shake;
    const q = s.quality === 'auto' ? autoQuality() : s.quality;
    if (q !== quality) { quality = q; scale = 1; useless = 0; if (state === 'menu') { room?.dispose(); room = null; makeRoom(); } } // a running race keeps its quality until the next one
  },
  onBuyHat(h) {
    const hat = HATS.find(x => x.id === h); if (!hat || profile.hats.includes(h)) return !!hat;
    if (profile.fish < hat.price) return false;
    profile.fish -= hat.price; profile.hats.push(h); saveProfile(profile); ui.setProfile(profile); return true;
  },
  onInput(i) { controls.set(i); if (i.up || i.use) skip(); },
  onUiSound(k) { audio.unlock(); audio.ui(k); },
  onScreen(s: ScreenId) { room?.setScreen(s); },
});

function pickRivals(): void {
  const rest = CATS.map(c => c.id).filter(c => c !== profile.look.cat).sort(() => Math.random() - 0.5).slice(0, 3);
  const hats = HATS.map(h => h.id);
  looks = [{ ...profile.look }, ...rest.map(cat => ({ cat, hat: Math.random() < 0.6 ? hats[Math.floor(Math.random() * hats.length)] : 'none' as const }))];
}
const nameOf = (c: CatId) => CATS.find(x => x.id === c)!.name;

function makeRoom(): void { room = new Showroom(renderer, quality, profile.look); room.setScreen(ui.screen); resize(); }
function toMenu(): void {
  loadToken++; race?.dispose(); race = null; state = 'menu'; controls.enabled = false; controls.clear(); audio.setStar(false); audio.setIntensity(0);
  if (room && room.quality !== quality) { room.dispose(); room = null; }
  if (!room) makeRoom(); else room.enter();
  resize(); ui.setProfile(profile); ui.setLoading(1); ui.show('home'); audio.music('menu');
}
async function startRace(): Promise<void> {
  const token = ++loadToken; state = 'loading'; controls.enabled = false; controls.clear(); paused = false;
  audio.music(null); audio.setStar(false); audio.setIntensity(0);
  const level = LEVELS.find(l => l.id === levelId) ?? LEVELS[0];
  ui.show('none'); ui.setLoading(0.02, level.name);
  await new Promise(r => setTimeout(r, 60));
  race?.dispose(); race = null; room?.leave();
  const auto = Q.get('auto');
  const r = await Race.create({
    level, looks, skills: SKILL[level.difficulty].slice().sort(() => Math.random() - 0.5), seed: Number(Q.get('seed') ?? (Math.random() * 1e9) | 0), quality, renderer,
    autopilot: auto === null ? undefined : Number(auto),
  }, k => { if (token === loadToken) ui.setLoading(0.05 + k * 0.9, level.name); });
  if (token !== loadToken) { r.dispose(); return; }
  race = r; r.rig.shakeOn = profile.settings.shake; r.onEvent = onEvent; resize();
  ui.startHud(looks.map<RacerTag>((l, i) => ({ slot: i, name: nameOf(l.cat), look: l, isPlayer: i === 0 })), level, mode, raceNo);
  for (let ff = Number(Q.get('ff') ?? 0) * 60; ff > 0; ff--) r.tick({ up: false, down: false, use: false });
  ui.setLoading(1); ui.show('hud'); audio.music(level.theme);
  state = 'intro'; introT = Q.has('ff') ? 9 : 0; controls.enabled = true; last = performance.now();
}
function skip(): void { if (state === 'intro' && introT > 0.5) introT = 9; if (state === 'after' && afterT > 1.6) skipAfter = true; }
addEventListener('keydown', e => {
  audio.unlock();
  if (['ArrowUp', 'Space', 'Enter'].includes(e.code)) skip();
  if ((e.code === 'Escape' || e.code === 'KeyP') && !paused && (state === 'race' || state === 'intro')) { e.preventDefault(); e.stopImmediatePropagation(); hooks.onPause(); }
});
const hooks = { onPause() { paused = true; controls.enabled = false; controls.clear(); audio.duck(true); ui.show('pause'); } };
addEventListener('pointerdown', () => { audio.unlock(); });
addEventListener('pointerup', () => { audio.unlock(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && !paused && (state === 'race' || state === 'intro')) hooks.onPause(); });
// drag the menu cat to turn it
let dragX: number | null = null;
canvas.addEventListener('pointerdown', e => { dragX = e.clientX; });
addEventListener('pointermove', e => { if (dragX !== null && state === 'menu') { room?.rotate(e.clientX - dragX); dragX = e.clientX; } });
addEventListener('pointerup', () => { dragX = null; });

function onEvent(e: SimEvent): void {
  const r = race!; ui.handle(e, r.world); audio.handle(e, r.world, r.player.x);
  const mine = 'slot' in e && e.slot === 0;
  switch (e.t) {
    case 'land': if (mine && e.speed > 17) r.rig.shake(0.16); break;
    case 'pad': if (mine) { r.post.pulse('boost', 0.8); r.rig.shake(0.18); } break;
    case 'use': if (mine) { if (e.item === 'zoomies') { r.post.pulse('boost'); r.rig.shake(0.3); } if (e.item === 'star') r.post.pulse('star'); } break;
    case 'hit': if (mine) { r.post.pulse('hit'); r.rig.shake(0.7); slow = 0.09; } else if (Math.abs(e.x - r.player.x) < 12) r.rig.shake(0.2); break;
    case 'die': if (mine) { r.post.pulse('hit', 0.8); r.rig.shake(0.6); } break;
    case 'storm': r.post.pulse('storm', e.slots.includes(0) ? 1 : 0.5); r.rig.shake(e.slots.includes(0) ? 0.8 : 0.25); break;
    case 'finish': if (mine) { state = 'after'; afterT = 0; skipAfter = false; r.rig.shake(0.3); } break;
  }
}
function showResults(): void {
  const r = race!, w = r.world, first = mode === 'cup' ? LEVELS.length : 1, final = raceNo >= first;
  const order = w.racers.slice().sort((a, b) => a.place - b.place).map(x => x.slot);
  const me = r.player, bestBefore = profile.best[w.level.id], newBest = me.finishTime !== null && (bestBefore === undefined || me.finishTime < bestBefore);
  if (newBest) profile.best[w.level.id] = me.finishTime!;
  if (mode === 'cup') order.forEach((slot, i) => { totals[slot] += POINTS[i]; });
  const champ = mode === 'cup' && final && totals[0] === Math.max(...totals);
  const fish = PRIZE[me.place - 1] + me.coins * 2 + (champ ? 100 : 0);
  profile.fish += fish; if (champ) profile.cups++; saveProfile(profile); ui.setProfile(profile);
  const rows: RaceResult[] = order.map((slot, i) => ({
    slot, name: nameOf(looks[slot].cat), look: looks[slot], isPlayer: slot === 0, place: i + 1, time: w.racers[slot].finishTime, fish: PRIZE[i] + w.racers[slot].coins * 2,
    points: mode === 'cup' ? POINTS[i] : undefined, total: mode === 'cup' ? totals[slot] : undefined,
  }));
  // after the last cup race the podium shows the cup standings
  r.showPodium(mode === 'cup' && final ? order.slice().sort((a, b) => totals[b] - totals[a]) : order);
  state = 'podium'; controls.enabled = false; controls.clear(); audio.setStar(false); audio.setIntensity(0); audio.music('results');
  ui.results(rows, { mode, raceNo, races: first, newBest, fishEarned: fish, final });
}

// ── main loop ──
let last = performance.now(), wasStar = false;
const readInput = () => controls.read();
function frame(dt: number): void {
  renderer.info.reset();
  if (state === 'menu' && room) { room.update(dt, aspect); room.post.render(dt); audio.update(null, dt); return; }
  const r = race; if (!r) return;
  if (paused) return;
  let alpha = 1;
  if (state === 'intro') {
    introT += dt; const k = introT < 1.3 ? 1 : Math.max(0, 1 - (introT - 1.3) / 1.3); r.rig.setIntro(k);
    if (k <= 0) state = 'race';
  }
  if (state === 'race' || state === 'after') {
    if (slow > 0) { slow -= dt; r.timeScale = 0.12; }
    else r.timeScale = state === 'after' && afterT < 0.7 ? 0.35 : 1;
    alpha = r.advance(dt, readInput);
    const w = r.world, star = r.player.star > 0 && r.player.finishTime === null;
    if (star !== wasStar) { wasStar = star; audio.setStar(star); }
    audio.setIntensity(progress(w, 0) > 0.82 && r.player.finishTime === null ? 1 : 0);
    if (state === 'after') {
      afterT += dt;
      if (skipAfter) for (let i = 0; i < 1500 && w.phase !== 'over'; i++) r.tick(controls.read());
      if (w.phase === 'over' && afterT > 2.2) { showResults(); }
    } else if (w.phase === 'over') showResults();
  }
  r.update(dt, alpha, aspect); if (state !== 'podium') ui.updateHud(r.world, dt);
  audio.update(state === 'podium' ? null : r.world, dt); r.post.render(dt);
}
function loop(now: number): void {
  requestAnimationFrame(loop);
  const ms = now - last; last = now; adapt(ms); frame(Math.min(0.1, Math.max(0, ms / 1000)));
}

async function boot(): Promise<void> {
  ui.setLoading(0.05, 'Waking up the cats');
  audio.setVolumes(profile.settings.music, profile.settings.sfx); ui.setProfile(profile);
  await Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('500 20px "Fredoka Variable"')]).catch(() => {});
  await preloadCats(); ui.setLoading(0.45, 'Brushing fur');
  await new Promise(r => setTimeout(r, 0));
  makeRoom(); document.getElementById('boot')?.remove(); ui.setLoading(0.7, 'Winding up mice'); await new Promise(r => setTimeout(r, 0));
  const u = ui as typeof ui & { setPortraits?(p: Partial<Record<CatId, string>>): void; setItemIcons?(p: Record<string, string>): void };
  u.setItemIcons?.(renderItemIcons(renderer, 192));
  const shots: Partial<Record<CatId, string>> = {};
  for (const [i, c] of CATS.entries()) { shots[c.id] = await portrait({ cat: c.id, hat: 'none' }, 192); ui.setLoading(0.72 + 0.03 * i, 'Winding up mice'); }
  u.setPortraits?.(shots);
  resize(); state = 'menu'; room!.update(0.016, aspect); room!.post.render(0.016);
  ui.setLoading(1); ui.show('title'); audio.music('menu');
  if (Q.has('level') || Q.has('cup')) { mode = Q.has('cup') ? 'cup' : 'race'; levelId = Q.get('level') || LEVELS[0].id; pickRivals(); await startRace(); }
  if (!Q.has('manual')) { last = performance.now(); requestAnimationFrame(loop); }
  // test hooks: step the game by hand (?manual)
  (window as unknown as Record<string, unknown>).__game = {
    get race() { return race; }, get state() { return state; }, get size() { return sizeKey; }, renderer, ui, controls,
    advance(s: number, fps = 60) { for (let i = 0; i < Math.round(s * fps); i++) frame(1 / fps); },
    /** Runs the sim without drawing, then draws once. */
    ff(s: number) { for (let i = 0; i < s * 60 && race; i++) { race.tick(controls.read()); race.fx.update(race.world, 1, 1 / 60, race.rig.cam); } frame(1 / 60); },
  };
  (window as unknown as Record<string, unknown>).__ready = true;
}
void boot();
