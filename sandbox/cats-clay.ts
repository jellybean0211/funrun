import * as THREE from 'three';
import { createRenderer } from '../src/render/stage';
import { toy } from '../src/render/kit';
import { preloadCats, catGeometry } from '../src/cats/data';
const q = new URLSearchParams(location.search), W = innerWidth, Hh = innerHeight;
const r = createRenderer(document.getElementById('c') as HTMLCanvasElement, 'high'); r.setSize(W, Hh); r.toneMapping = THREE.NeutralToneMapping;
await preloadCats();
const s = new THREE.Scene(); s.background = new THREE.Color('#9fc4d8'); s.add(new THREE.HemisphereLight('#dff0ff', '#a99c8c', 1.6));
const d = new THREE.DirectionalLight('#fff', 2.4); d.position.set(2, 4, 5); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); s.add(d); d.shadow.normalBias = 0.02;
const ids = (q.get('cat') ?? 'mochi').split(','), lod = Number(q.get('lod') ?? 0) as 0 | 1, views = (q.get('views') ?? '0,40,90,180').split(',').map(Number);
let i = 0; for (const id of ids) for (const v of views) {
  const g = catGeometry(id as never, lod), o = new THREE.Group();
  const m = new THREE.Mesh(g.body, toy({ color: '#e8d8c8', roughness: 0.8, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; if (q.has('wire')) m.material.wireframe = true;
  o.add(m, new THREE.Mesh(g.face, toy({ color: '#33303a', roughness: 0.25 }))); o.rotation.y = THREE.MathUtils.degToRad(v); o.position.x = (i % views.length) * 1.5; o.position.y = -Math.floor(i / views.length) * 2; s.add(o); i++;
}
const cols = views.length, rows = ids.length, cam = new THREE.PerspectiveCamera(20, W / Hh, 0.1, 100), z = Number(q.get('zoom') ?? 1);
const hh = Math.max(rows * 1.0, cols * 0.75 / cam.aspect) / z; cam.position.set((cols - 1) * 0.75, 0.88 - (rows - 1) + Number(q.get('dy') ?? 0) + 0.8, hh / Math.tan(Math.PI / 18)); cam.lookAt((cols - 1) * 0.75, 0.88 - (rows - 1) + Number(q.get('dy') ?? 0), 0);
r.render(s, cam); (window as any).__ready = true;
