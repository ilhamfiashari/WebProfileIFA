import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { patchAtmosphereFog, type AtmosphereUniforms } from "./atmosphere-shaders";
import type { CoastUniforms } from "./coast-shaders";
import { COAST, COAST_CONES, COAST_FARMS, COAST_ISLETS, type CoastWorld } from "./coast-world";

const CURVE = 12742000;
const HALF_TILE = COAST.tile / 2;

/** Deterministic pseudo-random helper in [0, 1). */
function rand(seed: number) {
  let h = Math.imul(seed | 0, 1597334677);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function wrapDelta(worldCoord: number, originCoord: number) {
  const d = worldCoord - originCoord;
  return d - Math.round(d / COAST.tile) * COAST.tile;
}

function slopeAt(world: CoastWorld, x: number, z: number) {
  const step = 90;
  const hx = (world.heightAt(x + step, z) - world.heightAt(x - step, z)) / (2 * step);
  const hz = (world.heightAt(x, z + step) - world.heightAt(x, z - step)) / (2 * step);
  return Math.hypot(hx, hz);
}

/** Find the east-facing mainland shoreline x at a given world z. */
function findMainlandShore(world: CoastWorld, z: number): number | null {
  for (let x = -24000; x <= 2000; x += 80) {
    if (world.heightAt(x, z) > 0.6 && world.heightAt(x + 80, z) <= 0.6) {
      return x;
    }
  }
  return null;
}

/** Walk radially outward from an island center along `angle` to find its beach edge. */
function findIslandShore(
  world: CoastWorld,
  cx: number,
  cz: number,
  angle: number,
  maxRadius = 4200,
): { x: number; z: number } | null {
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  let lastLand: { x: number; z: number } | null = null;
  for (let r = 80; r <= maxRadius; r += 60) {
    const x = cx + dx * r;
    const z = cz + dz * r;
    const h = world.heightAt(x, z);
    if (h > 0.5) {
      lastLand = { x, z };
    } else if (lastLand) {
      return lastLand;
    }
  }
  return lastLand;
}

type LampSpec = {
  x: number;
  y: number;
  z: number;
  color: [number, number, number];
  blink?: "beacon" | "lighthouse" | "steady";
  phase?: number;
};

type TurbineSpec = { x: number; y: number; z: number; yaw: number; phase: number };

/** Collects vertex-colored low-poly architectural parts and merges them into one BufferGeometry. */
class PropBuilder {
  private parts: THREE.BufferGeometry[] = [];

  add(geom: THREE.BufferGeometry, color: number, shade = 1) {
    const plain = geom.index ? geom.toNonIndexed() : geom;
    plain.deleteAttribute("uv");
    if (!plain.getAttribute("normal")) plain.computeVertexNormals();
    const tint = new THREE.Color(color).multiplyScalar(shade);
    const count = plain.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = tint.r;
      colors[i * 3 + 1] = tint.g;
      colors[i * 3 + 2] = tint.b;
    }
    plain.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    if (plain !== geom) geom.dispose();
    this.parts.push(plain);
  }

  box(
    w: number,
    h: number,
    l: number,
    x: number,
    y: number,
    z: number,
    color: number,
    rotY = 0,
  ) {
    const g = new THREE.BoxGeometry(w, h, l);
    g.translate(0, h / 2, 0);
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
    this.add(g, color);
  }

  cyl(
    rTop: number,
    rBot: number,
    h: number,
    x: number,
    y: number,
    z: number,
    color: number,
    segs = 10,
  ) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
    g.translate(x, y + h / 2, z);
    this.add(g, color);
  }

  cone(r: number, h: number, x: number, y: number, z: number, color: number, segs = 4, rotY = Math.PI / 4) {
    const g = new THREE.ConeGeometry(r, h, segs);
    if (rotY) g.rotateY(rotY);
    g.translate(x, y + h / 2, z);
    this.add(g, color);
  }

  sphere(r: number, x: number, y: number, z: number, color: number, scaleY = 1) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    if (scaleY !== 1) g.scale(1, scaleY, 1);
    g.translate(x, y, z);
    this.add(g, color);
  }

  /** A coastal house / shophouse with deep foundation plinth and pitched Nusantara roof. */
  house(
    w: number,
    l: number,
    wallH: number,
    roofH: number,
    x: number,
    y: number,
    z: number,
    wallColor: number,
    roofColor: number,
    rotY = 0,
  ) {
    const sink = 12;
    this.box(w, wallH + sink, l, x, y - sink, z, wallColor, rotY);
    const half = w / 2 + .8, depth = l / 2 + .8, ridge = Math.max(.5, half - depth * .64);
    const roof = new THREE.BufferGeometry();
    roof.setAttribute("position", new THREE.Float32BufferAttribute([
      -half,0,depth, half,0,depth, half,0,-depth, -half,0,-depth,
      -ridge,roofH,0, ridge,roofH,0,
    ], 3));
    roof.setIndex([0,1,5, 0,5,4, 1,2,5, 2,3,4, 2,4,5, 3,0,4]);
    roof.rotateY(rotY);
    roof.translate(x, y + wallH, z);
    this.add(roof, roofColor);
    this.box(w + 1.55, .38, l + 1.55, x, y + wallH - .38, z, 0x51413a, rotY);
    // Recessed shutters under the side eaves, rotated with the house.
    for (const along of [-.24, .24]) {
      const localX = w / 2, localZ = l * along;
      this.box(.2, wallH * .33, l * .18, x + localX * Math.cos(rotY) + localZ * Math.sin(rotY),
        y + wallH * .39, z - localX * Math.sin(rotY) + localZ * Math.cos(rotY), 0x50615b, rotY);
    }
  }

  /** A mid-rise coastal hotel or commercial block with dark recessed window bands. */
  building(
    w: number,
    l: number,
    h: number,
    x: number,
    y: number,
    z: number,
    facadeColor: number,
    rotY = 0,
  ) {
    const sink = 14;
    this.box(w, h + sink, l, x, y - sink, z, facadeColor, rotY);
    // Subtle dark glass bands every ~8 m for realistic architectural scale.
    const floors = Math.floor(h / 8);
    for (let f = 1; f < floors; f++) {
      this.box(w + 0.6, 2.2, l + 0.6, x, y + f * 8 - 1.5, z, 0x263442, rotY);
    }
    // Rooftop mechanical penthouse.
    this.box(w * 0.42, Math.min(5, h * 0.14), l * 0.42, x, y + h, z, 0xb7b5ad, rotY);
  }

  /** Red-and-white banded coastal lighthouse with gallery, lantern cupola, and keeper's house. */
  lighthouse(x: number, y: number, z: number, height = 38) {
    const sink = 16;
    this.cyl(5.2, 6.2, sink + 3, x, y - sink, z, 0x8d8980, 10);
    const bands = 5;
    const bh = height / bands;
    for (let i = 0; i < bands; i++) {
      const t0 = i / bands;
      const t1 = (i + 1) / bands;
      const rBot = 4.6 * (1 - t0 * 0.42);
      const rTop = 4.6 * (1 - t1 * 0.42);
      this.cyl(rTop, rBot, bh, x, y + 3 + i * bh, z, i % 2 === 0 ? 0xe8e5dc : 0xb5392c, 10);
    }
    const topY = y + 3 + height;
    this.cyl(3.8, 3.6, 1.4, x, topY, z, 0x22262b, 10);
    this.cyl(2.6, 2.6, 4.4, x, topY + 1.4, z, 0xf2e8c4, 10);
    this.cone(3.2, 4.0, x, topY + 5.8, z, 0xa83226, 10, 0);
    // Keeper's cottage beside the base.
    this.house(14, 10, 5.5, 4.5, x - 12, y, z + 6, 0xe2dfd7, 0x993e2e, 0.25);
  }

  /** Tall port gantry crane (A-frame portal + horizontal outreach boom). */
  gantryCrane(x: number, y: number, z: number, rotY = 0) {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const pt = (lx: number, ly: number, lz: number): [number, number, number] => [
      x + lx * cos + lz * sin,
      y + ly,
      z - lx * sin + lz * cos,
    ];
    // Four portal legs
    for (const sx of [-9, 9]) {
      for (const sz of [-10, 10]) {
        const [px, py, pz] = pt(sx, 0, sz);
        this.box(2.4, 44, 2.4, px, py, pz, 0xc4432f, rotY);
      }
    }
    // Cross-braces & upper bridge
    for (const h of [18, 34, 43]) {
      const [px, py, pz] = pt(0, h, 0);
      this.box(21, 2.2, 23, px, py, pz, h === 34 ? 0xeae8e1 : 0xc4432f, rotY);
    }
    // Horizontal boom extending over the quay/water (+X local)
    const [bx, by, bz] = pt(16, 36, 0);
    this.box(68, 3.0, 5.5, bx, by, bz, 0xeae8e1, rotY);
    const [tipX, tipY, tipZ] = pt(44, 36, 0);
    this.box(12, 3.2, 5.8, tipX, tipY, tipZ, 0xc4432f, rotY);
    // Apex machinery house
    const [mx, my, mz] = pt(-4, 45, 0);
    this.box(14, 6.5, 11, mx, my, mz, 0xe8e6df, rotY);
  }

  /** Moored coastal boat / sailboat hull sitting on the water. */
  mooredBoat(x: number, z: number, rotY: number, kind: "yacht" | "fishing" | "tug") {
    if (kind === "yacht") {
      this.box(4.2, 1.8, 15, x, 0, z, 0xf2f2ee, rotY);
      this.box(2.4, 1.2, 4.8, x, 1.8, z, 0xd8dce0, rotY);
      this.cyl(0.22, 0.28, 15, x, 1.8, z, 0xcfd3d6, 6);
    } else if (kind === "fishing") {
      this.box(5.2, 2.2, 18, x, 0, z, 0x2d6488, rotY);
      this.box(5.4, 0.5, 13, x, 2.2, z, 0xe6decb, rotY);
      this.box(3.6, 2.6, 4.8, x, 2.7, z, 0xf0eee8, rotY);
    } else {
      this.box(8.5, 3.8, 26, x, 0, z, 0x204763, rotY);
      this.box(6.2, 4.8, 8.5, x, 3.8, z, 0xeceae3, rotY);
      this.box(2.2, 3.6, 2.2, x, 8.6, z, 0xc24c2b, rotY);
    }
  }

  build(): THREE.BufferGeometry | null {
    if (this.parts.length === 0) return null;
    const merged = mergeGeometries(this.parts);
    for (const p of this.parts) p.dispose();
    this.parts = [];
    return merged;
  }
}

