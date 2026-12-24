/** ?theme=harbor|neon &x= &y= &t= &q=low|medium|high &strip=1 (plain strip instead of the real track) &cats=0 &post=0 &model=name (turntable of one prop) */
import '@fontsource/lilita-one';
import * as THREE from 'three';
import { createRenderer, placeCamera } from '../src/render/stage';
import { toy, rbox, paint, merge, at } from '../src/render/kit';
import { createEnv } from '../src/env';
import { demoLevel } from '../src/levels/demo';
import type { Level, Quality, ThemeId, TrackView } from '../src/core/types';

const P = new URLSearchParams(location.search), num = (k: string, d: number) => Number(P.get(k) ?? d);
const theme = (P.get('theme') ?? 'harbor') as ThemeId, q = (P.get('q') ?? 'high') as Quality, X = num('x', 20), Y = num('y', 0), t = num('t', 6);
const tracks = import.meta.glob('../src/world/index.ts'), posts = import.meta.glob('../src/render/post.ts'), lv = import.meta.glob('../src/levels/index.ts'), sims = import.meta.glob('../src/sim/index.ts');
async function main() {
  if (P.get('font') !== '0') await document.fonts.load('64px "Lilita One"');
  const c = document.getElementById('c') as HTMLCanvasElement, r = createRenderer(c, q), W = innerWidth, H = innerHeight; r.setPixelRatio(1); r.setSize(W, H); r.info.autoReset = false;
  let level: Level = demoLevel(theme); if (P.get('level')) { const m: any = await Object.values(lv)[0](); level = m.LEVELS.find((l: Level) => l.theme === theme) ?? level; }
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, W / H, 1, 420);
  let foot = Y; const pts = level.terrain.find(a => a.points[0][0] <= X && a.points[a.points.length - 1][0] >= X)?.points;
  if (!P.has('y') && pts) for (let i = 1; i < pts.length; i++) if (pts[i][0] >= X) { const [a, b] = pts[i - 1], [e, f] = pts[i]; foot = b + ((f - b) * (X - a)) / (e - a || 1); break; }
  const t0 = performance.now(), env = createEnv(theme, { quality: q, renderer: r, length: level.finishX, level: P.get('strip') ? undefined : level }), ms = performance.now() - t0;
  s.add(env.root); s.background = env.background; s.fog = env.fog; s.environment = env.envMap; if (P.get('fog') === '0') s.fog = null;
  let track: TrackView | null = null;
  if (!P.get('strip') && Object.keys(tracks).length && Object.keys(sims).length) try {
    const m: any = await Object.values(tracks)[0](), sim: any = await Object.values(sims)[0](); track = m.createTrack(level, q) as TrackView; s.add(track.root);
    const w = sim.createWorld(level, { seed: 1, racers: [0, 1, 2, 3].map(() => ({ isBot: true, botSkill: 0.5 })) }); w.time = t; track.update(w, 0, 0.016, X); track.update(w, 0, 0.016, X);
  } catch (e) { console.warn('track failed', String(e)); }
  if (!track) for (const tr of level.terrain) {
    const sh = new THREE.Shape(tr.points.map(p => new THREE.Vector2(...p))); sh.lineTo(tr.points[tr.points.length - 1][0], tr.bottom); sh.lineTo(tr.points[0][0], tr.bottom);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 4.8, bevelSize: 0.08, bevelThickness: 0.08 }), toy({ color: theme === 'neon' ? '#6c6a96' : '#c99a6c' })); m.position.z = -2.6; m.receiveShadow = m.castShadow = true; s.add(m);
  }
  if (P.get('cats') !== '0') ['#ff9a4c', '#f5f0e8', '#7a7f95', '#3a3440'].forEach((k, i) => {
    const g = merge([at(paint(new THREE.CapsuleGeometry(0.42, 0.45, 6, 16), k), 0, 0.65, 0), at(paint(new THREE.SphereGeometry(0.46, 20, 14), k), 0.2, 1.25, 0), ...[-1, 1].map(q => at(paint(new THREE.ConeGeometry(0.17, 0.35, 12), k), 0.15, 1.68, q * 0.24)), at(paint(rbox(0.1, 0.18, 0.5), '#222'), 0.6, 1.3, 0)]);
    const m = new THREE.Mesh(g, toy({ vertexColors: true })); m.position.set(X - i * 1.5 + 0.8, foot, [0.95, 0.25, -0.45, -1.15][i]); m.castShadow = m.receiveShadow = true; s.add(m);
  });
  placeCamera(cam, X, foot); cam.updateMatrixWorld();
  const f = new THREE.Vector3(X, foot, 0); let post: any = null;
  if (P.get('post') !== '0' && Object.keys(posts).length) try { const m: any = await Object.values(posts)[0](); post = m.createPost(r, s, cam, q); post.setLook({ ...env.look, ...(P.has("bloom") ? { bloom: num("bloom", 0) } : {}) }); post.setSize(W, H, 1); } catch (e) { console.warn('post failed', String(e)); }
  if (!post) { r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = env.look.exposure; }
  const draw = (time: number) => { env.update(0.016, time, f, cam); r.info.reset(); if (post) post.render(0.016); else r.render(s, cam); };
  draw(t - 0.03); draw(t);
  const ro = env.root.visible; const by: Record<string, number> = {}; env.root.traverse(o => { const m = o as THREE.InstancedMesh; if (m.geometry && m.visible) { const k = m.name || m.type, n = ((m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3) * (m.isInstancedMesh ? m.count : 1); by[k] = (by[k] ?? 0) + n; } }); void ro;
  // env only: hide the rest and count colour and shadow passes
  const st: any = { ms: Math.round(ms), by, all: { calls: r.info.render.calls, tris: r.info.render.triangles } };
  { r.info.reset(); const keep = s.children.filter(o => o !== env.root).map(o => [o, o.visible] as const); keep.forEach(([o]) => (o.visible = false)); r.render(s, cam); st.env = { calls: r.info.render.calls, tris: r.info.render.triangles }; const sh = env.sun.castShadow; env.sun.castShadow = false; r.info.reset(); r.render(s, cam); st.envNoShadow = { calls: r.info.render.calls, tris: r.info.render.triangles }; env.sun.castShadow = sh; keep.forEach(([o, v]) => (o.visible = v)); }
  draw(t); (window as any).__stats = st; (window as any).__ready = true;
  if (P.get('live')) { const go = (n: number) => { draw(n / 1000); requestAnimationFrame(go); }; requestAnimationFrame(go); }
}
main().catch(e => { console.error(e); (window as any).__ready = true; });
