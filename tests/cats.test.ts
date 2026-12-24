import { describe, expect, it, beforeAll } from 'vitest';
import * as THREE from 'three';
import { CATS, HATS, createCat, preloadCats } from '../src/cats/index';
import type { CatPose } from '../src/core/types';

const pose = (p: Partial<CatPose>): CatPose => ({ mode: 'run', modeTime: 0, vx: 11, vy: 0, slope: 0, grounded: true, boost: false, star: false, shrink: false, invuln: false, ...p });
let ms = 0;
beforeAll(async () => { const t = performance.now(); await preloadCats(); ms = performance.now() - t; });

describe('cats', () => {
  it('unpacks quickly', () => { console.log('preload', ms.toFixed(0), 'ms'); expect(ms).toBeLessThan(3000); });
  it('builds every cat and every hat within budget', () => {
    for (const c of CATS) for (const q of ['low', 'high'] as const) {
      const a = createCat({ cat: c.id, hat: 'crown' }, { quality: q }); let tris = 0, calls = 0;
      a.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { calls++; tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; } }); a.update(1 / 60, pose({}));
      expect(calls).toBeLessThanOrEqual(3); expect(tris).toBeLessThan(q === 'low' ? 8500 : 27000); a.dispose();
    }
    let low = 0; for (const q of ['high', 'low'] as const) { const a = createCat({ cat: 'mochi', hat: 'none' }, { quality: q }); const s: string[] = [];
    for (const h of HATS) { a.setLook({ cat: 'mochi', hat: h.id }); a.update(1 / 60, pose({})); a.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !m.name) { const n = (m.geometry.attributes.position.count / 3) | 0; s.push(`${h.id} ${n}`); if (q === 'low') low = Math.max(low, n); } }); } console.log(q, s.join(', ')); } expect(low).toBeLessThan(3100);
  });
  it('never pops: every joint moves smoothly through any change of mode', () => {
    const a = createCat({ cat: 'biscuit', hat: 'cap' }), P = new THREE.Vector3(), last = new Map<string, THREE.Vector3>(); let worst = 0, where = '';
    const modes: Partial<CatPose>[] = [{ mode: 'idle', vx: 0 }, {}, { mode: 'jump', vy: 15, grounded: false }, { mode: 'fall', vy: -12, grounded: false }, {}, { boost: true, vx: 19 }, { mode: 'slide', vx: 13 }, { slope: 0.8 }, { mode: 'wall', vx: 0, vy: -4, grounded: false }, { mode: 'jump', vy: 17, vx: -7, grounded: false }, { mode: 'hit', vx: 4 }, {}, { shrink: true }, {}, { mode: 'finish', vx: 8 }, { mode: 'finish', vx: 0 }, { mode: 'win', vx: 0 }, { mode: 'lose', vx: 0 }, { mode: 'menu', vx: 0 }];
    modes.forEach((m, k) => { for (let i = 0; i < 70; i++) {
      a.update(1 / 60, pose({ modeTime: i / 60, ...m })); a.root.updateMatrixWorld(true);
      a.root.traverse(o => { if (!(o as THREE.Bone).isBone) return; P.setFromMatrixPosition(o.matrixWorld); expect(Number.isFinite(P.x + P.y + P.z)).toBe(true); const l = last.get(o.name); if (l) { const d = l.distanceTo(P); if (d > worst) { worst = d; where = `${o.name} in ${m.mode ?? 'run'}#${k} frame ${i}`; } l.copy(P); } else last.set(o.name, P.clone()); });
    } });
    console.log('largest joint step', worst.toFixed(3), where); expect(worst).toBeLessThan(0.55);
  });
  it('stands about 1.75 tall and slides under low ceilings, whoever it is', () => {
    const v = new THREE.Vector3(), out: string[] = [];
    for (const c of CATS) { const a = createCat({ cat: c.id, hat: 'none' }), b = a.root.getObjectByName('cat-body') as THREE.SkinnedMesh, R = b.geometry.attributes.position, z = b.geometry.attributes.aZone;
      const top = (skull: boolean) => { a.root.updateMatrixWorld(true); let hi = 0; for (let i = 0; i < R.count; i += 2) { if (skull && (R.getY(i) > 1.44 || z.getZ(i) > 0.02)) continue; b.getVertexPosition(i, v).applyMatrix4(b.matrixWorld); hi = Math.max(hi, v.y); } return hi; };
      for (let i = 0; i < 40; i++) a.update(1 / 60, pose({ mode: 'menu', vx: 0 })); const h = top(false); for (let i = 0; i < 40; i++) a.update(1 / 60, pose({ mode: 'slide', modeTime: i / 60, vx: 12 })); const s = top(true);
      out.push(`${c.id} ${h.toFixed(2)}/${s.toFixed(2)}`); expect(Math.abs(h - 1.72)).toBeLessThan(0.14); expect(s).toBeLessThan(0.79); }
    console.log('stand/slide', out.join(', '));
  });
  it('keeps low while sliding and stands on the ground', () => {
    const a = createCat({ cat: 'biscuit', hat: 'none' }), v = new THREE.Vector3(); const b = a.root.getObjectByName('cat-body') as THREE.SkinnedMesh, rest = b.geometry.attributes.position, tail = b.geometry.attributes.aZone;
    let low = ''; const span = (skull: boolean) => { a.root.updateMatrixWorld(true); let lo = 9, hi = -9; for (let i = 0; i < rest.count; i++) { if (skull && (rest.getY(i) > 1.44 || tail.getZ(i) > 0.02)) continue; b.getVertexPosition(i, v).applyMatrix4(b.matrixWorld); if (v.y < lo) { lo = v.y; low = `${rest.getX(i).toFixed(2)} ${rest.getY(i).toFixed(2)} ${rest.getZ(i).toFixed(2)}`; } hi = Math.max(hi, v.y); } return [lo, hi]; };
    for (let i = 0; i < 40; i++) a.update(1 / 60, pose({ mode: 'slide', modeTime: i / 60, vx: 12 })); const s = span(true); console.log('slide', s, low); expect(s[1]).toBeLessThan(0.78); expect(s[0]).toBeGreaterThan(-0.06);
    let lo = 9; for (let i = 0; i < 60; i++) { a.update(1 / 60, pose({ modeTime: i / 60 })); if (i > 30) lo = Math.min(lo, span(false)[0]); } console.log('run lowest', lo, low); expect(Math.abs(lo)).toBeLessThan(0.04);
  });
});