/** Cattle face local +X, with separate muzzle, ears, hocks and hooves. */
function addCow(b: PropBuilder, x: number, y: number, z: number, yaw: number, seed: number) {
  const size = 0.88 + rand(seed + 4) * 0.25;
  const brown = rand(seed + 13) < 0.44;
  const coat = brown ? 0xa78362 : 0xe3e0d5;
  const marking = brown ? 0x5b4135 : 0x332e2b;
  const graze = rand(seed + 25) < 0.70;
  const pose = (geometry: THREE.BufferGeometry, px: number, py: number, pz: number, color: number, tilt = 0) => {
    geometry.rotateZ(tilt).translate(px, py, pz).scale(size, size, size).rotateY(yaw).translate(x, y, z);
    b.add(geometry, color);
  };
  const oval = (px: number, py: number, pz: number, rx: number, ry: number, rz: number, color: number, tilt = 0) =>
    pose(new THREE.SphereGeometry(1, 8, 5).scale(rx, ry, rz), px, py, pz, color, tilt);

  oval(-0.08, 1.07, 0, 0.94, 0.46, 0.40, coat);
  oval(-0.48, 1.29, -0.04, 0.33, 0.24, 0.34, marking, 0.21);
  oval(0.16, 1.01, 0.29, 0.26, 0.35, 0.124, marking, -0.22);
  oval(0.64, graze ? 0.94 : 1.23, 0, 0.47, 0.29, 0.246, marking, graze ? -0.67 : 0.30);
  oval(graze ? 0.98 : 0.99, graze ? 0.57 : 1.36, 0, 0.37, 0.24, 0.205, coat, graze ? -0.80 : -0.32);
  oval(graze ? 1.15 : 1.20, graze ? 0.36 : 1.26, 0, 0.19, 0.128, 0.183, brown ? 0x73574b : 0x97756e, graze ? -0.80 : -0.32);
  for (const side of [-1, 1]) {
    oval(graze ? 0.88 : 0.93, graze ? 0.72 : 1.52, 0.205 * side, 0.142, 0.058, 0.175, marking);
    for (const leg of [-0.67, 0.53]) {
      const knee = leg < 0 ? leg + 0.09 : leg;
      pose(new THREE.CylinderGeometry(0.125, 0.075, 0.51, 5), leg, 0.64, side * 0.245, coat, leg < 0 ? 0.22 : -0.08);
      pose(new THREE.CylinderGeometry(0.068, 0.058, 0.37, 5), knee, 0.265, side * 0.245, marking);
      pose(new THREE.BoxGeometry(0.173, 0.104, 0.131), knee + 0.024, 0.055, side * 0.245, 0x322c29);
    }
  }
  pose(new THREE.CylinderGeometry(0.042, 0.028, 0.63, 5), -1.01, 0.88, -0.05, marking, -0.23);
  oval(-1.08, 0.52, -0.05, 0.078, 0.103, 0.065, marking);
}

type CoastalSpecies = "elephant" | "giraffe";

function addCoastalAnimal(builder: PropBuilder, species: CoastalSpecies, x: number, y: number, z: number, seed: number) {
  const yaw = rand(seed) * Math.PI * 2;
  const size = 0.72 + rand(seed + 1) * 0.3;
  const add = (geometry: THREE.BufferGeometry, color: number) => {
    geometry.scale(size, size, size).rotateY(yaw).translate(x, y, z);
    builder.add(geometry, color);
  };
  const oval = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, color: number) =>
    add(new THREE.SphereGeometry(1, 9, 6).scale(rx, ry, rz).translate(cx, cy, cz), color);
  type Point = [number, number, number];
  const limb = (from: Point, to: Point, startRadius: number, endRadius: number, color: number) => {
    const start = new THREE.Vector3(...from);
    const axis = new THREE.Vector3(...to).sub(start);
    const tube = new THREE.CylinderGeometry(endRadius, startRadius, axis.length(), 7);
    const mid = start.addScaledVector(axis, 0.5);
    tube.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
    add(tube.translate(mid.x, mid.y, mid.z), color);
  };
  const elephant = species === "elephant";
  const coat = elephant ? 0x80796f : 0xd2aa70;
  const dark = elephant ? 0x5e5954 : 0x825035;
  const bodyHeight = elephant ? 2.15 : 2.65;
  oval(0, bodyHeight, 0, elephant ? 1.85 : 1.14, elephant ? 1.08 : 0.62, elephant ? 0.9 : 0.47, coat);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const hip = end * (elephant ? 1.03 : 0.73);
      const spread = side * (elephant ? 0.54 : 0.32);
      const foot = hip + 0.16 * side;
      limb([hip, bodyHeight, spread], [foot, 0.82, spread], elephant ? 0.34 : 0.19, elephant ? 0.24 : 0.095, coat);
      limb([foot, 0.82, spread], [foot - 0.08, 0.09, spread], elephant ? 0.245 : 0.096, elephant ? 0.23 : 0.068, coat);
      oval(foot - 0.04, 0.11, spread, elephant ? 0.29 : 0.13, 0.11, elephant ? 0.24 : 0.10, dark);
    }
  }
  if (elephant) {
    oval(1.55, 2.53, 0, 0.78, 0.85, 0.66, coat);
    for (const side of [-1, 1]) {
      oval(1.38, 2.54, side * 0.61, 0.56, 0.68, 0.19, dark);
      oval(2.02, 2.74, side * 0.45, 0.07, 0.065, 0.05, 0x2f2b25);
      limb([2.06, 2.1, side * 0.28], [2.68, 1.92, side * 0.35], 0.09, 0.012, 0xdcd1b5);
    }
    limb([2.02, 2.48, 0], [2.25, 1.34, 0], 0.30, 0.17, coat);
    limb([2.25, 1.34, 0], [2.17, 0.52, 0.13], 0.17, 0.105, coat);
    limb([2.17, 0.52, 0.13], [2.49, 0.47, 0.18], 0.105, 0.08, coat);
  } else {
    limb([0.68, 2.78, 0], [1.48, 4.91, 0], 0.39, 0.17, coat);
    oval(1.68, 4.98, 0, 0.43, 0.22, 0.20, coat);
    for (const side of [-1, 1]) {
      limb([1.47, 5.06, side * 0.11], [1.41, 5.39, side * 0.14], 0.068, 0.043, dark);
      oval(1.43, 5.06, side * 0.23, 0.14, 0.075, 0.13, coat);
      for (let i = 0; i < 5; i++) {
        const offset = (i - 2) * 0.34;
        oval(offset, bodyHeight + (i % 2 ? 0.19 : -0.08), side * 0.45 * Math.sqrt(1 - (offset / 1.14) ** 2),
          0.16, 0.18, 0.045, dark);
        oval(0.79 + 0.15 * i, 3.08 + i * 0.38, side * (0.32 - 0.032 * i), 0.12, 0.13, 0.045, dark);
      }
    }
  }
  const rump = elephant ? -1.65 : -0.96;
  limb([rump, bodyHeight + 0.22, 0], [rump - 0.17, bodyHeight - 0.92, 0.1], 0.07, 0.035, dark);
  oval(rump - 0.17, bodyHeight - 1, 0.1, 0.075, 0.17, 0.08, dark);
}

