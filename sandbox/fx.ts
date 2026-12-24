import * as THREE from 'three';
import { createRenderer } from '../src/render/stage';
import { ITEM_IDS, type ItemId } from '../src/core/types';
import { createItemModel, createLidBox, poseForIcon, starGeo, propMat } from '../src/fx/items';
import { itemStage, renderItemIcons } from '../src/fx/icons';
const q = new URLSearchParams(location.search), W = innerWidth, H = innerHeight;
const cv = document.getElementById('c') as HTMLCanvasElement, r = createRenderer(cv, 'high'); r.setPixelRatio(devicePixelRatio); r.setSize(W, H); r.toneMapping = THREE.NeutralToneMapping;
if (q.get('prof')) { (window as any).prof = profile(); const { makeAtlas, makeStickers } = await import('../src/fx/atlas'); const t = performance.now(); makeAtlas(128); const u = performance.now(); makeStickers(512); (window as any).prof += ` atlas ${(u - t).toFixed(0)} stickers ${(performance.now() - u).toFixed(0)}`; (window as any).__ready = true; }
else if (q.get('atlas')) {
  const { makeAtlas, makeStickers, GRID } = await import('../src/fx/atlas'); void GRID;
  const g = cv, s = new THREE.Scene(), c = new THREE.OrthographicCamera(-W / H, W / H, 1, -1, -1, 1); void g; s.background = new THREE.Color('#5a7a9a'); await document.fonts.load('80px "Lilita One"');
  const t0 = performance.now(), t = q.get('atlas') === '2' ? makeStickers(512) : makeAtlas(128); (window as any).ms = performance.now() - t0; await new Promise(f => setTimeout(f, 300));
  const m = q.get('atlas') === '2' ? new THREE.MeshBasicMaterial({ map: t, transparent: true }) : new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: t } }, vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main(){vec4 a=texture2D(t,v);gl_FragColor=vec4(mix(mix(vec3(.45,.2,.1),vec3(1.,.75,.3),a.r),vec3(1.),a.g),a.a);}' });
  s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); r.toneMapping = THREE.NoToneMapping; r.render(s, c); (window as any).__ready = true;
} else if (q.get('icons')) {
  const t0 = performance.now(), ic = renderItemIcons(r, 128); (window as any).ms = performance.now() - t0; cv.remove();
  for (const id of ITEM_IDS) for (const s of [128, 44]) { const i = new Image(); i.src = ic[id]; i.width = s; document.getElementById('o')!.append(i); } (window as any).__ready = true;
} else if (q.get('items')) {
  const only = q.get('items')!, ids = only === 'all' ? ITEM_IDS : (only.split(',') as ItemId[]), turn = +(q.get('ry') ?? 0), cols = ids.length > 4 ? 4 : ids.length, rows = Math.ceil(ids.length / cols), s = itemStage(), cam = new THREE.PerspectiveCamera(20, W / cols / (H / rows), 0.1, 30); s.background = new THREE.Color(q.get('bg') ?? '#8fc7dc'); cam.position.set(0, 0.15, 3.7); cam.lookAt(0, 0, 0);
  r.setScissorTest(true); let info = ''; const w = W / cols, h = H / rows;
  ids.forEach((id, i) => { const m = (id as string) === 'lid' ? Object.assign(createLidBox(), {}) : (id as string) === 'dizzy' ? new THREE.Mesh(starGeo(), propMat()) : createItemModel(id); if ((id as string) === 'lid') { m.position.y = -0.45; m.rotation.y = -0.3; } else if ((id as string) === 'dizzy') m.scale.setScalar(0.4); else if (!q.get('raw')) poseForIcon(id, m); m.rotation.y += turn; s.add(m); const x = (i % cols) * w, y = H - (Math.floor(i / cols) + 1) * h; r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.render(s, cam); info += `${id}:${r.info.render.calls}dc/${r.info.render.triangles}t `; s.remove(m); });
  (window as any).info = info; (window as any).__ready = true;
} else await import('./fx.stage');
/** fx.html?items=…&prof=1 → build time per prop in window.prof */
export function profile(): string { return ITEM_IDS.map(id => { const t = performance.now(); createItemModel(id); return `${id} ${(performance.now() - t).toFixed(0)}`; }).join(', '); }
