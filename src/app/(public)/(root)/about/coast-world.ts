import * as THREE from "three";

/**
 * The tropical coast: one fixed world in metres. Sea level is y = 0 and the
 * terrain is a periodic height field, so the camera can fly forever and every
 * island and mountain keeps its place. Nothing here moves; only the camera does.
 *
 * The landscape is an artistic strait with a mainland coast, a large
 * stratovolcano and smaller islands. It is not a map of any real place.
 */
export const COAST = {
  /** Side of the repeating terrain tile (metres) and of its height map (texels). */
  tile: 96000, size: 1024,
  /** Where the flight starts on the tile: over the strait, the volcano ahead on the left. */
  start: { x: 1500, z: 15000 },
} as const;

const TAU = Math.PI * 2;
const hash = (x: number, y: number, seed: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 974711);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Value noise on a lattice that repeats after `cells`, so the tile has no seam. */
function noise(x: number, y: number, cells: number, seed: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % cells) + cells) % cells, x1 = (x0 + 1) % cells, y0 = ((iy % cells) + cells) % cells, y1 = (y0 + 1) % cells;
  const top = hash(x0, y0, seed) * (1 - sx) + hash(x1, y0, seed) * sx, bottom = hash(x0, y1, seed) * (1 - sx) + hash(x1, y1, seed) * sx;
  return top * (1 - sy) + bottom * sy;
}
function fbm(u: number, v: number, cells: number, octaves: number, seed: number) {
  let value = 0, weight = 0.5, total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    value += noise(u * cells, v * cells, cells, seed + octave * 31) * weight;
    total += weight; weight *= 0.5; cells *= 2;
  }
  return value / total;
}
const saturate = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (low: number, high: number, value: number) => { const t = saturate((value - low) / (high - low)); return t * t * (3 - 2 * t); };
/** Shortest distance between two tile coordinates, across the seam if that is nearer. */
const across = (delta: number) => delta - Math.round(delta);

// Volcanoes and islets: [u, v, radius (tile units), height (m)].
const CONES: [number, number, number, number][] = [[0.36, 0.3, 0.13, 2900], [0.67, 0.7, 0.07, 1500], [0.6, 0.14, 0.035, 620]];
const ISLETS: [number, number, number, number][] = [[0.63, 0.42, 0.013, 210], [0.72, 0.31, 0.011, 160], [0.78, 0.9, 0.016, 300], [0.435, 0.86, 0.012, 190], [0.61, 0.55, 0.009, 120], [0.84, 0.52, 0.02, 380], [0.74, 0.08, 0.012, 170]];

/** Terrain height in metres at tile coordinates (0..1); negative is sea floor. */
function elevation(u: number, v: number) {
  const broad = fbm(u, v, 4, 5, 1), medium = fbm(u, v, 16, 4, 2), ridged = 1 - Math.abs(fbm(u, v, 8, 4, 3) * 2 - 1);
  // Mainland: a band centred on u = 0.16 whose coast wanders into bays and headlands.
  const reach = 0.235 + (fbm(u, v, 3, 4, 7) - 0.5) * 0.15 + Math.sin(v * TAU * 3) * 0.012;
  const inland = reach - Math.abs(across(u - 0.16));
  let height: number;
  if (inland > 0) {
    const rise = smooth(0, 0.06, inland);
    height = 2 + rise * (110 + 620 * broad * ridged) + smooth(0.07, 0.2, inland) * 1100 * ridged * (0.5 + broad);
    height += (medium - 0.5) * 140 * rise + (fbm(u, v, 64, 3, 9) - 0.5) * 46 * rise;
  } else {
    // A shallow shelf at the coast, then the strait drops away.
    const offshore = -inland;
    height = -(1.5 + 55 * saturate(offshore / 0.012) + 420 * saturate((offshore - 0.012) / 0.1) ** 0.8);
  }
  for (const [cu, cv, radius, peak] of CONES) {
    const du = across(u - cu), dv = across(v - cv), distance = Math.hypot(du, dv);
    if (distance > radius * 1.6) continue;
    // Concave flanks, gullies that deepen downslope, and a small crater.
    const gullies = 1 + 0.085 * Math.sin(Math.atan2(dv, du) * 19 + broad * 9) * smooth(0.04, 0.5, distance / radius);
    const cone = peak * Math.exp(-distance / (radius * 0.3)) * gullies * smooth(1.6, 1, distance / radius);
    height += cone - peak * 0.06 * Math.exp(-((distance / (radius * 0.022)) ** 2));
    height += (medium - 0.5) * 220 * smooth(0, 800, cone) * (1 - smooth(1500, 2600, cone));
  }
  for (const [cu, cv, radius, peak] of ISLETS) {
    const distance = Math.hypot(across(u - cu), across(v - cv));
    if (distance < radius * 3) height += peak * 1.5 * Math.exp(-((distance / radius) ** 2)) * (0.6 + 0.8 * medium);
  }
  return height;
}

