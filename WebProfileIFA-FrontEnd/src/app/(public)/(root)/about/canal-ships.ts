import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ATMOSPHERE_GLSL } from "./atmosphere-shaders";

// Canal traffic for the cyberpunk city: ten vessels with lofted hulls, and a
// water shader that draws each vessel's Kelvin wake, propeller wash and bow
// wave directly on the reflective canal. World units are metres.
//
// The whole fleet is merged per material (7 draw calls): every vertex carries
// its ship index, and the vertex shader places it from a per-ship pose uniform.

export const SHIP_COUNT = 20;
// Ships cycle through a stretch of canal shorter than the city loop, so most of
// the fleet stays within sight. They recycle behind the camera (where their
// wake is out of view) and re-enter far ahead, already deep in the haze.
const SHIP_LOOP = 9000;
// The canal is a 510 m river-scale waterway seen from ~450 m up, so vessels are
// built at real proportions and scaled as a fleet. Speeds follow Froude scaling
// (√scale) so the wave pattern stays geometrically true to the larger hulls.
const SHIP_SCALE = 1.8;
const FROUDE = Math.sqrt(SHIP_SCALE);
const WRAP_OFFSET = 1400;

type MaterialKey =
  | "hullNavy" | "hullWhite" | "hullBlack" | "hullGrey" | "hullRed" | "hullGreen"
  | "deck" | "deckGreen" | "deckRed" | "superWhite" | "superGrey" | "steel" | "funnel"
  | "glass" | "windows" | "windowsCool" | "rubber" | "sand" | "lifeboat" | "crane"
  | "teak"
  | "containerRed" | "containerBlue" | "containerGreen" | "containerOrange" | "containerGrey"
  | "neonCyan" | "neonMagenta" | "neonAmber"
  | "navRed" | "navGreen" | "navWhite" | "flashRed" | "flashBlue";

type HullSpec = { length: number; beam: number; freeboard: number; draft: number;
  bowPower: number; bowClose: number; sheer: number };

/** Half-beam of the hull at u (0 = stern, 1 = bow). Shared by the hull and its deck cargo. */
export function halfBeam(spec: HullSpec, u: number) {
  const t = Math.max(0, (u - 0.5) / 0.5);
  const stern = 0.86 + 0.14 * Math.min(1, u / 0.2);
  return (spec.beam / 2) * stern * (1 - spec.bowClose * Math.pow(t, spec.bowPower));
}

function hullGeometries(spec: HullSpec) {
  const { length: L, freeboard: F, draft, sheer } = spec;
  const stations = 48, ring = 11;
  const hull: number[] = [], hullUv: number[] = [], hullIndex: number[] = [];
  const deck: number[] = [], deckUv: number[] = [], deckIndex: number[] = [];
  for (let i = 0; i <= stations; i++) {
    const u = i / stations;
    const t = Math.max(0, (u - 0.5) / 0.5);
    const hb = halfBeam(spec, u);
    const top = F + sheer * t * t;
    // The keel sweeps up into the forefoot at the bow and slightly at the stern.
    const keel = -draft * (1 - 0.75 * Math.pow(t, 2.5)) * (0.7 + 0.3 * Math.min(1, u / 0.12));
    const z = L / 2 - u * L;
    const section = [[-hb, top], [-hb * 1.015, F * 0.65], [-hb * 0.99, 0.12],
      [-hb * 0.92, keel * 0.45], [-hb * 0.65, keel * 0.86], [0, keel],
      [hb * 0.65, keel * 0.86], [hb * 0.92, keel * 0.45], [hb * 0.99, 0.12],
      [hb * 1.015, F * 0.65], [hb, top]];
    section.forEach(([x, y], j) => { hull.push(x, y, z); hullUv.push(j / (ring - 1), u); });
    deck.push(-hb, top - 0.05, z, hb, top - 0.05, z);
    deckUv.push(0, u, 1, u);
    if (i < stations) {
      for (let j = 0; j < ring - 1; j++) {
        const a = i * ring + j, b = a + 1, c = a + ring, d = c + 1;
        hullIndex.push(a, c, b, b, c, d);
      }
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      deckIndex.push(a, b, c, b, d, c);
    }
  }
  // Transom: a fan across the stern section.
  const centre = hull.length / 3;
  hull.push(0, (F + -draft * 0.7) / 2, L / 2); hullUv.push(0.5, 0);
  for (let j = 0; j < ring - 1; j++) hullIndex.push(centre, j, j + 1);
  hullIndex.push(centre, ring - 1, 0);
  const make = (position: number[], uv: number[], index: number[]) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  };
  return { hull: make(hull, hullUv, hullIndex), deck: make(deck, deckUv, deckIndex) };
}

/** Collects parts per material and merges them, so a ship costs a handful of draw calls. */
class ShipBuilder {
  private parts = new Map<MaterialKey, THREE.BufferGeometry[]>();
  private matrix = new THREE.Matrix4();
  private euler = new THREE.Euler();
  private quaternion = new THREE.Quaternion();
  constructor(readonly spec: HullSpec) {}
  add(key: MaterialKey, geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this.quaternion.setFromEuler(this.euler.set(rx, ry, rz));
    this.matrix.compose(new THREE.Vector3(x, y, z), this.quaternion, new THREE.Vector3(1, 1, 1));
    geometry.applyMatrix4(this.matrix);
    const list = this.parts.get(key) ?? [];
    list.push(geometry);
    this.parts.set(key, list);
  }
  box(key: MaterialKey, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) {
    this.add(key, new THREE.BoxGeometry(w, h, d), x, y, z, rx);
  }
  /** Sloping windscreen and narrower roof, instead of a rectangular cabin silhouette. */
  cabin(key: MaterialKey, w: number, h: number, d: number, x: number, y: number, z: number) {
    const geometry = new THREE.BoxGeometry(w, h, d);
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > 0) {
        position.setX(i, position.getX(i) * 0.88);
        if (position.getZ(i) < 0) position.setZ(i, position.getZ(i) + Math.min(h * 0.55, d * 0.2));
      }
    }
    geometry.computeVertexNormals();
    this.add(key, geometry, x, y, z);
  }
  strut(key: MaterialKey, from: THREE.Vector3, to: THREE.Vector3, radius = 0.09) {
    const delta = to.clone().sub(from);
    const geometry = new THREE.CylinderGeometry(radius, radius, delta.length(), 5);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()));
    const centre = from.clone().add(to).multiplyScalar(0.5);
    this.add(key, geometry, centre.x, centre.y, centre.z);
  }
  light(key: MaterialKey, x: number, y: number, z: number, radius = 0.9) {
    this.add(key, new THREE.SphereGeometry(radius * 0.24, 8, 6), x, y, z);
  }
  hull(hullKey: MaterialKey, deckKey: MaterialKey) {
    const { hull, deck } = hullGeometries(this.spec);
    this.add(hullKey, hull);
    this.add(deckKey, deck);
  }
  outfitting(working: boolean) {
    const { length: L, beam: B } = this.spec;
    // Rails follow the actual curved sheer line, including the rising foredeck.
    for (const side of [-1, 1]) {
      let previous: THREE.Vector3 | undefined;
      for (let i = 0; i <= 32; i++) {
        const z = L * (0.48 - i * 0.96 / 32);
        const foot = new THREE.Vector3(side * this.beamAt(z) * 0.96, this.deckAt(z), z);
        const top = foot.clone().add(new THREE.Vector3(0, 1.05, 0));
        if (i % 2 === 0) this.strut("steel", foot, top, 0.07);
        if (previous) {
          this.strut("steel", previous, top, 0.065);
          this.strut("steel", previous.clone().add(new THREE.Vector3(0, -0.48, 0)), top.clone().add(new THREE.Vector3(0, -0.48, 0)), 0.045);
        }
        previous = top;
      }
      // Fore and aft bollards, plus dark anchor pockets on the shoulders.
      for (const z of [-L * 0.36, L * 0.4]) {
        const x = side * this.beamAt(z) * 0.78, y = this.deckAt(z);
        this.box("steel", 1.5, 0.15, 1.5, x, y + 0.12, z);
        for (const dz of [-0.4, 0.4]) {
          this.add("steel", new THREE.CylinderGeometry(0.24, 0.28, 0.8, 8), x, y + 0.5, z + dz);
        }
      }
      const az = -L * 0.36;
      this.box("rubber", 0.16, 0.75, 1.3, side * this.beamAt(az), this.deckAt(az) - 1.1, az);
      if (working) {
        // Hanging tyre fenders have a visible hole and individual attachment lines.
        for (let z = -L * 0.25; z < L * 0.4; z += Math.max(4.5, L / 7)) {
          const x = side * (this.beamAt(z) + 0.25), y = this.deckAt(z) - 0.35;
          this.add("rubber", new THREE.TorusGeometry(B * 0.055, B * 0.023, 6, 10), x, y, z, 0, Math.PI / 2);
          this.strut("steel", new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 1, z), 0.04);
        }
      }
    }
    const z = -L * 0.35, y = this.deckAt(z);
    this.add("steel", new THREE.CylinderGeometry(B * 0.055, B * 0.065, 0.7, 10), 0, y + 0.4, z);
    this.box("steel", B * 0.3, 0.3, 1, 0, y + 0.8, z);
  }
  /** Deck edge height at local z (bow is -z). */
  deckAt(z: number) {
    const u = (this.spec.length / 2 - z) / this.spec.length;
    const t = Math.max(0, (u - 0.5) / 0.5);
    return this.spec.freeboard + this.spec.sheer * t * t;
  }
  beamAt(z: number) {
    return halfBeam(this.spec, (this.spec.length / 2 - z) / this.spec.length);
  }
  /** Merged geometry per material key, in ship-local metres (bow toward -z). */
  build() {
    const out = new Map<MaterialKey, THREE.BufferGeometry>();
    this.parts.forEach((geometries, key) => {
      const merged = mergeGeometries(geometries, false);
      geometries.forEach(geometry => geometry.dispose());
      if (merged) out.set(key, merged);
    });
    return out;
  }
}

