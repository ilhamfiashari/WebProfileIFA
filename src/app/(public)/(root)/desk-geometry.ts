/**
 * The desk of the classic studio plates (1774 × 887, all four phases
 * pixel-aligned), solved as a pinhole camera so 3D objects sit on it.
 *
 * The empty black mousepad's top surface was traced on the plate (virtual
 * corners of its rounded rectangle: TL 536,724.5 · TR 1340,724.5 ·
 * BR 1455,842 · BL 430.5,842). Taking it as a standard 900 × 400 mm desk mat
 * lying on the desk plane (y = 0), a least-squares fit of focal length, pitch,
 * camera height, pad position and principal point reproduces all four corners
 * to < 0.01 px. Units are metres; the camera sits at (0, height, 0) looking
 * down -z, pitched down by `pitch`.
 */
export const DESK_CAMERA = {
  /** Focal length in plate pixels. */
  focal: 1653.704,
  /** Principal point in plate pixels (the lens is shifted slightly right). */
  cx: 920.68,
  cy: 443.5,
  /** Downward pitch in radians (5.09°). */
  pitch: 0.08892,
  height: 0.4777,
} as const;

/** The mousepad top surface on the desk plane (metres). */
export const DESK_PAD = {
  x: 0.0194,
  z: -1.6159,
  width: 0.9,
  depth: 0.4,
  thickness: 0.003,
} as const;

/**
 * The plate region covered by the desk canvas (plate pixels): the mousepad,
 * the router's antennas left of the CRT, and the desk in front of the book
 * stack where the professor figure stands (its arms reach up to y 380).
 */
export const DESK_REGION = { x: 150, y: 380, width: 1350, height: 507 } as const;

/** Desk-plane positions of other plate landmarks, from the same camera. */
export const DESK_LANDMARKS = {
  /** Brass lamp bulb (shade opening), in front of the window. */
  lampBulb: [0.62, 0.36, -1.86],
  /** CRT screen centre. */
  crtScreen: [-0.027, 0.229, -2.0],
  /** Blue shelf neon at the left. */
  shelfNeon: [-0.95, 0.32, -2.0],
} as const;

/** Plate pixel of a world point. */
export function projectToPlate(x: number, y: number, z: number): [number, number] {
  const { focal, cx, cy, pitch, height } = DESK_CAMERA;
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  const yy = y - height;
  const cyw = c * yy - s * z;
  const czw = s * yy + c * z;
  return [cx + (focal * x) / -czw, cy - (focal * cyw) / -czw];
}

/** The desk-plane point (y = `planeY`) under a plate pixel, or null above the horizon. */
export function plateToDesk(u: number, v: number, planeY = 0): [number, number] | null {
  const { focal, cx, cy, pitch, height } = DESK_CAMERA;
  const dx = (u - cx) / focal;
  const dy = -(v - cy) / focal;
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  const wy = c * dy - s;
  const wz = -s * dy - c;
  if (wy >= -1e-6) return null;
  const t = (planeY - height) / wy;
  return [t * dx, t * wz];
}

/** The world point on the ray through a plate pixel at world depth `z`. */
export function plateToWorld(u: number, v: number, z: number): [number, number, number] {
  const { focal, cx, cy, pitch, height } = DESK_CAMERA;
  const dx = (u - cx) / focal;
  const dy = -(v - cy) / focal;
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  const wy = c * dy - s;
  const wz = -s * dy - c;
  const t = z / wz;
  return [t * dx, height + t * wy, z];
}