export type CoastWorld = {
  heightTexture: THREE.DataTexture;
  /** Terrain height (m) under a world position, for ground clearance and ship routes. */
  heightAt(x: number, z: number): number;
  dispose(): void;
};

/** Build the height map in slices; each `yield` lets the page breathe. */
export function* createCoastWorld(): Generator<unknown, CoastWorld, unknown> {
  const size = COAST.size, heights = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) heights[row * size + column] = elevation((column + 0.5) / size, (row + 0.5) / size);
    if (row % 12 === 11) yield;
  }
  const packed = new Uint16Array(size * size);
  for (let i = 0; i < packed.length; i++) packed[i] = THREE.DataUtils.toHalfFloat(heights[i]);
  yield;
  const heightTexture = new THREE.DataTexture(packed, size, size, THREE.RedFormat, THREE.HalfFloatType);
  heightTexture.wrapS = heightTexture.wrapT = THREE.RepeatWrapping;
  heightTexture.minFilter = heightTexture.magFilter = THREE.LinearFilter;
  heightTexture.needsUpdate = true;
  const sample = (data: ArrayLike<number>, cellsWide: number, tile: number, x: number, z: number) => {
    const u = (x / tile + 0.5) * cellsWide - 0.5, v = (z / tile + 0.5) * cellsWide - 0.5;
    const ix = Math.floor(u), iy = Math.floor(v), fx = u - ix, fy = v - iy;
    const wrap = (value: number) => ((value % cellsWide) + cellsWide) % cellsWide;
    const x0 = wrap(ix), x1 = wrap(ix + 1), y0 = wrap(iy), y1 = wrap(iy + 1);
    return (data[y0 * cellsWide + x0] * (1 - fx) + data[y0 * cellsWide + x1] * fx) * (1 - fy) + (data[y1 * cellsWide + x0] * (1 - fx) + data[y1 * cellsWide + x1] * fx) * fy;
  };
  return {
    heightTexture,
    heightAt: (x, z) => sample(heights, size, COAST.tile, x, z),
    dispose() { heightTexture.dispose(); },
  };
}

/**
 * A camera-centred grid of nested rings: fine cells nearby, doubling outward to
 * the horizon. Each vertex carries its ring's cell size so the shader can snap
 * it to world-aligned positions and the surface does not swim as the camera moves.
 */
export function createClipmap(cell: number, levels: number, span = 96) {
  const positions: number[] = [], cellSizes: number[] = [], indices: number[] = [];
  for (let level = 0; level < levels; level++) {
    const size = cell * 2 ** level, half = span / 2, hole = level ? span / 4 - 1 : -1, start = positions.length / 3;
    for (let row = 0; row <= span; row++) for (let column = 0; column <= span; column++) {
      positions.push((column - half) * size, 0, (row - half) * size); cellSizes.push(size);
    }
    for (let row = 0; row < span; row++) for (let column = 0; column < span; column++) {
      // The centre of every outer ring is left open (with one cell of overlap) for the finer ring inside.
      if (Math.abs(column + 0.5 - half) < hole && Math.abs(row + 0.5 - half) < hole) continue;
      const a = start + row * (span + 1) + column, b = a + 1, c = a + span + 1, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aCell", new THREE.Float32BufferAttribute(cellSizes, 1));
  geometry.setIndex(indices);
  return geometry;
}