/** Navigation lights: masthead and stern white, port red, starboard green. Bow faces -z, so port is -x. */
function navigationLights(b: ShipBuilder, mastY: number, mastZ: number, sideY: number, sideZ: number, sideX: number) {
  const L = b.spec.length;
  b.light("navWhite", 0, mastY, mastZ);
  b.light("navRed", -sideX, sideY, sideZ, 0.7);
  b.light("navGreen", sideX, sideY, sideZ, 0.7);
  b.light("navWhite", 0, b.deckAt(L / 2) + 1, L / 2 - 0.4, 0.6);
}

/** Stern accommodation block with lit cabins, bridge wings and funnel, as on cargo ships. */
function accommodation(b: ShipBuilder, hullKey: MaterialKey, levels: number, zc: number, depth: number) {
  const { beam: B } = b.spec;
  const F = b.deckAt(zc);
  const height = levels * 2.9;
  b.box("superWhite", B * 0.76, height, depth, 0, F + height / 2, zc);
  for (let level = 0; level < levels; level++) {
    b.box("windows", B * 0.77, 1.1, depth + 0.1, 0, F + 1.6 + level * 2.9, zc);
  }
  const bridgeY = F + height + 1.3;
  b.box("superWhite", B + 2.4, 2.6, depth * 0.5, 0, bridgeY, zc - depth * 0.22);
  b.box("windowsCool", B + 2.5, 1.0, depth * 0.5 + 0.1, 0, bridgeY + 0.3, zc - depth * 0.22);
  b.box("funnel", B * 0.22, 7, depth * 0.42, 0, bridgeY + 3.6, zc + depth * 0.28);
  b.box(hullKey, B * 0.23, 1.3, depth * 0.43, 0, bridgeY + 6.6, zc + depth * 0.28);
  b.box("steel", 0.35, 6, 0.35, 0, bridgeY + 4.2, zc - depth * 0.2);
  b.box("steel", 4.2, 0.25, 0.4, 0, bridgeY + 5.2, zc - depth * 0.2);
  navigationLights(b, bridgeY + 7.4, zc - depth * 0.2, bridgeY + 0.6, zc - depth * 0.22, (B + 2.4) / 2 + 0.3);
  return bridgeY;
}

function foremast(b: ShipBuilder, height: number) {
  const z = -b.spec.length / 2 + b.spec.length * 0.07;
  const y = b.deckAt(z);
  b.box("steel", 0.35, height, 0.35, 0, y + height / 2, z);
  b.light("navWhite", 0, y + height + 0.3, z, 0.7);
}

const CONTAINERS: MaterialKey[] = ["containerRed", "containerBlue", "containerGreen", "containerOrange", "containerGrey", "containerBlue"];
const rand = (seed: number) => { const v = Math.sin(seed * 91.17 + 7.3) * 43758.5453; return v - Math.floor(v); };

