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

export const BRIDGE_STYLES = [
  "suspension",
  "stayed",
  "arch",
  "sail",
  "cross",
  "cantilever",
  "wishbone",
  "wave",
  "harp",
  "oculus",
  "bowstring",
  "delta",
  "hybrid",
  "butterfly",
  "viaduct",
] as const;
type BridgeStyle = (typeof BRIDGE_STYLES)[number];
const finishes = {
  suspension: { paint: VERMILION, light: AMBER },
  stayed: { paint: PEARL, light: ICE },
  arch: { paint: STEEL, light: JADE },
  sail: { paint: PEARL, light: GOLD },
  cross: { paint: STEEL, light: VIOLET },
  cantilever: { paint: VERMILION, light: GOLD },
  wishbone: { paint: PEARL, light: JADE },
  wave: { paint: STEEL, light: ICE },
  harp: { paint: PEARL, light: AMBER },
  oculus: { paint: STEEL, light: GOLD },
  bowstring: { paint: PEARL, light: VIOLET },
  delta: { paint: VERMILION, light: AMBER },
  hybrid: { paint: STEEL, light: JADE },
  butterfly: { paint: PEARL, light: ICE },
  viaduct: { paint: STEEL, light: GOLD },
};

/** One crossing per selected block, in the gap between the two rows of buildings.
 * The other cross street stays clear for the east-west aerial traffic. */
export function bridgeLayout(blocks: number) {
  return BRIDGE_STYLES.map((style, i) => ({
    style,
    block: Math.round((i * blocks) / BRIDGE_STYLES.length),
    z: -285,
  }));
}

// Tangent vertical curves ease traffic onto the approaches at both ends.
const EASE = 30;
const GRADE = (DECK - STREET) / (RAMP - EASE);
export function roadHeight(x: number) {
  const d = Math.abs(x) - DECK_HALF;
  if (d <= 0) return DECK;
  if (d >= RAMP) return STREET;
  if (d < EASE) return DECK - (GRADE * d * d) / (2 * EASE);
  if (d > RAMP - EASE) return STREET + (GRADE * (RAMP - d) ** 2) / (2 * EASE);
  return DECK - GRADE * (d - EASE / 2);
}

function members() {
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

  return { box, beam, finish: () => mergeGeometries(parts)! };
}

const PIER = 185;
const END = DECK_HALF + RAMP;
const sides = [-1, 1];

// Split the short crest and toe curves every ten metres. All rails and girders
// use these same joints, so the running surface stays continuous over the ramps.
function deckSections(draw: (from: number, to: number) => void) {
  draw(-DECK_HALF, DECK_HALF);
  for (const sign of sides) {
    const joints = [0, 10, 20, EASE, RAMP - EASE, RAMP - 20, RAMP - 10, RAMP];
    for (let i = 1; i < joints.length; i++)
      draw(sign * (DECK_HALF + joints[i - 1]), sign * (DECK_HALF + joints[i]));
  }
}

