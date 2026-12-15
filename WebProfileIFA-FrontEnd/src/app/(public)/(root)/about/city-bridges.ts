import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Road surface and approach dimensions are also used for the traffic paths.
export const STREET = 6,
  DECK = 66.2,
  DECK_HALF = 315,
  RAMP = 420;

// aGround material IDs used by CityGround.
const ROAD = 3,
  STONE = 4,
  VERMILION = 5,
  PEARL = 6,
  STEEL = 7;
const AMBER = 8,
  ICE = 9,
  BEACON = 10;
type Point = [number, number, number];

export function bridgeGeometry(style: "suspension" | "stayed") {
  const suspension = style === "suspension";
  const paint = suspension ? VERMILION : PEARL;
  const light = suspension ? AMBER : ICE;
  const pier = 185;
  const parts: THREE.BufferGeometry[] = [];
  const cube = new THREE.BoxGeometry();
  cube.deleteAttribute("uv");
  const up = new THREE.Vector3(0, 1, 0);
  const rotation = new THREE.Quaternion();
  const direction = new THREE.Vector3();

  // Bake each member once. The entire crossing is instanced in one draw per style.
  function box(
    kind: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    orientation?: THREE.Quaternion,
  ) {
    const part = cube.clone().scale(w, h, d);
    if (orientation) part.applyQuaternion(orientation);
    part.translate(x, y, z);
    const surface = new Float32Array(part.getAttribute("position").count).fill(kind);
    part.setAttribute("aGround", new THREE.BufferAttribute(surface, 1));
    parts.push(part);
  }

  function beam(kind: number, [x, y, z]: Point, [u, v, w]: Point, width: number, depth = width) {
    direction.set(u - x, v - y, w - z);
    const length = direction.length();
    rotation.setFromUnitVectors(up, direction.normalize());
    box(kind, (x + u) / 2, (y + v) / 2, (z + w) / 2, width, length, depth, rotation);
  }

  box(ROAD, 0, DECK - 0.1, 0, DECK_HALF * 2, 0.2, 24);
  box(STEEL, 0, 65, 0, DECK_HALF * 2, 2, 24);
  for (const side of [-1, 1]) {
    const z = side * 11.7;
    box(STONE, 0, 66.9, z, DECK_HALF * 2, 1.4, 0.6);
    box(light, 0, 64.9, z + side * 0.4, DECK_HALF * 2, 0.65, 0.35);
    box(paint, 0, 57.5, z, DECK_HALF * 2, 1.1, 1.2);
    // Warren truss under each outer girder, and cantilevered roadway lamps.
    for (let x = -DECK_HALF; x < DECK_HALF; x += 30) {
      beam(paint, [x, 64, z], [x + 15, 57.5, z], 0.85);
      beam(paint, [x + 15, 57.5, z], [x + 30, 64, z], 0.85);
      if (Math.abs(x + 15) === 180) continue;
      box(STEEL, x + 15, 71, z, 0.42, 8, 0.42);
      beam(STEEL, [x + 15, 75, z], [x + 15, 76, side * 9], 0.45);
      box(AMBER, x + 15, 76, side * 9, 1.1, 0.7, 2.2);
    }
  }

  for (const sign of [-1, 1]) {
    const x = sign * pier;
    const end = sign * DECK_HALF;
    const foot = end + sign * RAMP;
    beam(ROAD, [end, DECK - 0.1, 0], [foot, STREET - 0.1, 0], 0.2, 24);
    beam(STONE, [end, DECK - 2, 0], [foot, STREET - 2, 0], 3.6, 20);
    for (let i = 1; i < 4; i++) {
      const h = (DECK - STREET) * (1 - i / 4) - 3.5;
      box(STONE, end + (sign * i * RAMP) / 4, STREET + h / 2, 0, 4, h, 12);
    }
    // Keep the rail corridor at +/-300 and the shipping lanes clear.
    box(STONE, x, 3, 0, 15, 8, 48);
    for (const base of [x, sign * 277]) {
      box(STONE, base, 55, 0, 9, 5, 28);
      for (const s of [-1, 1]) beam(STONE, [base, 0, s * 6], [base, 55, s * 10], 6, 7);
    }
    for (const s of [-1, 1]) {
      beam(STONE, [end, 66.8, s * 11.7], [foot, STREET + 0.6, s * 11.7], 1.4, 0.6);
      const z = s * 12.25;
      if (suspension) {
        // Stepped portal towers, a parabolic main span and splayed backstays.
        beam(paint, [x, 6, s * 18], [x, 210, z], 7, 7);
        box(paint, x, 211, z, 9, 6, 9);
        box(BEACON, x, 215, z, 2.8, 2, 2.8);
        box(STONE, sign * 309, 67, z, 12, 12, 5);
        for (const back of [false, true]) {
          let previous: Point = [x, 205, z];
          const count = back ? 9 : 14;
          for (let i = 1; i <= count; i++) {
            const t = i / count;
            const u = back ? sign * (pier + 124 * t) : x * (1 - t);
            const y = back ? 205 - 164 * t + 30 * t * t : 81 + 124 * (1 - t) * (1 - t);
            const next: Point = [u, y, z];
            beam(paint, previous, next, 2.2);
            if (i < count || (!back && sign === 1)) {
              beam(paint, [u, 65, z], next, 0.68);
              box(AMBER, u, y + 1, z, 1.6, 1.6, 1.6);
            }
            previous = next;
          }
        }
      } else {
        // A hollow diamond pylon. The two fans terminate outside the parapets.
        beam(paint, [x, 6, s * 4], [x, 101, s * 26], 7);
        beam(paint, [x, 101, s * 26], [x, 224, 0], 7);
        beam(ICE, [x + 4, 101, s * 26], [x + 4, 224, 0], 1.1);
        for (let i = 0; i < 11; i++) {
          const y = 140 + i * 7;
          const top: Point = [x, y, (s * 26 * (224 - y)) / 123];
          beam(ICE, top, [x - sign * (28 + i * 12.2), 65, z], 0.95);
          beam(ICE, top, [x + sign * (19 + i * 10), 65, z], 0.95);
        }
      }
    }
    if (suspension) {
      for (const y of [61, 100, 150, 196]) {
        box(paint, x, y, 0, 6, 6, 32);
        box(AMBER, x, y - 3, 0, 6.2, 0.8, 29);
      }
    } else {
      box(paint, x, 61, 0, 7, 6, 36);
      box(paint, x, 224, 0, 8, 6, 8);
      box(BEACON, x, 228, 0, 3, 2, 3);
    }
  }
  return mergeGeometries(parts)!;
}
