import { BufferGeometry, Float32BufferAttribute } from "three";
import { KEY_FIELD, KEY_UNIT, KEYBOARD_KEYS, type KeyDef } from "./keyboard-layout";

/**
 * Procedural geometry of the desk keyboard and mouse. Shapes are lofts of
 * rounded-rectangle rings (bottom to top, then concentric rings across the
 * top face), so every bevel and fillet gets smooth shared normals.
 */
type V3 = [number, number, number];
const CORNER_SEGMENTS = 5;

/** Points of a rounded rectangle centred on (cx, cz), always in the same order. */
function roundedRing(cx: number, cz: number, hw: number, hd: number, radius: number) {
  const r = Math.max(0.0002, Math.min(radius, hw - 1e-5, hd - 1e-5));
  const points: [number, number][] = [];
  const corners: [number, number, number][] = [
    [hw - r, hd - r, 0],
    [-(hw - r), hd - r, Math.PI / 2],
    [-(hw - r), -(hd - r), Math.PI],
    [hw - r, -(hd - r), (3 * Math.PI) / 2],
  ];
  for (const [ox, oz, start] of corners)
    for (let i = 0; i <= CORNER_SEGMENTS; i++) {
      const a = start + (i / CORNER_SEGMENTS) * (Math.PI / 2);
      points.push([cx + ox + Math.cos(a) * r, cz + oz + Math.sin(a) * r]);
    }
  return points;
}

class LoftBuilder {
  positions: number[] = [];
  normals: number[] = [];
  uvs: number[] = [];
  extra: Record<string, { size: number; data: number[] }> = {};
  index: number[] = [];
  private count = 0;

  constructor(attributes: Record<string, number> = {}) {
    for (const [name, size] of Object.entries(attributes)) this.extra[name] = { size, data: [] };
  }

  /** Adds connected rings (each the same length) and an optional centre point fan. */
  loft(
    rings: V3[][],
    center: V3 | null,
    vertex: (p: V3, ring: number) => { uv?: [number, number]; extra?: Record<string, number[]> },
  ) {
    const start = this.count;
    const n = rings[0].length;
    const all = center ? [...rings, [center]] : rings;
    all.forEach((ring, r) => {
      for (const p of ring) {
        this.positions.push(...p);
        const info = vertex(p, r);
        this.uvs.push(...(info.uv ?? [0, 0]));
        for (const [name, attr] of Object.entries(this.extra))
          attr.data.push(...(info.extra?.[name] ?? new Array(attr.size).fill(0)));
        this.count++;
      }
    });
    for (let r = 0; r < rings.length - 1; r++)
      for (let i = 0; i < n; i++) {
        const a = start + r * n + i;
        const b = start + r * n + ((i + 1) % n);
        const c = a + n;
        const d = b + n;
        this.index.push(a, c, b, b, c, d);
      }
    if (center) {
      const c = start + rings.length * n;
      const base = start + (rings.length - 1) * n;
      for (let i = 0; i < n; i++) this.index.push(base + i, c, base + ((i + 1) % n));
    }
  }

  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(this.uvs, 2));
    for (const [name, attr] of Object.entries(this.extra))
      geometry.setAttribute(name, new Float32BufferAttribute(attr.data, attr.size));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    return geometry;
  }
}

// --- Keycaps ---------------------------------------------------------------

/** Cherry-like sculpt: cap height (m) and top tilt (deg, + = front edge lower) per row. */
const ROW_HEIGHT = [0.0094, 0.0092, 0.0079, 0.0074, 0.0077, 0.0077];
const ROW_TILT = [9, 7.5, 3, 0, -5, -5];
export const CAP_GAP = 0.00105;
/** Height of a cap's bottom edge above the switch plate. */
export const CAP_LIFT = 0.0056;
const INSET_SIDE = 0.0028;
const INSET_FRONT = 0.0033;
const INSET_BACK = 0.0017;
/** Side rings: height fraction, inset fraction, extra fillet inset (m). */
const SIDE_RINGS: [number, number, number][] = [
  [0, 0, 0],
  [0.5, 0.5, 0],
  [0.88, 0.88, 0],
  [0.955, 0.955, 0.00012],
  [0.988, 0.985, 0.00042],
  [1, 1, 0.00085],
];
const TOP_RINGS = [0.93, 0.68, 0.36];

