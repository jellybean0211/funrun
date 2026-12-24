/** ?view=line | sheet | hats | race | portraits | turn   &cat= &hat= &modes= &times= &zoom= &yaw= */
import * as THREE from 'three';
import { createRenderer, placeCamera } from '../src/render/stage';
import { toy, rbox } from '../src/render/kit';
import type { CatId, CatPose, HatId } from '../src/core/types';
import { CATS, HATS, createCat, portrait, preloadCats } from '../src/cats/index';
const q = new URLSearchParams(location.search), W = innerWidth, Hh = innerHeight, num = (k: string, d: number) => Number(q.get(k) ?? d), view = q.get('view') ?? 'line', quality = (q.get('q') ?? 'high') as 'high';
const r = createRenderer(document.getElementById('c') as HTMLCanvasElement, 'high'); r.setPixelRatio(num('ss', 1.5)); r.setSize(W, Hh); r.toneMapping = THREE.NeutralToneMapping;
await preloadCats();
const s = new THREE.Scene(); s.background = new THREE.Color('#8fcbe4'); s.add(new THREE.HemisphereLight('#dff0ff', '#c2b48c', 1.7));
const sun = new THREE.DirectionalLight('#fff4e0', 2.8); sun.position.set(-4, 9, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; const sc = sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.far = 40; s.add(sun, sun.target);
const base: CatPose = { mode: 'idle', modeTime: 0, vx: 0, vy: 0, slope: 0, grounded: true, boost: false, star: q.has('star'), shrink: q.has('shrink'), invuln: q.has('invuln') };
/** What the sim would say at time t in each mode. */
function poseFor(m: string, t: number): CatPose {
  const p = { ...base, mode: m as CatPose['mode'], modeTime: t };
  if (m === 'run') p.vx = 11; if (m === 'walk') { p.mode = 'run'; p.vx = 4; } if (m === 'boost') { p.mode = 'run'; p.vx = 19; p.boost = true; } if (m === 'jump') { p.vx = 11; p.vy = 17.5 - 48 * t; p.grounded = false; } if (m === 'fall') { p.vx = 11; p.vy = -62 * t; p.grounded = false; }
  if (m === 'slide') p.vx = 12; if (m === 'wall') { p.vy = -4; p.grounded = false; } if (m === 'hit') p.vx = Math.max(0, 8 - 10 * t); if (m === 'finish') p.vx = Math.max(0, 9 - 9 * t); return p;
}
const mk = (cat: CatId, hat: HatId, mode: string, t: number) => { const c = createCat({ cat, hat }, { quality }), h = 1 / 60; (Math as { random: () => number }).random; const pre = mode === 'jump' || mode === 'fall' || mode === 'slide' || mode === 'boost' || mode === 'hit' || mode === 'wall' ? 'run' : mode; for (let i = 0; i < 30; i++) c.update(h, poseFor(pre, i * h)); for (let i = 0; i * h <= t + 1e-6; i++) c.update(h, poseFor(mode, i * h)); return c; };
Math.random = () => 0.37;
let info = '';
if (view === 'portraits') {
  document.body.innerHTML = ''; document.body.style.background = '#6a5acd'; const list = CATS.map((c, i) => ({ cat: c.id, hat: HATS[q.has('hats') ? (i + 1) % HATS.length : 0].id }));
  for (const l of list) { const im = new Image(); im.src = await portrait(l, 256); im.width = W / 4; document.body.append(im); }
} else if (view === 'measure') { // skinned extents of every mode over time
  const out: string[] = []; const v = new THREE.Vector3();
  for (const m of ['menu', 'idle', 'run', 'boost', 'jump', 'fall', 'slide', 'wall', 'hit', 'finish', 'win', 'lose']) { const lo = [9, 9], hi = [-9, -9]; let hh = 0, body = 0;
    for (const t of [0.05, 0.12, 0.22, 0.31, 0.44, 0.58, 0.77, 0.97]) { const c = mk((q.get('cat') ?? 'mochi') as CatId, 'none', m, t), b = c.root.getObjectByName('cat-body') as THREE.SkinnedMesh; c.root.updateMatrixWorld(true); const zn = b.geometry.attributes.aZone; for (let i = 0; i < b.geometry.attributes.position.count; i += 2) { b.getVertexPosition(i, v).applyMatrix4(b.matrixWorld); lo[0] = Math.min(lo[0], v.x); hi[0] = Math.max(hi[0], v.x); lo[1] = Math.min(lo[1], v.y); hi[1] = Math.max(hi[1], v.y); if (zn.getZ(i) < 0.02 && b.geometry.attributes.position.getY(i) < 1.45) body = Math.max(body, v.y); } void hh; c.dispose(); }
    out.push(`${m}: x ${lo[0].toFixed(2)}..${hi[0].toFixed(2)}  y ${lo[1].toFixed(2)}..${hi[1].toFixed(2)}  skull top ${body.toFixed(2)}`); }
  info = out.join('\n'); console.warn(info);
} else if (view === 'race') {
  const g = new THREE.Mesh(rbox(80, 4, 4.8, 0.3, 5), toy({ color: '#f2dcae', roughness: 0.9 })); g.position.set(0, -2, -0.2); g.receiveShadow = true; const gr = new THREE.Mesh(rbox(80, 0.4, 5, 0.15, 5), toy({ color: '#8fd44e' })); gr.position.set(0, -0.2, -0.2); gr.receiveShadow = true; gr.castShadow = true; s.add(g, gr);
  const modes = (q.get('modes') ?? 'run,run,boost,jump,slide,fall').split(','), ids = (q.get('cat') ?? CATS.map(c => c.id).join(',')).split(',') as CatId[], hats = (q.get('hat') ?? 'none').split(',') as HatId[];
  modes.forEach((m, i) => { const c = mk(ids[i % ids.length], hats[i % hats.length], m, num('t', 0.3) + i * 0.043); if (m === 'wall') { const b = new THREE.Mesh(rbox(1, 4, 3, 0.1), toy({ color: '#c98a5a' })); b.position.set(-3.5 + i * (q.has('close') ? 1.5 : 2.6) + 0.95, 2, -0.3); s.add(b); }
    c.root.position.set(-3.5 + i * (q.has('close') ? 1.5 : 2.6), m === 'jump' || m === 'fall' || m === 'wall' ? 1.6 : 0, [0.95, 0.25, -0.45, -1.15][i % 4]); s.add(c.root); });
  const cam = new THREE.PerspectiveCamera(30, W / Hh); placeCamera(cam, 0, 0); if (q.has('fov')) { cam.fov = num('fov', 10); cam.lookAt(num('fx', 0), num('fy', 1), 0); cam.updateProjectionMatrix(); } s.background = new THREE.Color('#7fd0ee'); r.render(s, cam); info = JSON.stringify(r.info.render);
} else {
  const yaw = THREE.MathUtils.degToRad(num('yaw', view === 'sheet' ? 0 : -60)), items: [CatId, HatId, string, number][] = [];
  if (view === 'line') for (const c of (q.get('cat') ?? CATS.map(x => x.id).join(',')).split(',')) items.push([c as CatId, (q.get('hat') ?? 'none') as HatId, q.get('modes') ?? 'menu', num('t', 0.5)]);
  if (view === 'hats') { const cs = (q.get('cat') ?? 'mochi').split(',') as CatId[]; (q.get('hat') ?? HATS.slice(1).map(h => h.id).join(',')).split(',').forEach((h, i) => items.push([cs[i % cs.length], h as HatId, 'menu', 0.5])); }
  if (view === 'turn') for (let i = 0; i < 8; i++) items.push([(q.get('cat') ?? 'mochi') as CatId, (q.get('hat') ?? 'none') as HatId, q.get('modes') ?? 'menu', 0.5]);
  if (view === 'sheet') for (const m of (q.get('modes') ?? 'idle,run,boost,jump,fall,slide').split(',')) for (const t of (q.get('times') ?? '0.05,0.1,0.15,0.2,0.25,0.3').split(',')) items.push([(q.get('cat') ?? 'biscuit') as CatId, (q.get('hat') ?? 'none') as HatId, m, Number(t)]);
  const cols = num('cols', view === 'sheet' ? (q.get('times') ?? '1,2,3,4,5,6').split(',').length : view === 'hats' ? 5 : 4), rows = Math.ceil(items.length / cols), gx = num('gx', 1.45), gy = num('gy', 2.05);
  items.forEach(([c, h, m, t], i) => { const a = mk(c, h, m, t); a.root.position.set((i % cols) * gx, -Math.floor(i / cols) * gy, 0); a.root.rotation.y = view === 'turn' ? i / 8 * Math.PI * 2 - Math.PI / 2 : yaw; s.add(a.root); const pl = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.02, 1.2), toy({ color: '#7fb8d2' })); pl.position.copy(a.root.position); pl.position.y -= 0.012; pl.receiveShadow = true; s.add(pl); });
  sun.target.position.set((cols - 1) * gx / 2, -(rows - 1) * gy / 2, 0); sun.position.add(sun.target.position);
  const cam = new THREE.PerspectiveCamera(10, W / Hh, 0.1, 200), hh = Math.max(rows * gy / 2, cols * gx / 2 / cam.aspect) / num('zoom', 1), cx = (cols - 1) * gx / 2, cy = 0.92 - (rows - 1) * gy / 2 + num('dy', 0), D = hh / Math.tan(Math.PI / 36); cam.position.set(cx, cy + D * num('el', 0.1), D); cam.lookAt(cx, cy, 0); r.render(s, cam); info = JSON.stringify(r.info.render);
}
(window as any).__info = info; (window as any).__ready = true;
