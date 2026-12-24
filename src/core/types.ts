/** Shared contracts. Owned by the integrator: other modules import from here and do not change it. */
import type * as THREE from 'three';

// ───────────────────────── Levels ─────────────────────────
export type ThemeId = 'meadow' | 'harbor' | 'neon';

/** Back-and-forth motion: offset = (dx,dy) * (0.5 - 0.5*cos(2π(t/period + phase))), t = world.time (runs from the countdown on). */
export interface Motion { dx: number; dy: number; period: number; phase?: number }

/** Solid ground. `points` is the walkable top line, x strictly increasing; filled down to `bottom`. Ends are vertical walls. */
export interface Terrain { points: [number, number][]; bottom: number }
/** Fully solid axis-aligned box; x,y = lower-left corner. `motion` makes it a moving solid (lifts). */
export interface Block { x: number; y: number; w: number; h: number; motion?: Motion; look?: 'default' | 'crate' | 'pillar' | 'ceiling' }
/** One-way platform: only lands from above; x,y = left end of the TOP surface; 0.4 thick. Down while standing on it does NOT drop through. */
export interface Platform { x: number; y: number; w: number; motion?: Motion }

export type Hazard =
  | { kind: 'saw'; x: number; y: number; r: number; motion?: Motion }                      // centre
  | { kind: 'spikes'; x: number; y: number; w: number; dir: 'up' | 'down' }                // left end, base line; 0.6 tall
  | { kind: 'crusher'; x: number; y: number; w: number; h: number; drop: number; period: number; phase?: number } // resting box lower-left; slams down by `drop`; lethal only while slamming down
  | { kind: 'swinger'; x: number; y: number; len: number; r: number; arc: number; period: number; phase?: number }; // pivot; ball of radius r at angle arc*sin(2π(t/period+phase)) from straight down

export interface BoostPad { x: number; y: number; w: number }        // lies on the ground, left end; follows the terrain slope when rendered
export interface Spring { x: number; y: number; vy: number }         // centre, on the ground; sets vy (typ. 24–28)
export interface ItemBoxSpot { x: number; y: number }                // centre (≈1.2 above ground)
export interface CoinSpot { x: number; y: number }                   // centre

export interface Level {
  id: string; name: string; theme: ThemeId; blurb: string; difficulty: 1 | 2 | 3;
  startX: number;        // racers line up behind/at this x
  finishX: number;       // crossing it finishes the race; ≥ 25 units of flat ground follow
  killY: number;         // below this y = fell
  terrain: Terrain[]; blocks: Block[]; platforms: Platform[]; hazards: Hazard[];
  pads: BoostPad[]; springs: Spring[]; boxes: ItemBoxSpot[]; coins: CoinSpot[];
}

// ───────────────────────── Simulation ─────────────────────────
export type ItemId = 'zoomies' | 'yarn' | 'mouse' | 'cucumber' | 'bubble' | 'storm' | 'star' | 'box';
export const ITEM_IDS: ItemId[] = ['zoomies', 'yarn', 'mouse', 'cucumber', 'bubble', 'storm', 'star', 'box'];

export interface Input { up: boolean; down: boolean; use: boolean }  // held states; the sim detects edges

export type Mode =
  | 'idle'       // on the grid during the countdown
  | 'run' | 'jump' | 'fall' | 'slide'
  | 'wall'       // pressed against a wall and airborne (or stopped at its foot)
  | 'hit'        // tumbling
  | 'dead'       // poofed, waiting for the respawn
  | 'finish';    // celebrating after the line, slows to a stop

export interface Racer {
  slot: number;                 // 0..3; slot 0 is the local player
  isBot: boolean; botSkill: number; // 0..1
  x: number; y: number; vx: number; vy: number;     // y = feet
  px: number; py: number;       // previous tick position (render interpolation)
  grounded: boolean; slope: number; // dy/dx under the feet
  mode: Mode; modeTime: number; // s since the mode began
  coins: number;
  item: ItemId | null; roulette: number; // roulette > 0: still spinning (s left), `item` is already decided but hidden and unusable
  boost: number; star: number; bubble: number; shrink: number; invuln: number; // seconds left
  place: number;                // 1..4, live
  finishTime: number | null;
  safeX: number; safeY: number;
  stats: { jumps: number; hits: number; hitsDealt: number; itemsUsed: number; topSpeed: number; airTime: number };
}

export interface Projectile { id: number; kind: 'yarn' | 'mouse'; owner: number; x: number; y: number; px: number; py: number; vx: number; vy: number; age: number; target: number | null }
export interface Trap { id: number; kind: 'cucumber'; owner: number; x: number; y: number; age: number }