/** Centre of a key in the deck frame (x right, z toward the typist). */
export function keyCenter(key: KeyDef): [number, number] {
  return [
    (key.x + key.w / 2 - KEY_FIELD.width / 2) * KEY_UNIT,
    (key.y + 0.5 - KEY_FIELD.depth / 2) * KEY_UNIT,
  ];
}

export type LegendCell = { u: number; v: number; du: number; dv: number };

/** All caps merged into one geometry; `aKey` indexes the per-key data texture. */
export function buildKeycaps(cells: (LegendCell | null)[]) {
  const builder = new LoftBuilder({ aKey: 1, aSkirt: 1, aCell: 4 });
  KEYBOARD_KEYS.forEach((key, index) => {
    const [cx, cz] = keyCenter(key);
    const hw = (key.w * KEY_UNIT - CAP_GAP) / 2;
    const hd = (KEY_UNIT - CAP_GAP) / 2;
    const height = ROW_HEIGHT[key.row];
    const tilt = Math.tan((ROW_TILT[key.row] * Math.PI) / 180);
    const topHw = hw - INSET_SIDE;
    const topHd = hd - (INSET_FRONT + INSET_BACK) / 2;
    const topCz = cz + (INSET_BACK - INSET_FRONT) / 2;
    const dishDepth = key.w >= 2 ? 0.00025 : 0.0005;
    const topY = (z: number) => height - tilt * (z - topCz);
    const dish = (x: number) => {
      const n = Math.min(1, Math.abs(x - cx) / topHw);
      return dishDepth * (1 - n * n);
    };
    const rings: V3[][] = [];
    for (const [t, f, extra] of SIDE_RINGS) {
      const ringHw = hw + (topHw - hw) * f - extra;
      const ringHd = hd + (topHd - hd) * f - extra;
      const ringCz = cz + (topCz - cz) * f;
      const radius = 0.0009 + 0.0008 * f;
      rings.push(
        roundedRing(cx, ringCz, ringHw, ringHd, radius).map(([x, z]) => [
          x,
          CAP_LIFT + t * topY(z) - (t > 0.9 ? ((t - 0.9) / 0.1) * dish(x) : 0),
          z,
        ]),
      );
    }
    for (const s of TOP_RINGS)
      rings.push(
        roundedRing(cx, topCz, (topHw - 0.00085) * s, (topHd - 0.00085) * s, 0.0017 * s).map(
          ([x, z]) => [x, CAP_LIFT + topY(z) - dish(x), z],
        ),
      );
    const center: V3 = [cx, CAP_LIFT + topY(topCz) - dish(cx), topCz];
    const cell = cells[index];
    const sideCount = SIDE_RINGS.length;
    builder.loft(rings, center, (p, ring) => ({
      uv: [(p[0] - cx) / (2 * topHw) + 0.5, (p[2] - topCz) / (2 * topHd) + 0.5],
      extra: {
        aKey: [index],
        aSkirt: [ring < sideCount ? 1 - SIDE_RINGS[ring][0] : 0],
        aCell: cell ? [cell.u, cell.v, cell.du, cell.dv] : [0, 0, 0, 0],
      },
    }));
  });
  return builder.build();
}

/** Top-face size of a key in metres (for the legend atlas aspect). */
export function keyTopSize(key: KeyDef): [number, number] {
  return [
    key.w * KEY_UNIT - CAP_GAP - 2 * INSET_SIDE - 0.0017,
    KEY_UNIT - CAP_GAP - INSET_FRONT - INSET_BACK - 0.0017,
  ];
}

