/** Four distinct cumulus banks. Density is baked once; the GPU samples the volume,
 * including its small turbulent billows, instead of repeating smooth ellipsoids. */
export const CLOUD_VOLUME_SIZE = 48;
export const CLOUD_VOLUME_VARIANTS = 4;
const fract = (x: number) => x - Math.floor(x);
const random = (n: number) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const fade = (x: number) => x * x * (3 - 2 * x);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) =>
  fade(Math.max(0, Math.min(1, (x - a) / (b - a))));

let cachedCloudDensity: Uint8Array | null = null;

/**
 * Sliced generator version of `createCloudDensity`: identical 48³×4 cumulus
 * volume, cached after the first build so environment switches and revisits
 * cost 0 ms, and yielded every few Z-slices so the main thread never freezes.
 */
export function* createCloudDensitySteps(): Generator<undefined, Uint8Array, unknown> {
  if (cachedCloudDensity) return cachedCloudDensity;
  const size = CLOUD_VOLUME_SIZE,
    variants = CLOUD_VOLUME_VARIANTS;
  const gridSize = 32,
    grid = new Float32Array(gridSize ** 3);
  for (let i = 0; i < grid.length; i++) grid[i] = random(i + 47);
  const noise = (x: number, y: number, z: number) => {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      iz = Math.floor(z);
    const fx = fade(x - ix),
      fy = fade(y - iy),
      fz = fade(z - iz);
    const x0 = ix & 31,
      x1 = (ix + 1) & 31,
      y0 = (iy & 31) * 32,
      y1 = ((iy + 1) & 31) * 32,
      z0 = (iz & 31) * 1024,
      z1 = ((iz + 1) & 31) * 1024;
    const c000 = grid[z0 + y0 + x0],
      c100 = grid[z0 + y0 + x1],
      c010 = grid[z0 + y1 + x0],
      c110 = grid[z0 + y1 + x1];
    const c001 = grid[z1 + y0 + x0],
      c101 = grid[z1 + y0 + x1],
      c011 = grid[z1 + y1 + x0],
      c111 = grid[z1 + y1 + x1];
    const xy0 = mix(mix(c000, c100, fx), mix(c010, c110, fx), fy);
    const xy1 = mix(mix(c001, c101, fx), mix(c011, c111, fx), fy);
    return mix(xy0, xy1, fz);
  };
  const invSpan = 2 / (size - 1);
  const coords = new Float32Array(size);
  for (let i = 0; i < size; i++) coords[i] = i * invSpan - 1;
  const data = new Uint8Array(size ** 3 * variants);
  const k = 0.22;
  const invK = 1 / k;
  for (let variant = 0; variant < variants; variant++) {
    // An irregular flat-bottomed bank with rising turrets, each with its own scale.
    const lobes = Array.from({ length: 13 }, (_, i) => {
      const seed = variant * 83 + i * 7;
      return {
        x: (random(seed + 1) - 0.5) * 1.15,
        z: (random(seed + 2) - 0.5) * 0.9,
        y: -0.32 + random(seed + 3) * 0.63,
        invRx: 1 / (0.27 + random(seed + 4) * 0.25),
        invRy: 1 / (0.23 + random(seed + 5) * 0.34),
        invRz: 1 / (0.28 + random(seed + 6) * 0.22),
      };
    });
    const variantOffset = variant * size;
    const variantShift = variant * 5.31;
    for (let z = 0; z < size; z++) {
      const pz = coords[z];
      const absPz = Math.abs(pz);
      const sz = pz * 3.7 + 13.6;
      const zOffset = (variantOffset + z) * size;
      for (let y = 0; y < size; y++) {
        const py = coords[y];
        const absPy = Math.abs(py);
        const sy = py * 3.7 + 7.8;
        const base = smooth(-0.84, -0.55, py);
        if (base === 0) continue;
        const maxYZ = absPy > absPz ? absPy : absPz;
        const rowOffset = (zOffset + y) * size;
        for (let x = 0; x < size; x++) {
          const px = coords[x];
          let body = -1;
          for (let li = 0; li < 13; li++) {
            const lobe = lobes[li];
            const dx = (px - lobe.x) * lobe.invRx;
            const dy = (py - lobe.y) * lobe.invRy;
            const dz = (pz - lobe.z) * lobe.invRz;
            const d2 = dx * dx + dy * dy + dz * dz;
            // Smooth union leaves body untouched when puff <= body - k (i.e. dist >= 1 + k - body).
            const limit = 1 + k - body;
            if (limit > 0 && d2 >= limit * limit) continue;
            const puff = 1 - Math.sqrt(d2);
            const h = Math.max(0, k - Math.abs(body - puff)) * invK;
            body = Math.max(body, puff) + h * h * k * 0.25;
          }
          if (body < -0.3) continue;
          const sx = px * 3.7 + variantShift;
          const broad = noise(sx, sy, sz),
            detail = noise(sx * 2.13, sy * 2.13, sz * 2.13),
            fine = noise(sx * 4.7, sy * 4.7, sz * 4.7);
          const erosion = (broad - 0.5) * 0.36 + (detail - 0.5) * 0.21 + (fine - 0.5) * 0.085;
          const absPx = Math.abs(px);
          const edge = 1 - smooth(0.86, 0.99, absPx > maxYZ ? absPx : maxYZ);
          const density = smooth(-0.075, 0.24, body + erosion) * base * edge * (0.7 + detail * 0.3);
          data[rowOffset + x] = Math.round(density * 255);
        }
      }
      if (z % 2 === 1) yield;
    }
  }
  cachedCloudDensity = data;
  return data;
}

export function createCloudDensity() {
  if (cachedCloudDensity) return cachedCloudDensity;
  const gen = createCloudDensitySteps();
  let step = gen.next();
  while (!step.done) step = gen.next();
  return step.value;
}