/** Shared by all crossings. The steelwork and light strips are added separately. */
export function bridgeDeck() {
  const { box, beam, finish } = members();
  deckSections((a, b) => {
    const strip = (kind: number, z: number, offset: number, h: number, d: number) =>
      beam(kind, [a, roadHeight(a) + offset, z], [b, roadHeight(b) + offset, z], h, d);
    strip(ROAD, 0, -0.1, 0.2, 24);
    strip(STEEL, 0, -1.18, 2, 24);
    strip(STONE, 0, 0.38, 0.76, 0.65);
    for (const s of sides) {
      strip(STONE, s * 10.7, 0.12, 0.24, 2.55);
      strip(STONE, s * 11.7, 0.62, 0.95, 0.6);
      strip(STEEL, s * 11.7, 1.24, 0.31, 0.42);
      if (Math.abs(a) >= DECK_HALF && Math.abs(b) > DECK_HALF) strip(STONE, s * 7, -3.2, 2.5, 4);
    }
  });

  for (const side of sides) {
    const z = side * 11.7;
    box(STEEL, 0, 57.5, z, DECK_HALF * 2, 1.1, 1.2);
    for (let x = -DECK_HALF; x < DECK_HALF; x += 30) {
      beam(STEEL, [x, 64, z], [x + 15, 57.5, z], 0.85);
      beam(STEEL, [x + 15, 57.5, z], [x + 30, 64, z], 0.85);
      if (side === 1) box(STEEL, x + 15, 57.5, 0, 1, 1, 23.4);
    }
    // Mast bases follow the sloping pavement. Heads stay level over the outer lanes.
    for (let x = -END + 15; x < END; x += 30) {
      const y = roadHeight(x);
      box(STEEL, x, y + 4.65, z, 0.32, 7.8, 0.32);
      beam(STEEL, [x, y + 8.5, z], [x, y + 9.65, side * 9], 0.32);
      box(AMBER, x, y + 9.65, side * 9, 1.1, 0.62, 2.1);
    }
    // Navigation caissons with a dark tidal collar, cap beam and deck bearings.
    const pier = side * PIER;
    box(STONE, pier, 3, 0, 15, 8, 48);
    box(STEEL, pier, 1.35, 0, 16, 1.35, 49);
    for (const base of [pier, side * 277]) {
      box(STONE, base, 54.8, 0, 9, 4, 28);
      for (const s of sides) {
        beam(STONE, [base, 0, s * 6], [base, 55, s * 10], 6, 7);
        box(STEEL, base, 57, s * 11.7, 5, 0.9, 3);
      }
    }
    for (let i = 1; i <= 5; i++) {
      const x = side * (DECK_HALF + 70 * i);
      const top = roadHeight(x) - 4.3;
      const split = Math.min(14, (top - STREET) * 0.65);
      box(STONE, x, STREET + (top - STREET - split) / 2, 0, 5.5, top - STREET - split, 7);
      for (const s of sides) beam(STONE, [x, top - split, 0], [x, top - 1, s * 7], 4, 4);
      box(STONE, x, top - 1, 0, 6, 2, 20);
    }
  }
  return finish();
}