const shipTypes = {
  container(b: ShipBuilder) {
    const { length: L } = b.spec;
    b.hull("hullNavy", "deck");
    accommodation(b, "hullNavy", 4, L / 2 - 14, 12);
    foremast(b, 9);
    // 40 ft boxes stacked in bays; stacks narrow with the hull towards the bow.
    for (let zc = L / 2 - 28; zc > -L / 2 + 14; zc -= 13) {
      const width = b.beamAt(zc - 6) * 2 - 2, cols = Math.max(1, Math.floor(width / 2.5));
      const base = b.deckAt(zc);
      b.box("superGrey", width + 0.6, 0.6, 12.6, 0, base + 0.3, zc);
      for (let c = 0; c < cols; c++) {
        const tiers = 1 + Math.floor(rand(zc * 3 + c) * 4.2);
        for (let tier = 0; tier < tiers; tier++) {
          b.box(CONTAINERS[Math.floor(rand(zc + c * 13 + tier * 7) * CONTAINERS.length)],
            2.44, 2.59, 12.2, (c - (cols - 1) / 2) * 2.5, base + 1.9 + tier * 2.6, zc);
        }
      }
    }
  },
  tanker(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullBlack", "deckGreen");
    accommodation(b, "hullRed", 4, L / 2 - 13, 11);
    foremast(b, 8);
    const F = b.deckAt(0), run = L * 0.66, mid = -L * 0.06;
    for (const x of [-2.2, -0.8, 0.8, 2.2]) b.box("steel", 0.55, 0.55, run, x, F + 0.6, mid);
    b.box("steel", 1.4, 0.25, run, 0, F + 2.3, mid);
    for (let z = mid - run / 2; z < mid + run / 2; z += 9) b.box("steel", 0.3, 2, 0.3, 0, F + 1.2, z);
    b.box("crane", B * 0.72, 1.3, 2.2, 0, F + 0.9, mid);
    b.box("steel", 0.5, 7, 0.5, -B * 0.28, F + 3.5, mid + 3);
    b.box("steel", 7, 0.45, 0.45, -B * 0.28 + 3.2, F + 6.8, mid + 3, 0);
  },
  coaster(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullGreen", "deck");
    accommodation(b, "hullGreen", 3, L / 2 - 10, 9);
    foremast(b, 7);
    const F = b.deckAt(0);
    for (const zc of [-L * 0.24, L * 0.06]) {
      b.box("deckRed", B * 0.72, 1.6, L * 0.26, 0, F + 0.8, zc);
      for (let k = -2; k <= 2; k++) b.box("superGrey", B * 0.73, 0.2, 0.3, 0, F + 1.65, zc + k * L * 0.05);
    }
    // Deck cranes with jibs raised at rest.
    for (const [zc, side] of [[-L * 0.08, 1], [L * 0.22, -1]] as const) {
      b.box("crane", 1.6, 9, 1.6, side * B * 0.3, F + 4.5, zc);
      b.box("crane", 0.8, 0.8, 16, side * B * 0.3, F + 11, zc - 6.4, -0.6);
      b.box("crane", 2.2, 2.2, 2.6, side * B * 0.3, F + 8.6, zc);
    }
  },
  barge(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullBlack", "deck");
    const F = b.deckAt(0);
    b.box("hullGreen", B * 0.92, 1.6, L * 0.68, 0, F + 0.8, -L * 0.07);
    for (const zc of [-L * 0.3, -L * 0.07, L * 0.16]) {
      b.add("sand", new THREE.SphereGeometry(1, 14, 8).scale(B * 0.42, 2.6, L * 0.13), 0, F + 1.2, zc);
    }
    const zc = L / 2 - 6;
    b.box("superWhite", B * 0.5, 5.2, 6, 0, F + 2.6, zc);
    b.box("windowsCool", B * 0.51, 1.1, 6.1, 0, F + 4.3, zc);
    b.box("superGrey", B * 0.56, 0.4, 6.6, 0, F + 5.4, zc);
    b.box("steel", 0.3, 4, 0.3, 0, F + 7.4, zc);
    navigationLights(b, F + 9.6, zc, F + 4.4, zc - 2.5, B * 0.26 + 0.2);
  },
  ferry(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullWhite", "deck");
    const F = b.deckAt(0);
    b.box("superWhite", B * 0.9, 3, L * 0.68, 0, F + 1.5, L * 0.06);
    b.box("windows", B * 0.91, 1.3, L * 0.66, 0, F + 1.7, L * 0.06);
    b.box("superWhite", B * 0.82, 2.8, L * 0.5, 0, F + 4.4, L * 0.1);
    b.box("windows", B * 0.83, 1.25, L * 0.48, 0, F + 4.6, L * 0.1);
    b.cabin("superWhite", B * 0.62, 2.3, 5.5, 0, F + 7, -L * 0.08);
    b.cabin("windowsCool", B * 0.63, 1, 5.6, 0, F + 7.3, -L * 0.08);
    for (const side of [-1, 1]) {
      b.box("neonCyan", 0.25, 0.25, L * 0.5, side * B * 0.41, F + 5.9, L * 0.1);
      b.add("lifeboat", new THREE.SphereGeometry(1, 12, 6).scale(0.8, 0.65, 2.5), side * B * 0.44, F + 6.4, L * 0.26);
      b.box("superWhite", 1.1, 0.28, 2.9, side * B * 0.44, F + 6.85, L * 0.26);
    }
    b.box("funnel", 1.6, 3, 3, 0, F + 7.3, L * 0.26);
    b.box("steel", 0.25, 4, 0.25, 0, F + 10.2, -L * 0.08);
    navigationLights(b, F + 12.4, -L * 0.08, F + 7.4, -L * 0.08, B * 0.31 + 0.25);
  },
  tug(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullRed", "deck");
    const F = b.deckAt(0);
    b.box("superWhite", B * 0.7, 3, L * 0.38, 0, F + 1.5, -L * 0.05);
    b.box("superWhite", B * 0.62, 2.6, L * 0.22, 0, F + 4.3, -L * 0.1);
    b.box("windowsCool", B * 0.63, 1.1, L * 0.23, 0, F + 4.6, -L * 0.1);
    b.box("windows", B * 0.71, 0.9, L * 0.385, 0, F + 1.7, -L * 0.05);
    for (const x of [-1.6, 1.6]) b.box("funnel", 0.9, 3.4, 1.4, x, F + 4.6, L * 0.12);
    b.add("steel", new THREE.CylinderGeometry(0.9, 0.9, B * 0.5, 12), 0, F + 0.9, L * 0.3, 0, 0, Math.PI / 2);
    b.box("steel", 0.25, 4.2, 0.25, 0, F + 7.7, -L * 0.1);
    navigationLights(b, F + 9.9, -L * 0.1, F + 4.4, -L * 0.1, B * 0.31 + 0.2);
  },
  patrol(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullGrey", "deck");
    const F = b.deckAt(0);
    b.cabin("superGrey", B * 0.72, 2.6, L * 0.32, 0, F + 1.3, -L * 0.04);
    b.cabin("glass", B * 0.74, 1.1, L * 0.26, 0, F + 1.8, -L * 0.08);
    b.box("steel", 0.3, 4, 0.3, 0, F + 4.6, L * 0.04);
    b.box("steel", 2.6, 0.22, 0.4, 0, F + 6.2, L * 0.04);
    b.box("flashRed", 0.9, 0.35, 0.5, -0.6, F + 2.8, -L * 0.1);
    b.box("flashBlue", 0.9, 0.35, 0.5, 0.6, F + 2.8, -L * 0.1);
    for (const side of [-1, 1]) b.box("neonCyan", 0.12, 0.28, L * 0.25, side * (b.beamAt(L * 0.12) + 0.02), F * 0.62, L * 0.12);
    navigationLights(b, F + 6.9, L * 0.04, F + 2.2, -L * 0.04, B * 0.37 + 0.2);
  },
  yacht(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullWhite", "teak");
    const F = b.deckAt(0);
    b.cabin("superWhite", B * 0.78, 2.4, L * 0.5, 0, F + 1.2, L * 0.02);
    b.cabin("glass", B * 0.79, 1.1, L * 0.48, 0, F + 1.5, L * 0.02);
    b.cabin("superWhite", B * 0.6, 1.8, L * 0.3, 0, F + 3.3, L * 0.06);
    b.box("windowsCool", B * 0.61, 0.8, L * 0.29, 0, F + 3.4, L * 0.06);
    for (const side of [-1, 1]) b.box("neonMagenta", 0.12, 0.25, L * 0.25, side * (b.beamAt(L * 0.12) + 0.02), 0.55, L * 0.12);
    b.box("steel", 0.22, 3, 0.22, 0, F + 5.6, L * 0.02);
    navigationLights(b, F + 7.2, L * 0.02, F + 2.6, -L * 0.2, B * 0.4);
  },
  taxi(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullBlack", "deck");
    const F = b.deckAt(0);
    b.box("glass", B * 0.7, 1.5, L * 0.45, 0, F + 0.75, -L * 0.02);
    b.box("superGrey", B * 0.74, 0.2, L * 0.47, 0, F + 1.6, -L * 0.02);
    b.box("neonAmber", B * 0.5, 0.25, 0.6, 0, F + 1.85, -L * 0.1);
    for (const side of [-1, 1]) b.box("neonAmber", 0.1, 0.16, L * 0.32, side * (b.beamAt(L * 0.1) + 0.02), F - 0.15, L * 0.1);
    navigationLights(b, F + 2.6, L * 0.1, F + 0.6, -L * 0.25, B * 0.4);
  },
  // A cruise liner: five stepped passenger decks, a pool deck, lifeboats along both sides.
  cruise(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullWhite", "teak");
    const F = b.deckAt(0), top = F + 15;
    for (let deck = 0; deck < 5; deck++) {
      const run = L * (0.74 - deck * 0.05), y = F + deck * 3;
      b.box("superWhite", B * (0.92 - deck * 0.03), 3, run, 0, y + 1.5, L * 0.03);
      b.box("windows", B * (0.925 - deck * 0.03), 1.3, run - 2, 0, y + 1.7, L * 0.03);
    }
    b.cabin("superWhite", B * 0.6, 2.6, 9, 0, top + 1.3, -L * 0.3);
    b.cabin("windowsCool", B * 0.61, 1.1, 9.1, 0, top + 1.6, -L * 0.3);
    b.box("neonCyan", B * 0.4, 0.2, L * 0.16, 0, top + 0.15, L * 0.05);
    b.box("funnel", B * 0.3, 6, 8, 0, top + 3, L * 0.22);
    b.box("hullNavy", B * 0.31, 1.2, 8.1, 0, top + 5.6, L * 0.22);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) b.add("lifeboat", new THREE.SphereGeometry(1, 10, 6).scale(0.9, 0.7, 2.8), side * B * 0.47, F + 3.4, -L * 0.2 + k * L * 0.1);
      b.box("neonMagenta", 0.2, 0.2, L * 0.6, side * B * 0.46, top + 0.2, L * 0.03);
    }
    b.box("steel", 0.3, 5, 0.3, 0, top + 5.2, -L * 0.3);
    navigationLights(b, top + 8, -L * 0.3, top + 1.6, -L * 0.3, B * 0.31);
  },
  // A gas carrier: four spherical tanks stand proud of the deck.
  lng(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullRed", "deckGreen");
    accommodation(b, "hullRed", 4, L / 2 - 12, 10);
    foremast(b, 8);
    const F = b.deckAt(0);
    for (let tank = 0; tank < 4; tank++) {
      const zc = -L * 0.34 + tank * L * 0.19;
      b.add("superWhite", new THREE.SphereGeometry(B * 0.42, 18, 12), 0, F + B * 0.12, zc);
      b.box("superGrey", B * 0.9, 1, L * 0.02, 0, F + 0.5, zc + L * 0.095);
    }
    b.box("steel", 0.9, 0.5, L * 0.72, 0, F + B * 0.56, -L * 0.06);
  },
  // A car carrier: a tall slab of a hull with almost no open deck.
  roro(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullNavy", "deck");
    const F = b.deckAt(0);
    b.box("superWhite", B * 0.97, 13, L * 0.86, 0, F + 6.5, L * 0.02);
    b.box("hullNavy", B * 0.975, 2.2, L * 0.862, 0, F + 1.1, L * 0.02);
    b.box("windowsCool", B * 0.98, 0.9, L * 0.3, 0, F + 12, -L * 0.24);
    b.cabin("superWhite", B * 0.9, 2.8, 7, 0, F + 14.4, -L * 0.36);
    b.cabin("windowsCool", B * 0.91, 1.1, 7.1, 0, F + 14.7, -L * 0.36);
    b.box("funnel", B * 0.2, 5, 5, 0, F + 15.5, L * 0.3);
    b.box("steel", B * 0.5, 9, 0.6, 0, F + 5, L * 0.455, -0.2);
    b.box("neonAmber", B * 0.6, 0.3, 0.3, 0, F + 13.2, L * 0.45);
    navigationLights(b, F + 18.6, -L * 0.36, F + 14.6, -L * 0.36, B * 0.46);
  },
  // A research vessel: working deck and crane aft, helipad, radar dome.
  research(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullWhite", "deck");
    const F = b.deckAt(0);
    b.box("superWhite", B * 0.8, 5.6, L * 0.34, 0, F + 2.8, -L * 0.12);
    b.box("windows", B * 0.81, 1.1, L * 0.33, 0, F + 1.7, -L * 0.12);
    b.box("windows", B * 0.81, 1.1, L * 0.33, 0, F + 4.4, -L * 0.12);
    b.cabin("superWhite", B * 0.66, 2.4, L * 0.16, 0, F + 6.8, -L * 0.18);
    b.cabin("windowsCool", B * 0.67, 1, L * 0.161, 0, F + 7.1, -L * 0.18);
    b.add("superWhite", new THREE.SphereGeometry(1.7, 12, 10), 0, F + 10.4, -L * 0.12);
    b.box("steel", 0.3, 2.4, 0.3, 0, F + 8.9, -L * 0.12);
    // Helipad with a lit rim, and a stern crane over the working deck.
    b.box("deckGreen", B * 0.78, 0.3, L * 0.2, 0, F + 3.4, L * 0.16);
    for (const [w, d, x, z] of [[B * 0.78, 0.25, 0, L * 0.06], [B * 0.78, 0.25, 0, L * 0.26], [0.25, L * 0.2, B * 0.39, L * 0.16], [0.25, L * 0.2, -B * 0.39, L * 0.16]]) b.box("neonAmber", w, 0.2, d, x, F + 3.62, z);
    b.box("steel", 0.5, 3.2, 0.5, B * 0.3, F + 1.6, L * 0.07);
    b.box("steel", 0.5, 3.2, 0.5, -B * 0.3, F + 1.6, L * 0.07);
    b.box("crane", 1.4, 7, 1.4, B * 0.28, F + 3.5, L * 0.4);
    b.box("crane", 0.7, 0.7, 11, B * 0.28, F + 7.6, L * 0.4 - 4.5, -0.45);
    navigationLights(b, F + 12.6, -L * 0.12, F + 7, -L * 0.18, B * 0.34);
  },
  // A fast water bus: a long glazed cabin and running light strips.
  hydrofoil(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullGrey", "deck");
    const F = b.deckAt(0);
    b.cabin("superWhite", B * 0.82, 2.2, L * 0.62, 0, F + 1.1, L * 0.04);
    b.cabin("glass", B * 0.84, 1.1, L * 0.56, 0, F + 1.5, L * 0.03);
    b.box("superGrey", B * 0.5, 0.3, L * 0.3, 0, F + 2.4, L * 0.12);
    for (const side of [-1, 1]) b.box("neonCyan", 0.14, 0.24, L * 0.6, side * (b.beamAt(L * 0.05) + 0.02), F * 0.6, L * 0.05);
    navigationLights(b, F + 3.6, L * 0.05, F + 2.2, -L * 0.2, B * 0.42);
  },
  // A party catamaran: an open lounge under a wide lit canopy.
  catamaran(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullWhite", "teak");
    const F = b.deckAt(0);
    b.cabin("glass", B * 0.7, 2.2, L * 0.3, 0, F + 1.1, -L * 0.12);
    b.box("superWhite", B * 0.94, 0.3, L * 0.6, 0, F + 3.2, L * 0.06);
    for (const side of [-1, 1]) {
      for (const z of [-L * 0.2, L * 0.34]) b.box("steel", 0.25, 3, 0.25, side * B * 0.42, F + 1.6, z);
      b.box("neonMagenta", 0.16, 0.2, L * 0.6, side * B * 0.47, F + 3.2, L * 0.06);
    }
    b.box("neonCyan", B * 0.94, 0.2, 0.16, 0, F + 3.2, L * 0.36);
    navigationLights(b, F + 4.4, -L * 0.1, F + 2.4, -L * 0.12, B * 0.42);
  },
  // A floating market boat hung with neon signs.
  junk(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullBlack", "teak");
    const F = b.deckAt(0);
    b.box("deckRed", B * 0.78, 2.6, L * 0.5, 0, F + 1.3, L * 0.08);
    b.box("windows", B * 0.79, 1, L * 0.46, 0, F + 1.5, L * 0.08);
    b.box("superGrey", B * 0.9, 0.3, L * 0.56, 0, F + 2.75, L * 0.08);
    b.box("neonAmber", B * 0.5, 1.1, 0.2, 0, F + 3.6, -L * 0.18);
    b.box("neonMagenta", 0.2, 1.4, L * 0.22, B * 0.46, F + 3.7, L * 0.1);
    b.box("neonCyan", 0.2, 1, L * 0.16, -B * 0.46, F + 3.5, L * 0.02);
    for (let lantern = 0; lantern < 5; lantern++) b.light("navRed", (lantern - 2) * B * 0.18, F + 3.1, -L * 0.3, 0.9);
    navigationLights(b, F + 4.8, L * 0.08, F + 2.4, -L * 0.1, B * 0.42);
  },
  // A fishing boat: wheelhouse aft, mast and boom, a heap of nets on deck.
  fishing(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullGreen", "deck");
    const F = b.deckAt(0);
    b.cabin("superWhite", B * 0.62, 2.4, L * 0.24, 0, F + 1.2, L * 0.24);
    b.cabin("windowsCool", B * 0.63, 0.9, L * 0.241, 0, F + 1.6, L * 0.24);
    b.box("steel", 0.25, 6, 0.25, 0, F + 3, -L * 0.02);
    b.box("crane", 0.3, 0.3, L * 0.34, 0, F + 4.6, -L * 0.16, 0.35);
    b.add("sand", new THREE.SphereGeometry(1, 10, 6).scale(B * 0.3, 0.8, L * 0.12), 0, F + 0.5, -L * 0.2);
    b.box("neonAmber", B * 0.3, 0.2, 0.2, 0, F + 2.5, L * 0.12);
    navigationLights(b, F + 6.3, -L * 0.02, F + 2.2, L * 0.2, B * 0.34);
  },
  // A speedboat: little more than a windscreen and a light strip.
  speedboat(b: ShipBuilder) {
    const { length: L, beam: B } = b.spec;
    b.hull("hullWhite", "teak");
    const F = b.deckAt(0);
    b.cabin("glass", B * 0.72, 0.9, L * 0.26, 0, F + 0.45, -L * 0.04);
    for (const side of [-1, 1]) b.box("neonMagenta", 0.1, 0.16, L * 0.4, side * (b.beamAt(L * 0.1) + 0.02), F - 0.12, L * 0.1);
    navigationLights(b, F + 1.5, L * 0.1, F + 0.5, -L * 0.2, B * 0.4);
  },
};

