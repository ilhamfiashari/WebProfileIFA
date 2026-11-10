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

export function createCloudDensity() {
  const size = CLOUD_VOLUME_SIZE,
    variants = CLOUD_VOLUME_VARIANTS;
  const gridSize = 32,
    grid = new Float32Array(gridSize ** 3);
  for (let i = 0; i < grid.length; i++) grid[i] = random(i + 47);
  const value = (x: number, y: number, z: number) =>
    grid[((z & 31) * 32 + (y & 31)) * 32 + (x & 31)];
  const noise = (x: number, y: number, z: number) => {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      iz = Math.floor(z);
    const fx = fade(x - ix),
      fy = fade(y - iy),
      fz = fade(z - iz);
    return mix(
      mix(
        mix(value(ix, iy, iz), value(ix + 1, iy, iz), fx),
        mix(value(ix, iy + 1, iz), value(ix + 1, iy + 1, iz), fx),
        fy,
      ),
      mix(
        mix(value(ix, iy, iz + 1), value(ix + 1, iy, iz + 1), fx),
        mix(value(ix, iy + 1, iz + 1), value(ix + 1, iy + 1, iz + 1), fx),
        fy,
      ),
      fz,
    );
  };
  const data = new Uint8Array(size ** 3 * variants);
  for (let variant = 0; variant < variants; variant++) {
    // An irregular flat-bottomed bank with rising turrets, each with its own scale.
    const lobes = Array.from({ length: 13 }, (_, i) => {
      const seed = variant * 83 + i * 7;
      return {
        x: (random(seed + 1) - 0.5) * 1.15,
        z: (random(seed + 2) - 0.5) * 0.9,
        y: -0.32 + random(seed + 3) * 0.63,
        rx: 0.27 + random(seed + 4) * 0.25,
        ry: 0.23 + random(seed + 5) * 0.34,
        rz: 0.28 + random(seed + 6) * 0.22,
      };
    });
    for (let z = 0; z < size; z++)
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const px = (x / (size - 1)) * 2 - 1,
            py = (y / (size - 1)) * 2 - 1,
            pz = (z / (size - 1)) * 2 - 1;
          let body = -1;
          for (const lobe of lobes) {
            const distance = Math.sqrt(
              ((px - lobe.x) / lobe.rx) ** 2 +
                ((py - lobe.y) / lobe.ry) ** 2 +
                ((pz - lobe.z) / lobe.rz) ** 2,
            );
            // Smooth union leaves no creases between neighbouring billows.
            const puff = 1 - distance,
              k = 0.22;
            const h = Math.max(0, k - Math.abs(body - puff)) / k;
            body = Math.max(body, puff) + h * h * k * 0.25;
          }
          if (body < -0.3) continue;
          const sx = px * 3.7 + variant * 5.31,
            sy = py * 3.7 + 7.8,
            sz = pz * 3.7 + 13.6;
          const broad = noise(sx, sy, sz),
            detail = noise(sx * 2.13, sy * 2.13, sz * 2.13),
            fine = noise(sx * 4.7, sy * 4.7, sz * 4.7);
          const erosion = (broad - 0.5) * 0.36 + (detail - 0.5) * 0.21 + (fine - 0.5) * 0.085;
          const edge = 1 - smooth(0.86, 0.99, Math.max(Math.abs(px), Math.abs(py), Math.abs(pz)));
          const base = smooth(-0.84, -0.55, py);
          const density = smooth(-0.075, 0.24, body + erosion) * base * edge * (0.7 + detail * 0.3);
          data[((variant * size + z) * size + y) * size + x] = Math.round(density * 255);
        }
  }
  return data;
}
