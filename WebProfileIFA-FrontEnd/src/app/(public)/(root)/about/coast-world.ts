import * as THREE from "three";

/**
 * The tropical coast: one fixed world in metres. Sea level is y = 0 and the
 * terrain is a periodic height field, so the camera can fly forever and every
 * island and mountain keeps its place. Nothing here moves; only the camera does.
 *
 * The landscape is an imagined strait with a mainland range, a river valley
 * and smaller volcanic islands. It is not a map of any real place.
 */
export const COAST = {
  /** Side of the repeating terrain tile (metres) and of its height map (texels). */
  tile: 96000, size: 1024,
  /** Offshore approach with the snow-covered mainland range to the left of the chase jet. */
  start: { x: 15700, z: 15300, bearing: -34 },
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
export const COAST_CONES: readonly [number, number, number, number][] = [[0.36, 0.3, 0.13, 2250], [0.67, 0.7, 0.07, 1500], [0.6, 0.14, 0.035, 620]];
// Lakes in the lowlands: [u, v, radius (tile units), water level (m)].
export const COAST_LAKES: readonly [number, number, number, number][] = [[0.372, 0.615, 0.014, 24], [0.378, 0.468, 0.018, 38], [0.335, 0.115, 0.021, 64], [0.366, 0.93, 0.013, 19], [0.29, 0.74, 0.024, 120]];
export const COAST_ISLETS: readonly [number, number, number, number][] = [
  [0.545, 0.575, 0.012, 145],
  [0.63, 0.42, 0.015, 220],
  [0.72, 0.31, 0.013, 175],
  [0.78, 0.9, 0.016, 300],
  [0.435, 0.86, 0.012, 190],
  [0.61, 0.55, 0.012, 150],
  [0.84, 0.52, 0.02, 380],
  [0.74, 0.08, 0.013, 185],
];

// North-to-south road centreline, with a designed grade on the coastal terrace.
// Both the rendered asphalt and the terrain cut follow this same alignment.
export const COAST_ROAD = [
  [7350, -8860, 139], [7800, -9110, 114], [8320, -9400, 107],
  [8910, -9380, 116], [9410, -9830, 86], [10000, -10420, 37],
  [11100, -10630, 28], [12600, -10950, 35], [14400, -10600, 29],
  [16600, -10420, 55], [19400, -10800, 84], [23200, -10600, 95],
] as const;

function curve(a: number, b: number, c: number, d: number, t: number) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

function gradeRoad(x: number, z: number, height: number, water: number) {
  if (x < -11500 || x > -8150 || z < COAST_ROAD[0][0] || z >= COAST_ROAD[COAST_ROAD.length - 1][0]) return height;
  const i = COAST_ROAD.findIndex(point => point[0] > z);
  const p = COAST_ROAD[Math.max(0, i - 2)], a = COAST_ROAD[i - 1], b = COAST_ROAD[i], q = COAST_ROAD[Math.min(COAST_ROAD.length - 1, i + 1)];
  const t = (z - a[0]) / (b[0] - a[0]);
  const centre = curve(p[1], a[1], b[1], q[1], t);
  const d = Math.abs(x - centre);
  if (d > 250 || height <= water + 1) return height;
  const grade = curve(p[2], a[2], b[2], q[2], t);
  return height + (grade - height) * smooth(250, 84, d) * smooth(7350, 7800, z) * smooth(23200, 21800, z);
}

/** Farm terraces: centre X/Z, height and downhill grade along each axis. */
export const COAST_FARMS = [
  { x: -12250, z: 9100, y: 98, gradeX: -0.012, gradeZ: -0.033 },
  { x: -9980, z: 5530, y: 898, gradeX: 0.01, gradeZ: -0.055 },
  { x: -8860, z: -28700, y: 56, gradeX: -0.058, gradeZ: 0.018 },
  { x: -13670, z: 12320, y: 103, gradeX: -0.036, gradeZ: 0.031 },
  { x: -15430, z: 10280, y: 250, gradeX: -0.095, gradeZ: -0.053 },
  { x: -15170, z: 15080, y: 215, gradeX: -0.021, gradeZ: 0.022 },
  { x: -13270, z: 17080, y: 225, gradeX: -0.055, gradeZ: -0.008 },
  { x: -12130, z: 19680, y: 157, gradeX: -0.061, gradeZ: 0.004 },
  { x: -11970, z: 22180, y: 192, gradeX: -0.042, gradeZ: 0.033 },
  { x: -16750, z: 7500, y: 452, gradeX: 0.031, gradeZ: -0.086 },
  { x: -11350, z: 5200, y: 1004, gradeX: 0.048, gradeZ: -0.052 },
  { x: -8610, z: 2060, y: 247, gradeX: -0.168, gradeZ: 0.131 },
  { x: -10970, z: -15320, y: 802, gradeX: -0.049, gradeZ: -0.172 },
  { x: -8470, z: -17560, y: 431, gradeX: -0.154, gradeZ: -0.129 },
  { x: -10250, z: -23020, y: 452, gradeX: -0.042, gradeZ: 0.212 },
  { x: -11370, z: -26060, y: 307, gradeX: -0.08, gradeZ: 0.054 },
  { x: -10430, z: -33520, y: 74, gradeX: -0.053, gradeZ: 0.015 },
  { x: -13230, z: -36920, y: 99, gradeX: -0.038, gradeZ: 0.046 },
  { x: -9730, z: 31120, y: 59, gradeX: -0.065, gradeZ: -0.024 },
  { x: -15570, z: -29520, y: 429, gradeX: 0.005, gradeZ: -0.01 },
] as const;

export const COAST_RIVER = { x: -11050, lip: 6910, basin: 7530, level: 112 } as const;

// Offset, ridge radii and relief in metres. The neighbouring crests share foothills.
const RIDGES = [
  [-11880, -7080, 8350, 9700, 4380],
  [-10800, -7850, 5900, 7500, 3860],
  [-15500, -4250, 6200, 8100, 2990],
  [-8000, -3560, 3330, 5600, 2250],
  [-13200, 2650, 5200, 7100, 1620],
  [-9300, 5050, 2950, 4800, 920],
] as const;

function mountainRelief(u: number, v: number, broad: number, medium: number) {
  let ridge = 0, foothill = 0;
  for (const [cx, cz, wx, wz, peak] of RIDGES) {
    const x = across(u - 0.5 - cx / COAST.tile) * COAST.tile;
    const z = across(v - 0.5 - cz / COAST.tile) * COAST.tile;
    const a = (x + z * 0.23) / wx, b = (z - x * 0.17) / wz;
    if (Math.abs(a) > 1.55 || Math.abs(b) > 1.55) continue;
    const r = Math.hypot(a, b);
    if (r >= 1.55) continue;
    const angle = Math.atan2(b, a);
    const spurs = Math.sin(angle * 5 + 0.2) * 0.16 + Math.sin(angle * 9 + broad * 7) * 0.085;
    const shape = 1 - r / (1 + spurs * smooth(0.04, 0.5, r));
    ridge = Math.max(ridge, peak * saturate(shape) ** 1.36);
    foothill = Math.max(foothill, peak * 0.13 * smooth(1.55, 0.21, r));
  }
  if (ridge < 130) return ridge + foothill;
  const crags = (fbm(u, v, 64, 3, 42) - 0.5) * 390;
  // Eroded spurs and branching ravines, baked into the same field the villages sit on.
  const warpedU = u + (broad - .5) * .035;
  const warpedV = v + (medium - .5) * .012;
  const channel = Math.abs(fbm(warpedU, warpedV, 42, 3, 73) * 2 - 1);
  const drainage = (smooth(.025, .49, channel) - .48) * Math.min(820, ridge * .24);
  return ridge + foothill + ((medium - 0.5) * 650 + crags + drainage) * smooth(130, 1250, ridge);
}

/** Terrain height and water level in metres at tile coordinates (0..1). The sea is level 0; a lake has its own. */
function elevation(u: number, v: number, out: { height: number; level: number }) {
  const broad = fbm(u, v, 4, 5, 1), medium = fbm(u, v, 16, 4, 2), ridged = 1 - Math.abs(fbm(u, v, 8, 4, 3) * 2 - 1);
  // Mainland: a band centred on u = 0.16 whose coast wanders into bays and headlands.
  const reach = 0.235 + (fbm(u, v, 3, 4, 7) - 0.5) * 0.15 + Math.sin(v * TAU * 3) * 0.012;
  const inland = reach - Math.abs(across(u - 0.16));
  let height: number;
  if (inland > 0) {
    // Coastal plains alternate with hill country; farms and villages take the flat ground.
    const rise = smooth(0, 0.06, inland), plain = smooth(0.46, 0.58, fbm(u, v, 5, 3, 13)) * (1 - smooth(0.09, 0.16, inland));
    height = 2 + rise * (110 + 620 * broad * ridged) * (1 - plain * 0.9) + smooth(0.07, 0.2, inland) * 1100 * ridged * (0.5 + broad);
    height += ((medium - 0.5) * 140 * rise + (fbm(u, v, 64, 3, 9) - 0.5) * 46 * rise) * (1 - plain * 0.85);
  } else {
    // A shallow shelf at the coast, then the strait drops away.
    const offshore = -inland;
    height = -(1.5 + 55 * saturate(offshore / 0.012) + 420 * saturate((offshore - 0.012) / 0.1) ** 0.8);
  }
  for (const [cu, cv, radius, peak] of COAST_CONES) {
    const du = across(u - cu), dv = across(v - cv), distance = Math.hypot(du, dv);
    if (distance > radius * 1.6) continue;
    // Concave flanks, gullies that deepen downslope, and a small crater.
    const gullies = 1 + 0.085 * Math.sin(Math.atan2(dv, du) * 19 + broad * 9) * smooth(0.04, 0.5, distance / radius);
    const cone = peak * Math.exp(-distance / (radius * 0.3)) * gullies * smooth(1.6, 1, distance / radius);
    height += cone - peak * 0.06 * Math.exp(-((distance / (radius * 0.022)) ** 2));
    height += (medium - 0.5) * 220 * smooth(0, 800, cone) * (1 - smooth(1500, 2600, cone));
  }
  for (const [cu, cv, radius, peak] of COAST_ISLETS) {
    const distance = Math.hypot(across(u - cu), across(v - cv));
    if (distance < radius * 3.2) {
      // Rise cleanly above the deep strait seabed with a gentle coral-sand apron.
      const shape = Math.exp(-((distance / radius) ** 2)) * (0.78 + 0.44 * medium);
      height = Math.max(height, -380 + (peak + 380) * shape);
    }
  }
  height += mountainRelief(u, v, broad, medium);

  const riverZ = across(v - 0.5 - COAST_RIVER.lip / COAST.tile) * COAST.tile;
  const riverX = across(u - 0.5 - COAST_RIVER.x / COAST.tile) * COAST.tile;
  if (Math.abs(riverZ) < 3150 && Math.abs(riverX) < 1600) {
    const bank = smooth(1600, 180, Math.abs(riverX)) * smooth(-3150, -1100, riverZ) * smooth(1600, 700, riverZ);
    // A resistant shelf above a low, eroded valley. Curve the face into the banks.
    const lip = -riverX * riverX * 0.000105;
    const shelf = smooth(128, -208, riverZ - lip);
    const upper = 860 + Math.max(0, -riverZ - 280) * 0.12 + (medium - 0.5) * 120;
    const lower = 132 + Math.abs(riverX) * 0.14 + Math.max(0, riverZ - 680) * 0.12;
    height += (lower + (upper - lower) * shelf - height) * bank;
  }

  out.level = 0;
  for (const [cu, cv, radius, level] of COAST_LAKES) {
    // An uneven shoreline, a shallow bowl, and gentle ground around it that always stands above the water.
    const reach = Math.hypot(across(u - cu), across(v - cv));
    if (reach > radius * 3.4) continue;
    const edge = radius * (0.8 + 0.45 * fbm(u, v, 24, 3, 77));
    const distance = reach / edge;
    if (distance >= 2.6 || height < 1) continue;
    const bowl = level - 3 - 22 * (1 - distance * distance), shoreGround = level + 1.5 + (distance - 1) * 26;
    height = distance < 1 ? bowl : height + (Math.max(shoreGround, Math.min(height, shoreGround + 60)) - height) * (1 - smooth(1, 2.6, distance));
    if (distance < 1.35) out.level = level;
  }
  const basinZ = riverZ - (COAST_RIVER.basin - COAST_RIVER.lip);
  const basinX = riverX - 24;
  if (Math.abs(basinZ) < 420 && Math.abs(basinX) < 320) {
    const pool = Math.hypot(basinX / 246, basinZ / 355);
    const bed = COAST_RIVER.level - 18 + pool * pool * 18;
    height += (bed - height) * smooth(1.3, 0.88, pool);
    if (pool < 1.3) out.level = COAST_RIVER.level;
  }
  const x = (u - 0.5) * COAST.tile, z = (v - 0.5) * COAST.tile;
  for (const farm of COAST_FARMS) {
    const dx = x - farm.x, dz = z - farm.z;
    if (Math.abs(dx) > 430 || Math.abs(dz) > 430 || height <= out.level + 2) continue;
    const edge = smooth(430, 245, Math.abs(dx)) * smooth(430, 260, Math.abs(dz));
    const grade = farm.y + dx * farm.gradeX + dz * farm.gradeZ;
    height += (grade - height) * edge;
  }
  out.height = gradeRoad(x, z, height, out.level);
}

export type CoastWorld = {
  heightTexture: THREE.DataTexture;
  /** Terrain height (m) under a world position, for ground clearance and ship routes. */
  heightAt(x: number, z: number): number;
  /** Water level (m) there: 0 for the sea, higher over a lake. */
  levelAt(x: number, z: number): number;
  dispose(): void;
};

let cachedCoastTerrain: { heights: Float32Array; levels: Float32Array; packed: Uint16Array } | null = null;
const cachedClipmaps = new Map<string, { positions: Float32Array; cellSizes: Float32Array; indices: Uint32Array }>();

/** Build the height map in slices; each `yield` lets the page breathe. Cached after first build. */
export function* createCoastWorld(): Generator<unknown, CoastWorld, unknown> {
  const size = COAST.size;
  let heights: Float32Array;
  let levels: Float32Array;
  let packed: Uint16Array;
  if (cachedCoastTerrain) {
    ({ heights, levels, packed } = cachedCoastTerrain);
  } else {
    heights = new Float32Array(size * size);
    levels = new Float32Array(size * size);
    const point = { height: 0, level: 0 };
    for (let row = 0; row < size; row++) {
      const v = (row + 0.5) / size;
      const rowBase = row * size;
      for (let column = 0; column < size; column++) {
        elevation((column + 0.5) / size, v, point);
        heights[rowBase + column] = point.height;
        levels[rowBase + column] = point.level;
      }
      if (row % 4 === 3) yield;
    }
    // Red: terrain height. Green: the level of the water standing there.
    packed = new Uint16Array(size * size * 2);
    for (let i = 0; i < heights.length; i++) {
      packed[i * 2] = THREE.DataUtils.toHalfFloat(heights[i]);
      packed[i * 2 + 1] = THREE.DataUtils.toHalfFloat(levels[i]);
      if ((i & 65535) === 65535) yield;
    }
    cachedCoastTerrain = { heights, levels, packed };
  }
  const heightTexture = new THREE.DataTexture(packed, size, size, THREE.RGFormat, THREE.HalfFloatType);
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
    levelAt: (x, z) => sample(levels, size, COAST.tile, x, z),
    dispose() { heightTexture.dispose(); },
  };
}

