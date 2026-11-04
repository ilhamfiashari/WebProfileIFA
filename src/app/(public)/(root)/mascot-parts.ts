import {
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Euler,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";

/**
 * Shared modelling helpers for the two studio mascots. Every figure is built
 * from a few primitive solids merged per moving part into one geometry with
 * per-vertex material data, so one shader (and one draw call per part) shades
 * paint, metal, fabric and skin.
 */
export type Rgb = [number, number, number];

/** Per-vertex material: albedo (linear), metalness, roughness, coat/sheen and a tag for special shading. */
export type Material = { albedo: Rgb; metal: number; rough: number; coat: number; tag?: number };

export type Part = { geo: BufferGeometry; mat: Material };

/** Material tags read by the mascot shaders. */
export const TAG = {
  plain: 0,
  eye: 1,
  core: 2,
  thruster: 3,
  visor: 4,
  label: 5,
  jacket: 6,
  badge: 7,
  skin: 8,
} as const;

export function place(
  geo: BufferGeometry,
  position: [number, number, number],
  scale: [number, number, number] = [1, 1, 1],
  rotation: [number, number, number] = [0, 0, 0],
) {
  const m = new Matrix4().compose(
    new Vector3(...position),
    new Quaternion().setFromEuler(new Euler(...rotation)),
    new Vector3(...scale),
  );
  return geo.applyMatrix4(m);
}

/** An ellipsoid with radii `r`. */
export const ellipsoid = (
  r: [number, number, number],
  at: [number, number, number],
  segments = 24,
  rotation: [number, number, number] = [0, 0, 0],
) => place(new SphereGeometry(1, segments, Math.round(segments * 0.66)), at, r, rotation);

/** A capsule of radius `r` whose straight part runs `length` along y. */
export const capsule = (
  r: number,
  length: number,
  at: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
) => place(new CapsuleGeometry(r, length, 6, 14), at, scale, rotation);

export const cylinder = (
  r: number,
  h: number,
  at: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
  segments = 24,
  top = r,
) => place(new CylinderGeometry(top, r, h, segments), at, [1, 1, 1], rotation);

export const torus = (
  r: number,
  tube: number,
  at: [number, number, number],
  rotation: [number, number, number] = [Math.PI / 2, 0, 0],
  arc = Math.PI * 2,
) => place(new TorusGeometry(r, tube, 8, 32, arc), at, [1, 1, 1], rotation);

/** Merge parts into one non-indexed geometry with `aAlbedo`, `aMat` (metal, rough, coat, tag) and uv. */
export function mergeParts(parts: Part[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const alb: number[] = [];
  const mat: number[] = [];
  for (const { geo, mat: m } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const uv = g.getAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      alb.push(...m.albedo);
      mat.push(m.metal, m.rough, m.coat, m.tag ?? TAG.plain);
    }
    g.dispose();
    if (g !== geo) geo.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  out.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  out.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  out.setAttribute("aAlbedo", new BufferAttribute(new Float32Array(alb), 3));
  out.setAttribute("aMat", new BufferAttribute(new Float32Array(mat), 4));
  out.computeBoundingSphere();
  return out;
}

/** Exponential approach usable with a variable dt. */
export const approach = (value: number, target: number, rate: number, dt: number) =>
  value + (target - value) * (1 - Math.exp(-rate * dt));

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
