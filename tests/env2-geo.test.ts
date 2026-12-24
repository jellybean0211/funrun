import { expect, test } from 'vitest';
import * as THREE from 'three';
import { Geo, catHead, fishShape, rrect } from '../src/env/props-lib';

const S = { c: '#ffffff' };
const parts: Record<string, (g: Geo) => void> = {
  box: g => { g.box(1, 2, 3, 1, 2, 3, S, 0.1, 0.4); }, thin: g => { g.box(1, 2, 3, 1, 2, 0.1, S, 0.1, 0.4, 0.3); }, cyl: g => { g.cyl(0, 0, 0, 1, 0.6, 2, S); }, cone: g => { g.cyl(0, 0, 0, 1, 0, 2, S); }, ball: g => { g.ball(0, 0, 0, 1, 2, 1, S); },
  rod: g => { g.rod(0, 0, 0, 1, 2, 3, 0.1, S); }, rod2: g => { g.rod(0, 3, 0, 1, -2, 0, 0.1, S); }, torus: g => { g.torus(0, 0, 0, 1, 0.2, S); }, tube: g => { g.tube([[0, 0, 0], [1, 0, 0], [2, 1, 0], [2, 2, 1]], 0.1, S); },
  slab: g => { g.slab(catHead(1), 0.3, S, 0.05, 0, 0, 0, 0, 0, 0, true); }, fish: g => { g.slab(fishShape(1), 0.2, S, 0.03); }, rr: g => { g.slab(rrect(2, 1, 0.2), 0.2, S); }, face: g => { g.face(0, 0, 0, 1, 1, S); },
};
for (const [name, f] of Object.entries(parts)) test(`${name}: faces point the way their normals do`, () => {
  const g = new Geo(); f(g); const b = g.build(), p = b.attributes.position, n = b.attributes.normal, ix = b.index!;
  const a = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], m = new THREE.Vector3(), q = new THREE.Vector3(); let bad = 0, area = 0;
  for (let i = 0; i < ix.count; i += 3) {
    m.set(0, 0, 0); for (let k = 0; k < 3; k++) { a[k].fromBufferAttribute(p, ix.getX(i + k)); m.add(q.fromBufferAttribute(n, ix.getX(i + k))); }
    const c = a[1].sub(a[0]).cross(a[2].sub(a[0])); if (c.length() < 1e-9) continue; area += c.length(); if (c.dot(m) < 0) bad += c.length();
  }
  expect(area).toBeGreaterThan(0); expect(bad / area).toBeLessThan(0.002);
});
test('rod ends where it should', () => {
  const g = new Geo(); g.rod(0, 3, 0, 1, -2, 2, 0.01, S); const b = g.build().boundingBox!;
  expect(b.max.x).toBeCloseTo(1, 1); expect(b.min.y).toBeCloseTo(-2, 1); expect(b.max.y).toBeCloseTo(3, 1); expect(b.max.z).toBeCloseTo(2, 1);
});
