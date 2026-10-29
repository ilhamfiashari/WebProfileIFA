import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Canal traffic for the cyberpunk city: ten vessels with lofted hulls, and a
// water shader that draws each vessel's Kelvin wake, propeller wash and bow
// wave directly on the reflective canal. World units are metres.

export const SHIP_COUNT = 10;
// Ships cycle through a stretch of canal shorter than the city loop, so most of
// the fleet stays within sight. They recycle behind the camera (where their
// wake is out of view) and re-enter far ahead, already deep in the haze.
const SHIP_LOOP = 7000;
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
  build(materials: Record<MaterialKey, THREE.Material>) {
    const group = new THREE.Group();
    this.parts.forEach((geometries, key) => {
      const merged = mergeGeometries(geometries, false);
      geometries.forEach(geometry => geometry.dispose());
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, materials[key]);
      const lit = !key.startsWith("nav") && !key.startsWith("flash") && !key.startsWith("neon");
      mesh.castShadow = lit;
      mesh.receiveShadow = lit;
      group.add(mesh);
    });
    return group;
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
};

type ShipType = keyof typeof shipTypes;
type Vessel = { type: ShipType; hull: HullSpec; lane: number; direction: 1 | -1; speed: number };

// Inbound traffic keeps to the port bank (-x), outbound to starboard (+x).
const FLEET: Vessel[] = [
  { type: "tug", lane: -232, direction: -1, speed: 7, hull: { length: 30, beam: 10, freeboard: 2.6, draft: 3.4, bowPower: 1.3, bowClose: 1, sheer: 1.6 } },
  { type: "container", lane: -190, direction: -1, speed: 8.5, hull: { length: 140, beam: 22, freeboard: 6.5, draft: 7, bowPower: 2.2, bowClose: 1, sheer: 2.6 } },
  { type: "ferry", lane: -142, direction: -1, speed: 12, hull: { length: 62, beam: 14, freeboard: 3.2, draft: 2.4, bowPower: 1.6, bowClose: 1, sheer: 1.2 } },
  { type: "patrol", lane: -108, direction: -1, speed: 20, hull: { length: 38, beam: 7.5, freeboard: 2.4, draft: 1.8, bowPower: 1.4, bowClose: 1, sheer: 1.4 } },
  { type: "barge", lane: -68, direction: -1, speed: 5, hull: { length: 96, beam: 17, freeboard: 2.4, draft: 3.6, bowPower: 3, bowClose: 0.38, sheer: 0.6 } },
  { type: "taxi", lane: 30, direction: 1, speed: 17, hull: { length: 16, beam: 4.4, freeboard: 1.4, draft: 0.9, bowPower: 1.2, bowClose: 1, sheer: 0.8 } },
  { type: "yacht", lane: 66, direction: 1, speed: 15, hull: { length: 46, beam: 9, freeboard: 3, draft: 2, bowPower: 1.5, bowClose: 1, sheer: 1.6 } },
  { type: "ferry", lane: 108, direction: 1, speed: 11, hull: { length: 56, beam: 13, freeboard: 3.1, draft: 2.3, bowPower: 1.6, bowClose: 1, sheer: 1.2 } },
  { type: "tanker", lane: 158, direction: 1, speed: 7.5, hull: { length: 118, beam: 19, freeboard: 5.5, draft: 7, bowPower: 2, bowClose: 1, sheer: 2.2 } },
  { type: "coaster", lane: 212, direction: 1, speed: 9, hull: { length: 82, beam: 14, freeboard: 4.2, draft: 4.5, bowPower: 1.9, bowClose: 1, sheer: 2 } },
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

/** Object-space paint wear survives geometry batching without stretching hull UVs. */
function marinePaint(color: number, roughness = 0.55, metalness = 0.35, hull = false) {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>",
      "#include <common>\nvarying vec3 vMarinePosition;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMarinePosition = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", /* glsl */`
      #include <common>
      varying vec3 vMarinePosition;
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
    `);
  };
  material.customProgramCacheKey = () => `marine-paint-${hull ? "hull" : "deck"}`;
  return material;
}