export function bridgeGeometry(style: BridgeStyle) {
  const { paint, light } = finishes[style];
  const { box, beam, finish } = members();
  const pier = PIER;
  // Follow the outer face of a structural rib with a slim architectural accent trim.
  function rib(a: Point, b: Point, width: number, side: number, depth = width) {
    beam(paint, a, b, width, depth);
    const offset = side * (depth / 2 + 0.12);
    beam(light, [a[0], a[1], a[2] + offset], [b[0], b[1], b[2] + offset], 0.55, 0.28);
  }

  deckSections((a, b) => {
    for (const s of sides) {
      beam(light, [a, roadHeight(a) - 1.1, s * 12.12], [b, roadHeight(b) - 1.1, s * 12.12], 0.42, 0.22);
    }
  });

  // All span profiles use positive distances from mid-channel. Mirror them
  // only at the last step, keeping hangers aligned on both sides of the road.
  function span(sign: number, s: number) {
    const z = s * 12.25;
    const at = (u: number, y: number): Point => [u * sign, y, z];
    const tie = (u: number, y: number) => {
      if (s === 1) beam(paint, at(u, y), [u * sign, y, -z], 2.1);
    };
    const crown = (u: number, y: number) => {
      tie(u, y);
      box(paint, u * sign, y, z, 6, 4, 5);
      box(BEACON, u * sign, y + 3, z, 2.4, 2, 2.4);
    };
    function lattice(profile: Point[], bottom: number, depth: number) {
      for (let i = 1; i < profile.length; i++) {
        const a = profile[i - 1],
          b = profile[i];
        const mid: Point = [(a[0] + b[0]) / 2, bottom, z];
        rib(a, b, depth, s);
        beam(paint, a, mid, 1.8);
        beam(paint, mid, b, 1.8);
        if (i % 2 === 0) tie(b[0] * sign, b[1]);
      }
    }
    function arch(from: number, to: number, rise: number, panels: number, brace: boolean) {
      let last = at(from, 65);
      for (let i = 1; i <= panels; i++) {
        const t = i / panels,
          u = from + (to - from) * t,
          y = 65 + 4 * rise * t * (1 - t);
        const p = at(u, y);
        rib(last, p, 3.6, s);
        if (i < panels) {
          beam(PEARL, p, at(u, 65), 0.95);
          if (brace && i % 4 === 0 && y > 82) tie(u, y);
        }
        last = p;
      }
    }
    function fan(top: Point, start: number, end: number, count: number) {
      for (let i = 0; i < count; i++)
        beam(PEARL, top, at(start + ((end - start) * i) / (count - 1), 65), 0.72);
    }

    switch (style) {
      case "cantilever": {
        // Deep railway-style cantilevers taper into the suspended centre span.
        const profile: Point[] = [];
        for (let i = 0; i <= 16; i++) {
          const u = i * 19.5;
          const height = Math.max(0, 1 - Math.abs(i - 9) / 6);
          profile.push(at(u, 82 + 98 * height * height));
        }
        lattice(profile, 65, 4);
        rib(at(155, 65), profile[9], 5, s);
        rib(at(202, 65), profile[9], 5, s);
        crown(175.5, 180);
        break;
      }
      case "wishbone": {
        // Branching Y pylons. Each arm carries its own stay fan.
        rib(at(pier, 57), at(pier, 126), 8, s, 5);
        for (const d of sides) {
          const tip = at(pier + d * 53, 213);
          rib(at(pier, 126), tip, 5, s);
          crown(pier + d * 53, 213);
          fan(tip, pier + d * 10, pier + d * (d < 0 ? 140 : 124), 10);
        }
        tie(pier, 126);
        break;
      }
      case "wave": {
        // A rhythmic series of short tied arches with a low navigation span.
        arch(0, 68, 22, 8, false);
        arch(68, 213, 84, 16, true);
        arch(213, 313, 48, 12, true);
        crown(140.5, 149);
        break;
      }
      case "harp": {
        // Parallel stays climb two inward-raked masts.
        rib(at(pier, 57), at(143, 238), 7, s, 5);
        crown(143, 238);
        for (let i = 0; i < 12; i++) {
          const t = (i + 3) / 15;
          const p = at(pier - 42 * t, 57 + 181 * t);
          beam(PEARL, p, at(pier - 155 * t, 65), 0.8);
          beam(PEARL, p, at(pier + 132 * t, 65), 0.85);
        }
        tie(164, 147.5);
        break;
      }
      case "oculus": {
        // Closed elliptical steel rings with radial stays to the road.
        const point = (i: number) =>
          at(pier + 61 * Math.sin((i * Math.PI) / 16), 137 - 74 * Math.cos((i * Math.PI) / 16));
        for (let i = 1; i <= 32; i++) {
          const p = point(i);
          rib(point(i - 1), p, 5, s);
          if (i % 8 === 0) tie(p[0] * sign, p[1]);
          if (i >= 3 && i <= 10) {
            beam(PEARL, p, at(201 + i * 11, 65), 1.4);
            beam(PEARL, point(32 - i), at(173 - i * 14, 65), 1.4);
          }
        }
        crown(pier, 211);
        break;
      }
      case "bowstring": {
        // Curved upper and lower chords joined by alternating diagonals.
        let last = at(56, 65),
          lower = last;
        for (let i = 1; i <= 20; i++) {
          const u = 56 + i * 12.9,
            curve = Math.sin((Math.PI * i) / 20);
          const p = at(u, 65 + 112 * curve),
            q = at(u, 65 + 65 * curve);
          rib(last, p, 4, s);
          rib(lower, q, 3, s);
          beam(paint, i % 2 ? last : lower, i % 2 ? q : p, 1.75);
          if (i < 20) beam(STEEL, q, at(u, 65), 1.1);
          if (i % 4 === 0 && i < 20) tie(u, p[1]);
          last = p;
          lower = q;
        }
        crown(pier, 177);
        break;
      }
      case "delta": {
        // Open delta portals with a second, lower compression chord.
        const tip = at(pier, 218);
        for (const d of sides) {
          const base = at(pier + d * 87, 64);
          rib(base, tip, 6, s);
          beam(paint, base, at(pier, 151), 3.8);
          fan(at(pier + d * 22, 179), pier + d * 83, pier + d * (d < 0 ? 146 : 127), 6);
        }
        beam(STEEL, at(136, 131), at(234, 131), 3.5);
        tie(pier, 151);
        crown(pier, 218);
        break;
      }
      case "hybrid": {
        // Stay fans support the outer bays. A suspended span joins the spires.
        rib(at(pier, 57), at(pier, 232), 6, s);
        crown(pier, 232);
        fan(at(pier, 205), 196, 310, 10);
        let last = at(0, 80);
        for (let i = 1; i <= 16; i++) {
          const t = i / 16;
          const p = at(pier * t, 80 + 116 * t * t);
          rib(last, p, 2.8, s);
          beam(PEARL, last, at((pier * (i - 0.5)) / 16, 65), 0.98);
          beam(PEARL, p, at((pier * (i - 0.5)) / 16, 65), 0.98);
          last = p;
        }
        for (let i = 0; i < 6; i++) beam(PEARL, at(pier, 182 + i * 9), at(172 - i * 14, 65), 0.85);
        break;
      }
      case "butterfly": {
        // Curled, splayed mast pairs, with a transverse tie at each tip.
        for (const d of sides) {
          let prev = at(pier, 62);
          for (let i = 1; i <= 12; i++) {
            const t = i / 12,
              p = at(pier + d * 84 * t * t, 62 + 131 * t);
            rib(prev, p, 7 - 3 * t, s, 4);
            if (i > 2) beam(PEARL, p, at(pier + d * (d < 0 ? 11.1 : 10.5) * i, 65), 0.72);
            prev = p;
          }
          crown(pier + d * 84, 193);
        }
        arch(97, 273, 63, 16, true);
        break;
      }
      case "viaduct": {
        // Three unequal truss spans meet at stepped steel portal towers.
        const p = [
          at(0, 81),
          at(32, 81),
          at(64, 81),
          at(94, 95),
          at(124, 126),
          at(154, 142),
          at(185, 147),
          at(216, 142),
          at(246, 126),
          at(276, 95),
          at(312, 78),
        ];
        lattice(p, 65, 3.5);
        for (const u of [124, 246]) {
          rib(at(u, 58), at(u, 158), 5.5, s);
          crown(u, 158);
        }
        break;
      }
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
              box(AMBER, u, y + 0.8, z, 0.9, 0.9, 0.9);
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
          beam(PEARL, top, [x - sign * (28 + i * 12.2), 65, z], 0.75);
          beam(PEARL, top, [x + sign * (19 + i * 10), 65, z], 0.75);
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
        const height = sign < 0 ? 181 : 96;
        if (s === 1) box(PEARL, x, 60, 0, 12, 8, 32);
        const mast = (t: number): Point => [x + sign * height * 0.41 * t * t, 64 + height * t, z];
        for (let i = 1; i <= 16; i++) {
          const t = i / 16;
          const top = mast(t);
          rib(mast(t - 1 / 16), top, 12 - 8 * t, s, 5);
          beam(PEARL, top, [x - sign * i * 9.5, 65, z], 0.78);
          if (i % 4 === 0) {
            beam(PEARL, top, [sign * 309, 65, z], 1.8);
            if (s === 1) beam(PEARL, top, [top[0], top[1], -z], 2.4);
          }
        }
        box(BEACON, x + sign * height * 0.41, 66 + height, z, 3, 2, 3);
      } else if (style === "cross") {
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
            beam(PEARL, [a, 64 + 132 * t, z], [a + lean * 75 * t, 65, z], 0.78);
          }
        }
      } else span(sign, s);
    }
    if (style === "suspension") {
      for (const y of [61, 100, 150, 196]) {
        box(paint, x, y, 0, 6, 6, 32);
        box(AMBER, x, y - 3, 0, 5.8, 0.45, 28);
      }
    } else if (style === "stayed") {
      box(paint, x, 61, 0, 7, 6, 36);
      box(paint, x, 224, 0, 8, 6, 8);
      box(BEACON, x, 228, 0, 3, 2, 3);
    }
  }
  return finish();
}
