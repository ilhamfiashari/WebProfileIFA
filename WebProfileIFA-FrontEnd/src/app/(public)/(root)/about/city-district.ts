import { bridgeDeck, bridgeLayout, bridgeGeometry, STREET } from "./city-bridges";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ATMOSPHERE_GLSL, type AtmosphereUniforms } from "./atmosphere-shaders";
import {
  BLOCKS,
  BLOCK_DEPTH,
  DISTRICT,
  DISTRICT_BEHIND,
  FACE,
  PrefabBuilder,
  bakeFacadeAtlas,
  chamfer,
  createFacadeMaterial,
  districtDepthMaterial,
  ngon,
  patchDistrict,
  rect,
  type DistrictUniforms,
  type Pt,
} from "./city-facades";

/**
 * The repeating district: towers (6 prefab silhouettes + podiums/low-rise +
 * observation towers), rooftop kit, aviation beacons, greenery, streets with
 * night lights and car lights, canal quays, bridges, the elevated rail line,
 * a distant skyline ring and a few flying vehicles. Static scenery wraps in
 * the vertex shader (block index + `cityTravel`), so a frame only writes
 * uniforms plus a few dozen train/traffic matrices.
 */

export const TRAFFIC_LAYER = 3;
/** Small detail (rooftop kit, trees, piers) is left out of the canal reflection. */
export const DETAIL_LAYER = 4;
/** Canal half width, quay top, street level (m). */
const CANAL = 255;
const QUAY = 7;
const RAIL_X = 300;
const RAIL_Y = 34;
const LANES = 12;
const LIT_AVENUES = 4;
const AVENUE_START = 352.5;
const AVENUE_WIDTH = 375;
const CROSS_START = 95;
const CROSS_WIDTH = 380;
const CURB_OFFSET = 12.7;
const LAMP_REACH = 3.1;
const AVENUE_LAMP_GAP = 76;
const CROSS_LAMP_GAP = 75;
const QUAY_LAMP_GAP = 38;
const QUAY_LAMP_X = CANAL + 14;

function random(seed: number) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}
const mod = (n: number, size: number) => ((n % size) + size) % size;

type Item = {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ry?: number;
  block: number;
  info?: [number, number, number, number];
};

const matrix = new THREE.Matrix4();
const quaternion = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const scaleV = new THREE.Vector3();
const positionV = new THREE.Vector3();

function instanced(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  items: Item[],
  name: string,
) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length));
  mesh.count = items.length;
  mesh.name = name;
  const block = new Float32Array(Math.max(1, items.length));
  const info = new Float32Array(Math.max(1, items.length) * 4);
  items.forEach((it, i) => {
    quaternion.setFromAxisAngle(up, it.ry ?? 0);
    matrix.compose(positionV.set(it.x, it.y, it.z), quaternion, scaleV.set(it.sx, it.sy, it.sz));
    mesh.setMatrixAt(i, matrix);
    block[i] = it.block;
    if (it.info) info.set(it.info, i * 4);
  });
  geometry.setAttribute("cityBlock", new THREE.InstancedBufferAttribute(block, 1));
  if (geometry.getAttribute("aMetric"))
    geometry.setAttribute("aInfo", new THREE.InstancedBufferAttribute(info, 4));
  // Positions are wrapped in the vertex shader; bounds from matrices would be wrong.
  mesh.frustumCulled = false;
  return mesh;
}

// ---------------------------------------------------------------------------
// Prefab silhouettes (unit footprint -0.5..0.5, unit height 0..1)
// ---------------------------------------------------------------------------

function prefabs() {
  const list: THREE.BufferGeometry[] = [];
  // 0: chamfered box with a louvred penthouse.
  {
    const b = new PrefabBuilder();
    b.tier(chamfer(0.5, 0.1), 0, 1);
    b.block(rect(-0.26, -0.2, 0.24, 0.24), 1, 0, 8.5, FACE.louvre);
    list.push(b.build());
  }
  // 1: setback tower: full base, chamfered middle, slim crown.
  {
    const b = new PrefabBuilder();
    b.tier(rect(-0.5, -0.5, 0.5, 0.5), 0, 0.56);
    b.walls(chamfer(0.4, 0.07), chamfer(0.4, 0.07), 0.56, 0.56, FACE.louvre, 0, 4.2, 0.56);
    b.tier(chamfer(0.4, 0.07), 0.56, 0.84, FACE.facade, 1.4, 0.56);
    b.tier(rect(-0.28, -0.3, 0.28, 0.3), 0.84, 1);
    b.block(rect(-0.14, -0.14, 0.14, 0.14), 1, 0, 7, FACE.louvre);
    list.push(b.build());
  }
  // 2: slab with white fins running past the roofline.
  {
    const b = new PrefabBuilder();
    b.tier(rect(-0.5, -0.5, 0.5, 0.5), 0, 1, FACE.facade, 1.2);
    for (let i = 0; i < 9; i++) {
      const x = -0.4 + i * 0.1;
      for (const side of [-1, 1]) {
        const z = side * 0.5;
        const fin: Pt[] = [
          [x, z, -0.25, 0],
          [x, z, 0.25, 0],
          [x, z, 0.25, side * 1.4],
          [x, z, -0.25, side * 1.4],
        ];
        b.walls(fin, fin, 0, 1, FACE.fin, 0, 3.5, 0);
        b.cap(fin, 1, 3.5, FACE.fin);
      }
    }
    b.block(rect(-0.3, -0.3, 0.1, 0.3), 1, 0, 6, FACE.louvre);
    list.push(b.build());
  }
  // 3: 12-sided glass tower with a recessed crown.
  {
    const b = new PrefabBuilder();
    b.tier(ngon(12, 0.5, Math.PI / 12), 0, 0.88);
    b.tier(ngon(12, 0.42, Math.PI / 12), 0.88, 1);
    b.block(ngon(8, 0.18, Math.PI / 8), 1, 0, 6, FACE.louvre);
    list.push(b.build());
  }
  // 4: L-shaped pair of wings at two heights.
  {
    const b = new PrefabBuilder();
    b.tier(rect(-0.5, -0.5, 0.1, 0.5), 0, 1);
    b.tier(rect(0.1, -0.5, 0.5, 0.12), 0, 0.62);
    b.block(rect(-0.4, -0.3, 0.0, 0.2), 1, 0, 7.5, FACE.louvre);
    list.push(b.build());
  }
  // 5: tapered supertall in chamfered tiers.
  {
    const b = new PrefabBuilder();
    b.tier(chamfer(0.5, 0.14), 0, 0.46);
    b.tier(chamfer(0.41, 0.11), 0.46, 0.74, FACE.facade, 1.4, 0.46);
    b.tier(chamfer(0.32, 0.09), 0.74, 0.93, FACE.facade, 1.4, 0.74);
    b.tier(chamfer(0.2, 0.06), 0.93, 1, FACE.facade, 1.4, 0.93);
    list.push(b.build());
  }
  // 6: low-rise box / podium.
  {
    const b = new PrefabBuilder();
    b.tier(rect(-0.5, -0.5, 0.5, 0.5), 0, 1, FACE.facade, 1.1);
    list.push(b.build());
  }
  // 7: tapering observation tower with a glazed deck.
  {
    const b = new PrefabBuilder();
    const bottom = ngon(8, 0.5, Math.PI / 8),
      top = ngon(8, 0.22, Math.PI / 8);
    b.walls(bottom, top, 0, 0.9, FACE.facade);
    b.walls(ngon(12, 0.24), ngon(12, 0.44), 0.9, 0.93, FACE.fin, 0, 0, 0.9);
    b.walls(ngon(12, 0.44), ngon(12, 0.44), 0.93, 0.975, FACE.facade, 0, 0, 0.93);
    b.walls(ngon(12, 0.44), ngon(12, 0.3), 0.975, 1, FACE.louvre, 0, 0, 0.975);
    b.cap(ngon(12, 0.3), 1, 0);
    list.push(b.build());
  }
  return list;
}