export function createCanalShips() {
  const textures = [stripedTexture(40, "#ffffff", "#9a9a9a"), windowTexture(true), windowTexture(false)];
  const [corrugated, warmWindows, coolWindows] = textures;
  const paint = marinePaint;
  const container = (color: number) =>
    new THREE.MeshStandardMaterial({ color, map: corrugated, bumpMap: corrugated, bumpScale: 0.035, roughness: 0.7, metalness: 0.3 });
  const windowsMat = (map: THREE.Texture) => new THREE.MeshStandardMaterial({
    color: 0xffffff, map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.25, metalness: 0.2 });
  const glow = (color: number) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.4, roughness: 0.3 });
  const lamp = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });
  const materials: Record<MaterialKey, THREE.Material> = {
    hullNavy: paint(0x1c3045, 0.55, 0.35, true), hullWhite: paint(0xd6dde0, 0.4, 0.15, true), hullBlack: paint(0x15191c, 0.6, 0.35, true),
    hullGrey: paint(0x4f5b63, 0.45, 0.5, true), hullRed: paint(0x6e2621, 0.55, 0.35, true), hullGreen: paint(0x24463a, 0.55, 0.35, true),
    deck: paint(0x3d4341, 0.9, 0.2), deckGreen: paint(0x2f5a43, 0.85, 0.2), deckRed: paint(0x7a2f26, 0.8, 0.25),
    superWhite: paint(0xc9d2d6, 0.5, 0.15), superGrey: paint(0x5d676d, 0.5, 0.45), steel: paint(0x6b747a, 0.4, 0.75),
    funnel: paint(0x8f2c24, 0.5, 0.3), glass: paint(0x0a1d27, 0.08, 0.9), rubber: paint(0x111111, 0.95, 0),
    sand: paint(0x8a7556, 1, 0), lifeboat: paint(0xd9611f, 0.5, 0.1), crane: paint(0xb69a2a, 0.5, 0.4),
    teak: paint(0x8c7453, 0.88, 0.02),
    windows: windowsMat(warmWindows), windowsCool: windowsMat(coolWindows),
    containerRed: container(0x7d3329), containerBlue: container(0x2b4e74), containerGreen: container(0x3a6448),
    containerOrange: container(0xb3622c), containerGrey: container(0x7d8489),
    neonCyan: glow(0x30dce9), neonMagenta: glow(0xf6558f), neonAmber: glow(0xffb971),
    navRed: lamp(6, 0.25, 0.2), navGreen: lamp(0.2, 6, 0.9), navWhite: lamp(5, 5, 4.6),
    flashRed: lamp(6, 0.2, 0.2), flashBlue: lamp(0.2, 0.6, 7),
  };

  const group = new THREE.Group();
  const vessels = FLEET.map((vessel, i) => {
    const builder = new ShipBuilder(vessel.hull);
    shipTypes[vessel.type](builder);
    builder.outfitting(vessel.type === "tug" || vessel.type === "barge");
    const ship = builder.build(materials);
    ship.name = `canal-${vessel.type}-${i}`;
    ship.scale.setScalar(SHIP_SCALE);
    group.add(ship);
    return { ...vessel, ship, offset: rand(i * 17 + 3) };
  });

  const shipUniform = vessels.map(() => new THREE.Vector4());
  const hullUniform = vessels.map(vessel => new THREE.Vector4(
    vessel.hull.length * SHIP_SCALE, vessel.hull.beam * SHIP_SCALE, vessel.hull.bowClose, vessel.hull.bowPower));
  const windowMaterials = [materials.windows, materials.windowsCool] as THREE.MeshStandardMaterial[];

  /** `travel` scrolls the district past the camera; `elapsed` advances each ship through the water. */
  const update = (elapsed: number, travel: number, night: boolean) => {
    vessels.forEach((vessel, i) => {
      const { ship, hull, direction } = vessel;
      const speed = vessel.speed * FROUDE;
      const run = ((i + vessel.offset * 0.6) / SHIP_COUNT) * SHIP_LOOP - travel + elapsed * speed * direction;
      const z = -(((run % SHIP_LOOP) + SHIP_LOOP) % SHIP_LOOP) + WRAP_OFFSET;
      // Gentle heave, roll and pitch; small hulls move more than large ones.
      const scale = Math.min(1.6, 30 / hull.length);
      ship.position.set(vessel.lane, Math.sin(elapsed * 0.9 + i * 1.7) * 0.12 * scale, z);
      ship.rotation.set(
        Math.sin(elapsed * 0.55 + i) * 0.006 * scale,
        direction > 0 ? 0 : Math.PI,
        Math.sin(elapsed * 0.7 + i * 1.3) * 0.014 * scale,
      );
      shipUniform[i].set(vessel.lane, z, direction, speed);
    });
    windowMaterials.forEach(material => { material.emissiveIntensity = night ? 0.85 : 0.12; });
    const strobe = Math.floor(elapsed * 3.2) % 2 === 0;
    (materials.flashRed as THREE.MeshBasicMaterial).color.setRGB(strobe ? 6 : 0.15, 0.1, 0.1);
    (materials.flashBlue as THREE.MeshBasicMaterial).color.setRGB(0.1, 0.25, strobe ? 0.3 : 7);
  };

  return { group, materials: Object.values(materials), textures, update, shipUniform, hullUniform };
}

