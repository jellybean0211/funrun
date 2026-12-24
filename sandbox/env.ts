/** ?theme=meadow&x=30&y=0&q=high&t=4&post=1 [&level=1 use the shipped level (y = its ground)] [&real=1 real track] [&cats=1] [&room=1 menu camera] [&speed=0..1] [&pulse=boost] [&hide=name,name] */
import * as THREE from 'three';
import { createRenderer, placeCamera } from '../src/render/stage';
import { createPost } from '../src/render/post';
import { createEnv } from '../src/env/index';
import { demoLevel } from '../src/levels/demo';
import { toy, rbox, paint, at, merge } from '../src/render/kit';
import type { Level, Quality, ThemeId } from '../src/core/types';
const p = new URLSearchParams(location.search), num = (k: string, d: number) => Number(p.get(k) ?? d), on = (k: string) => p.get(k) === '1';
const theme = (p.get('theme') ?? 'meadow') as ThemeId, q = (p.get('q') ?? 'high') as Quality, W = innerWidth, H = innerHeight, x = num('x', 30);
const canvas = document.getElementById('c') as HTMLCanvasElement, r = createRenderer(canvas, q); r.setPixelRatio(devicePixelRatio); r.setSize(W, H, false); r.info.autoReset = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, W / H, 1, 420);
let level: Level = demoLevel(theme);
if (on('level')) { const m = await import('../src/levels/index'); level = m.LEVELS.find(l => l.theme === theme)!; }
const groundAt = (x: number) => { let y = 0; for (const t of level.terrain) for (let i = 0; i + 1 < t.points.length; i++) { const [a, b] = t.points[i], [c, d] = t.points[i + 1]; if (x >= a && x <= c) y = Math.max(y === 0 ? -99 : y, b + (d - b) * ((x - a) / Math.max(1e-6, c - a))); } return y; };
const y = p.has('y') ? num('y', 0) : groundAt(x), t = num('t', 4);
if (p.has('prof')) for (let i = 0; i < 2; i++) createEnv(theme, { quality: q, renderer: r, length: level.finishX, level }); const t0 = performance.now(); const env = createEnv(theme, { quality: q, renderer: r, length: level.finishX, level }); const built = performance.now() - t0;
scene.background = env.background; scene.fog = env.fog; scene.environment = env.envMap; scene.add(env.root);
const world: any = { level, tick: 0, time: t, raceTime: t, phase: 'racing', racers: [], projectiles: [], traps: [], boxTimer: level.boxes.map(() => 0), coinTimer: level.coins.map(() => 0), events: [], rng: 1, nextId: 1 };
let track: any;
if (on('real')) { track = ((await import(/* @vite-ignore */ '/src/' + 'world/index.ts')) as any).createTrack(level, q); scene.add(track.root); track.update(world, 1, 0.016, x); }
else if (!on('none')) for (const tr of level.terrain) { // stand-in: grass cap over a cream face
  const pts = tr.points, face = new THREE.Shape(); face.moveTo(pts[0][0], tr.bottom); for (const [a, b] of pts) face.lineTo(a, b); face.lineTo(pts[pts.length - 1][0], tr.bottom);
  const g = new THREE.ExtrudeGeometry(face, { depth: 4.6, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.1, bevelSegments: 2 }).translate(0, 0, -2.5), m = new THREE.Mesh(paint(g, '#b98a54', '#f3dcae'), toy({ vertexColors: true })); m.receiveShadow = true; m.castShadow = true; scene.add(m);
  const cap = new THREE.Shape(); cap.moveTo(pts[0][0], pts[0][1] - 0.35); for (const [a, b] of pts) cap.lineTo(a, b + 0.03); for (let i = pts.length - 1; i >= 0; i--) cap.lineTo(pts[i][0], pts[i][1] - 0.4);
  const c = new THREE.Mesh(paint(new THREE.ExtrudeGeometry(cap, { depth: 4.8, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, 0, -2.6), '#a4de4c'), toy({ vertexColors: true })); c.receiveShadow = true; scene.add(c);
}
const cats: any[] = [], pose = (m: string) => ({ mode: m, modeTime: 0.4, vx: 11, vy: 0, slope: 0, grounded: true, boost: false, star: false, shrink: false, invuln: false });
if (on('cats')) { const C = (await import(/* @vite-ignore */ '/src/' + 'cats/index.ts')) as any; await C.preloadCats(); ['mochi', 'biscuit', 'pepper', 'pumpkin'].forEach((id, i) => { const a = C.createCat({ cat: id as any, hat: 'none' }, { quality: q }); a.root.position.set(x + 1.2 + i * 1.7 - (i % 2) * 0.4, groundAt(x + 1.2 + i * 1.7), [0.95, 0.25, -0.45, -1.15][i]); for (let k = 0; k < 6; k++) a.update(0.06, pose('run') as any); scene.add(a.root); cats.push(a); }); }
else if (!on('none')) ['#ffffff', '#ff9a3c', '#3a3a46', '#c9c4c0'].forEach((c, i) => { const px = x + 1 + i * 1.8, m = new THREE.Mesh(merge([at(paint(new THREE.CapsuleGeometry(0.42, 0.6, 8, 18), c), 0, 0.72, 0), at(paint(new THREE.SphereGeometry(0.5, 20, 14), c), 0.15, 1.25, 0)]), toy({ vertexColors: true, roughness: 0.6 })); m.castShadow = m.receiveShadow = true; m.position.set(px, groundAt(px) + 0.03, [0.95, 0.25, -0.45, -1.15][i]); scene.add(m); });
const focus = new THREE.Vector3(x + 3, y, 0);
if (on('room')) { focus.set(x, y, 0); cam.fov = 30; cam.position.set(x, y + 1.75, 8.4); cam.lookAt(x, y + 1.18, 0); cam.setViewOffset(1000 * W / H, 1000, -0.42 * 500 * W / H, 0, 1000 * W / H, 1000); } else placeCamera(cam, x, y);
cam.updateMatrixWorld();
for (const n of (p.get('hide') ?? '').split(',').filter(Boolean)) env.root.traverse(o => { if (o.name === n) o.layers.disableAll(); });
const post = p.get('post') === '0' ? null : createPost(r, scene, cam, q); if (p.has('bloom')) env.look.bloom = num('bloom', 0); post?.setLook(env.look); post?.setSpeed(num('speed', 0)); if (p.has('pulse')) post?.pulse(p.get('pulse') as any, num('k', 1));
const draw = () => { env.update(0.016, t, focus, cam); r.info.reset(); if (post) post.render(0.0001); else r.render(scene, cam); };
draw(); draw();
const all = { calls: r.info.render.calls, tris: r.info.render.triangles };
// the environment alone: what the shadow and the main pass draw of it
const per: Record<string, [number, number]> = {}; let calls = 0, tris = 0; const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
env.root.traverse(o => { const m = o as THREE.InstancedMesh; if (!m.isMesh || !m.visible || !m.parent!.visible) return; if (m.frustumCulled && !fr.intersectsObject(m)) return; const n = ((m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3) * (m.isInstancedMesh ? m.count : 1), k = m.castShadow ? 2 : 1; if (!n) return; calls += k; tris += n * k; const e = (per[m.name || '?'] ??= [0, 0]); e[0] += k; e[1] += Math.round(n * k); });
(window as any).__stats = { built: Math.round(built), all, env: { calls, tris: Math.round(tris) }, per: p.has('per') ? per : undefined };
(window as any).__ready = true;
