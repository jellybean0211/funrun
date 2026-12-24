/**
 * Shared look. Every mesh in the game uses toy() (or a material patched with toyPatch) so that cats, track and scenery sit in one world:
 * a soft PBR surface, vertex colours × albedo, a sky-tinted rim light, and vertex-colour alpha free for baked AO.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Global uniforms: the environment sets the rim colour per theme. */
export const rim = { color: { value: new THREE.Color('#ffffff') }, power: { value: 2.6 }, strength: { value: 0.35 } };

export interface ToyOpts {
  color?: THREE.ColorRepresentation; roughness?: number; metalness?: number; emissive?: THREE.ColorRepresentation; emissiveIntensity?: number;
  map?: THREE.Texture; normalMap?: THREE.Texture; roughnessMap?: THREE.Texture; vertexColors?: boolean; rim?: number; transparent?: boolean; opacity?: number; side?: THREE.Side; flatShading?: boolean;
}
export function toy(o: ToyOpts = {}): THREE.MeshStandardMaterial {
  const { rim: r = 1, ...p } = o;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0, ...p });
  toyPatch(m, r);
  return m;
}
export function toyPatch(m: THREE.Material, rimScale = 1): void {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r);
    s.uniforms.uRimC = rim.color; s.uniforms.uRimP = rim.power; s.uniforms.uRimS = rim.strength; s.uniforms.uRimK = { value: rimScale };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimC; uniform float uRimP, uRimS, uRimK;')
      .replace('#include <opaque_fragment>', `{
        float f = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), uRimP);
        float up = 0.55 + 0.45 * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz.y * normal.y;
        outgoingLight += uRimC * (f * up * uRimS * uRimK) * (0.35 + 0.65 * diffuseColor.rgb);
      }
      #include <opaque_fragment>`);
  };
  const key = m.customProgramCacheKey?.bind(m);
  m.customProgramCacheKey = () => (key ? key() : '') + '|toy' + rimScale;
}

/** Bakes a colour into the vertex colours; an optional second colour gives a vertical gradient (bottom → top). */
export function paint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, top?: THREE.ColorRepresentation): THREE.BufferGeometry {
  const p = g.attributes.position, n = p.count, a = new Float32Array(n * 3), c = new THREE.Color(color), d = top !== undefined ? new THREE.Color(top) : null, t = new THREE.Color();
  g.computeBoundingBox(); const { min, max } = g.boundingBox!, h = Math.max(1e-6, max.y - min.y);
  for (let i = 0; i < n; i++) { t.copy(c); if (d) t.lerp(d, (p.getY(i) - min.y) / h); t.toArray(a, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export function at(g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1): THREE.BufferGeometry {
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), sc));
}
/** Merges painted parts into one draw call. Keeps position, normal, color (and uv when `uv`). */
export function merge(parts: THREE.BufferGeometry[], uv = false): THREE.BufferGeometry {
  const keep = new Set(['position', 'normal', 'color', ...(uv ? ['uv'] : [])]);
  const gs = parts.map(g => {
    const q = g.index ? g.toNonIndexed() : g;
    if (!q.attributes.color) paint(q, '#ffffff');
    for (const k of Object.keys(q.attributes)) if (!keep.has(k)) q.deleteAttribute(k);
    q.morphAttributes = {}; return q;
  });
  return mergeGeometries(gs, false)!;
}
export const rbox = (w: number, h: number, d: number, r = 0.08, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2));

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function disposeTree(o: THREE.Object3D): void {
  o.traverse(n => { const m = n as THREE.Mesh; m.geometry?.dispose(); const mm = m.material; if (mm) (Array.isArray(mm) ? mm : [mm]).forEach(x => { for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose(); x.dispose(); }); });
}
