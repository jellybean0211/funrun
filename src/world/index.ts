/** createTrack(level, quality): everything on the play plane that belongs to the level. Static parts are merged per 40-unit chunk into one draw call. */
import * as THREE from 'three';
import type { Level, Motion, Quality, SimEvent, TrackView, World } from '../core/types';
import { TICK } from '../core/constants';
import { toy } from '../render/kit';
import { motionOffset } from '../sim/index';
import { Ctx } from './ctx';
import { buildGates } from './gates';
import { Geo } from './geo';
import { buildHazards, poseHazard } from './hazards';
import { buildPickups } from './pickups';
import { buildProps } from './props';
import { buildBlock, buildPlatform } from './solids';
import { buildTerrain } from './terrain';
import { bannerTexture, textures } from './textures';
import { clock, uberMaterial } from './uber';

/** Half the width that can be on screen, plus room for shadows and the camera's lead. */
const REACH = 24;
interface Mover { mesh: THREE.Mesh; m: Motion; x0: number; x1: number }

export function createTrack(level: Level, quality: Quality): TrackView {
  const c = new Ctx(level, quality), root = new THREE.Group(), tex = textures(level.theme, quality), mat = uberMaterial(tex, level.theme, quality), banner = bannerTexture(level.theme, quality);
  const signMat = toy({ map: banner, roughness: .45, vertexColors: true, ...(level.theme === 'neon' ? { emissive: '#ffffff', emissiveIntensity: .85 } : {}) }); if (level.theme === 'neon') signMat.emissiveMap = banner;
  const pawMat = uberMaterial(tex, level.theme, quality); pawMat.transparent = true;   // drawn after the shells of the item boxes, so the mark stays crisp
  root.name = 'track'; Geo.thin = quality === 'low' ? .17 : .075; const movers: Mover[] = [];
  buildTerrain(c);
  const solid = (m: Motion | undefined, x: number, w: number, f: (g: Geo) => void) => {
    if (!m) { f(c.g(x)); return; }
    const g = new Geo(); c.into = g; f(g); c.into = null; const mesh = new THREE.Mesh(g.build(), mat); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); movers.push({ mesh, m, x0: x + Math.min(0, m.dx), x1: x + w + Math.max(0, m.dx) });
  };
  level.blocks.forEach((b, i) => solid(b.motion, b.x, b.w, g => buildBlock(c, g, b, i)));
  level.platforms.forEach((p, i) => solid(p.motion, p.x, p.w, g => buildPlatform(c, g, p, i)));
  const hazards = buildHazards(c, mat, root), picks = buildPickups(c, mat, pawMat, root), gates = buildGates(c);
  if (gates.lamps) { gates.lamps.material = mat; root.add(gates.lamps); }
  buildProps(c);
  const chunks: { mesh: THREE.Mesh; x0: number; x1: number }[] = [];
  const emit = (list: Geo[], m: THREE.Material, cast: boolean) => list.forEach(g => { if (!g?.n) return; const geo = g.build(), mesh = new THREE.Mesh(geo, m); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; root.add(mesh); chunks.push({ mesh, x0: geo.boundingBox!.min.x, x1: geo.boundingBox!.max.x }); });
  emit(c.geos, mat, true); emit(c.softs, mat, false); emit(c.signs, signMat, false);

  return {
    root,
    update(w: World, alpha: number, dt: number, camX: number) {
      const t = w.time - (1 - alpha) * TICK, a = camX - REACH, b = camX + REACH; clock.value = t;
      for (let i = 0; i < chunks.length; i++) { const k = chunks[i]; k.mesh.visible = k.x1 > a && k.x0 < b; }
      for (let i = 0; i < movers.length; i++) { const k = movers[i], v = k.x1 > a && k.x0 < b; k.mesh.visible = v; if (v) { const o = motionOffset(k.m, t); k.mesh.position.set(o.x, o.y, 0); } }
      for (let i = 0; i < hazards.length; i++) { const k = hazards[i], v = k.x1 > a && k.x0 < b; k.mesh.visible = v; if (v) poseHazard(k, t); }
      picks.update(w, t, dt, camX); gates.update(dt);
    },
    handle(e: SimEvent, _w: World) {
      switch (e.t) { case 'spring': picks.spring(e.index); break; case 'boxHit': picks.box(e.index); break; case 'coin': picks.coin(e.index); break; case 'count': gates.setLight(e.n); break; }
    },
    dispose() { root.traverse(o => (o as THREE.Mesh).geometry?.dispose()); picks.dispose(); gates.dispose(); mat.dispose(); pawMat.dispose(); signMat.dispose(); banner.dispose(); tex.dispose(); root.removeFromParent(); },
  };
}
