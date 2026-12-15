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
  JADE = 10,
  GOLD = 11,
  VIOLET = 12,
  BEACON = 13;
type Point = [number, number, number];

export const BRIDGE_STYLES = ["suspension", "stayed", "arch", "sail", "cross"] as const;
type BridgeStyle = (typeof BRIDGE_STYLES)[number];
const finishes = {
  suspension: { paint: VERMILION, light: AMBER },
  stayed: { paint: PEARL, light: ICE },
  arch: { paint: STEEL, light: JADE },
  sail: { paint: PEARL, light: GOLD },
  cross: { paint: STEEL, light: VIOLET },
};

export function bridgeGeometry(style: BridgeStyle) {
  const { paint, light } = finishes[style];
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

  // Follow the outer face of a structural rib with a continuous LED strip.
  function rib(a: Point, b: Point, width: number, side: number, depth = width) {
    beam(paint, a, b, width, depth);
    const offset = side * (depth / 2 + 0.15);
    beam(light, [a[0], a[1], a[2] + offset], [b[0], b[1], b[2] + offset], 1.65, 0.65);
  }

  box(ROAD, 0, DECK - 0.1, 0, DECK_HALF * 2, 0.2, 24);
  box(STEEL, 0, 65, 0, DECK_HALF * 2, 2, 24);
  for (const side of [-1, 1]) {
    const z = side * 11.7;
    box(STONE, 0, 66.9, z, DECK_HALF * 2, 1.4, 0.6);
    box(light, 0, 65, z + side * 0.45, DECK_HALF * 2, 1.15, 0.5);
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
      beam(light, [end, 67.5, s * 11.7], [foot, STREET + 1.3, s * 11.7], 0.48, 0.68);
    }
  }

  // Keep the central flight path clear above the deck even at minimum altitude.
  for (const sign of [-1, 1]) {
    const x = sign * pier;
    for (const s of [-1, 1]) {
      const z = s * 12.25;
      if (style === "suspension") {
        // Stepped portal towers, a parabolic main span and splayed backstays.
        rib([x, 6, s * 18], [x, 210, z], 7, s);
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
            rib(previous, next, 2.2, s);
            if (i < count || (!back && sign === 1)) {
              beam(paint, [u, 65, z], next, 0.68);
              box(AMBER, u, y + 1, z, 1.6, 1.6, 1.6);
            }
            previous = next;
          }
        }
      } else if (style === "stayed") {
        // A hollow diamond pylon. The two fans terminate outside the parapets.
        beam(paint, [x, 6, s * 4], [x, 101, s * 26], 7);
        rib([x, 101, s * 26], [x, 224, 0], 7, s);
        for (let i = 0; i < 11; i++) {
          const y = 140 + i * 7;
          const top: Point = [x, y, (s * 26 * (224 - y)) / 123];
          beam(ICE, top, [x - sign * (28 + i * 12.2), 65, z], 0.95);
          beam(ICE, top, [x + sign * (19 + i * 10), 65, z], 0.95);
        }
      } else if (style === "arch") {
        // Twin tied arches with inclined network hangers and transverse bracing.
        let previous: Point = [sign * 65, 64, z];
        for (let i = 1; i <= 20; i++) {
          const t = i / 20;
          const u = sign * (65 + 240 * t);
          const y = 64 + 400 * t * (1 - t);
          const next: Point = [u, y, z];
          rib(previous, next, 5, s);
          if (i < 20) {
            const shift = Math.min(26, 240 * t, 240 * (1 - t));
            beam(PEARL, next, [u + (i % 2 ? shift : -shift), 65, z], 0.95);
            if (s === 1 && i % 4 === 0) beam(STEEL, next, [u, y, -z], 1.6);
          }
          previous = next;
        }
        box(BEACON, x, 168, z, 2.6, 2, 2.6);
      } else if (style === "sail") {
        // One swept mast on the west pier. Its curved spine carries a golden fan.
        if (sign > 0) continue;
        if (s === 1) box(PEARL, x, 60, 0, 12, 8, 32);
        const mast = (t: number): Point => [x - 74 * t * t, 64 + 181 * t, z];
        for (let i = 1; i <= 16; i++) {
          const t = i / 16;
          const top = mast(t);
          rib(mast(t - 1 / 16), top, 12 - 8 * t, s, 5);
          beam(light, top, [x + i * 9.5, 65, z], 1.1);
          if (i % 4 === 0) {
            beam(PEARL, top, [-309, 65, z], 1.8);
            if (s === 1) beam(PEARL, top, [top[0], top[1], -z], 2.4);
          }
        }
        box(BEACON, x - 74, 247, z, 3, 2, 3);
      } else {
        // Two pairs of crossing pylons with shorter, parallel harp cables.
        box(STEEL, x, 61, z, 68, 6, 4);
        for (const lean of [-1, 1]) {
          const base = x - lean * 30;
          const tip = x + lean * 49;
          rib([base, 64, z], [tip, 196, z], 6, s);
          box(BEACON, tip, 200, z, 2.6, 3, 2.6);
          if (s === 1) beam(STEEL, [tip, 196, z], [tip, 196, -z], 3);
          for (let i = 0; i < 6; i++) {
            const t = 0.56 + i * 0.085;
            const a = base + lean * 79 * t;
            beam(light, [a, 64 + 132 * t, z], [a + lean * 75 * t, 65, z], 1.15);
          }
        }
      }
    }
    if (style === "suspension") {
      for (const y of [61, 100, 150, 196]) {
        box(paint, x, y, 0, 6, 6, 32);
        box(AMBER, x, y - 3, 0, 6.2, 0.8, 29);
      }
    } else if (style === "stayed") {
      box(paint, x, 61, 0, 7, 6, 36);
      box(paint, x, 224, 0, 8, 6, 8);
      box(BEACON, x, 228, 0, 3, 2, 3);
    }
  }
  return mergeGeometries(parts)!;
}