type ShipType = keyof typeof shipTypes;
type Vessel = { type: ShipType; hull: HullSpec; lane: number; direction: 1 | -1; speed: number };

// Inbound traffic keeps to the port bank (-x), outbound to starboard (+x). Lanes
// are laid out from each bank to mid-canal by scaled beam, leaving the bridge
// piers at x = ±185 clear. Small craft of the same speed share a lane.
const hull = (length: number, beam: number, freeboard: number, draft: number, bowPower: number, sheer: number, bowClose = 1): HullSpec => ({ length, beam, freeboard, draft, bowPower, bowClose, sheer });
const FLEET: Vessel[] = [
  { type: "junk", lane: -241, direction: -1, speed: 5, hull: hull(24, 8, 1.8, 1.6, 1.4, 1.2) },
  { type: "fishing", lane: -241, direction: -1, speed: 5, hull: hull(20, 6, 1.7, 1.8, 1.5, 1.5) },
  { type: "tug", lane: -221, direction: -1, speed: 7, hull: hull(30, 10, 2.6, 3.4, 1.3, 1.6) },
  { type: "speedboat", lane: -200, direction: -1, speed: 24, hull: hull(9, 2.8, 0.9, 0.5, 1.2, 0.5) },
  { type: "hydrofoil", lane: -200, direction: -1, speed: 24, hull: hull(28, 6, 1.6, 1, 1.5, 0.9) },
  { type: "container", lane: -158, direction: -1, speed: 8.5, hull: hull(140, 22, 6.5, 7, 2.2, 2.6) },
  { type: "ferry", lane: -122.5, direction: -1, speed: 12, hull: hull(62, 14, 3.2, 2.4, 1.6, 1.2) },
  { type: "roro", lane: -91.5, direction: -1, speed: 9, hull: hull(120, 17, 6, 6, 3, 1, 0.6) },
  { type: "barge", lane: -57.8, direction: -1, speed: 5, hull: hull(96, 17, 2.4, 3.6, 3, 0.6, 0.38) },
  { type: "patrol", lane: -32.5, direction: -1, speed: 20, hull: hull(38, 7.5, 2.4, 1.8, 1.4, 1.4) },
  { type: "taxi", lane: 29.2, direction: 1, speed: 17, hull: hull(16, 4.4, 1.4, 0.9, 1.2, 0.8) },
  { type: "speedboat", lane: 29.2, direction: 1, speed: 17, hull: hull(10, 3, 0.9, 0.5, 1.2, 0.5) },
  { type: "yacht", lane: 46.3, direction: 1, speed: 15, hull: hull(46, 9, 3, 2, 1.5, 1.6) },
  { type: "catamaran", lane: 46.3, direction: 1, speed: 15, hull: hull(34, 11, 1.8, 1.2, 1.3, 0.8) },
  { type: "research", lane: 70.2, direction: 1, speed: 10, hull: hull(60, 12, 3.4, 3.6, 1.7, 1.8) },
  { type: "ferry", lane: 95.9, direction: 1, speed: 11, hull: hull(56, 13, 3.1, 2.3, 1.6, 1.2) },
  { type: "lng", lane: 127, direction: 1, speed: 7, hull: hull(112, 18, 5.2, 6.5, 2, 2) },
  { type: "tanker", lane: 163.5, direction: 1, speed: 7.5, hull: hull(118, 19, 5.5, 7, 2, 2.2) },
  { type: "coaster", lane: 203, direction: 1, speed: 9, hull: hull(82, 14, 4.2, 4.5, 1.9, 2) },
  { type: "cruise", lane: 234.5, direction: 1, speed: 10, hull: hull(150, 17, 6, 6, 2.1, 2.4) },
];

