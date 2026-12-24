import * as THREE from 'three';
import { createRenderer } from '../src/render/stage';
import { preloadCats, catGeometry } from '../src/cats/data';
import { COATS } from '../src/cats/coats';
import { createUniforms, applyCoat, bodyMaterial, faceMaterial } from '../src/cats/material';
const q = new URLSearchParams(location.search), W = innerWidth, Hh = innerHeight, num = (k: string, d: number) => Number(q.get(k) ?? d);
const r = createRenderer(document.getElementById('c') as HTMLCanvasElement, 'high'); r.setPixelRatio(num('ss', 1.5)); r.setSize(W, Hh); r.toneMapping = THREE.NeutralToneMapping;
await preloadCats();
const s = new THREE.Scene(); s.background = new THREE.Color(q.get('bg') ? '#' + q.get('bg') : '#8fcbe4'); s.add(new THREE.HemisphereLight('#dff0ff', '#c2b48c', 1.7));
const d = new THREE.DirectionalLight('#fff4e0', 2.8); d.position.set(3, 7, 6); s.add(d);
const ids = (q.get('cat') ?? 'mochi').split(','), lod = num('lod', 0) as 0 | 1, views = (q.get('views') ?? '0,40,90,180').split(',').map(Number), cols = num('cols', views.length);
let i = 0; for (const id of ids) for (const v of views) {
  const g = catGeometry(id as never, lod), u = createUniforms(), o = new THREE.Group(), c = COATS[id as keyof typeof COATS]; applyCoat(u, c);
  u.uMouth.value.set(num('open', 0), num('smile', 0.8), 0, 0); u.uLid.value.set(num('lid', 0), num('lid', 0), num('happy', 0), num('tilt', 0)); u.uGaze.value.set(num('gx', 0), num('gy', 0), num('pupil', 1), num('dizzy', 0)); u.uStar.value = num('star', 0); u.uFlash.value = num('flash', 0);
  const bm = bodyMaterial(u, c, true); o.add(new THREE.Mesh(g.body, bm), new THREE.Mesh(g.face, faceMaterial(u)));
  o.rotation.y = THREE.MathUtils.degToRad(v); o.position.x = (i % cols) * 1.35; o.position.y = -Math.floor(i / cols) * 1.95; s.add(o); i++;
}
const rows = Math.ceil(i / cols), z = num('zoom', 1), cam = new THREE.PerspectiveCamera(12, W / Hh, 0.1, 100);
const hh = Math.max(rows * 0.98, cols * 0.69 / cam.aspect) / z, cy = 0.9 - (rows - 1) * 0.975 + num('dy', 0); cam.position.set((cols - 1) * 0.675, cy + 1.2, hh / Math.tan(Math.PI / 30)); cam.lookAt((cols - 1) * 0.675, cy, 0);
r.render(s, cam); (window as any).__ready = true;