function buildFarm(world: CoastWorld, farm: (typeof COAST_FARMS)[number], index: number) {
  const b = new PropBuilder();
  const height = (x: number, z: number) => world.heightAt(farm.x + x, farm.z + z);

  // Two timber paddocks, with gates opening toward the central dirt track.
  const postColor = 0x6f553b, railColor = 0x897152;
  for (const [lo, hi] of [[-205, -10], [10, 205]]) {
    const front = 132, back = -220, gate = (lo + hi) * 0.5;
    const spans = [
      [lo, back, hi, back], [lo, back, lo, front], [hi, back, hi, front],
      [lo, front, gate - 3, front], [gate + 3, front, hi, front],
    ];
    for (const [ax, az, bx, bz] of spans) {
      const length = Math.hypot(bx - ax, bz - az);
      const sections = Math.ceil(length / 12);
      for (let i = 0; i <= sections; i++) {
        const t = i / sections, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        b.box(0.21, 1.55, 0.21, x, height(x, z) - 0.10, z, postColor);
      }
      for (const h of [0.63, 1.14]) {
        const start = new THREE.Vector3(ax, height(ax, az) + h, az);
        const end = new THREE.Vector3(bx, height(bx, bz) + h, bz);
        const axis = new THREE.Vector3().subVectors(end, start);
        const rail = new THREE.BoxGeometry(0.11, axis.length(), 0.09);
        rail.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
        rail.translate((ax + bx) * 0.5, (start.y + end.y) * 0.5, (az + bz) * 0.5);
        b.add(rail, railColor);
      }
    }
    const troughY = height(gate, 112);
    b.box(7.1, 0.68, 1.8, gate, troughY - 0.12, 112, 0x89816d);
    b.box(6.54, 0.07, 1.24, gate, troughY + 0.49, 112, 0x476056);
  }

  // Open cattle shed with a ventilated gable and a deep roof overhang.
  const barnX = -92, barnZ = 195, barnY = height(barnX, barnZ);
  const barnWidth = 51, halfDepth = 13, eave = 6.2, rise = 4.5;
  b.box(barnWidth, 2, halfDepth * 2 - 3, barnX, barnY - 1.85, barnZ, 0xa08465);
  for (const x of [-24, -12, 0, 12, 24]) {
    for (const z of [-10, 10]) b.box(0.40, eave + 1.1, 0.40, barnX + x, barnY - 1, barnZ + z, 0x72594a);
  }
  b.box(barnWidth - 3, 3.0, 0.36, barnX, barnY - 0.6, barnZ - 10, 0xb2a392);
  const gable = new THREE.Shape();
  gable.moveTo(-halfDepth, 0);
  gable.lineTo(0, rise);
  gable.lineTo(halfDepth, 0);
  gable.closePath();
  const roof = new THREE.ExtrudeGeometry(gable, { depth: barnWidth + 3, bevelEnabled: false });
  roof.rotateY(-Math.PI / 2).translate(barnX + (barnWidth + 3) / 2, barnY + eave, barnZ);
  b.add(roof, index === 1 ? 0x637272 : 0x884c36);

  for (const [i, x, z] of [[0, 46, 194], [1, 89, 207], [2, 132, 181], [3, 176, 214]]) {
    const y = height(x, z), w = i === 0 ? 23 : 16, d = i === 0 ? 19 : 13;
    b.house(w, d, 5, 4.1, x, y, z, i % 2 ? 0xd4be99 : 0xe0d5b8, i % 2 ? 0x687377 : 0x8f4734);
    b.box(2.0, 2.8, 0.28, x, y, z + d / 2, 0x58473a);
    for (const side of [-1, 1]) {
      b.box(2.6, 1.45, 0.32, x + side * 4.5, y + 1.6, z + d / 2, 0x5f7374);
    }
  }

  for (let i = 0; i < 24; i++) {
    const seed = index * 151 + i * 73 + 9;
    const side = i < 12 ? -1 : 1;
    const x = side * (35 + rand(seed) * 145);
    const z = -175 + rand(seed + 1) * 275;
    addCow(b, x, height(x, z), z, rand(seed + 2) * 2 * Math.PI, seed);
  }
  return b;
}

/** Build a merged volumetric tropical rainforest canopy cluster (centered at y = 0). */
function createCanopyGeometry(): THREE.BufferGeometry {
  const b = new PropBuilder();
  // Short dark trunk base embedded slightly below ground
  b.cyl(2.4, 3.4, 9, 0, -4, 0, 0x3b2d22, 5);
  // Four low-poly crown lobes keep thick stands affordable as instance counts grow.
  const addLobe = (r: number, x: number, y: number, z: number, color: number, sy: number) => {
    const g = new THREE.IcosahedronGeometry(r, 0);
    const positions = g.getAttribute("position");
    const normals = g.getAttribute("normal");
    for (let i = 0; i < positions.count; i++) {
      normals.setXYZ(i, positions.getX(i) / r, positions.getY(i) / r, positions.getZ(i) / r);
    }
    g.scale(1, sy, 1);
    g.translate(x, y, z);
    b.add(g, color);
  };
  addLobe(16.0, 0, 12, 0, 0xffffff, 0.62);
  addLobe(12.5, 10.5, 10, 4.5, 0xeeeeee, 0.58);
  addLobe(12.0, -9.5, 9.5, 5.5, 0xe4e4e4, 0.6);
  addLobe(11.2, 2.5, 10.5, -10.5, 0xdcdcdc, 0.56);
  return b.build()!;
}

/** Build a cluster of 3 coastal coconut palms (centered at y = 0). */
function createPalmClusterGeometry(): THREE.BufferGeometry {
  const b = new PropBuilder();
  const trunks: [number, number, number, number][] = [
    [0, 0, 21, 0.17],
    [9.5, 5.2, 16, -0.19],
    [-8.8, 6.0, 18, 0.15],
  ];
  for (const [ox, oz, h, lean] of trunks) {
    // Trunk
    const trunk = new THREE.CylinderGeometry(0.65, 1.25, h + 3, 4);
    trunk.translate(0, (h + 3) / 2 - 3, 0);
    trunk.rotateZ(lean);
    trunk.translate(ox, 0, oz);
    b.add(trunk, 0x7b654c);
    // Crown top position
    const topX = ox - Math.sin(lean) * h;
    const topY = Math.cos(lean) * h;
    // Bent fronds with broad middles, rising stems and low pointed tips.
    for (let f = 0; f < 7; f++) {
      const angle = (f / 7) * Math.PI * 2 + ox;
      const reach = (f % 2 === 0 ? 8.5 : 7) * h / 20;
      const frond = new THREE.BufferGeometry();
      frond.setAttribute("position", new THREE.Float32BufferAttribute([
        0, 0, 0, reach * .34, 1.5, -1.15, reach * .4, 2, 0, reach * .34, 1.5, 1.15,
        reach * .73, .1, -1.35, reach * .75, .65, 0, reach * .73, .1, 1.35, reach, -2, 0,
      ], 3));
      frond.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 5, 4, 2, 3, 5, 3, 6, 5, 4, 5, 7, 5, 6, 7]);
      frond.rotateY(angle);
      frond.translate(topX, topY, oz);
      b.add(frond, f % 2 === 0 ? 0xffffff : 0xd3deca);
    }
  }
  return b.build()!;
}

/** Build a 3-blade wind turbine rotor centered at (0, 0, 0), spinning around local Z. */
function createTurbineRotorGeometry(): THREE.BufferGeometry {
  const b = new PropBuilder();
  b.sphere(2.8, 0, 0, 1.2, 0xe8eae8, 1);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.BoxGeometry(2.2, 34, 0.8);
    blade.translate(0, 17, 0);
    blade.rotateZ((i / 3) * Math.PI * 2);
    blade.translate(0, 0, 1.4);
    b.add(blade, 0xf0f2f0);
  }
  return b.build()!;
}

