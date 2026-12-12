/** Three's forward camera looks toward -Z; forward travel brings scenery toward +Z. */
export const CITY_CLOUD_RANGE = { x: 15000, near: 2500, far: 34000 } as const;
export const FLIGHT_MOON = { x: -0.11, y: 0.14, z: -1, radius: 0.022 } as const;

export function cityCloudDepth(seed: number, travel: number) {
  const span = CITY_CLOUD_RANGE.far + CITY_CLOUD_RANGE.near;
  return ((seed + travel) % span + span) % span - CITY_CLOUD_RANGE.far;
}

/** Cancel only the bank-dependent overscan; retain the common base camera framing. */
export function celestialOverscanScale(cover: number) {
  return 1.22 / Math.max(1.22, cover);
}
