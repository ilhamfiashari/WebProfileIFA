export function advanceGlobeRotation(rotation: number, dt: number): number {
  return rotation + dt * (2 * Math.PI / 60);
}
