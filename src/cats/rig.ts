/** The skeleton, shared by the offline mesher (tools/cat-mesh.ts) and the runtime. Model space: the cat faces +z, +x is its left, feet at y = 0. */
export interface BoneDef { name: string; parent: string | null; p: [number, number, number] }

const side = (s: 1 | -1, n: 'L' | 'R'): BoneDef[] => [
  { name: 'ear' + n, parent: 'head', p: [0.27 * s, 1.36, -0.02] },
  { name: 'tip' + n, parent: 'ear' + n, p: [0.35 * s, 1.55, -0.02] },
  { name: 'cheek' + n, parent: 'head', p: [0.27 * s, 1.0, 0.08] },
  { name: 'arm' + n, parent: 'chest', p: [0.165 * s, 0.665, 0.0] },
  { name: 'fore' + n, parent: 'arm' + n, p: [0.307 * s, 0.61, 0.02] },
  { name: 'hand' + n, parent: 'fore' + n, p: [0.42 * s, 0.558, 0.05] },
  { name: 'leg' + n, parent: 'hips', p: [0.135 * s, 0.3, 0.0] },
  { name: 'shin' + n, parent: 'leg' + n, p: [0.145 * s, 0.19, 0.03] },
  { name: 'foot' + n, parent: 'shin' + n, p: [0.15 * s, 0.075, 0.0] },
];

export const TAIL: [number, number, number][] = [
  [0, 0.29, -0.2], [0, 0.265, -0.33], [0, 0.3, -0.455], [0, 0.4, -0.545], [0, 0.53, -0.585], [0, 0.665, -0.58], [0, 0.79, -0.53],
];

export const BONES: BoneDef[] = [
  { name: 'hips', parent: null, p: [0, 0.34, -0.02] },
  { name: 'spine', parent: 'hips', p: [0, 0.48, -0.02] },
  { name: 'chest', parent: 'spine', p: [0, 0.64, -0.01] },
  { name: 'head', parent: 'chest', p: [0, 0.79, 0.0] },
  { name: 'jaw', parent: 'head', p: [0, 0.96, 0.2] },
  { name: 'belly', parent: 'spine', p: [0, 0.42, 0.1] },
  { name: 'tuft', parent: 'head', p: [0, 1.44, 0.05] },
  ...side(1, 'L'), ...side(-1, 'R'),
  ...TAIL.slice(0, 6).map((p, i): BoneDef => ({ name: 'tail' + i, parent: i ? 'tail' + (i - 1) : 'hips', p })),
];
export const BONE: Record<string, number> = Object.fromEntries(BONES.map((b, i) => [b.name, i]));

/** The arms are modelled hanging and baked this much raised, so that they never fuse with the flanks; the runtime takes it off again. */
export const ARM_OUT = 0.44;

/** Eye centres in the face plane (x, y), and half sizes. Shared by the mesher, the shaders and the hats. */
export const EYE = { x: 0.198, y: 1.052, rx: 0.112, ry: 0.142, tilt: 0.1 };
export const NOSE_Y = 0.985;
export const HEAD_C: [number, number, number] = [0, 1.1, 0];