/** Reflector shader with ship wakes: Kelvin waves distort the reflection, foam lightens the surface. */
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
      foamColor: { value: new THREE.Color(0.85, 0.9, 0.92) },
      skyColor: { value: new THREE.Color(0.22, 0.35, 0.42) },
      fogDensity: { value: 0.0002 },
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
      uniform float time;
      uniform float waterTravel;
      uniform vec4 ships[SHIPS]; // x, z, direction (+1 heads to -z), speed m/s
      uniform vec4 hulls[SHIPS]; // length, beam, bow fullness, bow exponent
      uniform vec3 foamColor;
      uniform vec3 skyColor;
      uniform float fogDensity;
      varying vec4 vUv;
      varying vec3 vWorld;
      #include <logdepthbuf_pars_fragment>

      float blendOverlay(float base, float blend) {
        return base < 0.5 ? (2.0 * base * blend) : (1.0 - 2.0 * (1.0 - base) * (1.0 - blend));
      }
      vec3 blendOverlay(vec3 base, vec3 blend) {
        return vec3(blendOverlay(base.r, blend.r), blendOverlay(base.g, blend.g), blendOverlay(base.b, blend.b));
      }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
        return v;
      }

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
        // Small wind waves are anchored in the water, independent of camera travel.
        // Suppress wavelengths smaller than a pixel to avoid sparkling in the distance.
        float smallWaves = 1.0 - smoothstep(2.0, 12.0, footprint);
        float waveDrift = noise(waterPoint * 0.025) * 3.0;
        slope += vec2(0.032, 0.021) * cos(dot(waterPoint, vec2(0.29, 0.19)) - time * 1.1 + waveDrift) * smallWaves;
        slope += vec2(-0.016, 0.035) * cos(dot(waterPoint, vec2(-0.12, 0.27)) - time * 0.85 + waveDrift * 1.7) * smallWaves;
        slope += vec2(0.014, 0.008) * cos(dot(waterPoint, vec2(0.92, 0.51)) - time * 1.9)
          * (1.0 - smoothstep(0.5, 3.0, footprint));
        float viewDistance = length(vWorld - cameraPosition);
        float visibility = exp(-pow(fogDensity * viewDistance, 2.0));
        // Foam is fixed to the water, so its texture uses world coordinates and drifts slowly.
        float grain = fbm(waterPoint * 0.09 + vec2(time * 0.04, time * 0.11));
        float fine = mix(0.5, noise(waterPoint * 0.45 - time * 0.3), smallWaves);
        // Broken foam islands have a soft aerated fringe, rather than solid white decals.
        float aeration = smoothstep(0.22, 0.78, grain * 0.85 + fine * 0.3);
        foam = (1.0 - exp(-foam * 1.5)) * (0.2 + aeration * 0.8) * visibility;
        vec2 churn = (vec2(noise(waterPoint * 0.2 + time * 0.7), noise(waterPoint * 0.2 - time * 0.6 + 31.0)) - 0.5)
          * turbulence * 0.006;
        vec2 offset = clamp((slope * 0.016 + churn) * (1000.0 / max(viewDistance, 350.0)), vec2(-0.012), vec2(0.012)) * visibility;
        vec4 base = texture2DProj(tDiffuse, vUv + vec4(offset, 0.0, 0.0) * vUv.w);
        vec3 water = blendOverlay(base.rgb, color);
        vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
        vec3 viewDirection = normalize(cameraPosition - vWorld);
        float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(normal, viewDirection), 0.0), 5.0);
        water = mix(water * 0.82 + skyColor * 0.045, water + skyColor * 0.12, fresnel);
        water += skyColor * pow(max(dot(normal, normalize(viewDirection + vec3(-0.4, 0.75, -0.3))), 0.0), 90.0)
          * smallWaves * 0.12 * visibility;
        water *= 1.0 + clamp(slope.y * 1.2, -0.15, 0.15) * visibility;
        // Foam scatters the light around it, so neon tints it at night.
        water = mix(water, foamColor + base.rgb * 0.45, clamp(foam, 0.0, 1.0) * 0.85);
        gl_FragColor = vec4(water, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
}