// ---------------------------------------------------------------------------
// Rooftop kit (metres), merged with vertex colours.
// ---------------------------------------------------------------------------

function coloured(
  geometry: THREE.BufferGeometry,
  color: [number, number, number],
  x = 0,
  y = 0,
  z = 0,
) {
  geometry.translate(x, y, z);
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const n = g.getAttribute("position").count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(color, i * 3);
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  g.deleteAttribute("uv");
  return g;
}

function kits() {
  const grey: [number, number, number] = [0.5, 0.52, 0.53],
    white: [number, number, number] = [0.78, 0.79, 0.78];
  const dark: [number, number, number] = [0.16, 0.17, 0.18];
  // 0: HVAC cluster with tanks.
  const hvac = mergeGeometries([
    coloured(new THREE.BoxGeometry(6, 2.6, 9), grey, -5, 1.3, 0),
    coloured(new THREE.BoxGeometry(6, 2.6, 9), grey, 2, 1.3, -1),
    coloured(new THREE.BoxGeometry(4, 1.2, 4), dark, -5, 3.2, 0),
    coloured(new THREE.CylinderGeometry(2.4, 2.4, 5, 8), white, 8, 2.5, 5),
    coloured(new THREE.CylinderGeometry(2.4, 2.4, 5, 8), white, 8, 2.5, -3),
    coloured(new THREE.BoxGeometry(12, 0.6, 0.6), grey, 1, 4, 5),
  ])!;
  // 1: helipad on a short deck.
  const pad = mergeGeometries([
    coloured(new THREE.CylinderGeometry(11, 11, 1.6, 8), [0.22, 0.23, 0.24], 0, 0.8, 0),
    coloured(new THREE.CylinderGeometry(9, 9, 0.12, 8), [0.3, 0.31, 0.3], 0, 1.65, 0),
    coloured(new THREE.BoxGeometry(1.1, 0.14, 7), white, -2.2, 1.7, 0),
    coloured(new THREE.BoxGeometry(1.1, 0.14, 7), white, 2.2, 1.7, 0),
    coloured(new THREE.BoxGeometry(3.4, 0.14, 1.1), white, 0, 1.7, 0),
    coloured(new THREE.CylinderGeometry(8.9, 8.9, 0.1, 12, 1, true), [0.85, 0.7, 0.15], 0, 1.7, 0),
  ])!;
  // 2: communications mast with dishes.
  const mast = mergeGeometries([
    coloured(new THREE.CylinderGeometry(0.5, 1.2, 46, 6), [0.62, 0.62, 0.62], 0, 23, 0),
    coloured(new THREE.BoxGeometry(5, 3, 5), grey, 0, 1.5, 0),
    coloured(new THREE.CylinderGeometry(1.6, 1.6, 0.5, 8).rotateZ(Math.PI / 2), white, 1, 18, 0),
    coloured(new THREE.CylinderGeometry(1.3, 1.3, 0.5, 8).rotateX(Math.PI / 2), white, 0, 26, 1),
  ])!;
  // 3: cooling towers and a plant room.
  const cooling = mergeGeometries([
    coloured(new THREE.CylinderGeometry(3.4, 4, 5, 8), [0.6, 0.61, 0.6], -4, 2.5, 0),
    coloured(new THREE.CylinderGeometry(3.4, 4, 5, 8), [0.6, 0.61, 0.6], 4, 2.5, 0),
    coloured(new THREE.CylinderGeometry(2.6, 2.6, 0.4, 8), dark, -4, 5.1, 0),
    coloured(new THREE.CylinderGeometry(2.6, 2.6, 0.4, 8), dark, 4, 5.1, 0),
    coloured(new THREE.BoxGeometry(7, 3.4, 5), grey, 0, 1.7, -7),
  ])!;
  return [hvac, pad, mast, cooling];
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

type Tower = Item & { prefab: number; top: number; topHalf: number };
/** Free roof spot per prefab (unit xz), away from the penthouse. */
const KIT_ANCHOR: [number, number][] = [
  [0.22, 0.12],
  [0, 0.17],
  [0.3, 0],
  [0.26, 0],
  [-0.2, 0.36],
  [0, 0],
  [0, 0],
  [0, 0],
];

function layout() {
  const towers: Tower[][] = Array.from({ length: 8 }, () => []);
  const kitItems: Item[][] = [[], [], [], []];
  const beacons: Item[] = [];
  const trees: (Item & { color: [number, number, number] })[] = [];
  const lawns: (Item & { color: [number, number, number] })[] = [];
  const rings: Item[] = [];
  const signs: Item[][] = [[], []];
  const piers: Item[] = [];

  const green = (seed: number): [number, number, number] => {
    const t = random(seed);
    return [0.08 + t * 0.06, 0.16 + t * 0.08, 0.05 + t * 0.03];
  };
  const addBeacon = (x: number, y: number, z: number, block: number, phase: number) =>
    beacons.push({ x, y, z, sx: 1, sy: 1, sz: 1, block, info: [phase, 0, 0, 0] });
  const rooftop = (t: Tower, seed: number) => {
    const span = t.topHalf * 2;
    if (span < 26) return;
    const r = random(seed);
    const kind =
      t.sy > 300 && span > 34 && r < 0.3 ? 1 : t.sy > 220 && r < 0.55 ? 2 : r < 0.8 ? 0 : 3;
    const k = Math.min(1.15, (0.75 + random(seed + 1) * 0.4) * Math.min(1, span / 30));
    // Kits stand beside the penthouse, rotated with the tower.
    const [ax, az] = KIT_ANCHOR[t.prefab];
    const c = Math.cos(t.ry ?? 0),
      s = Math.sin(t.ry ?? 0);
    const lx = ax * t.sx,
      lz = az * t.sz;
    const kx = t.x + lx * c + lz * s,
      kz = t.z - lx * s + lz * c;
    kitItems[kind].push({
      x: kx,
      y: t.top,
      z: kz,
      sx: k,
      sy: k,
      sz: k,
      ry: (Math.floor(random(seed + 4) * 4) * Math.PI) / 2,
      block: t.block,
    });
    if (kind === 2) addBeacon(kx, t.top + 47 * k, kz, t.block, random(seed + 6));
  };

  for (let row = 0; row < BLOCKS; row++) {
    for (const side of [-1, 1]) {
      for (let lane = 0; lane < LANES; lane++) {
        for (let lot = 0; lot < 2; lot++) {
          const seed = row * 157 + lane * 19 + lot * 31 + (side + 1) * 997;
          const r = random(seed);
          const cx = side * (540 + lane * 375),
            cz = -95 - lot * 380;
          const x = cx + (random(seed + 4) - 0.5) * 60;
          const z = cz + (random(seed + 9) - 0.5) * 50;
          // Everything on the lot stays inside its kerbs (172 m from the lot centre).
          const roomX = 2 * (170 - Math.abs(x - cx)),
            roomZ = 2 * (170 - Math.abs(z - cz));
          // Taller towers near the canal and in a few clusters frame the vista.
          const cluster = 0.55 + 0.45 * Math.sin(row * 0.9 + side * 1.3 + lane * 0.4);
          let h = 60 + Math.pow(random(seed + 2), 1.6) * 560 * cluster * (lane < 3 ? 1.15 : 1);
          let w = 80 + r * 110,
            d = 85 + random(seed + 5) * 105;
          // Prefab by height.
          const pick = random(seed + 11);
          let prefab: number;
          if (h > 380) prefab = pick < 0.4 ? 1 : pick < 0.7 ? 5 : 3;
          else if (h > 170)
            prefab = pick < 0.25 ? 0 : pick < 0.45 ? 1 : pick < 0.62 ? 3 : pick < 0.8 ? 4 : 2;
          else prefab = pick < 0.3 ? 0 : pick < 0.55 ? 4 : pick < 0.75 ? 2 : 6;
          if (prefab === 2) {
            d *= 0.55;
            w *= 1.25;
          }
          if (prefab === 3) d = w;
          w = Math.min(w, roomX - 8);
          d = Math.min(d, roomZ - 8);
          // Observation tower in a few blocks, by the canal.
          const observation =
            lane === 0 && lot === 0 && row % 7 === 3 && side === (row % 2 ? 1 : -1);
          if (observation) {
            prefab = 7;
            w = d = 150;
            h = 740;
          }
          const glass = random(seed + 12);
          let style =
            h > 260
              ? glass < 0.4
                ? 0
                : glass < 0.65
                  ? 1
                  : glass < 0.85
                    ? 4
                    : 3
              : h > 140
                ? Math.floor(glass * 5.99)
                : [2, 3, 5, 5, 2, 0][Math.floor(glass * 5.99)];
          if (prefab === 2) style = glass < 0.6 ? 4 : 3;
          if (observation) style = 0;
          // LED accents on about 30% of the taller towers: mostly cyan and pink
          // (the site's colours), a few amber.
          const hue = random(seed + 14);
          const accent = h > 200 && random(seed + 13) < 0.3 ? (hue < 0.45 ? 1 : hue < 0.86 ? 2 : 3) : 0;
          const tint = random(seed + 15),
            lit = 0.45 + random(seed + 16) * 0.5;
          // Podium with a garden roof under some taller towers.
          let base = STREET;
          if (h > 150 && !observation && random(seed + 17) < 0.5) {
            const ph = 14 + random(seed + 18) * 14,
              pw = Math.min(roomX, w + 40 + random(seed + 19) * 30),
              pd = Math.min(roomZ, d + 40 + random(seed + 20) * 30);
            towers[6].push({
              x,
              y: STREET,
              z,
              sx: pw,
              sy: ph,
              sz: pd,
              block: row,
              prefab: 6,
              top: STREET + ph,
              topHalf: 0,
              info: [[3, 2, 5][Math.floor(random(seed + 21) * 2.99)], random(seed + 22), tint, lit],
            });
            base = STREET + ph;
            // Garden ring between the tower and the podium edge.
            const ringR = Math.min(pw, pd) / 2 - 8;
            lawns.push({
              x,
              y: base + 0.2,
              z,
              sx: pw - 10,
              sy: 0.6,
              sz: pd - 10,
              block: row,
              color: green(seed + 23),
            });
            const count = 6 + Math.floor(random(seed + 24) * 8);
            for (let k = 0; k < count; k++) {
              const a = (k / count) * Math.PI * 2 + random(seed + k) * 0.4;
              const tx = Math.cos(a) * ringR,
                tz = Math.sin(a) * ringR;
              if (Math.abs(tx) < w / 2 + 4 && Math.abs(tz) < d / 2 + 4) continue;
              const s = 3.5 + random(seed + k * 3) * 2.5;
              trees.push({
                x: x + tx,
                y: base + s * 0.9,
                z: z + tz,
                sx: s,
                sy: s * 1.15,
                sz: s,
                block: row,
                color: green(seed + k * 7),
              });
            }
          }
          const ry = prefab === 4 ? (Math.floor(random(seed + 25) * 4) * Math.PI) / 2 : 0;
          const topFrac = [0.24, 0.28, 0.3, 0.42, 0.3, 0.2, 0.5, 0.3][prefab];
          const tower: Tower = {
            x,
            y: base,
            z,
            sx: w,
            sy: h,
            sz: d,
            ry,
            block: row,
            prefab,
            top: base + h + (prefab === 5 ? 0 : 1.4) + (prefab === 6 ? 0 : 7),
            topHalf: Math.min(w, d) * topFrac,
            info: [style + accent * 8, random(seed + 26), tint, lit],
          };
          // Kits sit on the main roof beside the penthouse.
          tower.top = base + h;
          towers[prefab].push(tower);
          if (prefab !== 7) rooftop(tower, seed + 40);
          // Aviation obstruction lights on tall structures.
          if (h > 140) {
            const hx = (prefab === 5 ? 0.2 : prefab === 1 ? 0.28 : 0.45) * w,
              hz = (prefab === 5 ? 0.2 : prefab === 1 ? 0.3 : 0.45) * d;
            const phase = random(seed + 30);
            const corners =
              h > 320
                ? [
                    [1, 1],
                    [-1, -1],
                    [1, -1],
                    [-1, 1],
                  ]
                : [
                    [1, 1],
                    [-1, -1],
                  ];
            for (const [ax, az] of corners)
              addBeacon(x + ax * hx, base + h + 1.8, z + az * hz, row, phase);
            if (h > 320) addBeacon(x + w * 0.5, base + h * 0.55, z + d * 0.5, row, phase + 0.5);
          }
          if (observation) {
            rings.push({ x, y: base + h * 0.95, z, sx: 1, sy: 1, sz: 1, block: row });
            kitItems[2].push({ x, y: base + h, z, sx: 1.5, sy: 1.5, sz: 1.5, block: row });
            addBeacon(x, base + h + 70, z, row, 0.2);
          }
          if (
            lane === 0 &&
            lot === 0 &&
            row % 3 === 1 &&
            h > 120 &&
            [0, 1, 2, 5, 6].includes(prefab)
          ) {
            const variant = side > 0 ? 1 : 0;
            const front = prefab === 2 ? 0.5 * d + 2.6 : 0.5 * d + 1.2;
            signs[variant].push({
              x,
              y: base + h * 0.27,
              z: z + front,
              sx: Math.min(56, w * 0.45),
              sy: Math.min(150, h * 0.4),
              sz: 1,
              block: row,
            });
          }
          // Low-rise fillers in the free corners of the lot.
          for (let k = 0; k < 4; k++) {
            if (random(seed + 50 + k) < 0.35) continue;
            const fw = 34 + random(seed + 60 + k) * 36,
              fd = 34 + random(seed + 70 + k) * 36;
            const qx = k & 1 ? 1 : -1,
              qz = k & 2 ? 1 : -1;
            const fx = cx + qx * (170 - fw / 2),
              fz = cz + qz * (172 - fd / 2);
            const halfW = (Math.abs(Math.sin(ry)) > 0.5 ? d : w) / 2 + (base > STREET ? 30 : 8);
            const halfD = (Math.abs(Math.sin(ry)) > 0.5 ? w : d) / 2 + (base > STREET ? 30 : 8);
            if (Math.abs(fx - x) < halfW + fw / 2 + 6 && Math.abs(fz - z) < halfD + fd / 2 + 6)
              continue;
            const fh = 16 + Math.pow(random(seed + 80 + k), 1.5) * 50;
            towers[6].push({
              x: fx,
              y: STREET,
              z: fz,
              sx: fw,
              sy: fh,
              sz: fd,
              block: row,
              prefab: 6,
              top: STREET + fh,
              topHalf: Math.min(fw, fd) * 0.5,
              info: [
                [2, 5, 3, 5][Math.floor(random(seed + 90 + k) * 3.99)],
                random(seed + 91 + k),
                random(seed + 92 + k),
                0.35 + random(seed + 93 + k) * 0.5,
              ],
            });
            if (random(seed + 94 + k) < 0.3)
              lawns.push({
                x: fx,
                y: STREET + fh + 0.3,
                z: fz,
                sx: fw - 6,
                sy: 0.6,
                sz: fd - 6,
                block: row,
                color: green(seed + 95 + k),
              });
            else if (random(seed + 96 + k) < 0.6)
              kitItems[0].push({
                x: fx,
                y: STREET + fh,
                z: fz,
                sx: 0.7,
                sy: 0.7,
                sz: 0.7,
                block: row,
                ry: (Math.PI / 2) * k,
              });
          }
        }
      }
      // Promenade trees along the quay.
      for (let k = 0; k < 30; k++) {
        const s = 3 + random(row * 41 + k + side * 7) * 1.6;
        trees.push({
          x: side * (CANAL + 15 + (k % 2) * 52),
          y: QUAY + s,
          z: -k * 25.3 - 8,
          sx: s,
          sy: s * 1.2,
          sz: s,
          block: row,
          color: green(row * 13 + k + side),
        });
      }
      // Rail piers on the promenade, every 38 m.
      for (let k = 0; k < 20; k++)
        piers.push({
          x: side * RAIL_X,
          y: (RAIL_Y + QUAY) / 2 - 2,
          z: -k * 38,
          sx: 6,
          sy: RAIL_Y - QUAY - 4,
          sz: 6,
          block: row,
        });
    }
  }
  return { towers, kitItems, beacons, trees, lawns, rings, signs, piers };
}

// ---------------------------------------------------------------------------
// Ground, quays and bridges: one procedural material
// ---------------------------------------------------------------------------

const GROUND_VERTEX_PARS = /* glsl */ `
attribute float aGround;
varying vec4 vGround;
varying float vGroundY;
varying vec2 vGroundRel;
`;
const GROUND_VERTEX = /* glsl */ `
{
  vec4 gw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  gw = instanceMatrix * gw;
  #endif
  gw.z += cityBlockZ();
  gw = modelMatrix * gw;
  #ifdef USE_INSTANCING
  vGround = vec4(gw.x, transformed.z, aGround, 1.0);
  #else
  vGround = vec4(gw.x, gw.z - cityTravel, aGround, 0.0);
  #endif
  vGroundY = gw.y;
  vGroundRel = gw.xz - cameraPosition.xz;
}
`;
const GROUND_FRAGMENT_PARS = /* glsl */ `
uniform float cityTime, cityWet, cityNight, cityLit;
varying vec4 vGround;
varying float vGroundY;
varying vec2 vGroundRel;
float gHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// Cars along a lane: returns (presence, colour seed, along-lane fraction).
vec3 gCar(float along, float lane, float speed, float slot) {
  float s = along - cityTime * speed;
  // Periodic in the district length, so the wrap of cityTravel never pops a car.
  float id = mod(floor(s / slot), floor(${DISTRICT.toFixed(1)} / slot + 0.5));
  float f = fract(s / slot);
  float present = step(gHash(vec2(id, lane)), 0.42);
  return vec3(present * step(f, 4.6 / slot), gHash(vec2(id + 7.0, lane)), f * slot / 4.6);
}
`;
// kind: 0 street plane, 1 promenade, 2 quay wall, 3 bridge deck, 4 concrete, 5–13 bridge finishes.
const GROUND_FRAGMENT = /* glsl */ `
float gKind = vGround.z;
vec2 gp = vGround.xy;
float gFoot = max(length(dFdx(vec2(vGround.x, vGround.y))), length(dFdy(vec2(vGround.x, vGround.y))));
float gFade = smoothstep(0.6, 3.5, gFoot);
vec3 gAlbedo = vec3(0.3);
float gRough = 0.85;
vec3 gEmit = vec3(0.0);
float gN = gHash(floor(gp * 0.5)) * 0.08 + gHash(floor(gp * 3.0)) * 0.05;
// Puddles collect in shallow depressions. Use the same wetness for the
// headlight reflection and material roughness so dry patches stay matte.
vec2 runoff = gp / vec2(18., 39.);
vec2 base = floor(runoff), blend = smoothstep(vec2(0.), vec2(1.), fract(runoff));
float puddle = mix(mix(gHash(base), gHash(base+vec2(1,0)), blend.x),
                   mix(gHash(base+vec2(0,1)), gHash(base+1.), blend.x), blend.y);
float film = cityWet * mix(.32, 1., smoothstep(.24,.70,puddle));
if (gKind < 0.5) {
  // Street grid: avenues along z between lanes, cross streets every 380 m.
  float avenue = ${AVENUE_WIDTH.toFixed(1)}, crossStreet = ${CROSS_WIDTH.toFixed(1)};
  float ax = abs(gp.x) - ${AVENUE_START.toFixed(1)}, cz = gp.y - ${CROSS_START.toFixed(1)};
  float avenueOffset = mod(ax + avenue * 0.5, avenue) - avenue * 0.5;
  float crossOffset = mod(cz + crossStreet * 0.5, crossStreet) - crossStreet * 0.5;
  float sx = abs(avenueOffset), sz = abs(crossOffset);
  float road = 1.0 - smoothstep(10.0, 11.0, min(sx, sz));
  float walk = (1.0 - smoothstep(14.5, 15.5, min(sx, sz))) * (1.0 - road);
  vec2 lotId = floor(vec2(ax / avenue, cz / crossStreet));
  lotId.y = mod(lotId.y, 44.0);
  float grass = step(0.62, gHash(lotId + sign(gp.x) * 3.0)) * smoothstep(20.0, 24.0, min(sx, sz));
  vec3 plaza = mix(vec3(0.34, 0.33, 0.31), vec3(0.1, 0.17, 0.07), grass);
  gAlbedo = mix(plaza, vec3(0.42, 0.41, 0.39), walk);
  gAlbedo = mix(gAlbedo, vec3(0.075, 0.08, 0.085), road);
  gRough = mix(0.85, 0.75, road);
  // Lane markings (dashed centre line).
  float alongZ = step(sx, sz);
  float lineD = alongZ > 0.5 ? sx : sz;
  float along = alongZ > 0.5 ? gp.y : ax;
  float dash = (1.0 - smoothstep(0.15, 0.4, lineD)) * step(0.5, fract(along / 9.5)) * road;
  gAlbedo = mix(gAlbedo, vec3(0.62), dash * (1.0 - gFade));
  // Cars: two lanes each way.
  if (road > 0.5 && gFade < 0.98) {
    float laneSide = sign(alongZ > 0.5 ? avenueOffset : crossOffset);
    float laneOff = abs(lineD - 5.0) < 2.0 ? 5.0 : 2.0;
    float laneKey = (alongZ > 0.5 ? floor(ax / avenue) : mod(floor(gp.y / crossStreet), 44.0)) * 4.0 + laneSide * 2.0 + laneOff;
    vec3 car = gCar(along, laneKey, laneSide * (laneOff > 3.0 ? 9.0 : 13.0), laneOff > 3.0 ? 47.5 : 38.0);
    float inLane = 1.0 - smoothstep(0.85, 1.1, abs(lineD - laneOff));
    float body = car.x * inLane;
    vec3 paint = car.y < 0.3 ? vec3(0.75) : car.y < 0.55 ? vec3(0.05) : car.y < 0.7 ? vec3(0.4, 0.06, 0.05) : car.y < 0.85 ? vec3(0.08, 0.15, 0.32) : vec3(0.45, 0.46, 0.47);
    gAlbedo = mix(gAlbedo, paint, body * (1.0 - gFade));
    float head = laneSide > 0.0 ? step(car.z, 0.12) : step(0.88, car.z);
    float tail = laneSide > 0.0 ? step(0.88, car.z) : step(car.z, 0.12);
    gEmit += (vec3(1.0, 0.92, 0.78) * head * 3.0 + vec3(1.0, 0.05, 0.03) * tail * 2.0) * body * cityNight * (1.0 - gFade);
  }
  // Pools sit under the fixture heads. A wet road stretches the highlights
  // toward the camera, while dry asphalt only shows the diffuse light.
  float avGap = ${AVENUE_LAMP_GAP.toFixed(1)}, crossGap = ${CROSS_LAMP_GAP.toFixed(1)};
  float avAlong = (fract((gp.y - ${CROSS_START.toFixed(1)}) / avGap) - 0.5) * avGap;
  float crossAlong = (fract(ax / crossGap) - 0.5) * crossGap;
  float off = ${(CURB_OFFSET - LAMP_REACH).toFixed(1)};
  vec2 avDelta = vec2(sx - off, avAlong), crossDelta = vec2(crossAlong, sz - off);
  float edge = ${((LIT_AVENUES - 1) * AVENUE_WIDTH).toFixed(1)};
  float avMask = 1.0 - smoothstep(edge + 28.0, edge + 64.0, ax);
  float crossMask = smoothstep(5.0, 21.0, ax) * (1.0 - smoothstep(edge - 21.0, edge - 5.0, ax));
  float pool = avMask * exp(-dot(avDelta * vec2(0.12, 0.080), avDelta * vec2(0.12, 0.080)))
             + crossMask * exp(-dot(crossDelta * vec2(0.080, 0.12), crossDelta * vec2(0.080, 0.12)));
  vec2 eyeDir = normalize(vec2(0.001, 0.0) - vGroundRel);
  vec2 avView = vec2(sign(avenueOffset) * sign(gp.x) * avDelta.x, avDelta.y);
  vec2 crossView = vec2(sign(gp.x) * crossDelta.x, sign(crossOffset) * crossDelta.y);
  float avGlint = dot(avView, vec2(-eyeDir.y, eyeDir.x)) * 0.32;
  float crossGlint = dot(crossView, vec2(-eyeDir.y, eyeDir.x)) * 0.32;
  float spec = avMask * exp(-avGlint * avGlint - dot(avView, avView) * 0.003)
             + crossMask * exp(-crossGlint * crossGlint - dot(crossView, crossView) * 0.003);
  gEmit += vec3(1.0, 0.76, 0.53) * cityNight * (pool * (0.10 + walk * 0.07) * (1.0 - gFade * 0.8)
    + spec * film * (road + walk) * (0.24 - 0.17 * gFade));
  gEmit += vec3(0.39, 0.47, 0.60) * gFade * cityNight * cityLit * 0.021;
} else if (gKind < 1.5) {
  // Promenade paving with joints and a lamp row along the quay edge.
  vec2 tile = gp / vec2(2.0, 2.0);
  float joint = max(1.0 - smoothstep(0.02, 0.06, abs(fract(tile.x) - 0.5) - 0.44), 1.0 - smoothstep(0.02, 0.06, abs(fract(tile.y) - 0.5) - 0.44));
  gAlbedo = vec3(0.47, 0.45, 0.41) * (0.92 + gN) * (1.0 - joint * 0.25 * (1.0 - gFade));
  float edge = abs(abs(gp.x) - ${(QUAY_LAMP_X + LAMP_REACH).toFixed(1)});
  float lampAlong = (fract((gp.y - ${CROSS_START.toFixed(1)}) / ${QUAY_LAMP_GAP.toFixed(1)}) - 0.5) * ${QUAY_LAMP_GAP.toFixed(1)};
  gEmit += vec3(1.0, 0.78, 0.56) * exp(-lampAlong * lampAlong / 85.0 - edge * edge / 50.0) * cityNight * 0.28;
} else if (gKind < 2.5) {
  // Quay wall: stone blocks with a dark tide line.
  vec2 blk = vec2(gp.y / 3.2, vGroundY / 1.1);
  float joint = 1.0 - smoothstep(0.03, 0.08, abs(fract(blk.y) - 0.5) - 0.42);
  gAlbedo = vec3(0.36, 0.35, 0.33) * (0.9 + gN) * (1.0 - joint * 0.3);
  gAlbedo *= mix(0.45, 1.0, smoothstep(0.4, 1.6, vGroundY));
} else if (gKind < 3.5) {
  // Bridge deck: four lanes across the canal, kerbs, lamps on the parapets.
  float lane = abs(gp.y);
  float road = 1.0 - smoothstep(9.5, 10.0, lane);
  gAlbedo = mix(vec3(0.42, 0.41, 0.39), vec3(0.08, 0.085, 0.09), road);
  float dash = (1.0 - smoothstep(0.09, 0.26, abs(lane - 4.5))) * step(0.5, fract(gp.x / 8.0));
  float edge = 1.0 - smoothstep(0.12, 0.28, abs(lane - 9.0));
  float median = 1.0 - smoothstep(0.08, 0.2, abs(lane - 0.26));
  gAlbedo = mix(gAlbedo, vec3(0.85), max(dash, edge) * (1.0 - gFade));
  gAlbedo = mix(gAlbedo, vec3(0.93, 0.57, 0.08), median * (1.0 - gFade));
  float laneSide = sign(gp.y);
  float laneOff = abs(lane - 6.5) < 1.8 ? 6.5 : 2.5;
  vec3 car = gCar(gp.x, laneSide * 2.0 + laneOff + 50.0, laneSide * (laneOff > 4.0 ? 8.0 : 12.0), 24.0);
  float body = car.x * (1.0 - smoothstep(0.8, 1.05, abs(lane - laneOff)));
  vec3 paint = car.y < 0.35 ? vec3(0.75) : car.y < 0.6 ? vec3(0.05) : car.y < 0.8 ? vec3(0.4, 0.06, 0.05) : vec3(0.1, 0.16, 0.3);
  gAlbedo = mix(gAlbedo, paint, body);
  float head = laneSide > 0.0 ? step(car.z, 0.12) : step(0.88, car.z);
  float tail = laneSide > 0.0 ? step(0.88, car.z) : step(car.z, 0.12);
  gEmit += (vec3(1.0, 0.92, 0.78) * head * 3.0 + vec3(1.0, 0.05, 0.03) * tail * 2.0) * body * cityNight;
  float lampAlong = abs(fract(gp.x / 30.0 + 0.5) - 0.5) * 30.0;
  gEmit += vec3(1.0, 0.78, 0.52) * exp(-(lampAlong * lampAlong + (lane - 9.0) * (lane - 9.0)) / 14.0) * cityNight * 0.85;
  // Paired wheel tracks, expansion joints and wet asphalt under the lamps.
  float track = abs(abs(lane - laneOff) - 0.72);
  float joint = abs(fract(gp.x / 70.0) - 0.5) * 70.0;
  gAlbedo *= 0.93 + gN - (0.15 * exp(-track * track * 6.0) * road
      + 0.5 * (1.0 - smoothstep(0.09, 0.2, joint))) * (1.0 - gFade);
  gEmit += vec3(1.0, 0.78, 0.52) * exp(-lampAlong * lampAlong / 46.0)
      * smoothstep(5.0, 10.0, lane) * cityNight * film * 0.28;
  gRough = 0.7;
} else if (gKind < 4.5) {
  gAlbedo = vec3(0.46, 0.45, 0.43) * (0.9 + gN);
} else if (gKind < 7.5) {
  // Painted steel, with subtle architectural uplighting at the tower bases and crowns.
  gAlbedo = gKind < 5.5 ? vec3(0.74, 0.11, 0.05)
          : gKind < 6.5 ? vec3(0.76, 0.81, 0.86) : vec3(0.08, 0.12, 0.18);
  float wash = exp(-abs(vGroundY - 65.0) / 28.0) + smoothstep(165.0, 225.0, vGroundY);
  gEmit = gAlbedo * cityNight * (0.06 + 0.22 * wash);
  gRough = 0.42;
} else {
  // Subtle warm street lamps and understated architectural accent lighting at dusk/night.
  vec3 bulb = gKind < 8.5 ? vec3(1.0, 0.72, 0.40)
            : gKind < 9.5 ? vec3(0.62, 0.82, 0.96)
            : gKind < 10.5 ? vec3(0.45, 0.84, 0.76)
            : gKind < 11.5 ? vec3(0.95, 0.78, 0.46)
            : vec3(0.70, 0.62, 0.88);
  gAlbedo = mix(bulb, vec3(0.92), 0.35);
  gEmit = bulb * cityNight * (gKind < 8.5 ? 1.12 : 0.72);
  if (gKind > 12.5) {
    gAlbedo = vec3(0.85, 0.08, 0.05);
    gEmit = gAlbedo * (0.35 + 1.8 * smoothstep(0.82, 0.98, cos(cityTime * 3.6)));
  }
  gRough = 0.32;
}
gAlbedo *= 1.0 - film * 0.46;
gRough = mix(gRough, 0.12, film * (gKind < 0.5 || gKind > 2.5 ? 1.0 : 0.6));
diffuseColor.rgb *= gAlbedo;
`;

function createGroundMaterial(uniforms: DistrictUniforms) {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  material.name = "CityGround";
  patchDistrict(material, uniforms);
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    for (const key of ["cityTime", "cityWet", "cityNight", "cityLit"] as const)
      shader.uniforms[key] = uniforms[key];
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${GROUND_VERTEX_PARS}`)
      .replace("#include <fog_vertex>", `${GROUND_VERTEX}\n#include <fog_vertex>`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${GROUND_FRAGMENT_PARS}`)
      .replace("#include <map_fragment>", GROUND_FRAGMENT)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = gRough;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = gEmit;");
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|ground5`;
  return material;
}

function withKind(geometry: THREE.BufferGeometry, kind: number) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute("uv");
  g.setAttribute(
    "aGround",
    new THREE.Float32BufferAttribute(
      new Float32Array(g.getAttribute("position").count).fill(kind),
      1,
    ),
  );
  return g;
}

/** Static ground plane, promenades and quay walls (not wrapped: patterns scroll with travel). */
/** Paired luminaires on the kerbs, leaving the junctions clear. The ground
 * shader uses the same spacing and overhang to light the road below them. */
function streetLights() {
  const lamps: Item[] = [];
  for (let block = 0; block < BLOCKS; block++) {
    for (const bank of [-1, 1]) {
      for (let z = CROSS_START - BLOCK_DEPTH + QUAY_LAMP_GAP / 2; z < CROSS_START; z += QUAY_LAMP_GAP)
        lamps.push({ x: bank * QUAY_LAMP_X, y: QUAY, z, ry: bank * Math.PI / 2, sx: 1, sy: 0.82, sz: 1, block });

      for (const side of [-1, 1]) {
        const addLamp = (x: number, z: number, ry: number) =>
          lamps.push({ x, y: STREET, z, ry, sx: 1, sy: 1, sz: 1, block });
        for (let avenue = 0; avenue < LIT_AVENUES; avenue++) {
          const x = AVENUE_START + avenue * AVENUE_WIDTH;
          for (let z = CROSS_START - BLOCK_DEPTH + AVENUE_LAMP_GAP / 2; z < CROSS_START; z += AVENUE_LAMP_GAP)
            addLamp(bank * x + side * CURB_OFFSET, z, -side * Math.PI / 2);

          if (avenue === LIT_AVENUES - 1) continue;
          for (let xLamp = x + CROSS_LAMP_GAP / 2; xLamp < x + AVENUE_WIDTH; xLamp += CROSS_LAMP_GAP) {
            for (let z = CROSS_START - BLOCK_DEPTH; z < CROSS_START; z += CROSS_WIDTH)
              addLamp(bank * xLamp, z + side * CURB_OFFSET, side > 0 ? Math.PI : 0);
          }
        }
      }
    }
  }
  return lamps;
}

function streetLightHousing() {
  const armAngle = Math.atan2(LAMP_REACH, 1.2);
  const parts = [
    new THREE.CylinderGeometry(0.17, 0.29, 10, 5, 1, true).translate(0, 5, 0),
    new THREE.CylinderGeometry(0.29, 0.39, 0.68, 4, 1, true).translate(0, 0.34, 0),
    new THREE.CylinderGeometry(0.10, 0.15, Math.hypot(LAMP_REACH, 1.2), 5, 1, true)
      .rotateX(armAngle).translate(0, 10.1, LAMP_REACH / 2),
    new THREE.BoxGeometry(0.60, 0.28, 1.4).translate(0, 10.66, LAMP_REACH),
  ];
  const mesh = mergeGeometries(parts)!;
  parts.forEach(part => part.dispose());
  return mesh;
}

function groundGeometry() {
  const length = DISTRICT + 6000,
    zc = -DISTRICT / 2 + DISTRICT_BEHIND;
  const parts: THREE.BufferGeometry[] = [];
  // Two halves outside the canal (the water plane covers the middle).
  for (const side of [-1, 1]) {
    parts.push(
      withKind(
        new THREE.PlaneGeometry(18000 - CANAL - 80, length)
          .rotateX(-Math.PI / 2)
          .translate(side * (CANAL + 80 + (18000 - CANAL - 80) / 2), STREET, zc),
        0,
      ),
    );
    parts.push(
      withKind(
        new THREE.PlaneGeometry(80, length)
          .rotateX(-Math.PI / 2)
          .translate(side * (CANAL + 40), QUAY, zc),
        1,
      ),
    );
    // Quay wall facing the canal, and a short step down to the street behind.
    const wall = new THREE.PlaneGeometry(length, QUAY + 2)
      .rotateY(side > 0 ? -Math.PI / 2 : Math.PI / 2)
      .translate(side * CANAL, (QUAY - 2) / 2, zc);
    parts.push(withKind(wall, 2));
  }
  return mergeGeometries(parts)!;
}

// ---------------------------------------------------------------------------
// Beacons and the distant skyline ring
// ---------------------------------------------------------------------------

function beaconMaterial(uniforms: DistrictUniforms, atmosphere: AtmosphereUniforms) {
  return new THREE.ShaderMaterial({
    name: "CityBeacons",
    uniforms: {
      ...(atmosphere as unknown as Record<string, THREE.IUniform>),
      cityTravel: uniforms.cityTravel,
      cityTime: uniforms.cityTime,
      cityNight: uniforms.cityNight,
      cityPixel: { value: 0.001 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */ `
      uniform float cityTravel, cityPixel;
      attribute float cityBlock;
      attribute vec4 aInfo;
      varying vec2 vUv;
      varying vec3 vRel;
      varying float vPhase;
      float cityBlockZ() {
        return -mod(cityBlock * ${BLOCK_DEPTH.toFixed(1)} - cityTravel + ${DISTRICT_BEHIND.toFixed(1)}, ${DISTRICT.toFixed(1)}) + ${DISTRICT_BEHIND.toFixed(1)};
      }
      void main() {
        vec3 centre = instanceMatrix[3].xyz;
        centre.z += cityBlockZ();
        vec4 view = viewMatrix * vec4(centre, 1.0);
        float size = max(1.8, -view.z * cityPixel * 1.8);
        view.xy += position.xy * size;
        vUv = position.xy;
        vRel = centre - cameraPosition;
        vPhase = aInfo.x;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform float cityTime, cityNight;
      varying vec2 vUv;
      varying vec3 vRel;
      varying float vPhase;
      ${ATMOSPHERE_GLSL}
      void main() {
        float d2 = dot(vUv, vUv);
        if (d2 > 1.0) discard;
        // Medium-intensity obstruction light: ~30 soft flashes a minute.
        float f = fract(cityTime * 0.5 + vPhase);
        float flash = smoothstep(0.0, 0.06, f) * (1.0 - smoothstep(0.22, 0.42, f));
        float core = exp(-d2 * 9.0), halo = exp(-d2 * 3.0) * 0.3;
        float dist = length(vRel);
        float haze = 1.0 - exp(-atmoOptical(atmoEyeHeight, vRel.y, dist));
        haze = max(haze, smoothstep(atmoFog.z, atmoFog.z * 1.4, dist));
        vec3 color = vec3(1.0, 0.14, 0.07) * (core + halo * cityNight) * flash * mix(1.0, 2.4, cityNight) * (1.0 - haze);
        gl_FragColor = vec4(color, 0.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function skylineRing(uniforms: DistrictUniforms, atmosphere: AtmosphereUniforms) {
  const material = new THREE.ShaderMaterial({
    name: "CitySkylineRing",
    uniforms: {
      ...(atmosphere as unknown as Record<string, THREE.IUniform>),
      cityLit: uniforms.cityLit,
      cityNight: uniforms.cityNight,
      ringColor: { value: new THREE.Color(0.1, 0.12, 0.14) },
    },
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vRel;
      varying vec2 vRing;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vRel = world.xyz - cameraPosition;
        vRing = vec2(atan(position.z, position.x), position.y);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform float cityLit, cityNight;
      uniform vec3 ringColor;
      varying vec3 vRel;
      varying vec2 vRing;
      ${ATMOSPHERE_GLSL}
      void main() {
        float a = vRing.x / 6.2831853 + 0.5;
        float col = floor(a * 1400.0);
        float cluster = atmoNoise(vec2(a * 40.0, 3.0)) * 0.7 + atmoNoise(vec2(a * 9.0, 7.0)) * 0.6;
        float h = (0.04 + pow(atmoHash(vec2(col, 1.0)), 2.2) * 0.5 * cluster + cluster * 0.08);
        // Keep the canal vista open ahead and behind.
        h *= smoothstep(0.03, 0.12, abs(cos(vRing.x)));
        if (vRing.y > h) discard;
        vec3 color = ringColor;
        float floorId = floor(vRing.y * 1200.0 / 4.0);
        float lit = step(atmoHash(vec2(col * 1.7, floorId)), cityLit * 0.55) * cityNight;
        color += vec3(1.0, 0.75, 0.45) * lit * 0.5;
        gl_FragColor = vec4(atmoApplyFog(color, vRel), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(11000, 1200, 11000);
  mesh.frustumCulled = false;
  mesh.renderOrder = 900;
  return { mesh, material };
}

// ---------------------------------------------------------------------------
// The district
// ---------------------------------------------------------------------------

/**
 * Builds the district in steps (a generator): every `yield` is a point where
 * the build may pause for the next idle slot, so it never blocks for long.
 */
export function* createDistrict(uniforms: DistrictUniforms, atmosphere: AtmosphereUniforms) {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const atlas = yield* bakeFacadeAtlas();
  textures.push(atlas.albedo, atlas.data, atlas.normal);
  uniforms.cityAtlasA.value = atlas.albedo;
  uniforms.cityAtlasM.value = atlas.data;
  uniforms.cityAtlasN.value = atlas.normal;

  const facade = createFacadeMaterial(uniforms);
  const depth = districtDepthMaterial(uniforms);
  const kitMaterial = patchDistrict(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.35 }),
    uniforms,
  );
  const greenMaterial = patchDistrict(
    new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, flatShading: true }),
    uniforms,
  );
  const concrete = patchDistrict(
    new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.88 }),
    uniforms,
  );
  const neon = patchDistrict(
    new THREE.MeshStandardMaterial({
      color: 0x30dce9,
      emissive: 0x30dce9,
      emissiveIntensity: 2,
      roughness: 0.3,
    }),
    uniforms,
  );
  const ground = createGroundMaterial(uniforms);
  const lampHousing = patchDistrict(
    new THREE.MeshStandardMaterial({ color: 0x424c53, roughness: 0.56, metalness: 0.32 }),
    uniforms,
  );
  const lampLens = patchDistrict(
    new THREE.MeshStandardMaterial({ color: 0xd3c7b5, emissive: 0xffd7ac, emissiveIntensity: 0, roughness: 0.32 }),
    uniforms,
  );
  const beacons = beaconMaterial(uniforms, atmosphere);
  const ring = skylineRing(uniforms, atmosphere);
  group.add(ring.mesh);

  yield;
  const plan = layout();
  yield;
  const shadowCasters: THREE.Mesh[] = [];
  const geometries = prefabs();
  yield;
  plan.towers.forEach((items, k) => {
    if (!items.length) return;
    const mesh = instanced(geometries[k], facade, items, `towers-${k}`);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    shadowCasters.push(mesh);
    group.add(mesh);
  });
  kits().forEach((geometry, k) => {
    if (!plan.kitItems[k].length) return;
    const mesh = instanced(geometry, kitMaterial, plan.kitItems[k], `rooftop-${k}`);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.set(DETAIL_LAYER);
    mesh.customDepthMaterial = depth;
    group.add(mesh);
  });
  yield;
  const tree = instanced(new THREE.IcosahedronGeometry(1, 0), greenMaterial, plan.trees, "trees");
  plan.trees.forEach((t, i) =>
    tree.setColorAt(i, new THREE.Color(t.color[0], t.color[1], t.color[2])),
  );
  const lawn = instanced(new THREE.BoxGeometry(1, 1, 1), greenMaterial, plan.lawns, "lawns");
  plan.lawns.forEach((t, i) =>
    lawn.setColorAt(i, new THREE.Color(t.color[0] * 0.9, t.color[1] * 1.1, t.color[2])),
  );
  tree.receiveShadow = lawn.receiveShadow = true;
  tree.layers.set(DETAIL_LAYER);
  lawn.layers.set(DETAIL_LAYER);
  group.add(tree, lawn);
  const beaconMesh = instanced(new THREE.PlaneGeometry(2, 2), beacons, plan.beacons, "beacons");
  const phases = new Float32Array(plan.beacons.length * 4);
  plan.beacons.forEach((b, i) => phases.set(b.info!, i * 4));
  beaconMesh.geometry.setAttribute("aInfo", new THREE.InstancedBufferAttribute(phases, 4));
  beaconMesh.renderOrder = 950;
  group.add(beaconMesh);
  const rings = instanced(
    new THREE.TorusGeometry(66, 1.8, 5, 32).rotateX(Math.PI / 2),
    neon,
    plan.rings,
    "observation-rings",
  );
  group.add(rings);
  const piers = instanced(new THREE.BoxGeometry(1, 1, 1), concrete, plan.piers, "rail-piers");
  piers.castShadow = true;
  piers.layers.set(DETAIL_LAYER);
  piers.customDepthMaterial = depth;
  group.add(piers);
  const crossings = bridgeLayout(BLOCKS).map(site => ({
    ...site, x: 0, y: 0, sx: 1, sy: 1, sz: 1,
  }));
  function addBridge(geometry: THREE.BufferGeometry, items: Item[], name: string) {
    const mesh = instanced(geometry, ground, items, name);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    shadowCasters.push(mesh);
    group.add(mesh);
  }
  addBridge(bridgeDeck(), crossings, "bridge-decks");
  yield;
  for (const site of crossings) {
    addBridge(bridgeGeometry(site.style), [site], `bridge-${site.style}`);
    yield;
  }
  const groundMesh = new THREE.Mesh(groundGeometry(), ground);
  groundMesh.receiveShadow = true;
  groundMesh.frustumCulled = false;
  group.add(groundMesh);
  const lamps = streetLights();
  const lampPostMesh = instanced(streetLightHousing(), lampHousing, lamps, "street-lamp-posts");
  const lampLensMesh = instanced(
    new THREE.BoxGeometry(0.47, 0.09, 1.21).translate(0, 10.49, LAMP_REACH),
    lampLens, lamps, "street-lamp-lenses",
  );
  lampPostMesh.layers.set(DETAIL_LAYER);
  lampLensMesh.layers.set(DETAIL_LAYER);
  group.add(lampPostMesh, lampLensMesh);

  yield;
  // IFA billboards: two shared textures, one instanced quad set each.
  const signMaterials = [0, 1].map((variant) => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#06202c";
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = variant ? "#fa6b9e" : "#58eff1";
    ctx.fillRect(14, 16, 6, 480);
    ctx.font = "bold 78px sans-serif";
    ctx.textAlign = "center";
    ["I", "F", "A"].forEach((letter, i) => ctx.fillText(letter, 140, 137 + i * 116));
    ctx.font = "18px sans-serif";
    ctx.fillText("JAKARTA", 140, 474);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    textures.push(texture);
    return patchDistrict(new THREE.MeshBasicMaterial({ map: texture, color: 0xffffff }), uniforms);
  });
  plan.signs.forEach((items, k) => {
    if (items.length)
      group.add(instanced(new THREE.PlaneGeometry(1, 1), signMaterials[k], items, `signs-${k}`));
  });

  // Elevated rail: static deck and light strips (the piers carry the motion cue).
  const railMaterial = new THREE.MeshStandardMaterial({
    color: 0x5d6466,
    metalness: 0.4,
    roughness: 0.5,
  });
  const railLight = new THREE.MeshStandardMaterial({
    color: 0x7797a6,
    emissive: 0x6aa9b4,
    emissiveIntensity: 1.4,
  });
  const railZ = -DISTRICT / 2 + DISTRICT_BEHIND,
    railLength = DISTRICT + 4000;
  const deck = new THREE.Mesh(
    mergeGeometries(
      [-1, 1].map((side) =>
        new THREE.BoxGeometry(30, 5, railLength).translate(side * RAIL_X, RAIL_Y, railZ),
      ),
    )!,
    railMaterial,
  );
  const strips = new THREE.Mesh(
    mergeGeometries(
      [-1, 1].flatMap((side) =>
        [-13, 13].map((o) =>
          new THREE.BoxGeometry(1.6, 1.6, railLength).translate(
            side * RAIL_X + o,
            RAIL_Y + 3.2,
            railZ,
          ),
        ),
      ),
    )!,
    railLight,
  );
  deck.receiveShadow = true;
  deck.frustumCulled = strips.frustumCulled = false;
  group.add(deck, strips);

  // Trains (7 x 4 cars) and flying vehicles: a few instanced meshes moved on the CPU.
  const trainBody = new THREE.MeshStandardMaterial({
    color: 0xc9d0d3,
    metalness: 0.55,
    roughness: 0.3,
  });
  const trainGlass = new THREE.MeshStandardMaterial({
    color: 0x0b1d26,
    emissive: 0x2a5a66,
    emissiveIntensity: 0.4,
    metalness: 0.8,
    roughness: 0.1,
  });
  const TRAINS = 7,
    CARS = 4;
  const carBody = new THREE.InstancedMesh(
    new THREE.BoxGeometry(14, 12, 44),
    trainBody,
    TRAINS * CARS,
  );
  const carGlass = new THREE.InstancedMesh(
    new THREE.BoxGeometry(14.3, 3.4, 40),
    trainGlass,
    TRAINS * CARS,
  );
  const hull = new THREE.MeshStandardMaterial({ color: 0x9aa6ad, metalness: 0.65, roughness: 0.3 });
  const VEHICLES = 12;
  const vehicleBody = new THREE.InstancedMesh(new THREE.BoxGeometry(5, 2, 12), hull, VEHICLES);
  const vehicleNeon = new THREE.MeshStandardMaterial({
    color: 0x30dce9,
    emissive: 0x30dce9,
    emissiveIntensity: 2,
    roughness: 0.3,
  });
  const vehicleLight = new THREE.InstancedMesh(
    new THREE.BoxGeometry(4, 0.8, 0.6),
    vehicleNeon,
    VEHICLES,
  );
  for (const mesh of [carBody, carGlass, vehicleBody, vehicleLight]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
  }
  carBody.castShadow = true;
  vehicleBody.layers.set(TRAFFIC_LAYER);
  vehicleLight.layers.set(TRAFFIC_LAYER);

  const materials: THREE.Material[] = [
    facade,
    kitMaterial,
    greenMaterial,
    concrete,
    neon,
    ground,
    lampHousing,
    lampLens,
    ...signMaterials,
    railMaterial,
    railLight,
    trainBody,
    trainGlass,
    hull,
    vehicleNeon,
  ];
  const signColor = signMaterials.map((m) => m.color);
  const rotY = new THREE.Quaternion();
  const flip = new THREE.Quaternion().setFromAxisAngle(up, Math.PI);
  const identity = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);

  /** Per frame: trains and flying traffic only (everything else is uniforms). */
  const update = (elapsed: number, travel: number, pixel: number) => {
    beacons.uniforms.cityPixel.value = pixel;
    for (let i = 0; i < TRAINS; i++) {
      const side = i % 2 ? 1 : -1;
      const railSpeed = 26 + (i % 3) * 7;
      const head = -mod(i * 2190 - travel + elapsed * railSpeed * 4, DISTRICT) + DISTRICT_BEHIND;
      for (let car = 0; car < CARS; car++) {
        const k = i * CARS + car;
        const z = head + car * 46 * (side < 0 ? -1 : 1);
        rotY.copy(side < 0 ? flip : identity);
        matrix.compose(positionV.set(side * RAIL_X, RAIL_Y + 9, z), rotY, one);
        carBody.setMatrixAt(k, matrix);
        matrix.compose(positionV.set(side * RAIL_X, RAIL_Y + 11, z), rotY, one);
        carGlass.setMatrixAt(k, matrix);
      }
    }
    for (let i = 0; i < VEHICLES; i++) {
      const opposing = i % 2 === 0;
      const x = (opposing ? -1 : 1) * (95 + random(i + 8) * 140);
      const y = 277 + random(i + 40) * 92 + Math.sin(elapsed * 0.5 + i) * 3;
      const z = -mod(i * 1410 - travel + elapsed * (opposing ? 120 : -60), DISTRICT) + DISTRICT_BEHIND;
      rotY.copy(opposing ? identity : flip);
      matrix.compose(positionV.set(x, y, z), rotY, one);
      vehicleBody.setMatrixAt(i, matrix);
      matrix.compose(positionV.set(x, y, z + (opposing ? 6.2 : -6.2)), rotY, one);
      vehicleLight.setMatrixAt(i, matrix);
    }
    carBody.instanceMatrix.needsUpdate = carGlass.instanceMatrix.needsUpdate = true;
    vehicleBody.instanceMatrix.needsUpdate = vehicleLight.instanceMatrix.needsUpdate = true;
  };

  /** Phase-driven material values (called when the atmosphere's lights change). */
  const applyLights = (night: number, skyColor: [number, number, number], hemi: number) => {
    neon.emissiveIntensity = vehicleNeon.emissiveIntensity = 0.5 + night * 1.6;
    railLight.emissiveIntensity = 0.26 + night * 0.9;
    lampLens.emissiveIntensity = uniforms.cityNight.value * 3.1;
    trainGlass.emissiveIntensity = 0.15 + night * 0.9;
    for (const color of signColor) color.setScalar(0.55 + night * 1.6);
    ring.material.uniforms.ringColor.value
      .setRGB(skyColor[0], skyColor[1], skyColor[2])
      .multiplyScalar(0.1 * Math.min(1.5, hemi));
  };

  const dispose = () => {
    group.traverse((node) => {
      if (node instanceof THREE.Mesh) node.geometry.dispose();
      if (node instanceof THREE.InstancedMesh) node.dispose();
    });
    textures.forEach((t) => t.dispose());
    [...materials, depth, beacons, ring.material].forEach((m) => m.dispose());
  };

  const counts = {
    towers: plan.towers.reduce((a, l) => a + l.length, 0),
    kits: plan.kitItems.reduce((a, l) => a + l.length, 0),
    beacons: plan.beacons.length,
    trees: plan.trees.length,
    streetLamps: lamps.length,
  };
  return { group, materials, shadowCasters, update, applyLights, dispose, ring: ring.mesh, counts };
}