export type SimEvent =
  | { t: 'count'; n: 3 | 2 | 1 | 0 }                      // 0 = GO
  | { t: 'jump'; slot: number; x: number; y: number; wall: boolean }
  | { t: 'land'; slot: number; x: number; y: number; speed: number }
  | { t: 'slide'; slot: number; x: number; y: number }
  | { t: 'dive'; slot: number; x: number; y: number }
  | { t: 'pad'; slot: number; x: number; y: number }
  | { t: 'spring'; slot: number; x: number; y: number; index: number }
  | { t: 'coin'; slot: number; x: number; y: number; index: number }
  | { t: 'boxHit'; slot: number; x: number; y: number; index: number }
  | { t: 'itemReady'; slot: number; item: ItemId }
  | { t: 'use'; slot: number; item: ItemId; x: number; y: number }
  | { t: 'hit'; slot: number; by: number | null; cause: 'yarn' | 'mouse' | 'cucumber' | 'star'; x: number; y: number }
  | { t: 'storm'; by: number; slots: number[] }           // those zapped
  | { t: 'swap'; a: number; b: number; ax: number; ay: number; bx: number; by: number } // box: a swapped with b
  | { t: 'block'; slot: number; x: number; y: number }    // a bubble absorbed a hit and popped
  | { t: 'expire'; id: number; x: number; y: number; kind: 'yarn' | 'mouse' | 'cucumber' }
  | { t: 'die'; slot: number; x: number; y: number; cause: 'saw' | 'spikes' | 'crusher' | 'swinger' | 'fall' }
  | { t: 'respawn'; slot: number; x: number; y: number }
  | { t: 'place'; slot: number; place: number }           // gained or lost a place
  | { t: 'finish'; slot: number; place: number; time: number }
  | { t: 'raceOver' };

export interface World {
  level: Level; tick: number;
  time: number;                 // s since the world was created (countdown included); drives Motion
  raceTime: number;             // s since GO, 0 before
  phase: 'countdown' | 'racing' | 'over';
  racers: Racer[]; projectiles: Projectile[]; traps: Trap[];
  boxTimer: number[];           // per level.boxes: 0 = present, > 0 = seconds until it returns
  coinTimer: number[];          // per level.coins, same
  events: SimEvent[];           // emitted by the last step() only
  rng: number;                  // seeded PRNG state: same seed + same inputs = same race
  nextId: number;
}
/** src/sim/index.ts exports:
 *   createWorld(level, { seed, racers: { isBot: boolean; botSkill: number }[] }): World
 *   step(world, inputs: Input[]): void          // advances exactly TICK
 *   motionOffset(m: Motion | undefined, time): { x: number; y: number }
 *   hazardPose(h: Hazard, time): { x: number; y: number; angle: number; active: boolean }  // renderer and sim share it
 *   groundY(level, x, fromY?): number | null    // highest static ground at x at or below fromY
 *   progress(world, slot): number               // 0..1
 * src/sim/bot.ts exports:  createBot(slot, skill, seed): { think(world): Input }
 * src/levels/index.ts exports:  LEVELS: Level[]  (cup order), levelById(id)
 */

// ───────────────────────── Rendering ─────────────────────────
export type Quality = 'low' | 'medium' | 'high';

export type CatId = 'mochi' | 'biscuit' | 'miso' | 'pepper' | 'luna' | 'pumpkin' | 'oreo' | 'duchess';
export type HatId = 'none' | 'bow' | 'cap' | 'beanie' | 'crown' | 'flower' | 'shades' | 'party' | 'wizard' | 'headphones';
export interface CatLook { cat: CatId; hat: HatId }
export interface CatInfo { id: CatId; name: string; breed: string; tagline: string; color: string } // color = UI accent hex

/** What an actor is told each frame. */
export interface CatPose {
  mode: Mode | 'menu' | 'win' | 'lose';   // menu = idle showcase; win / lose = podium
  modeTime: number; vx: number; vy: number; slope: number; grounded: boolean;
  boost: boolean; star: boolean; shrink: boolean; invuln: boolean;
  lookAt?: THREE.Vector3;       // optional eye target in world space
}
/** Feet at the origin, facing +x. Total height ≈ 1.75 including the ears. */
export interface CatActor { root: THREE.Object3D; update(dt: number, pose: CatPose): void; setLook(look: CatLook): void; dispose(): void }
/** src/cats/index.ts exports:
 *   CATS: CatInfo[]; HATS: { id: HatId; name: string; price: number }[]
 *   preloadCats(): Promise<void>; createCat(look: CatLook, opts?: { quality?: Quality }): CatActor   // createCat is sync after the preload
 */

/** Static and moving level geometry (terrain, platforms, hazards, pads, springs, boxes, coins, start and finish gates). */
export interface TrackView { root: THREE.Object3D; update(world: World, alpha: number, dt: number, camX: number): void; handle(e: SimEvent, world: World): void; dispose(): void }
/** src/world/index.ts exports: createTrack(level, quality): TrackView */