/** Soft radial smoke texture for the subtle volcanic crater steam plume. */
function createSteamTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(235, 238, 242, 0.55)");
    grad.addColorStop(0.45, "rgba(220, 226, 232, 0.24)");
    grad.addColorStop(1, "rgba(210, 218, 226, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * MeshLambertMaterial for GPU-wrapped instanced scenery (trees & palms):
 * each instance's tile-world anchor in `instanceMatrix[3].xz` wraps seamlessly
 * around `coastOrigin` and drops with Earth curvature, then feeds into the shared
 * atmospheric height fog. Zero CPU updates per frame.
 */
function createWrappedInstancedMaterial(
  uniforms: AtmosphereUniforms,
  coast: CoastUniforms,
  vertexColors: boolean,
) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.coastOrigin = coast.coastOrigin;
    shader.uniforms.coastParams = coast.coastParams;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
uniform vec2 coastOrigin;
uniform vec4 coastParams;`,
      )
      .replace(
        "#include <project_vertex>",
        `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  vec2 instAnchor = instanceMatrix[3].xz;
  vec2 instDelta = instAnchor - coastOrigin - floor((instAnchor - coastOrigin) / coastParams.x + 0.5) * coastParams.x;
  float instDist2 = dot(instDelta, instDelta);
  float instDrop = instDist2 / ${CURVE.toFixed(1)};
  // Smoothly scale out beyond 44 km so distant horizon stays crisp
  float instVis = 1.0 - smoothstep(34000.0 * 34000.0, 44000.0 * 44000.0, instDist2);
  vec3 instLocal = (mat3(instanceMatrix) * transformed) * instVis;
  mvPosition = vec4(vec3(instDelta.x, instanceMatrix[3].y - instDrop, instDelta.y) + instLocal, 1.0);
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  const baseKey = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${baseKey()}|coastInst2`;
  patchAtmosphereFog(mat, uniforms);
  return mat;
}

export type CoastProps = {
  group: THREE.Group;
  farmCount: number;
  trees: number;
  palms: number;
  canopyClusters: number;
  update(origin: THREE.Vector2, elapsed: number, nightLevel: number, wind: number): void;
  dispose(): void;
};

type LandmarkNode = { mesh: THREE.Mesh; x: number; z: number };

/**
 * Builds realistic 3D coastal & island objects across the tropical strait:
 * container port, coastal town & mosque, coastal airbase, overwater beach resorts,
 * fishing villages, ferry terminal, lighthouses, spinning wind farms, telecom radar,
 * island settlements, volcanic crater steam, and dense GPU-instanced tropical trees & palms.
 */
export function* createCoastProps(
  world: CoastWorld,
  uniforms: AtmosphereUniforms,
  coast: CoastUniforms,
): Generator<unknown, CoastProps, unknown> {
  const group = new THREE.Group();
  const landmarks: LandmarkNode[] = [];
  const lamps: LampSpec[] = [];
  const turbines: TurbineSpec[] = [];
  const exclusions: { x: number; z: number; r: number }[] = [];
  const disposableGeoms: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const landmarkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
  patchAtmosphereFog(landmarkMat, uniforms);
  disposableMats.push(landmarkMat);

  const commitLandmark = (cx: number, cz: number, builder: PropBuilder, clearRadius = 0) => {
    const geom = builder.build();
    if (!geom) return;
    disposableGeoms.push(geom);
    const mesh = new THREE.Mesh(geom, landmarkMat);
    mesh.frustumCulled = false;
    group.add(mesh);
    landmarks.push({ mesh, x: cx, z: cz });
    if (clearRadius > 0) exclusions.push({ x: cx, z: cz, r: clearRadius });
    return mesh;
  };

  // Helper: sample terrain elevation relative to a landmark center (cx, cz)
  const groundH = (wx: number, wz: number) => Math.max(0, world.heightAt(wx, wz));
  const isDry = (wx: number, wz: number) =>
    world.heightAt(wx, wz) > 1.5 && world.levelAt(wx, wz) < 0.5;

  for (const [index, farm] of COAST_FARMS.entries()) {
    const mesh = commitLandmark(farm.x, farm.z, buildFarm(world, farm, index), 340);
    if (mesh) {
      mesh.name = `coastal-cattle-farm-${index + 1}`;
      mesh.frustumCulled = true;
    }
    lamps.push({ x: farm.x + 46, y: groundH(farm.x + 46, farm.z + 194) + 3, z: farm.z + 204, color: [0.92, 0.66, 0.37] });
    yield;
  }

  // ---------------------------------------------------------------------------
  // 1. MAINLAND CONTAINER PORT & INDUSTRIAL HARBOR (z = 8200, in foreground bay)
  // ---------------------------------------------------------------------------
  const portZ = 8200;
  const portShore = findMainlandShore(world, portZ);
  if (portShore !== null) {
    const pb = new PropBuilder();
    const cx = portShore;
    const cz = portZ;
    // Main concrete quay & reclamation apron extending out into the bay
    pb.box(520, 18, 920, 160, -14, 0, 0x939088);
    // Secondary finger pier
    pb.box(340, 16, 150, 440, -13, -290, 0x8a877f);
    // Protective armor-stone breakwater curving north-east
    pb.box(48, 17, 560, 590, -13, 180, 0x6f6c65, -0.18);
    pb.box(340, 16, 46, 440, -13, 430, 0x6f6c65, 0.08);
    // Four tall red-and-white container gantry cranes along the outer berth
    for (let i = 0; i < 4; i++) {
      const lz = -310 + i * 195;
      pb.gantryCrane(365, 4, lz, 0);
      lamps.push({ x: cx + 365, y: 53, z: cz + lz, color: [1.0, 0.25, 0.18], blink: "beacon", phase: i * 1.1 });
      lamps.push({ x: cx + 380, y: 40, z: cz + lz, color: [1.0, 0.94, 0.82], blink: "steady" });
    }
    // Stacked container rows in realistic maritime palette
    const containerPalette = [0xa84630, 0x2c5f82, 0x3f6e49, 0xba8436, 0x7c858d, 0x8f3a3a];
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 5; col++) {
        const s = rand(row * 31 + col * 17 + 5);
        if (s < 0.16) continue;
        const tiers = 1 + Math.floor(s * 3);
        const lx = 110 + col * 36;
        const lz = -360 + row * 62;
        pb.box(24, tiers * 6.5, 44, lx, 4, lz, containerPalette[(row + col * 2) % containerPalette.length]);
      }
    }
    // Three corrugated port transit warehouses
    for (let w = 0; w < 3; w++) {
      const lz = -260 + w * 230;
      pb.box(95, 16, 155, -20, 4, lz, 0xd8d5ce);
      pb.box(98, 3, 158, -20, 20, lz, 0x7f8890);
      lamps.push({ x: cx - 20, y: 26, z: cz + lz, color: [1.0, 0.88, 0.65], blink: "steady" });
    }
    // Fuel & oil tank farm (6 white cylindrical tanks) slightly north-inland
    for (let t = 0; t < 6; t++) {
      const lx = -160 - (t % 3) * 68;
      const lz = -300 + Math.floor(t / 3) * 72;
      const th = groundH(cx + lx, cz + lz);
      pb.cyl(24, 24, 18, lx, th - 4, lz, 0xe8e6e0, 12);
      pb.cone(24.2, 4, lx, th + 14, lz, 0xd6d4ce, 12, 0);
    }
    // Two moored vessels docked alongside the wharf
    pb.mooredBoat(455, -110, 0, "tug");
    pb.mooredBoat(455, 160, Math.PI, "tug");
    // Harbor entrance beacon at breakwater tip
    pb.cyl(2.2, 2.8, 15, 595, 3, -95, 0xb83a2c, 8);
    lamps.push({ x: cx + 595, y: 19, z: cz - 95, color: [0.3, 1.0, 0.55], blink: "beacon", phase: 0.4 });
    commitLandmark(cx, cz, pb, 760);
  }
  yield;

  // ---------------------------------------------------------------------------
  // 2. COASTAL PORT CITY & WATERFRONT TOWN (z = 9200..6500, behind the harbor)
  // ---------------------------------------------------------------------------
  const townZ = 7550;
  const townShore = findMainlandShore(world, townZ);
  if (townShore !== null) {
    const tb = new PropBuilder();
    const cx = townShore - 580;
    const cz = townZ;
    const roofTones = [0x964533, 0xa8563c, 0x7f3a2c, 0x7c848a, 0x8f4e3a];
    const wallTones = [0xe4e0d6, 0xd9d3c6, 0xcfcfc6, 0xeae6dc, 0xd4cdc0];

    // Landmark Coastal Mosque (domed roof + tall slender minaret)
    const mx = 220;
    const mz = -320;
    const mh = groundH(cx + mx, cz + mz);
    tb.box(46, 22, 46, mx, mh - 10, mz, 0xebe8e0);
    tb.sphere(17, mx, mh + 13, mz, 0x2f7056, 0.78);
    tb.cyl(2.6, 3.8, 46, mx + 26, mh - 8, mz - 24, 0xebe8e0, 8);
    tb.cone(3.2, 8, mx + 26, mh + 38, mz - 24, 0x2f7056, 8, 0);
    lamps.push({ x: cx + mx + 26, y: mh + 47, z: cz + mz - 24, color: [0.65, 1.0, 0.72], blink: "steady" });

    // Waterfront mid-rise hotels & civic buildings facing the bay
    for (let i = 0; i < 16; i++) {
      const r1 = rand(i * 47 + 11);
      const r2 = rand(i * 83 + 29);
      const lx = 180 + (r1 - 0.5) * 420;
      const lz = -950 + i * 125 + (r2 - 0.5) * 60;
      const wx = cx + lx;
      const wz = cz + lz;
      if (!isDry(wx, wz) || slopeAt(world, wx, wz) > 0.16) continue;
      // Avoid overlapping the port wharf footprint
      if (Math.hypot(wx - (portShore ?? 0), wz - portZ) < 620) continue;
      const h = groundH(wx, wz);
      const bw = 24 + r1 * 24;
      const bl = 26 + r2 * 28;
      const bh = 22 + rand(i * 19 + 3) * 34;
      tb.building(bw, bl, bh, lx, h, lz, wallTones[i % wallTones.length], (r1 - 0.5) * 0.25);
      lamps.push({ x: wx, y: h + bh + 2, z: wz, color: [1.0, 0.82, 0.5], blink: "steady" });
    }

    // Surrounding Nusantara residential & shophouse blocks
    for (let i = 0; i < 95; i++) {
      const r1 = rand(i * 71 + 7);
      const r2 = rand(i * 113 + 19);
      const r3 = rand(i * 37 + 53);
      const lx = -620 + r1 * 1020;
      const lz = -1150 + r2 * 2250;
      const wx = cx + lx;
      const wz = cz + lz;
      if (!isDry(wx, wz) || slopeAt(world, wx, wz) > 0.18) continue;
      if (Math.hypot(wx - (portShore ?? 0), wz - portZ) < 580) continue;
      const h = groundH(wx, wz);
      const bw = 13 + r3 * 14;
      const bl = 14 + rand(i * 29 + 3) * 16;
      const wh = 6 + r3 * 6;
      tb.house(
        bw,
        bl,
        wh,
        4.5 + r3 * 3.5,
        lx,
        h,
        lz,
        wallTones[i % wallTones.length],
        roofTones[i % roofTones.length],
        (r3 - 0.5) * 0.4,
      );
      if (i % 3 === 0) {
        lamps.push({ x: wx, y: h + wh + 3, z: wz, color: [1.0, 0.76, 0.42], blink: "steady" });
      }
    }
    commitLandmark(cx, cz, tb, 980);
  }

  yield;

  // ---------------------------------------------------------------------------
  // 3. COASTAL AIRFIELD / PANGKALAN UDARA PESISIR (z = 4400, flat coastal plain)
  // ---------------------------------------------------------------------------
  const airZ = 4400;
  const airShore = findMainlandShore(world, airZ);
  if (airShore !== null) {
    const ab = new PropBuilder();
    const cx = airShore - 460;
    const cz = airZ;
    const baseY = Math.max(
      groundH(cx, cz),
      groundH(cx, cz - 520),
      groundH(cx, cz + 520),
    ) + 2;
    const yaw = -0.14; // gently aligned with the coastline
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const toWorld = (lx: number, lz: number): [number, number] => [
      cx + lx * cos + lz * sin,
      cz - lx * sin + lz * cos,
    ];
    // Embankment plinth & 1120 m dark asphalt runway
    ab.box(130, 18, 1220, 0, baseY - 17, 0, 0x5c6358, yaw);
    ab.box(52, 2.2, 1140, 0, baseY, 0, 0x2e3136, yaw);
    // Crisp white centerline dashes & threshold piano-key markings
    for (let d = -480; d <= 480; d += 64) {
      const [lx, lz] = [d * sin, d * cos];
      ab.box(2.4, 0.5, 30, lx, baseY + 2.2, lz, 0xe8eae6, yaw);
    }
    for (const end of [-520, 520]) {
      for (const bar of [-16, -8, 8, 16]) {
        const lx = bar * cos + end * sin;
        const lz = -bar * sin + end * cos;
        ab.box(3.4, 0.5, 36, lx, baseY + 2.2, lz, 0xe8eae6, yaw);
      }
    }
    // Parallel taxiway & parking apron on the landward side (-X local)
    const apronX = -110 * cos;
    const apronZ = 110 * sin;
    ab.box(140, 18, 380, apronX, baseY - 16, apronZ, 0x6f7274, yaw);
    // Three aircraft hangars
    for (let hIdx = -1; hIdx <= 1; hIdx++) {
      const lx = -165 * cos + hIdx * 95 * sin;
      const lz = 165 * sin + hIdx * 95 * cos;
      ab.box(56, 16, 68, lx, baseY + 2, lz, 0xd4d6d2, yaw);
      ab.box(59, 4.5, 70, lx, baseY + 18, lz, 0x5a6875, yaw);
    }
    // Air Traffic Control Tower (slender shaft + angled glass cab + radar dome)
    const tx = -140 * cos + 225 * sin;
    const tz = 140 * sin + 225 * cos;
    ab.cyl(5.5, 7.5, 38, tx, baseY - 6, tz, 0xe5e3dc, 8);
    ab.cyl(10.5, 7.2, 7, tx, baseY + 32, tz, 0x243848, 8);
    ab.cyl(11.2, 11.2, 1.8, tx, baseY + 39, tz, 0xe5e3dc, 8);
    ab.sphere(4.5, tx, baseY + 44, tz, 0xf0f0ec, 1);
    const [twx, twz] = toWorld(-140, 225);
    lamps.push({ x: twx, y: baseY + 50, z: twz, color: [1.0, 0.22, 0.16], blink: "beacon", phase: 0.7 });
    // Glowing runway edge lights (warm white along sides, green/red at thresholds)
    for (let d = -520; d <= 520; d += 130) {
      for (const side of [-28, 28]) {
        const [wx, wz] = toWorld(side, d);
        lamps.push({
          x: wx,
          y: baseY + 4,
          z: wz,
          color: Math.abs(d) > 450 ? [0.3, 1.0, 0.45] : [1.0, 0.94, 0.78],
          blink: "steady",
        });
      }
    }
    commitLandmark(cx, cz, ab, 680);
  }
  yield;

  // ---------------------------------------------------------------------------
  // 4. OVERWATER TROPICAL RESORT & MARINA (z = 2100, sandy turquoise bay)
  // ---------------------------------------------------------------------------
  const resortZ = 2100;
  const resortShore = findMainlandShore(world, resortZ);
  if (resortShore !== null) {
    const rb = new PropBuilder();
    const cx = resortShore;
    const cz = resortZ;
    // Main curved wooden boardwalk pier jutting out over the turquoise shallows
    rb.box(340, 2.2, 11, 150, 2.6, 0, 0x856648);
    for (let p = 20; p <= 310; p += 32) {
      rb.cyl(0.9, 0.9, 14, p, -11, -4.5, 0x5c4430, 6);
      rb.cyl(0.9, 0.9, 14, p, -11, 4.5, 0x5c4430, 6);
    }
    // Two side branches with 14 overwater thatched stilt villas
    for (const side of [-1, 1]) {
      rb.box(10, 2.0, 240, 270, 2.6, side * 120, 0x856648);
      for (let v = 0; v < 7; v++) {
        const vz = side * (42 + v * 34);
        const vx = 270 + (v % 2 === 0 ? 22 : -22);
        rb.box(22, 1.8, 18, vx, 2.2, vz, 0x7c5e42);
        rb.cyl(0.8, 0.8, 12, vx, -10, vz, 0x563f2c, 6);
        rb.house(16, 13, 4.5, 5.2, vx, 3.8, vz, 0xede6d8, 0xa88a56, 0);
        if (v % 2 === 0) {
          lamps.push({ x: cx + vx, y: 10, z: cz + vz, color: [1.0, 0.8, 0.45], blink: "steady" });
        }
      }
    }
    // Beachfront resort pavilion + turquoise pool + garden villas
    const bh = groundH(cx - 85, cz);
    rb.house(48, 34, 9, 8.5, -95, bh, 0, 0xefeae0, 0x9b5239, 0);
    rb.box(36, 1.5, 22, -45, bh + 0.5, 45, 0x26a8b5);
    rb.box(44, 1.0, 30, -45, bh, 45, 0xdcd6c8);
    for (let g = -2; g <= 2; g++) {
      if (g === 0) continue;
      const gh = groundH(cx - 120, cz + g * 58);
      rb.house(19, 15, 5.5, 5.5, -120, gh, g * 58, 0xece6da, 0xa4573d, g * 0.12);
    }
    // Anchored yachts & sailboats in the bay
    rb.mooredBoat(395, -95, 0.4, "yacht");
    rb.mooredBoat(430, 75, -0.3, "yacht");
    rb.mooredBoat(370, 185, 0.8, "yacht");
    commitLandmark(cx, cz, rb, 340);
  }
  yield;

  // ---------------------------------------------------------------------------
  // 5. COASTAL FISHING VILLAGES (Kampung Nelayan) at multiple bays
  // ---------------------------------------------------------------------------
  for (const [idx, vz] of [500, 13800, -27800, 26500].entries()) {
    const vShore = findMainlandShore(world, vz);
    if (vShore === null) continue;
    const vb = new PropBuilder();
    const cx = vShore;
    const cz = vz;
    // Wooden fishing jetty
    vb.box(195, 2.0, 12, 85, 2.4, 0, 0x7c6147);
    for (let p = 15; p <= 175; p += 32) {
      vb.cyl(0.9, 0.9, 12, p, -10, 0, 0x523f2e, 6);
    }
    vb.mooredBoat(195, -26, 0.25, "fishing");
    vb.mooredBoat(175, 32, -0.4, "fishing");
    vb.mooredBoat(245, 14, 1.1, "fishing");
    // Cluster of coastal stilt cottages & roofs
    const roofs = [0x9e4b36, 0x7d868e, 0x8f4030, 0x627380];
    for (let hIdx = 0; hIdx < 24; hIdx++) {
      const r1 = rand(idx * 211 + hIdx * 31 + 3);
      const r2 = rand(idx * 173 + hIdx * 59 + 11);
      const lx = -38 - r1 * 280;
      const lz = (r2 - 0.5) * 440;
      const wx = cx + lx;
      const wz = cz + lz;
      if (!isDry(wx, wz) || slopeAt(world, wx, wz) > 0.2) continue;
      const gh = groundH(wx, wz);
      vb.house(13 + r1 * 8, 12 + r2 * 8, 5.2, 4.4, lx, gh, lz, 0xdfd8ca, roofs[hIdx % roofs.length], (r1 - 0.5) * 0.5);
      if (hIdx % 4 === 0) {
        lamps.push({ x: wx, y: gh + 9, z: wz, color: [1.0, 0.76, 0.4], blink: "steady" });
      }
    }
    commitLandmark(cx, cz, vb, 260);
    yield;
  }

  // ---------------------------------------------------------------------------
  // 6. COASTAL FERRY TERMINAL (z = -10800, base of volcano bay)
  // ---------------------------------------------------------------------------
  const ferryZ = -10800;
  const ferryShore = findMainlandShore(world, ferryZ);
  if (ferryShore !== null) {
    const fb = new PropBuilder();
    const cx = ferryShore;
    const cz = ferryZ;
    fb.box(310, 16, 170, 120, -12, 0, 0x908e87);
    fb.box(170, 14, 34, 345, -11, -38, 0x86847d);
    fb.box(170, 14, 34, 345, -11, 38, 0x86847d);
    // Passenger terminal hall with teal/blue roof
    const th = groundH(cx - 80, cz);
    fb.box(74, 14, 110, -80, th - 6, 0, 0xe4e2da);
    fb.box(80, 4, 116, -80, th + 8, 0, 0x2a6684);
    lamps.push({ x: cx - 80, y: th + 16, z: cz, color: [1.0, 0.9, 0.7], blink: "steady" });
    lamps.push({ x: cx + 410, y: 12, z: cz - 38, color: [1.0, 0.85, 0.55], blink: "steady" });
    commitLandmark(cx, cz, fb, 360);
  }

  // ---------------------------------------------------------------------------
  // 7. HEADLAND LIGHTHOUSES, WIND FARM & VOLCANO FOOTHILL RADAR TOWER
  // ---------------------------------------------------------------------------
  for (const [idx, lz] of [6100, -1200, -17800].entries()) {
    const lShore = findMainlandShore(world, lz);
    if (lShore === null) continue;
    const wx = lShore - 95;
    const wz = lz;
    const gh = groundH(wx, wz);
    const lb = new PropBuilder();
    lb.lighthouse(0, gh, 0, 38);
    lamps.push({ x: wx, y: gh + 44, z: wz, color: [1.0, 0.94, 0.72], blink: "lighthouse", phase: idx * 2.1 });
    commitLandmark(wx, wz, lb, 75);
  }

  // Coastal Ridge Wind Farm (8 tall white spinning turbines along z = -5600..-8400)
  const windBuilder = new PropBuilder();
  const windCx = -9000;
  const windCz = -7000;
  for (let i = 0; i < 8; i++) {
    const wz = -5600 - i * 390;
    const shore = findMainlandShore(world, wz);
    if (shore === null) continue;
    const wx = shore - 520 - (i % 2) * 260;
    if (!isDry(wx, wz)) continue;
    const gh = groundH(wx, wz);
    const lx = wx - windCx;
    const lz = wz - windCz;
    // Tapered white tubular mast (76 m tall) + nacelle
    windBuilder.cyl(2.1, 4.4, 86, lx, gh - 10, lz, 0xe8eae8, 8);
    windBuilder.box(5.6, 5.4, 14, lx, gh + 74, lz, 0xe4e6e4, Math.PI * 0.45);
    turbines.push({ x: wx, y: gh + 76.5, z: wz, yaw: Math.PI * 0.45, phase: i * 0.9 });
    lamps.push({ x: wx, y: gh + 82, z: wz, color: [1.0, 0.2, 0.16], blink: "beacon", phase: i * 0.7 });
  }
  commitLandmark(windCx, windCz, windBuilder, 0);

  // Volcano Foothill Weather Radar & Telecom Tower (z = -14400)
  const radarShore = findMainlandShore(world, -14400);
  if (radarShore !== null) {
    const rx = radarShore - 1450;
    const rz = -14400;
    const rh = groundH(rx, rz);
    const rdb = new PropBuilder();
    // Red-and-white banded telecom mast (72 m)
    for (let s = 0; s < 6; s++) {
      const rBot = 5.2 * (1 - s * 0.13);
      const rTop = 5.2 * (1 - (s + 1) * 0.13);
      rdb.cyl(rTop, rBot, 12, 0, rh - 6 + s * 12, 0, s % 2 === 0 ? 0xc23c2c : 0xebeae4, 6);
    }
    // White geodesic weather radome on pedestal
    rdb.cyl(9, 10.5, 16, 26, rh - 8, -18, 0xd8d7d2, 10);
    rdb.sphere(12.5, 26, rh + 16, -18, 0xf2f2ee, 1);
    rdb.box(24, 9, 16, -24, rh - 6, 16, 0xd8d6ce);
    lamps.push({ x: rx, y: rh + 69, z: rz, color: [1.0, 0.2, 0.15], blink: "beacon", phase: 1.5 });
    commitLandmark(rx, rz, rdb, 110);
  }

  yield;

  // ---------------------------------------------------------------------------
  // 8. OFFSHORE ISLAND LANDMARKS (Piers, Overwater Resorts, Villages, Lighthouses, Turbines)
  // ---------------------------------------------------------------------------
  for (let i = 0; i < COAST_ISLETS.length; i++) {
    const [u, v] = COAST_ISLETS[i];
    const ix = (u - 0.5) * COAST.tile;
    const iz = (v - 0.5) * COAST.tile;
    const peakH = world.heightAt(ix, iz);
    if (peakH < 15) continue;

    // West-facing sheltered cove (facing the mainland & camera!)
    const cove = findIslandShore(world, ix, iz, Math.PI, 3600);
    const northCape = findIslandShore(world, ix, iz, -Math.PI * 0.55, 3600);

    // Every island gets a lighthouse or beacon on its crest or cape
    if (i % 2 === 0 || i === 1) {
      const lx = northCape ? ix + (northCape.x - ix) * 0.72 : ix;
      const lz = northCape ? iz + (northCape.z - iz) * 0.72 : iz;
      const lh = groundH(lx, lz);
      const lb = new PropBuilder();
      lb.lighthouse(0, lh, 0, 34);
      lamps.push({ x: lx, y: lh + 40, z: lz, color: [1.0, 0.94, 0.74], blink: "lighthouse", phase: i * 1.4 });
      commitLandmark(lx, lz, lb, 65);
    }

    // Island cove settlement: alternating tropical overwater resort & fishing harbor!
    if (cove) {
      const ib = new PropBuilder();
      const cx = cove.x;
      const cz = cove.z;
      if (i === 0 || i === 2 || i === 5) {
        // Tropical Island Overwater Resort + Jetty + Sailboats
        ib.box(240, 2.0, 10, -110, 2.5, 0, 0x87684a);
        for (let p = 20; p <= 220; p += 36) ib.cyl(0.85, 0.85, 13, -p, -10, 0, 0x5c442f, 6);
        for (let k = 0; k < 8; k++) {
          const side = k % 2 === 0 ? 1 : -1;
          const vx = -65 - Math.floor(k / 2) * 44;
          const vz = side * 26;
          ib.box(18, 1.6, 16, vx, 2.2, vz, 0x7b5d42);
          ib.house(14, 12, 4.2, 4.8, vx, 3.6, vz, 0xeee8da, 0xa88a56, 0);
          if (k % 2 === 0) lamps.push({ x: cx + vx, y: 10, z: cz + vz, color: [1.0, 0.82, 0.46], blink: "steady" });
        }
        // Beachfront resort cottages behind the sand
        for (let c = -2; c <= 2; c++) {
          const bx = 55 + Math.abs(c) * 16;
          const bz = c * 52;
          const bh = groundH(cx + bx, cz + bz);
          if (bh > 1) ib.house(20, 15, 5.5, 5.5, bx, bh, bz, 0xede7db, 0xa15138, 0.15 * c);
        }
        ib.mooredBoat(-275, -60, 0.5, "yacht");
        ib.mooredBoat(-255, 78, -0.4, "yacht");
      } else {
        // Island Fishing Pier & Village Cottages
        ib.box(170, 2.0, 11, -75, 2.4, 0, 0x7c6148);
        ib.mooredBoat(-175, -24, 0.3, "fishing");
        ib.mooredBoat(-160, 34, -0.5, "fishing");
        for (let hIdx = 0; hIdx < 14; hIdx++) {
          const r1 = rand(i * 97 + hIdx * 23 + 5);
          const r2 = rand(i * 131 + hIdx * 41 + 9);
          const bx = 35 + r1 * 180;
          const bz = (r2 - 0.5) * 320;
          const wx = cx + bx;
          const wz = cz + bz;
          if (!isDry(wx, wz) || slopeAt(world, wx, wz) > 0.24) continue;
          const bh = groundH(wx, wz);
          ib.house(13 + r1 * 7, 12 + r2 * 6, 5, 4.2, bx, bh, bz, 0xe2dbce, hIdx % 2 === 0 ? 0x9b4834 : 0x77828b, (r1 - 0.5) * 0.4);
          if (hIdx % 3 === 0) lamps.push({ x: wx, y: bh + 9, z: wz, color: [1.0, 0.78, 0.42], blink: "steady" });
        }
      }
      commitLandmark(cx, cz, ib, 230);
    }

    // Add 4 offshore island wind turbines on ISLET[1]'s breezy ridge
    if (i === 1) {
      const iwb = new PropBuilder();
      for (let t = 0; t < 4; t++) {
        const tx = ix + (t - 1.5) * 210;
        const tz = iz + (t % 2 === 0 ? -140 : 140);
        if (!isDry(tx, tz)) continue;
        const th = groundH(tx, tz);
        iwb.cyl(2.0, 4.2, 82, tx - ix, th - 10, tz - iz, 0xe8eae8, 8);
        iwb.box(5.4, 5.2, 13, tx - ix, th + 70, tz - iz, 0xe4e6e4, Math.PI * 0.4);
        turbines.push({ x: tx, y: th + 72.5, z: tz, yaw: Math.PI * 0.4, phase: t * 1.3 + 2 });
        lamps.push({ x: tx, y: th + 78, z: tz, color: [1.0, 0.2, 0.16], blink: "beacon", phase: t * 0.9 });
      }
      commitLandmark(ix, iz, iwb, 0);
    }
    yield;
  }

  // Large Volcanic Island CONES[1] across the strait: Island Harbor + Town + Lighthouse
  const [c1u, c1v] = COAST_CONES[1];
  const c1x = (c1u - 0.5) * COAST.tile;
  const c1z = (c1v - 0.5) * COAST.tile;
  const c1Shore = findIslandShore(world, c1x, c1z, Math.PI * 0.92, 6500);
  if (c1Shore) {
    const vb = new PropBuilder();
    const cx = c1Shore.x;
    const cz = c1Shore.z;
    vb.box(260, 15, 130, -100, -11, 0, 0x8f8d86);
    vb.gantryCrane(-195, 4, -22, Math.PI);
    vb.box(58, 12, 82, 40, groundH(cx + 40, cz) - 4, 0, 0xd8d6cf);
    for (let hIdx = 0; hIdx < 28; hIdx++) {
      const r1 = rand(hIdx * 53 + 7);
      const r2 = rand(hIdx * 89 + 13);
      const lx = 90 + r1 * 420;
      const lz = (r2 - 0.5) * 760;
      const wx = cx + lx;
      const wz = cz + lz;
      if (!isDry(wx, wz) || slopeAt(world, wx, wz) > 0.22) continue;
      const gh = groundH(wx, wz);
      vb.house(15 + r1 * 10, 14 + r2 * 9, 6, 4.8, lx, gh, lz, 0xe4dfd4, hIdx % 3 === 0 ? 0x994734 : 0x7a838b, (r1 - 0.5) * 0.4);
      if (hIdx % 4 === 0) lamps.push({ x: wx, y: gh + 10, z: wz, color: [1.0, 0.78, 0.42], blink: "steady" });
    }
    vb.lighthouse(-10, groundH(cx - 10, cz - 260), -260, 34);
    lamps.push({ x: cx - 10, y: groundH(cx - 10, cz - 260) + 40, z: cz - 260, color: [1.0, 0.94, 0.72], blink: "lighthouse", phase: 3.2 });
    commitLandmark(cx, cz, vb, 380);
  }

  yield;

  // ---------------------------------------------------------------------------
  // 9. SPINNING WIND TURBINE ROTORS (1 InstancedMesh, animated in update)
  // ---------------------------------------------------------------------------
  const rotorGeom = createTurbineRotorGeometry();
  const rotorMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  patchAtmosphereFog(rotorMat, uniforms);
  disposableGeoms.push(rotorGeom);
  disposableMats.push(rotorMat);
  const rotorMesh = new THREE.InstancedMesh(rotorGeom, rotorMat, Math.max(1, turbines.length));
  rotorMesh.count = turbines.length;
  rotorMesh.frustumCulled = false;
  if (turbines.length > 0) group.add(rotorMesh);

  // ---------------------------------------------------------------------------
  // 10. GPU-WRAPPED VOLUMETRIC 3D TROPICAL FOREST & COASTAL PALM CLUSTERS
  // ---------------------------------------------------------------------------
  const canopyData: { x: number; y: number; z: number; scale: number; yaw: number; color: number }[] = [];
  const palmData: { x: number; y: number; z: number; scale: number; yaw: number; color: number }[] = [];
  const canopyPalette = [0x345334, 0x45633c, 0x546d40, 0x2e5139, 0x627647, 0x385c3a];
  const palmPalette = [0x2a5c24, 0x35692a, 0x235220, 0x3c702d];

  const isExcluded = (wx: number, wz: number) => {
    for (const ex of exclusions) {
      const dx = wx - ex.x, dz = wz - ex.z;
      if (dx * dx + dz * dz < ex.r * ex.r) return true;
    }
    return false;
  };

  // Each clearing has one merged herd mesh. Individuals stand on sampled terrain.
  for (const [index, z] of [-19500, -9300, -2200, 7800, 15700, 24100].entries()) {
    const shore = findMainlandShore(world, z);
    if (shore === null) continue;
    const herd = new PropBuilder();
    const species = index % 2 ? "giraffe" : "elephant";
    const x = [460, 750, 1100, 1500, 2300].map(distance => shore - distance)
      .find(wx => isDry(wx, z) && slopeAt(world, wx, z) < 0.25 && !isExcluded(wx, z));
    if (x === undefined) continue;
    for (let i = 0; i < 9; i++) {
      const seed = index * 71 + i * 5;
      const dx = (rand(seed + 14) - 0.5) * 46, dz = (rand(seed + 31) - 0.5) * 40;
      if (isDry(x + dx, z + dz) && !isExcluded(x + dx, z + dz)) {
        addCoastalAnimal(herd, species, dx, groundH(x + dx, z + dz), dz, seed);
      }
    }
    const mesh = commitLandmark(x, z, herd, 37);
    if (mesh) mesh.name = species;
    yield;
  }

  // Small coconut cooperatives on gently sloping stretches between the villages.
  for (const z of [-23600, -15400, -6300, 9700, 20600, 30700]) {
    const shore = findMainlandShore(world, z);
    if (shore === null) continue;
    const x = [170, 230, 310].map(offset => shore - offset).find(candidate =>
      [-22, 22].every(dz => isDry(candidate, z + dz) && slopeAt(world, candidate, z + dz) < 0.15 && !isExcluded(candidate, z + dz)));
    if (x === undefined) continue;
    const grove = new PropBuilder();
    for (const dz of [-22, 22]) {
      const ground = groundH(x, z + dz);
      grove.house(18, 13, 5.5, 5.2, 0, ground, dz, 0xc2aa84, dz < 0 ? 0x925c3f : 0x566e66);
      grove.box(7, 1.4, 4, 12, ground - 1, dz, 0x827255);
      lamps.push({ x: x + 7, z: z + dz, y: ground + 4, color: [1, 0.76, 0.45], blink: "steady" });
    }
    commitLandmark(x, z, grove, 36);
  }
  yield;

  // Scatter dense tropical canopy & coastal palm groves along the mainland coast & foothills
  // Concentrating density along the visible coastal strip (-24km..0km) & around the volcano!
  const MAINLAND_SAMPLES = 10100;
  const groves = [
    [-10250, 10950, 1100, 1400], [-12900, 13300, 1700, 1050], [-11950, 9800, 1250, 1500],
    [-10800, 6820, 1050, 920], [-9580, 4500, 1220, 1000], [-11800, 3120, 1900, 1330],
    [-12700, -16700, 1650, 1720], [-9360, -27100, 1050, 1650],
    [-17700, 9500, 2600, 3200], [-16700, 4200, 2100, 2200],
  ];
  for (let i = 0; i < MAINLAND_SAMPLES; i++) {
    if (i > 0 && i % 450 === 0) yield;
    const r1 = rand(i * 193 + 17);
    const r2 = rand(i * 353 + 43);
    const r3 = rand(i * 607 + 89);
    // Focus 70% near the scenic coastal band & volcano foothills, 30% deeper inland
    const coastalBias = i < MAINLAND_SAMPLES * 0.72;
    let wz = coastalBias ? -28000 + r2 * 48000 : (r2 - 0.5) * COAST.tile;
    let wx = coastalBias ? -22000 + r1 * 17500 : -46000 + r1 * 42000;
    if (i % 11 < 3) {
      const [x, z, width, length] = groves[Math.floor(i * 0.78) % groves.length];
      const angle = r1 * Math.PI * 2, distance = Math.sqrt(r2);
      wx = x + Math.cos(angle) * width * distance;
      wz = z + Math.sin(angle) * length * distance;
    }
    const h = world.heightAt(wx, wz);
    if (h < 2.2 || h > 1680 || world.levelAt(wx, wz) > 0.5) continue;
    const slope = slopeAt(world, wx, wz);
    if (slope > 0.38) continue;
    if (isExcluded(wx, wz)) continue;

    if (h < 38 && r3 < 0.59) {
      palmData.push({
        x: wx,
        y: h,
        z: wz,
        scale: 1.35 + rand(i * 73 + 5) * 1.15,
        yaw: r3 * Math.PI * 2,
        color: palmPalette[i % palmPalette.length],
      });
    } else if (canopyData.length < 5400) {
      canopyData.push({
        x: wx,
        y: h,
        z: wz,
        scale: 1.6 + rand(i * 41 + 9) * 1.9,
        yaw: r3 * Math.PI * 2,
        color: canopyPalette[i % canopyPalette.length],
      });
    }
  }

  // Scatter dense coastal coconut palm groves right along the sandy mainland shoreline
  for (let z = -28000; z <= 32000; z += 165) {
    if ((z + 28000) % (165 * 36) === 0) yield;
    const shore = findMainlandShore(world, z);
    if (shore === null) continue;
    for (let s = 0; s < 3; s++) {
      const seed = z * 13 + s * 97 + 7;
      const wx = shore - 35 - s * 105 - rand(seed) * 160;
      const wz = z + (rand(seed + 1) - 0.5) * 135;
      const h = world.heightAt(wx, wz);
      if (h < 1.8 || h > 34 || world.levelAt(wx, wz) > 0.5 || slopeAt(world, wx, wz) > 0.28 || isExcluded(wx, wz)) continue;
      palmData.push({
        x: wx,
        y: h,
        z: wz,
        scale: 1.45 + rand(seed + 2) * 1.15,
        yaw: rand(seed + 3) * Math.PI * 2,
        color: palmPalette[Math.abs(seed) % palmPalette.length],
      });
    }
  }

  // Scatter dense lush forest & palm rings on EVERY offshore island & volcanic island!
  const islandCenters: [number, number, number][] = [
    ...COAST_ISLETS.map(([u, v, rad]): [number, number, number] => [
      (u - 0.5) * COAST.tile,
      (v - 0.5) * COAST.tile,
      rad * COAST.tile * 1.35,
    ]),
    [c1x, c1z, COAST_CONES[1][2] * COAST.tile * 0.9],
    [(COAST_CONES[2][0] - 0.5) * COAST.tile, (COAST_CONES[2][1] - 0.5) * COAST.tile, COAST_CONES[2][2] * COAST.tile * 1.1],
  ];
  for (let idx = 0; idx < islandCenters.length; idx++) {
    if (idx % 3 === 0) yield;
    const [cx, cz, spread] = islandCenters[idx];
    // Ring of coastal palms along each island's sandy beaches
    const beachPalms = idx >= COAST_ISLETS.length ? 43 : 25;
    for (let bIdx = 0; bIdx < beachPalms; bIdx++) {
      const angle = (bIdx / beachPalms) * Math.PI * 2 + rand(idx * 53 + bIdx) * 0.2;
      const shore = findIslandShore(world, cx, cz, angle, Math.max(3600, spread * 1.2));
      if (!shore) continue;
      const wx = shore.x - Math.cos(angle) * (45 + rand(idx * 71 + bIdx) * 90);
      const wz = shore.z - Math.sin(angle) * (45 + rand(idx * 89 + bIdx) * 90);
      const h = world.heightAt(wx, wz);
      if (h < 1.8 || h > 45 || slopeAt(world, wx, wz) > 0.32 || isExcluded(wx, wz)) continue;
      palmData.push({
        x: wx,
        y: h,
        z: wz,
        scale: 1.45 + rand(idx * 101 + bIdx) * 1.0,
        yaw: angle,
        color: palmPalette[(idx + bIdx) % palmPalette.length],
      });
    }
    const perIsland = idx >= COAST_ISLETS.length ? 215 : 90;
    for (let k = 0; k < perIsland; k++) {
      const seed = idx * 1009 + k * 37 + 13;
      const a = rand(seed) * Math.PI * 2;
      const rad = Math.sqrt(rand(seed + 1)) * spread;
      const wx = cx + Math.cos(a) * rad;
      const wz = cz + Math.sin(a) * rad;
      const h = world.heightAt(wx, wz);
      if (h < 2.0 || h > 950 || slopeAt(world, wx, wz) > 0.42 || isExcluded(wx, wz)) continue;
      if (h < 33) {
        palmData.push({
          x: wx,
          y: h,
          z: wz,
          scale: 1.4 + rand(seed + 2) * 1.0,
          yaw: a,
          color: palmPalette[(idx + k) % palmPalette.length],
        });
      } else {
        canopyData.push({
          x: wx,
          y: h,
          z: wz,
          scale: 1.35 + rand(seed + 3) * 1.65,
          yaw: a,
          color: canopyPalette[(idx + k) % canopyPalette.length],
        });
      }
    }
  }

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  const canopyGeom = createCanopyGeometry();
  const canopyMat = createWrappedInstancedMaterial(uniforms, coast, true);
  disposableGeoms.push(canopyGeom);
  disposableMats.push(canopyMat);
  const canopyMesh = new THREE.InstancedMesh(canopyGeom, canopyMat, Math.max(1, canopyData.length));
  canopyMesh.count = canopyData.length;
  canopyMesh.frustumCulled = false;
  for (let i = 0; i < canopyData.length; i++) {
    const item = canopyData[i];
    dummy.position.set(item.x, item.y, item.z);
    dummy.rotation.set(0, item.yaw, 0);
    dummy.scale.set(item.scale, item.scale * (0.85 + rand(i * 19 + 1) * 0.35), item.scale);
    dummy.updateMatrix();
    canopyMesh.setMatrixAt(i, dummy.matrix);
    canopyMesh.setColorAt(i, colorTmp.setHex(item.color));
    if (i > 0 && i % 1400 === 0) yield;
  }
  canopyMesh.instanceMatrix.needsUpdate = true;
  if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;
  group.add(canopyMesh);
  yield;

  const palmGeom = createPalmClusterGeometry();
  const palmMat = createWrappedInstancedMaterial(uniforms, coast, true);
  disposableGeoms.push(palmGeom);
  disposableMats.push(palmMat);
  const palmMesh = new THREE.InstancedMesh(palmGeom, palmMat, Math.max(1, palmData.length));
  palmMesh.count = palmData.length;
  palmMesh.frustumCulled = false;
  for (let i = 0; i < palmData.length; i++) {
    const item = palmData[i];
    dummy.position.set(item.x, item.y, item.z);
    dummy.rotation.set(0, item.yaw, 0);
    dummy.scale.setScalar(item.scale);
    dummy.updateMatrix();
    palmMesh.setMatrixAt(i, dummy.matrix);
    palmMesh.setColorAt(i, colorTmp.setHex(item.color));
    if (i > 0 && i % 1400 === 0) yield;
  }
  palmMesh.instanceMatrix.needsUpdate = true;
  if (palmMesh.instanceColor) palmMesh.instanceColor.needsUpdate = true;
  group.add(palmMesh);

  yield;

  // ---------------------------------------------------------------------------
  // 11. SUBTLE VOLCANIC CRATER STEAM PLUME (CONES[0] summit)
  // ---------------------------------------------------------------------------
  const volcanoX = (COAST_CONES[0][0] - 0.5) * COAST.tile;
  const volcanoZ = (COAST_CONES[0][1] - 0.5) * COAST.tile;
  const volcanoPeak = world.heightAt(volcanoX, volcanoZ);
  const steamTex = createSteamTexture();
  const plumeSprites: THREE.Sprite[] = [];
  const plumeMats: THREE.SpriteMaterial[] = [];
  for (let p = 0; p < 7; p++) {
    const mat = new THREE.SpriteMaterial({
      map: steamTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.22,
      fog: false,
    });
    plumeMats.push(mat);
    const sp = new THREE.Sprite(mat);
    sp.frustumCulled = false;
    group.add(sp);
    plumeSprites.push(sp);
  }

  // ---------------------------------------------------------------------------
  // 12. NIGHT / DUSK COASTAL LIGHTS, RUNWAY LIGHTS & PULSING BEACONS
  // ---------------------------------------------------------------------------
  const lampPositions = new Float32Array(lamps.length * 3);
  const lampColors = new Float32Array(lamps.length * 3);
  const lampGeom = new THREE.BufferGeometry();
  lampGeom.setAttribute("position", new THREE.BufferAttribute(lampPositions, 3).setUsage(THREE.DynamicDrawUsage));
  lampGeom.setAttribute("color", new THREE.BufferAttribute(lampColors, 3).setUsage(THREE.DynamicDrawUsage));
  const lampMat = new THREE.PointsMaterial({
    size: 3.4,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });
  const lampPoints = new THREE.Points(lampGeom, lampMat);
  lampPoints.frustumCulled = false;
  group.add(lampPoints);
  disposableGeoms.push(lampGeom);
  disposableMats.push(lampMat);

  const rotorDummy = new THREE.Object3D();

  return {
    group,
    farmCount: COAST_FARMS.length,
    trees: canopyData.length + palmData.length,
    palms: palmData.length * 3,
    canopyClusters: canopyData.length,
    update(origin, elapsed, nightLevel, wind) {
      // Position ~20 merged landmark clusters around the repeating tile with Earth curvature
      for (const node of landmarks) {
        const dx = wrapDelta(node.x, origin.x);
        const dz = wrapDelta(node.z, origin.y);
        const dist2 = dx * dx + dz * dz;
        const visible = dist2 < HALF_TILE * HALF_TILE * 0.92;
        node.mesh.visible = visible;
        if (visible) {
          node.mesh.position.set(dx, -dist2 / CURVE, dz);
        }
      }

      // Spin all wind turbine rotors smoothly
      if (turbines.length > 0) {
        const spinRate = 0.8 + Math.min(1.4, Math.abs(wind) * 0.08);
        for (let i = 0; i < turbines.length; i++) {
          const t = turbines[i];
          const dx = wrapDelta(t.x, origin.x);
          const dz = wrapDelta(t.z, origin.y);
          const drop = (dx * dx + dz * dz) / CURVE;
          rotorDummy.position.set(dx, t.y - drop, dz);
          rotorDummy.rotation.set(0, t.yaw, elapsed * spinRate + t.phase);
          rotorDummy.scale.setScalar(1);
          rotorDummy.updateMatrix();
          rotorMesh.setMatrixAt(i, rotorDummy.matrix);
        }
        rotorMesh.instanceMatrix.needsUpdate = true;
      }

      // Gently drifting volcanic crater steam wisps
      const vdx = wrapDelta(volcanoX, origin.x);
      const vdz = wrapDelta(volcanoZ, origin.y);
      const vDrop = (vdx * vdx + vdz * vdz) / CURVE;
      const daySteam = Math.max(0.18, 1 - nightLevel * 0.72);
      for (let p = 0; p < plumeSprites.length; p++) {
        const life = ((elapsed * 0.022 + p / plumeSprites.length) % 1);
        const rise = life * 580;
        const driftX = life * (380 + wind * 22) + Math.sin(elapsed * 0.25 + p * 1.7) * 55;
        const driftZ = life * 160 + Math.cos(elapsed * 0.2 + p * 2.1) * 45;
        const scale = 280 + life * 720;
        plumeSprites[p].position.set(vdx + driftX, volcanoPeak + 40 + rise - vDrop, vdz + driftZ);
        plumeSprites[p].scale.set(scale * 1.35, scale * 0.8, 1);
        const fade = Math.sin(life * Math.PI);
        plumeMats[p].opacity = fade * 0.24 * daySteam;
      }

      // Coastal lights, runway lights & pulsing lighthouse/aviation beacons
      lampMat.opacity = Math.min(1, nightLevel);
      if (nightLevel > 0.02) {
        for (let i = 0; i < lamps.length; i++) {
          const l = lamps[i];
          const dx = wrapDelta(l.x, origin.x);
          const dz = wrapDelta(l.z, origin.y);
          const dist2 = dx * dx + dz * dz;
          const drop = dist2 / CURVE;
          lampPositions[i * 3] = dx;
          lampPositions[i * 3 + 1] = l.y - drop;
          lampPositions[i * 3 + 2] = dz;
          let pulse = 1;
          if (l.blink === "beacon") {
            pulse = Math.sin(elapsed * 2.8 + (l.phase ?? 0)) > 0.25 ? 1.2 : 0.15;
          } else if (l.blink === "lighthouse") {
            const sweep = Math.max(0, Math.sin(elapsed * 1.15 + (l.phase ?? 0)));
            pulse = 0.2 + sweep * sweep * sweep * 1.5;
          }
          lampColors[i * 3] = l.color[0] * pulse;
          lampColors[i * 3 + 1] = l.color[1] * pulse;
          lampColors[i * 3 + 2] = l.color[2] * pulse;
        }
        lampGeom.attributes.position.needsUpdate = true;
        lampGeom.attributes.color.needsUpdate = true;
      }
    },
    dispose() {
      for (const g of disposableGeoms) g.dispose();
      for (const m of disposableMats) m.dispose();
      for (const m of plumeMats) m.dispose();
      steamTex.dispose();
    },
  };
}
