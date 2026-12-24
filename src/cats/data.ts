/** Unpacks the baked cat meshes (see tools/cat-mesh.ts) into BufferGeometries. */
import * as THREE from 'three';
import type { CatId } from '../core/types';
import { MESH } from './mesh-data';

export interface CatGeometry { body: THREE.BufferGeometry; face: THREE.BufferGeometry }
const LO = [-0.8, -0.1, -0.95], SPAN = 2.1;
const store = new Map<CatId, [CatGeometry, CatGeometry]>();

async function inflate(b64: string): Promise<Uint8Array> {
  const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}

class Reader {
  o = 0;
  constructor(private b: Uint8Array) {}
  u16() { const v = this.b[this.o] | (this.b[this.o + 1] << 8); this.o += 2; return v; }
  u32() { return this.u16() + this.u16() * 65536; }
  d8(n: number, stride: number): Uint8Array { const a = new Uint8Array(n * stride); for (let k = 0; k < stride; k++) { let p = 0; for (let i = 0; i < n; i++) { p = (p + this.b[this.o++]) & 255; a[i * stride + k] = p; } } return a; }
  pos(n: number): Float32Array {
    const a = new Float32Array(n * 3), lo = this.o, hi = this.o + n * 3; let q = 0; this.o += n * 6;
    for (let k = 0; k < 3; k++) { let p = 0; for (let i = 0; i < n; i++, q++) { const z = this.b[lo + q] | (this.b[hi + q] << 8); p = (p + ((z >>> 1) ^ -(z & 1))) & 65535; a[i * 3 + k] = LO[k] + p / 65535 * SPAN; } }
    return a;
  }
  idx(n: number): Uint16Array { const a = new Uint16Array(n), lo = this.o, hi = this.o + n; let top = 0; this.o += n * 2; for (let i = 0; i < n; i++) { const v = top - (this.b[lo + i] | (this.b[hi + i] << 8)); if (v === top) top++; a[i] = v; } return a; }
}
const pad4 = (a: Uint8Array, n: number) => { const r = new Int8Array(n * 4); for (let i = 0; i < n; i++) { r[i * 4] = a[i * 3]; r[i * 4 + 1] = a[i * 3 + 1]; r[i * 4 + 2] = a[i * 3 + 2]; } return r; };

function decode(b: Uint8Array): [CatGeometry, CatGeometry] {
  const r = new Reader(b); r.o = 1;
  const one = (): CatGeometry => {
    const n = r.u16(), ni = r.u32(), fn = r.u16(), fi = r.u32(), body = new THREE.BufferGeometry(), face = new THREE.BufferGeometry();
    const pos = r.pos(n);
    body.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    body.setAttribute('normal', new THREE.BufferAttribute(pad4(r.d8(n, 3), n), 4, true));
    body.setAttribute('skinIndex', new THREE.BufferAttribute(r.d8(n, 4), 4));
    body.setAttribute('skinWeight', new THREE.BufferAttribute(r.d8(n, 4), 4, true));
    body.setAttribute('aZone', new THREE.BufferAttribute(r.d8(n, 4), 4, true));      // inner ear, limb 0..1, tail 0..1, ambient occlusion
    body.setAttribute('aPaw', new THREE.BufferAttribute(new Int8Array(r.d8(n, 4).buffer), 4, true)); // pad frame u, v, pad facing
    body.setIndex(new THREE.BufferAttribute(r.idx(ni), 1));
    face.setAttribute('position', new THREE.BufferAttribute(r.pos(fn), 3));
    face.setAttribute('normal', new THREE.BufferAttribute(pad4(r.d8(fn, 3), fn), 4, true));
    const a = new Int8Array(r.d8(fn, 4).buffer), f = new Float32Array(fn * 3); // u, v, part (0 left eye, 1 right eye, 2 nose, 3 and 4 whiskers)
    for (let i = 0; i < fn; i++) { f[i * 3] = a[i * 4] / 127; f[i * 3 + 1] = a[i * 4 + 1] / 127; f[i * 3 + 2] = a[i * 4 + 2]; }
    face.setAttribute('aFace', new THREE.BufferAttribute(f, 3));
    face.setIndex(new THREE.BufferAttribute(r.idx(fi), 1));
    const sphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 2.2); body.boundingSphere = sphere; face.boundingSphere = sphere.clone();
    return { body, face };
  };
  return [one(), one()];
}

let pending: Promise<void> | null = null;
export function preloadCats(): Promise<void> {
  return pending ??= (async () => { for (const id of Object.keys(MESH) as CatId[]) store.set(id, decode(await inflate(MESH[id]))); })();
}
/** lod 0 = hero (13 k triangles), 1 = light (4.6 k). The result is shared: do not dispose it. */
export function catGeometry(id: CatId, lod: 0 | 1): CatGeometry {
  const g = store.get(id) ?? store.values().next().value; if (!g) throw new Error('await preloadCats() before createCat()');
  return g[lod];
}
