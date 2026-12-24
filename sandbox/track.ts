/** ?theme=meadow|harbor|neon &level=demo|real &x= &y= &q=high|medium|low &t= &env=1 &zoom=2 &z=dist &ev=spring:0,boxHit:1 (events fired 0.1 s before the frame) */
import '@fontsource/lilita-one';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Level, Quality, SimEvent, ThemeId, World } from '../src/core/types';
import { createRenderer, placeCamera } from '../src/render/stage';
import { rim } from '../src/render/kit';
import { demoLevel } from '../src/levels/demo';
import { createTrack } from '../src/world/index';

const Q = new URLSearchParams(location.search), theme = (Q.get('theme') ?? 'meadow') as ThemeId, q = (Q.get('q') ?? 'high') as Quality, X = Number(Q.get('x') ?? 0), T = Number(Q.get('t') ?? 5), num = (k: string, d: number) => Number(Q.get(k) ?? d);
await document.fonts.load('40px "Lilita One"');
let level: Level = demoLevel(theme);
if (Q.get('level') === 'real') { const m = await import('../src/levels/index'); level = m.LEVELS.find((l: Level) => l.theme === theme)!; }
const cv = document.getElementById('c') as HTMLCanvasElement, r = createRenderer(cv, q); r.setSize(innerWidth, innerHeight, false); r.toneMapping = THREE.NeutralToneMapping; r.info.autoReset = false;
const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight);
const L = { meadow: { sky: '#86d8f0', top: '#dff3ff', bot: '#b9d68a', hi: .85, sun: '#fff1d6', si: 3.3, p: [-7, 15, 12], rim: '#e8f6ff', env: .18 }, harbor: { sky: '#ffcfa8', top: '#ffe0c8', bot: '#6fb0b0', hi: .8, sun: '#ffd19a', si: 3.5, p: [-11, 11, 12], rim: '#ffd9b0', env: .18 }, neon: { sky: '#241552', top: '#8f8cff', bot: '#c04aa8', hi: .9, sun: '#b9b4ff', si: 1.9, p: [-6, 14, 12], rim: '#ff8af0', env: .3 } }[theme];
s.background = new THREE.Color(L.sky); s.fog = new THREE.Fog(L.sky, 40, 160); rim.color.value.set(L.rim);
const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = L.env;
const gy = (x: number) => { let b = -Infinity; for (const t of level.terrain) { const p = t.points; for (let i = 1; i < p.length; i++) if (x >= p[i - 1][0] && x <= p[i][0]) b = Math.max(b, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); } return b === -Infinity ? 0 : b; };
const Y = Q.has('y') ? num('y', 0) : gy(X), focus = new THREE.Vector3(X + 3, Y, 0); let sunL: THREE.DirectionalLight;
let env: import('../src/core/types').EnvView | null = null;
if (Q.get('env') === '1') { const m = await import('../src/env/index'); env = m.createEnv(theme, { quality: q, renderer: r, length: level.finishX }); s.add(env.root); s.background = env.background; s.fog = env.fog; s.environment = env.envMap; s.environmentIntensity = 1; sunL = env.sun; r.toneMappingExposure = env.look.exposure; }
else {
  s.add(new THREE.HemisphereLight(L.top, L.bot, L.hi)); sunL = new THREE.DirectionalLight(L.sun, L.si); sunL.position.set(focus.x + L.p[0] * 2, focus.y + L.p[1] * 2, L.p[2] * 2); sunL.target.position.copy(focus); sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); const sc = sunL.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 90; sunL.shadow.bias = -.0006; sunL.shadow.normalBias = .03; s.add(sunL, sunL.target);
}
if (Q.has('prof')) { const T = await import('../src/world/textures'); let a = performance.now(); T.textures(theme, q); let b = performance.now(); console.warn('PROF textures', Math.round(b - a)); for (let i = 0; i < 2; i++) { a = performance.now(); createTrack(level, q); b = performance.now(); console.warn('PROF track', Math.round(b - a)); } }
const t0 = performance.now(), track = createTrack(level, q); const ms = Math.round(performance.now() - t0); s.add(track.root);
const cat = new THREE.Mesh(new THREE.CapsuleGeometry(.42, .66, 6, 16), new THREE.MeshStandardMaterial({ color: '#ff9b45', roughness: .5 })); cat.castShadow = true; cat.position.set(X, Y + .75, .25); if (Q.get('cat') !== '0') s.add(cat);
const w: World = { level, tick: 0, time: T, raceTime: T, phase: 'racing', racers: [], projectiles: [], traps: [], boxTimer: level.boxes.map(() => 0), coinTimer: level.coins.map(() => 0), events: [], rng: 1, nextId: 1 };
if (Q.has('scan')) { // peak draw calls and triangles of the track alone, colour pass and shadow pass
  let mc = 0, mt = 0, sc = 0, st = 0, atx = 0; cat.visible = false; if (env) env.root.traverse(o => { if (!(o as THREE.Light).isLight && (o as THREE.Mesh).geometry) o.visible = false; });
  for (let x = 0; x <= level.finishX + 10; x += num('scan', 15)) { const y = gy(x); focus.set(x + 3, y, 0); if (!env) { sunL.position.set(focus.x + L.p[0] * 2, focus.y + L.p[1] * 2, L.p[2] * 2); sunL.target.position.copy(focus); } placeCamera(cam, x, y); cam.updateMatrixWorld(); track.update(w, 1, 1 / 60, focus.x); r.shadowMap.autoUpdate = true; r.info.reset(); r.render(s, cam); const a = r.info.render.calls, b = r.info.render.triangles; r.shadowMap.autoUpdate = false; r.info.reset(); r.render(s, cam); const c1 = r.info.render.calls, t1 = r.info.render.triangles; if (c1 > mc) { mc = c1; atx = x; } mt = Math.max(mt, t1); sc = Math.max(sc, a - c1); st = Math.max(st, b - t1); }
  console.warn('SCAN', theme, q, `colour ${mc} calls (x=${atx}) ${Math.round(mt / 1000)}k tris; shadow +${sc} calls ${Math.round(st / 1000)}k; build ${ms} ms`); Object.assign(window, { __ready: true }); throw new Error('scan done');
}
if (Q.has('xs')) { // contact sheet: one tile per x (x or x@t), two per row
  const xs = Q.get('xs')!.split(',').map(v => v.split('@').map(Number)), cols = num('cols', 2), rows = Math.ceil(xs.length / cols), W = Math.floor(innerWidth / cols), H = Math.floor(innerHeight / rows), info: string[] = []; cam.aspect = W / H;
  r.setScissorTest(true);
  xs.forEach(([x, t, yy], i) => {
    const y = yy ?? gy(x), time = t ?? T; focus.set(x + 3, y, 0); cat.position.set(x - (Q.has('zoom') ? 3 : 0), y + .75, .25); if (!env) { sunL.position.set(focus.x + L.p[0] * 2, focus.y + L.p[1] * 2, L.p[2] * 2); sunL.target.position.copy(focus); sunL.target.updateMatrixWorld(); }
    placeCamera(cam, x, y); if (Q.has('zoom')) { const d = num('zoom', 3); cam.position.set(x + num('px', -2), y + num('py', 2.6), 21 / d); cam.lookAt(x, y + num('ly', 1), 0); } cam.updateMatrixWorld(); w.time = time; track.update(w, 1, 1 / 60, focus.x); if (env) env.update(1 / 60, time, focus, cam); r.setViewport((i % cols) * W, (rows - 1 - Math.floor(i / cols)) * H, W, H); r.setScissor((i % cols) * W, (rows - 1 - Math.floor(i / cols)) * H, W, H); r.info.reset(); r.render(s, cam); info.push(`${x}:${r.info.render.calls}/${Math.round(r.info.render.triangles / 1000)}k`);
  });
  console.warn('INFO', ms, 'ms', info.join(' ')); Object.assign(window, { __ready: true }); throw new Error('sheet done');
}
placeCamera(cam, X, Y); if (Q.has('zoom')) { cam.zoom = num('zoom', 1); cam.updateProjectionMatrix(); } if (Q.has('px')) { cam.position.set(X + num('px', 0), Y + num('py', 3), num('pz', 12)); cam.lookAt(X + num('lx', 0), Y + num('ly', 1), 0); }
const age = num('age', .1); w.time = T - age; track.update(w, 1, 1 / 60, focus.x);
for (const e of (Q.get('ev') ?? '').split(',').filter(Boolean)) { const [t, i] = e.split(':'), n = Number(i), ev = (t === 'count' ? { t, n } : { t, slot: 0, x: X, y: Y, index: n }) as unknown as SimEvent; if (t === 'boxHit') w.boxTimer[n] = 2; if (t === 'coin') w.coinTimer[n] = 5; track.handle(ev, w); }
const n = Math.max(1, Math.round(age * 60)); for (let i = 1; i <= n; i++) { w.time = T - age + age * i / n; track.update(w, 1, age / n, focus.x); }
if (env) env.update(1 / 60, T, focus, cam); cam.updateMatrixWorld();
r.render(s, cam); r.info.reset(); r.render(s, cam); const all = { calls: r.info.render.calls, tris: r.info.render.triangles };
if (Q.has('once')) { Object.assign(window, { __ready: true }); throw 0; }
r.shadowMap.autoUpdate = false; const kids = s.children.filter(o => o !== track.root); kids.forEach(o => { if (!(o as THREE.Light).isLight) o.visible = false; }); s.background = null; r.info.reset(); r.render(s, cam); const own = { calls: r.info.render.calls, tris: r.info.render.triangles };
s.background = env ? env.background : new THREE.Color(L.sky); kids.forEach(o => { o.visible = true; }); r.render(s, cam);
let tot = 0; track.root.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g?.index) tot += g.index.count / 3; });
Object.assign(window, { __ready: true, __info: { ms, all, own, total: Math.round(tot), chunks: track.root.children.length } });
console.warn('INFO', JSON.stringify((window as unknown as { __info: unknown }).__info));