function stripedTexture(stripes: number, light: string, dark: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 128; canvas.height = 16;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = light; ctx.fillRect(0, 0, 128, 16);
  ctx.fillStyle = dark;
  for (let i = 0; i < stripes; i++) ctx.fillRect((i * 128) / stripes, 0, 128 / stripes / 3, 16);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function windowTexture(warm: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 32;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0b161c"; ctx.fillRect(0, 0, 256, 32);
  for (let i = 0; i < 20; i++) {
    const on = rand(i * 5 + (warm ? 1 : 9)) > 0.22;
    ctx.fillStyle = on ? (warm ? (rand(i) > 0.3 ? "#ffd6a0" : "#fff0d8") : "#9fe9f4") : "#14232b";
    ctx.fillRect(i * 12.8 + 3, 8, 6.4, 15);
    ctx.fillStyle = "#304149";
    ctx.fillRect(i * 12.8 + 5.8, 8, 0.8, 15);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Fleet-wide uniforms: per-ship pose (x, heave, z, heading ±1 / 0 hidden) and tilt (pitch, roll). */
type FleetUniforms = {
  shipPose: { value: THREE.Vector4[] };
  shipTilt: { value: THREE.Vector4[] };
  shipStrobe: { value: THREE.Vector2 };
};

const FLEET_VERTEX_PARS = /* glsl */`
#define SHIPS ${SHIP_COUNT}
uniform vec4 shipPose[SHIPS];
uniform vec4 shipTilt[SHIPS];
attribute float aShip;
`;
// Roll, heading, then pitch (three's Euler XYZ), then the fleet scale and position.
const FLEET_PLACE = /* glsl */`
{
  int sid = int(aShip + 0.5);
  vec4 pose = shipPose[sid];
  vec4 tilt = shipTilt[sid];
  vec3 p = transformed;
  float cr = cos(tilt.y), sr = sin(tilt.y);
  p = vec3(p.x * cr - p.y * sr, p.x * sr + p.y * cr, p.z);
  p.xz *= pose.w < 0.0 ? -1.0 : 1.0;
  float cp = cos(tilt.x), sp = sin(tilt.x);
  p = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp);
  transformed = p * ${SHIP_SCALE.toFixed(2)} + pose.xyz;
  if (abs(pose.w) < 0.5) transformed = vec3(0.0, -1.0e5, 0.0);
}
#include <project_vertex>
`;

/** Place every vertex of the merged fleet from its ship's pose uniform. */
function fleetPatch(material: THREE.Material, uniforms: FleetUniforms, extra?: (shader: THREE.WebGLProgramParametersWithUniforms) => void) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.shipPose = uniforms.shipPose;
    shader.uniforms.shipTilt = uniforms.shipTilt;
    shader.uniforms.shipStrobe = uniforms.shipStrobe;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${FLEET_VERTEX_PARS}`)
      .replace("#include <project_vertex>", FLEET_PLACE)
      .replace("#include <defaultnormal_vertex>", `{ int nid = int(aShip + 0.5); objectNormal.xz *= shipPose[nid].w < 0.0 ? -1.0 : 1.0; }\n#include <defaultnormal_vertex>`);
    extra?.(shader);
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|fleet1`;
  material.needsUpdate = true;
  return material;
}

/**
 * Object-space paint wear survives geometry batching without stretching hull
 * UVs. Colour, roughness and metalness come per vertex, so all hulls share
 * one material and all superstructure paint another.
 */
function marinePaint(hull: boolean) {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, vertexColors: true });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>",
      "#include <common>\nvarying vec3 vMarinePosition;\nattribute vec2 aPbr;\nvarying vec2 vPbr;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMarinePosition = position;\nvPbr = aPbr;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", /* glsl */`
      #include <common>
      varying vec3 vMarinePosition;
      varying vec2 vPbr;
      float marineGrain(vec2 p) {
        return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453);
      }
    `).replace("#include <color_fragment>", /* glsl */`
      #include <color_fragment>
      vec3 mp = vMarinePosition;
      float grain = marineGrain(mp.xz * 1.7 + mp.y * 3.1);
      float detail = 1.0 - smoothstep(0.25, 1.5, length(fwidth(mp)));
      diffuseColor.rgb *= 0.98 + (grain - 0.5) * 0.1 * detail;
      ${hull ? /* glsl */`
        // Welded plates and subtle vertical runoff from the deck edge.
        vec2 plates = vec2(mp.z / 7.0, mp.y / 1.7);
        vec2 edge = abs(fract(plates + 0.5) - 0.5);
        vec2 aa = max(fwidth(plates), vec2(0.002));
        float seam = max(1.0 - smoothstep(aa.x, aa.x * 2.0, edge.x),
          1.0 - smoothstep(aa.y, aa.y * 2.0, edge.y));
        diffuseColor.rgb *= 1.0 - seam * 0.13;
        float streak = pow(marineGrain(vec2(mp.z * 2.0, floor(mp.x))), 12.0)
          * smoothstep(0.2, 4.0, mp.y) * 0.2;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.065, 0.025), streak);
        float boot = 1.0 - smoothstep(0.18, 0.65, mp.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.065, 0.075, 0.072), boot * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.035, 0.025), 1.0 - smoothstep(-0.7, -0.25, mp.y));
      ` : ""}
    `).replace("#include <roughnessmap_fragment>", "float roughnessFactor = vPbr.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vPbr.y;");
  };
  material.customProgramCacheKey = () => `marine-paint-${hull ? "hull" : "deck"}`;
  return material;
}

type Group = "hull" | "paint" | "container" | "windows" | "windowsCool" | "neon" | "lamp";
type Look = { group: Group; color: number | [number, number, number]; rough?: number; metal?: number; flash?: number };

const LOOKS: Record<MaterialKey, Look> = {
  hullNavy: { group: "hull", color: 0x1c3045, rough: 0.55, metal: 0.35 },
  hullWhite: { group: "hull", color: 0xd6dde0, rough: 0.4, metal: 0.15 },
  hullBlack: { group: "hull", color: 0x15191c, rough: 0.6, metal: 0.35 },
  hullGrey: { group: "hull", color: 0x4f5b63, rough: 0.45, metal: 0.5 },
  hullRed: { group: "hull", color: 0x6e2621, rough: 0.55, metal: 0.35 },
  hullGreen: { group: "hull", color: 0x24463a, rough: 0.55, metal: 0.35 },
  deck: { group: "paint", color: 0x3d4341, rough: 0.9, metal: 0.2 },
  deckGreen: { group: "paint", color: 0x2f5a43, rough: 0.85, metal: 0.2 },
  deckRed: { group: "paint", color: 0x7a2f26, rough: 0.8, metal: 0.25 },
  superWhite: { group: "paint", color: 0xc9d2d6, rough: 0.5, metal: 0.15 },
  superGrey: { group: "paint", color: 0x5d676d, rough: 0.5, metal: 0.45 },
  steel: { group: "paint", color: 0x6b747a, rough: 0.4, metal: 0.75 },
  funnel: { group: "paint", color: 0x8f2c24, rough: 0.5, metal: 0.3 },
  glass: { group: "paint", color: 0x0a1d27, rough: 0.08, metal: 0.9 },
  rubber: { group: "paint", color: 0x111111, rough: 0.95, metal: 0 },
  sand: { group: "paint", color: 0x8a7556, rough: 1, metal: 0 },
  lifeboat: { group: "paint", color: 0xd9611f, rough: 0.5, metal: 0.1 },
  crane: { group: "paint", color: 0xb69a2a, rough: 0.5, metal: 0.4 },
  teak: { group: "paint", color: 0x8c7453, rough: 0.88, metal: 0.02 },
  windows: { group: "windows", color: 0xffffff },
  windowsCool: { group: "windowsCool", color: 0xffffff },
  containerRed: { group: "container", color: 0x7d3329 },
  containerBlue: { group: "container", color: 0x2b4e74 },
  containerGreen: { group: "container", color: 0x3a6448 },
  containerOrange: { group: "container", color: 0xb3622c },
  containerGrey: { group: "container", color: 0x7d8489 },
  neonCyan: { group: "neon", color: 0x30dce9 },
  neonMagenta: { group: "neon", color: 0xf6558f },
  neonAmber: { group: "neon", color: 0xffb971 },
  navRed: { group: "lamp", color: [6, 0.25, 0.2] },
  navGreen: { group: "lamp", color: [0.2, 6, 0.9] },
  navWhite: { group: "lamp", color: [5, 5, 4.6] },
  flashRed: { group: "lamp", color: [6, 0.2, 0.2], flash: 1 },
  flashBlue: { group: "lamp", color: [0.2, 0.6, 7], flash: 2 },
};

const scratchColor = new THREE.Color();

/** Bake the per-vertex look (colour, roughness/metalness, ship index, strobe channel). */
function tagged(geometry: THREE.BufferGeometry, look: Look, ship: number) {
  const g = geometry.index ? geometry : geometry;
  const count = g.getAttribute("position").count;
  const color = new Float32Array(count * 3), pbr = new Float32Array(count * 2);
  const index = new Float32Array(count).fill(ship), flash = new Float32Array(count).fill(look.flash ?? 0);
  if (Array.isArray(look.color)) scratchColor.setRGB(look.color[0], look.color[1], look.color[2]);
  else scratchColor.setHex(look.color);
  for (let i = 0; i < count; i++) {
    color[i * 3] = scratchColor.r; color[i * 3 + 1] = scratchColor.g; color[i * 3 + 2] = scratchColor.b;
    pbr[i * 2] = look.rough ?? 0.5; pbr[i * 2 + 1] = look.metal ?? 0.3;
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute("aPbr", new THREE.Float32BufferAttribute(pbr, 2));
  g.setAttribute("aShip", new THREE.Float32BufferAttribute(index, 1));
  g.setAttribute("aFlash", new THREE.Float32BufferAttribute(flash, 1));
  return g;
}

/** Sliced generator version of `createCanalShips` so building the fleet never blocks a frame. */
export function* createCanalShipsSteps() {
  const textures = [stripedTexture(40, "#ffffff", "#9a9a9a"), windowTexture(true), windowTexture(false)];
  const [corrugated, warmWindows, coolWindows] = textures;
  const fleet: FleetUniforms = {
    shipPose: { value: FLEET.map(() => new THREE.Vector4()) },
    shipTilt: { value: FLEET.map(() => new THREE.Vector4()) },
    shipStrobe: { value: new THREE.Vector2(1, 0) },
  };
  const windowsMat = (map: THREE.Texture) => new THREE.MeshStandardMaterial({
    color: 0xffffff, map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.25, metalness: 0.2 });
  const neon = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: 0xffffff, emissiveIntensity: 2.4, roughness: 0.3 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, toneMapped: false });
  const materials: Record<Group, THREE.Material> = {
    hull: marinePaint(true),
    paint: marinePaint(false),
    container: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: corrugated, bumpMap: corrugated, bumpScale: 0.035, roughness: 0.7, metalness: 0.3 }),
    windows: windowsMat(warmWindows),
    windowsCool: windowsMat(coolWindows),
    neon,
    lamp,
  };
  for (const [group, material] of Object.entries(materials) as [Group, THREE.Material][]) {
    fleetPatch(material, fleet, shader => {
      if (group === "neon") {
        shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;");
      }
      if (group === "lamp") {
        // Patrol strobes alternate red/blue; the channel rides in aFlash.
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nattribute float aFlash;\nuniform vec2 shipStrobe;")
          .replace("#include <color_vertex>", "#include <color_vertex>\nvColor.rgb *= aFlash < 0.5 ? 1.0 : aFlash < 1.5 ? mix(0.03, 1.0, shipStrobe.x) : mix(0.03, 1.0, shipStrobe.y);");
      }
    });
  }

  // Merge every ship's parts per material group.
  const parts = new Map<Group, THREE.BufferGeometry[]>();
  const hullUniform = FLEET.map(vessel => new THREE.Vector4(
    vessel.hull.length * SHIP_SCALE, vessel.hull.beam * SHIP_SCALE, vessel.hull.bowClose, vessel.hull.bowPower));
  const lanesTaken = new Map<number, number>();
  const vessels: ((typeof FLEET)[number] & { loop: number; offset: number; index: number })[] = [];
  for (let i = 0; i < FLEET.length; i++) {
    const vessel = FLEET[i];
    const builder = new ShipBuilder(vessel.hull);
    shipTypes[vessel.type](builder);
    builder.outfitting(vessel.type === "tug" || vessel.type === "barge" || vessel.type === "fishing" || vessel.type === "junk");
    builder.build().forEach((geometry, key) => {
      const look = LOOKS[key];
      const list = parts.get(look.group) ?? [];
      list.push(tagged(geometry, look, i));
      parts.set(look.group, list);
    });
    // Every ship has its own voyage length, so arrivals never fall into a rhythm. Two ships
    // sharing a lane share its length and sail half a voyage apart, so they never meet.
    const shared = lanesTaken.get(vessel.lane) ?? 0;
    lanesTaken.set(vessel.lane, shared + 1);
    const loop = SHIP_LOOP * (1 + rand(Math.abs(vessel.lane) * 0.37 + 11) * 0.7);
    vessels.push({ ...vessel, loop, offset: (rand(Math.abs(vessel.lane) * 1.91 + 5) + shared * 0.5) % 1, index: i });
    if (i % 2 === 1) yield;
  }
  const group = new THREE.Group();
  group.name = "canal-fleet";
  for (const [key, geometries] of parts.entries()) {
    const merged = mergeGeometries(geometries, false);
    geometries.forEach(geometry => geometry.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, materials[key]);
    mesh.frustumCulled = false;
    mesh.receiveShadow = key !== "lamp" && key !== "neon";
    mesh.name = `fleet-${key}`;
    group.add(mesh);
    yield;
  }

  // Wakes: the water shader loops only over ships near the camera, packed first.
  const shipUniform = FLEET.map(() => new THREE.Vector4());
  const wakeHulls = FLEET.map(() => new THREE.Vector4());
  const active = { value: 0 };
  const windowMaterials = [materials.windows, materials.windowsCool] as THREE.MeshStandardMaterial[];

  /** `travel` scrolls the district past the camera; `elapsed` advances each ship through the water. */
  const update = (elapsed: number, travel: number, night: boolean) => {
    let count = 0;
    for (let i = 0; i < vessels.length; i++) {
      const vessel = vessels[i];
      const { hull, direction } = vessel;
      const speed = vessel.speed * FROUDE;
      const run = vessel.offset * vessel.loop - travel + elapsed * speed * direction, voyage = Math.floor(run / vessel.loop);
      const z = -(run - voyage * vessel.loop) + WRAP_OFFSET;
      // Each pass is a new voyage, and about one in four never comes, so ships arrive at irregular times.
      // A skipped voyage is decided at the wrap, behind the camera or deep in the haze, never in view.
      if (rand(i * 13.7 + voyage * 3.1) < 0.26) {
        fleet.shipPose.value[i].set(vessel.lane, 0, -80000, direction > 0 ? 1 : -1);
        continue;
      }
      // Gentle heave, roll and pitch; small hulls move more than large ones.
      const scale = Math.min(1.6, 30 / hull.length);
      fleet.shipPose.value[i].set(vessel.lane, Math.sin(elapsed * 0.9 + i * 1.7) * 0.12 * scale, z, direction > 0 ? 1 : -1);
      fleet.shipTilt.value[i].set(Math.sin(elapsed * 0.55 + i) * 0.006 * scale, Math.sin(elapsed * 0.7 + i * 1.3) * 0.014 * scale, 0, 0);
      // CPU cull for the wake loop: ships within ~3 km (their wakes trail ~1.5 km).
      if (z < 2200 && z > -3200) {
        shipUniform[count].set(vessel.lane, z, direction, speed);
        wakeHulls[count].copy(hullUniform[i]);
        count++;
      }
    }
    active.value = count;
    for (const material of windowMaterials) material.emissiveIntensity = night ? 0.85 : 0.12;
    const strobe = Math.floor(elapsed * 3.2) % 2 === 0;
    fleet.shipStrobe.value.set(strobe ? 1 : 0, strobe ? 0 : 1);
  };

  return { group, materials: Object.values(materials), textures, update, shipUniform, hullUniform: wakeHulls, activeShips: active };
}

export function createCanalShips() {
  const gen = createCanalShipsSteps();
  let step = gen.next();
  while (!step.done) step = gen.next();
  return step.value;
}

let cachedWaterNormalData: Uint8Array | null = null;

/**
 * Tiling water normal map (256², 40 m tile in the shader): a sum of wave
 * trains with integer wave numbers, so it repeats exactly. rg = slope,
 * b = foam/aeration noise. Built once and cached (~5 ms first time, 0 ms after).
 */
export function createWaterNormalTexture() {
  const size = 256;
  let data = cachedWaterNormalData;
  if (!data) {
    data = new Uint8Array(size * size * 4);
    const waves: [number, number, number, number][] = [];
    for (let i = 0; i < 16; i++) {
      // Wind from roughly ahead-left: directions spread ±70° around it.
      const angle = -1.1 + (rand(i * 3.1) - 0.5) * 2.4;
      const k = 2 + Math.floor(Math.pow(rand(i * 5.7), 1.4) * 22);
      const nx = Math.round(Math.cos(angle) * k), nz = Math.round(Math.sin(angle) * k);
      if (!nx && !nz) continue;
      const amp = Math.pow(Math.hypot(nx, nz), -1.5);
      waves.push([nx, nz, amp, rand(i * 9.3) * Math.PI * 2]);
    }
    // Separable evaluation: cos(a + b) = cos a cos b - sin a sin b, per wave.
    const slopes = new Float32Array(size * size * 2);
    const cx = new Float32Array(size), sx_ = new Float32Array(size), cy = new Float32Array(size), sy_ = new Float32Array(size);
    for (const [nx, nz, amp, phase] of waves) {
      for (let i = 0; i < size; i++) {
        const ax = (2 * Math.PI * nx * i) / size + phase, ay = (2 * Math.PI * nz * i) / size;
        cx[i] = Math.cos(ax); sx_[i] = Math.sin(ax); cy[i] = Math.cos(ay); sy_[i] = Math.sin(ay);
      }
      for (let y = 0; y < size; y++) {
        const c1 = cy[y], s1 = sy_[y], row = y * size * 2;
        for (let x = 0; x < size; x++) {
          const c = (cx[x] * c1 - sx_[x] * s1) * amp;
          slopes[row + x * 2] += c * nx;
          slopes[row + x * 2 + 1] += c * nz;
        }
      }
    }
    let rms = 0;
    for (let i = 0; i < slopes.length; i++) rms += slopes[i] * slopes[i];
    rms = Math.sqrt(rms / (size * size * 2));
    const lattices = new Map<number, Float32Array>();
    const foam = (x: number, y: number, cell: number) => {
      const p = size / cell;
      let lattice = lattices.get(cell);
      if (!lattice) {
        lattice = new Float32Array(p * p);
        for (let i = 0; i < lattice.length; i++) lattice[i] = rand((i % p) * 31.7 + Math.floor(i / p) * 97.3 + cell);
        lattices.set(cell, lattice);
      }
      const gx = x / cell, gy = y / cell, ix = Math.floor(gx), iy = Math.floor(gy);
      const fx = gx - ix, fy = gy - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const x0 = ix % p, x1 = (ix + 1) % p, y0 = (iy % p) * p, y1 = ((iy + 1) % p) * p;
      const a = lattice[y0 + x0], b = lattice[y0 + x1], c = lattice[y1 + x0], d = lattice[y1 + x1];
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };
    for (let i = 0; i < size * size; i++) {
      const x = i % size, y = Math.floor(i / size);
      data[i * 4] = Math.round(Math.max(0, Math.min(255, (slopes[i * 2] / (rms * 3)) * 127.5 + 127.5)));
      data[i * 4 + 1] = Math.round(Math.max(0, Math.min(255, (slopes[i * 2 + 1] / (rms * 3)) * 127.5 + 127.5)));
      data[i * 4 + 2] = Math.round((foam(x, y, 16) * 0.6 + foam(x, y, 4) * 0.4) * 255);
      data[i * 4 + 3] = 255;
    }
    cachedWaterNormalData = data;
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Canal water: wakes from nearby ships, wind ripples from one tiling normal
 * map scrolled in two directions, Fresnel between the water body and the
 * reflection (the planar Reflector on High/Medium, the analytic sky plus a
 * stand-in for the reflected skyline on Low), a sun glint, foam and the
 * shared aerial perspective.
 */
export function canalWaterShader(shipUniform: THREE.Vector4[], hullUniform: THREE.Vector4[]) {
  return {
    name: "CanalWaterShader",
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      time: { value: 0 },
      waterTravel: { value: 0 },
      ships: { value: shipUniform },
      hulls: { value: hullUniform },
      activeShips: { value: 0 },
      foamColor: { value: new THREE.Color(0.85, 0.9, 0.92) },
      waterNormal: { value: null as THREE.Texture | null },
      /** 1 = planar reflection, 0 = analytic sky (Low tier). */
      reflectMix: { value: 1 },
      /** Ripple slope scale (calm .. rain). */
      waterRipple: { value: 0.06 },
      /** 0 dry .. 1 heavy rain: rougher, duller reflection. */
      waterRain: { value: 0 },
      waterDeep: { value: new THREE.Color(0.012, 0.03, 0.034) },
      /** Average reflected skyline colour (Low tier stand-in) and its window light. */
      waterSkyline: { value: new THREE.Color(0.05, 0.06, 0.07) },
      waterNight: { value: 0 },
    },
    vertexShader: /* glsl */`
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorld;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #define SHIPS ${SHIP_COUNT}
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform sampler2D waterNormal;
      uniform float time;
      uniform float waterTravel;
      uniform vec4 ships[SHIPS]; // x, z, direction (+1 heads to -z), speed m/s
      uniform vec4 hulls[SHIPS]; // length, beam, bow fullness, bow exponent
      uniform int activeShips;
      uniform vec3 foamColor, waterDeep, waterSkyline;
      uniform float reflectMix, waterRipple, waterRain, waterNight;
      varying vec4 vUv;
      varying vec3 vWorld;
      #include <logdepthbuf_pars_fragment>
      ${ATMOSPHERE_GLSL}

      // q.x = metres behind the bow, q.y = lateral offset. The Kelvin pattern is
      // steady in the ship's frame: transverse crests plus divergent crests that
      // pile up on the 19.47 degree cusp lines.
      float kelvin(vec2 q, vec4 s, vec4 h) {
        float L = h.x, B = h.y, U = s.w;
        float d = q.x, lat = abs(q.y);
        float reach = U * 55.0 + L * 3.0;
        if (d < -B || d > reach || lat > d * 0.37 + B * 1.5) return 0.0;
        float k = clamp(9.81 / (U * U), 0.018, 0.3);
        float t = lat / (d * 0.3536 + B * 0.5);
        float inside = 1.0 - smoothstep(0.9, 1.15, t);
        float amp = 0.85 * (U / 12.0) * exp(-2.2 * d / reach) * inversesqrt(1.0 + max(d, 0.0) / L);
        float transverse = cos(k * d * (1.0 + 0.55 * t * t)) * (1.0 - t * t);
        float divergent = cos(k * 1.7 * (lat * 0.574 - d * 0.819)) * smoothstep(0.3, 0.95, t);
        float cusp = exp(-pow((1.0 - t) * 3.5, 2.0));
        return amp * inside * (transverse * 0.5 + divergent * (0.3 + cusp * 0.9));
      }

      // Returns (foam, turbulence): hull-side spray, bow cushion, propeller wash and cusp breaking.
      vec2 foamField(vec2 q, vec4 s, vec4 h) {
        float L = h.x, B = h.y, U = s.w;
        float d = q.x, lat = abs(q.y);
        float reach = U * 40.0 + L * 3.5;
        if (d < -B || d > reach || lat > d * 0.37 + B * 1.5) return vec2(0.0);
        float u = clamp(1.0 - d / L, 0.0, 1.0);
        float hb = B * 0.5 * (0.86 + 0.14 * min(1.0, u / 0.2))
          * (1.0 - h.z * pow(clamp((u - 0.5) / 0.5, 0.0, 1.0), h.w));
        float vigour = clamp(U / 13.0, 0.25, 1.5);
        float side = exp(-pow((lat - hb - 0.6) / (1.0 + U * 0.09), 2.0)) * step(d, L * 1.02)
          * smoothstep(-2.0, 3.0, d) * mix(1.0, 0.35, clamp(d / L, 0.0, 1.0)) * vigour;
        float bow = exp(-pow((d + 0.7 - lat * 0.7) / (1.2 + U * 0.09), 2.0))
          * exp(-lat / (B * 0.5 + 2.0)) * vigour;
        float aft = max(d - L * 0.9, 0.0);
        float width = B * 0.22 + aft * 0.042 + sqrt(aft) * 0.35;
        // Twin propeller streams merge into a gently meandering turbulent trail.
        float eddy = sin(aft * 0.055 - time * 0.7) * min(aft * 0.016, B * 0.18);
        float propeller = min(abs(q.y - eddy - B * 0.16), abs(q.y - eddy + B * 0.16));
        float core = exp(-pow(propeller / width, 2.0)) * smoothstep(L * 0.9, L * 1.03, d);
        float wash = core * (exp(-aft / (40.0 + U * 15.0)) + exp(-aft / 18.0) * 0.8);
        float shoulder = exp(-pow((lat - B * 0.43 - aft * 0.18) / (1.5 + aft * 0.024), 2.0))
          * exp(-aft / (U * 9.0)) * smoothstep(L * 0.92, L * 1.04, d) * vigour * 0.65;
        // Only fast hulls break the divergent crests on the cusp lines, and they
        // break as short echelon feathers rather than a continuous line.
        float edge = lat / (d * 0.3536 + B * 0.5);
        float k = clamp(9.81 / (U * U), 0.018, 0.3);
        float crest = pow(max(0.0, cos(k * 1.7 * (lat * 0.574 - d * 0.819))), 3.0);
        float cuspFoam = exp(-pow((1.0 - edge) * d / (2.5 + d * 0.02), 2.0)) * crest
          * exp(-d / (U * 8.0 + 20.0)) * clamp((U - 9.0) / 14.0, 0.0, 1.0) * 0.8;
        float turbulence = core * exp(-aft / (90.0 + U * 40.0));
        return vec2(side + bow + wash + shoulder + cuspFoam, turbulence);
      }

      void main() {
        #include <logdepthbuf_fragment>
        vec2 p = vWorld.xz;
        vec2 waterPoint = p - vec2(0.0, waterTravel);
        float footprint = max(length(dFdx(p)), length(dFdy(p)));
        float e = max(1.2, footprint * 0.65);
        float h0 = 0.0, hx = 0.0, hz = 0.0, foam = 0.0, turbulence = 0.0;
        for (int i = 0; i < SHIPS; i++) {
          if (i >= activeShips) break;
          vec4 s = ships[i], h = hulls[i];
          vec2 r = p - s.xy;
          vec2 q = vec2(h.x * 0.5 + r.y * s.z, r.x);
          h0 += kelvin(q, s, h);
          hx += kelvin(q + vec2(0.0, e), s, h);
          hz += kelvin(q + vec2(e * s.z, 0.0), s, h);
          vec2 f = foamField(q, s, h);
          foam += f.x; turbulence += f.y;
        }
        vec2 slope = vec2(hx - h0, hz - h0) / e;
        // Multi-directional Gerstner swell + tiling normal-map ripples + rain rings.
        vec4 nA = texture2D(waterNormal, waterPoint / 40.0 + vec2(0.0045, 0.0105) * time);
        vec4 nB = texture2D(waterNormal, waterPoint.yx / 24.0 + vec2(-0.0085, 0.0035) * time);
        vec4 nC = texture2D(waterNormal, waterPoint / 13.0 + vec2(0.012, -0.009) * time);
        vec2 ripple = (nA.xy * 2.0 - 1.0)
          + (nB.yx * 2.0 - 1.0) * vec2(-0.78, 0.78)
          + (nC.xy * 2.0 - 1.0) * 0.35;
        vec2 swell = vec2(
          cos(dot(waterPoint, vec2(0.085, 0.052)) - time * 1.65) * 0.55
            + cos(dot(waterPoint, vec2(-0.048, 0.115)) - time * 2.15 + 1.4) * 0.35,
          sin(dot(waterPoint, vec2(0.062, -0.095)) - time * 1.85 + 2.3) * 0.5
        );
        slope += (ripple + swell * 0.65) * waterRipple;
        if (waterRain > 0.05) {
          vec2 rc = waterPoint / 3.8, rid = floor(rc);
          float rseed = atmoHash(rid);
          float rage = fract(time * (1.1 + rseed * 0.65) + rseed * 6.28);
          vec2 rd = fract(rc) - 0.5;
          float ring = smoothstep(0.075, 0.0, abs(length(rd) - rage * 0.43)) * (1.0 - rage);
          slope += normalize(rd + 0.001) * ring * waterRain * 0.22;
        }
        float viewDistance = length(vWorld - cameraPosition);
        float visibility = exp(-atmoOptical(atmoEyeHeight, vWorld.y - cameraPosition.y, viewDistance) * 0.6);
        vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
        vec3 viewDirection = normalize(cameraPosition - vWorld);
        vec3 r = reflect(-viewDirection, normal);
        r.y = max(r.y, 0.01);
        r = normalize(r);
        // Planar reflection, displaced by the wave slope.
        vec2 churn = (vec2(nB.z, nA.z) - 0.5) * turbulence * 0.006;
        vec2 offset = clamp((slope * 0.016 + churn) * (1000.0 / max(viewDistance, 350.0)), vec2(-0.012), vec2(0.012)) * visibility;
        // Ripples smear reflected lights into short vertical streaks (most
        // visible at night): three extra taps along the screen vertical.
        vec2 proj = vUv.xy / vUv.w + offset;
        float streak = (0.0025 + waterRipple * 0.03) * (1.0 + waterRain);
        vec3 planar = texture2D(tDiffuse, proj).rgb * 0.4
          + texture2D(tDiffuse, proj + vec2(0.0, streak)).rgb * 0.25
          + texture2D(tDiffuse, proj - vec2(0.0, streak)).rgb * 0.2
          + texture2D(tDiffuse, proj + vec2(0.0, streak * 2.2)).rgb * 0.15;
        // Low tier: the sky in the reflected direction, with the bank towers
        // standing in where the reflected ray meets the skyline.
        vec3 sky = mix(atmoSkyBase(r), atmoFogColor(r), 0.4);
        float towards = abs(r.x) / max(length(r.xz), 1e-3);
        float bank = (300.0 - p.x * sign(r.x)) / max(towards, 0.05);
        float along = p.y - waterTravel + r.z / max(length(r.xz), 1e-3) * bank;
        float skylineH = 140.0 + 260.0 * atmoNoise(vec2(along * 0.004, sign(r.x) * 5.0));
        float rayHeight = r.y / max(length(r.xz), 1e-3) * bank;
        float hit = smoothstep(-30.0, 30.0, skylineH - rayHeight);
        // Reflected window lights: whole floors of offices, softened by the ripples.
        float windows = smoothstep(0.82, 0.95, atmoNoise(vec2(along / 9.0, rayHeight / 4.0))) * hit * waterNight;
        vec3 skyline = mix(waterSkyline, atmoFogColor(r), clamp(bank / 9000.0, 0.0, 1.0)) + vec3(1.0, 0.75, 0.45) * windows * 0.25;
        vec3 analytic = mix(sky, skyline, hit);
        vec3 reflected = mix(analytic, planar, reflectMix);
        // Rain roughens the surface: the reflection loses contrast.
        reflected = mix(reflected, mix(sky, waterSkyline, 0.5), waterRain * 0.35);
        float cosV = max(dot(normal, viewDirection), 0.0);
        float fresnel = (0.02 + 0.98 * pow(1.0 - cosV, 5.0)) * (1.0 + waterNight * 0.6);
        vec3 water = mix(waterDeep * (0.6 + 0.4 * atmoPhase.x), reflected, clamp(fresnel, 0.0, 1.0));
        // Sun glint toward the real sun (sharp core, softer sheen).
        vec3 h = normalize(viewDirection + atmoSunDir);
        float nh = max(dot(normal, h), 0.0);
        water += atmoSunColor * (pow(nh, 900.0) * 0.9 + pow(nh, 90.0) * 0.03) * visibility * (1.0 - waterRain * 0.7) * step(0.0, atmoSunDir.y);
        // Foam is fixed to the water and drifts slowly.
        float aeration = smoothstep(0.3, 0.78, nA.z * 0.7 + nB.z * 0.45);
        foam = (1.0 - exp(-foam * 1.5)) * (0.2 + aeration * 0.8) * visibility;
        water = mix(water, foamColor + planar * 0.3 * reflectMix, clamp(foam, 0.0, 1.0) * 0.85);
        water = atmoApplyFog(water, vWorld - cameraPosition);
        gl_FragColor = vec4(water, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
}