// --- Case ------------------------------------------------------------------

export const CASE = {
  width: KEY_FIELD.width * KEY_UNIT + 0.023,
  depth: KEY_FIELD.depth * KEY_UNIT + 0.023,
  frontHeight: 0.0158,
  backHeight: 0.0232,
  bezel: 0.0098,
  /** The plate sits this far below the rim. */
  recess: 0.0034,
} as const;

/** Rim height of the wedge case at depth z (keyboard frame). */
export function caseRim(z: number) {
  const mid = (CASE.frontHeight + CASE.backHeight) / 2;
  return mid - (z * (CASE.backHeight - CASE.frontHeight)) / CASE.depth;
}
export const CASE_TILT = Math.atan((CASE.backHeight - CASE.frontHeight) / CASE.depth);

/** Outer wall, chamfered rim and the inner wall down to the plate, as one loft. */
export function buildCase() {
  const builder = new LoftBuilder({ aEdge: 1 });
  const hw = CASE.width / 2;
  const hd = CASE.depth / 2;
  const ring = (inset: number, radius: number, y: (z: number) => number, edge = 0) => ({
    points: roundedRing(0, 0, hw - inset, hd - inset, radius).map(([x, z]) => [x, y(z), z] as V3),
    edge,
  });
  const b = CASE.bezel;
  const rings = [
    ring(0.0009, 0.0068, () => 0),
    ring(0, 0.0075, () => 0.0011),
    ring(0, 0.0075, (z) => caseRim(z) - 0.0019),
    ring(0.0001, 0.0074, (z) => caseRim(z) - 0.0016, 1),
    ring(0.0015, 0.006, (z) => caseRim(z) - 0.0002, 1),
    ring(0.0019, 0.0056, (z) => caseRim(z), 0.3),
    ring(b - 0.0007, 0.0028, (z) => caseRim(z)),
    ring(b, 0.0022, (z) => caseRim(z) - 0.0007),
    ring(b, 0.0022, (z) => caseRim(z) - CASE.recess - 0.0006),
  ];
  builder.loft(
    rings.map((r) => r.points),
    null,
    (_, index) => ({ extra: { aEdge: [rings[index].edge] } }),
  );
  return builder.build();
}

// --- Mouse -----------------------------------------------------------------

export const MOUSE = { halfWidth: 0.0305, halfLength: 0.059, height: 0.036 } as const;

/**
 * A symmetric mouse as a height field over a superellipse footprint: flanks
 * that roll over into a top sloping down to the buttons, palm hump at the rear.
 */
export function buildMouse() {
  const builder = new LoftBuilder({ aSkirt: 1 });
  const around = 56;
  const radii = [1, 0.9995, 0.997, 0.99, 0.978, 0.96, 0.93, 0.89, 0.83, 0.74, 0.62, 0.46, 0.26];
  const profile = (nz: number) =>
    MOUSE.height * (0.5 + 0.5 * Math.exp(-(((nz - 0.28) / 0.75) ** 2)));
  const e = 2.6;
  const rings: V3[][] = radii.map((r) => {
    const points: V3[] = [];
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      const sx = Math.sign(nx) * Math.abs(nx) ** (2 / e);
      const sz = Math.sign(nz) * Math.abs(nz) ** (2 / e);
      const x = sx * MOUSE.halfWidth * (1 - 0.1 * Math.max(0, -sz * r)) * r;
      const z = sz * MOUSE.halfLength * r;
      const dome = (1 - r ** 3.2) ** (1 / 3.2);
      points.push([x, 0.0012 + profile(z / MOUSE.halfLength) * dome, z]);
    }
    return points;
  });
  builder.loft(rings, [0, 0.0012 + profile(0), 0], (_, ring) => ({
    extra: { aSkirt: [ring < 3 ? 1 - ring / 3 : 0] },
  }));
  return builder.build();
}