/**
 * A camera-centred grid of nested rings: fine cells nearby, doubling outward to
 * the horizon. Each vertex carries its ring's cell size so the shader can snap
 * it to world-aligned positions and the surface does not swim as the camera moves.
 */
export function createClipmap(cell: number, levels: number, span = 96) {
  const key = `${cell}:${levels}:${span}`;
  let buffers = cachedClipmaps.get(key);
  if (!buffers) {
    const vertsPerLevel = (span + 1) * (span + 1);
    const totalVerts = levels * vertsPerLevel;
    const positions = new Float32Array(totalVerts * 3);
    const cellSizes = new Float32Array(totalVerts);
    const half = span / 2;
    let quadCount = 0;
    for (let level = 0; level < levels; level++) {
      const hole = level ? span / 4 - 1 : -1;
      for (let row = 0; row < span; row++) for (let column = 0; column < span; column++) {
        if (Math.abs(column + 0.5 - half) < hole && Math.abs(row + 0.5 - half) < hole) continue;
        quadCount++;
      }
    }
    const indices = new Uint32Array(quadCount * 6);
    let vCursor = 0;
    let iCursor = 0;
    for (let level = 0; level < levels; level++) {
      const size = cell * 2 ** level, hole = level ? span / 4 - 1 : -1, start = vCursor;
      for (let row = 0; row <= span; row++) {
        const z = (row - half) * size;
        for (let column = 0; column <= span; column++) {
          const p = vCursor * 3;
          positions[p] = (column - half) * size;
          positions[p + 1] = 0;
          positions[p + 2] = z;
          cellSizes[vCursor] = size;
          vCursor++;
        }
      }
      for (let row = 0; row < span; row++) for (let column = 0; column < span; column++) {
        // The centre of every outer ring is left open (with one cell of overlap) for the finer ring inside.
        if (Math.abs(column + 0.5 - half) < hole && Math.abs(row + 0.5 - half) < hole) continue;
        const a = start + row * (span + 1) + column, b = a + 1, c = a + span + 1, d = c + 1;
        indices[iCursor++] = a;
        indices[iCursor++] = c;
        indices[iCursor++] = b;
        indices[iCursor++] = b;
        indices[iCursor++] = c;
        indices[iCursor++] = d;
      }
    }
    buffers = { positions, cellSizes, indices };
    cachedClipmaps.set(key, buffers);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(buffers.positions, 3));
  geometry.setAttribute("aCell", new THREE.BufferAttribute(buffers.cellSizes, 1));
  geometry.setIndex(new THREE.BufferAttribute(buffers.indices, 1));
  return geometry;
}