/** Sky, lights, fog, parallax scenery in front of and behind the track, ambient life. */
export interface EnvView {
  root: THREE.Object3D; background: THREE.Color | THREE.Texture | null; fog: THREE.Fog | THREE.FogExp2 | null; envMap: THREE.Texture | null;
  sun: THREE.DirectionalLight;            // shadow caster; update() keeps its frustum on the focus point
  look: PostLook;
  update(dt: number, time: number, focus: THREE.Vector3, camera: THREE.PerspectiveCamera): void; dispose(): void;
}
export interface PostLook { exposure: number; bloom: number; bloomThreshold: number; saturation: number; contrast: number; vignette: number; lift: THREE.ColorRepresentation; gain: THREE.ColorRepresentation }
/** src/env/index.ts exports: createEnv(theme, { quality, renderer, length }): EnvView      (length = level.finishX) */

/** src/render/post.ts exports: createPost(renderer, scene, camera, quality): Post */
export interface Post { render(dt: number): void; setLook(l: PostLook): void; setSize(w: number, h: number, pixelRatio: number): void; pulse(kind: 'boost' | 'hit' | 'star' | 'storm', strength?: number): void; setSpeed(k: number): void /* 0..1 speed-line / radial-blur amount */; calm(): void /* ends all pulses */; dispose(): void }

/** Particles, item props in flight, shields, trails, shock waves. Reads the world for persistent things and events for bursts. */
export interface FxView { root: THREE.Object3D; handle(e: SimEvent, world: World): void; update(world: World, alpha: number, dt: number, camera: THREE.PerspectiveCamera): void; dispose(): void }
/** src/fx/index.ts exports: createFx(theme, quality): FxView;  createItemModel(id: ItemId): THREE.Object3D  (≈1 unit, centred) */

// ───────────────────────── UI ─────────────────────────
export interface Profile { look: CatLook; fish: number; hats: HatId[]; best: Record<string, number>; cups: number; settings: Settings }
export interface Settings { music: number; sfx: number; quality: Quality | 'auto'; shake: boolean; left: boolean /* swap the touch sides */ }
export interface RaceResult { slot: number; name: string; look: CatLook; isPlayer: boolean; place: number; time: number | null; fish: number; points?: number; total?: number }
export interface RacerTag { slot: number; name: string; look: CatLook; isPlayer: boolean }

/** The UI never touches the sim or the scene; it calls these. */
export interface UiHandlers {
  onLook(look: CatLook): void;                              // live preview in the 3D menu
  onStart(mode: 'race' | 'cup', levelId: string): void;     // cup ignores levelId
  onPause(): void; onResume(): void; onRestart(): void; onQuit(): void;
  onNext(): void;                                           // results → next cup race, rematch or menu
  onSettings(s: Settings): void; onBuyHat(h: HatId): boolean;
  onInput(i: Partial<Input>): void;                         // touch buttons
  onUiSound(kind: 'move' | 'ok' | 'back' | 'buy' | 'deny' | 'swoosh'): void;
  onScreen(s: ScreenId): void;                              // so that the integrator can move the menu camera
}
export type ScreenId = 'title' | 'home' | 'cats' | 'tracks' | 'settings' | 'howto' | 'hud' | 'pause' | 'results' | 'none';
export interface UiView {
  show(s: ScreenId): void; readonly screen: ScreenId;
  setProfile(p: Profile): void;
  setLoading(k: number, label?: string): void;              // 0..1, 1 hides the loader
  startHud(tags: RacerTag[], level: Level, mode: 'race' | 'cup', raceNo: number): void;
  updateHud(world: World, dt: number): void;                // place, roulette and item, fish, progress bar, timer, status
  handle(e: SimEvent, world: World): void;                  // countdown, toasts, place changes, hit flashes, finish banner
  results(r: RaceResult[], o: { mode: 'race' | 'cup'; raceNo: number; races: number; newBest: boolean; fishEarned: number; final: boolean }): void;
}
/** src/ui/index.ts exports: createUi(host: HTMLElement, handlers: UiHandlers): UiView
 *  src/ui/icons.ts exports: itemIcon(id: ItemId): string (inline SVG), and any others */

// ───────────────────────── Audio ─────────────────────────
export type MusicId = 'menu' | ThemeId | 'results';
export interface AudioView {
  unlock(): void;                                           // from a user gesture
  setVolumes(music: number, sfx: number): void;
  music(id: MusicId | null): void; setIntensity(k: number): void /* 0..1, final stretch */; setStar(on: boolean): void; duck(on: boolean): void;
  handle(e: SimEvent, world: World, listenerX: number): void; // pans and attenuates by distance; slot 0 is always full
  update(world: World | null, dt: number): void;            // looped sounds: running paws, slide scrape, near saws
  ui(kind: 'move' | 'ok' | 'back' | 'buy' | 'deny' | 'swoosh'): void;
}
/** src/audio/index.ts exports: createAudio(): AudioView */
