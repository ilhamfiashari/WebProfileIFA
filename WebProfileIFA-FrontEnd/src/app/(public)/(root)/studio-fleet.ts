import { sceneSeed, type PlateName } from "./studio-scene-layers";

/**
 * River traffic for the panorama window. Everything is derived from the shared
 * clock, so the ship layer and the water shader place the same vessel at the
 * same pixel without sharing state.
 *
 * The river is treated as a ground plane seen from a high window: a world unit
 * is one plate pixel at y = 470, the horizon sits at y = 300, and depth is
 * foreshortened. Hulls baked into the plate measure correctly in this model
 * (the photographed barge near y = 400 is 56 px long, i.e. about 130 units).
 */
export const WATER_VIEW = { x: 640, y: 325, width: 700, height: 215 };
const HORIZON = 300;
const FORESHORTEN = .32;
const RISE = .947;
export const depthScale = (y: number) => Math.max(.1, (y - HORIZON) / 170);

type Lane = { x: Float32Array; y: Float32Array; tx: Float32Array; ty: Float32Array; reach: Float32Array; total: number };
const SAMPLES = 120;

/** Catmull-Rom through the measured points, shifted sideways on the water plane by `shift` units. */
function lane(points: [number, number][], shift = 0): Lane {
  const x = new Float32Array(SAMPLES), y = new Float32Array(SAMPLES), tx = new Float32Array(SAMPLES), ty = new Float32Array(SAMPLES), reach = new Float32Array(SAMPLES);
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < SAMPLES; i++) {
    const u = i / (SAMPLES - 1) * (points.length - 1), k = Math.min(points.length - 2, Math.floor(u)), t = u - k;
    const [p0, p1, p2, p3] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    const blend = (a: number, b: number, c: number, d: number) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const slope = (a: number, b: number, c: number, d: number) => .5 * ((c - a) + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (3 * b - a - 3 * c + d) * t * t);
    const px = blend(p0[0], p1[0], p2[0], p3[0]), py = blend(p0[1], p1[1], p2[1], p3[1]);
    // Tangent on the water plane, then the sideways shift back in plate pixels.
    const wx = slope(p0[0], p1[0], p2[0], p3[0]), wz = slope(p0[1], p1[1], p2[1], p3[1]) / FORESHORTEN, length = Math.hypot(wx, wz) || 1;
    const scale = depthScale(py);
    x[i] = px - wz / length * shift * scale; y[i] = py + wx / length * shift * scale * FORESHORTEN;
    tx[i] = wx / length; ty[i] = wz / length;
  }
  for (let i = 1; i < SAMPLES; i++) reach[i] = reach[i - 1] + Math.hypot(x[i] - x[i - 1], (y[i] - y[i - 1]) / FORESHORTEN) / depthScale((y[i] + y[i - 1]) / 2);
  return { x, y, tx, ty, reach, total: reach[SAMPLES - 1] };
}

// Downstream ships come toward the window and leave behind the laptop lid;
// upstream ships appear from behind it and fade under the rail bridge.
// Both lanes run under the raised rail span (x 648-722 between its piers) and on up the river beyond it.
const DOWNSTREAM: [number, number][] = [[688, 321], [686, 333], [682, 346], [700, 358], [740, 367], [800, 381], [868, 408], [930, 441], [985, 473], [1045, 508]];
const UPSTREAM: [number, number][] = [[1185, 453], [1090, 437], [1010, 423], [930, 403], [850, 381], [770, 365], [716, 355], [692, 346], [688, 333], [689, 321]];
/** The ship layer reaches above the water layer, to the stretch of river upstream of the bridge. */
export const FLEET_VIEW = { x: 620, y: 300, width: 720, height: 240 };
export const UPRIVER = [628, 308, 116, 34] as const;

export type ShipKind = "ferry" | "cruise" | "barge" | "taxi" | "speedboat";
type Voyage = { kind: ShipKind; lane: Lane; speed: number; rest: number; start: number };
const VOYAGES: Voyage[] = [
  { kind: "ferry", lane: lane(DOWNSTREAM), speed: 7.5, rest: 380, start: .34 },
  { kind: "barge", lane: lane(UPSTREAM), speed: 4.6, rest: 520, start: .58 },
  { kind: "cruise", lane: lane(UPSTREAM, -10), speed: 6.4, rest: 900, start: .08 },
  { kind: "taxi", lane: lane(DOWNSTREAM, 34), speed: 12, rest: 420, start: .7 },
  { kind: "taxi", lane: lane(UPSTREAM, 30), speed: 11, rest: 610, start: .33 },
  { kind: "speedboat", lane: lane(DOWNSTREAM, -30), speed: 23, rest: 1500, start: .12 },
];

export type Vessel = { kind: ShipKind; x: number; y: number; scale: number; heading: number; fade: number; speed: number; index: number };
export const FLEET_SIZE = VOYAGES.length;
export const createFleet = (): Vessel[] => VOYAGES.map((voyage, index) => ({ kind: voyage.kind, x: 0, y: 0, scale: 1, heading: 0, fade: 0, speed: voyage.speed, index }));

/** Fill `fleet` for this instant. A vessel with `fade` 0 is between voyages. */
export function fleetAt(time: number, fleet: Vessel[]) {
  for (let index = 0; index < VOYAGES.length; index++) {
    const { lane: path, speed, rest, start } = VOYAGES[index], vessel = fleet[index];
    const cycle = path.total + rest, travelled = (time * speed + start * cycle) % cycle;
    if (travelled >= path.total) { vessel.fade = 0; continue; }
    let low = 0, high = SAMPLES - 1;
    while (high - low > 1) { const middle = (low + high) >> 1; if (path.reach[middle] <= travelled) low = middle; else high = middle; }
    const t = (travelled - path.reach[low]) / Math.max(1e-6, path.reach[high] - path.reach[low]);
    vessel.x = path.x[low] + (path.x[high] - path.x[low]) * t;
    vessel.y = path.y[low] + (path.y[high] - path.y[low]) * t + Math.sin(time * 1.15 + index * 2.4) * .22;
    vessel.heading = Math.atan2(path.ty[low] + (path.ty[high] - path.ty[low]) * t, path.tx[low] + (path.tx[high] - path.tx[low]) * t);
    vessel.scale = depthScale(vessel.y);
    // A ship is lost to distance as it passes under the span: beyond it a hull would be a few pixels long.
    vessel.fade = Math.max(0, Math.min(1, travelled / 55, (path.total - travelled) / 55, (vessel.y - 334) / 8));
  }
}

type Box = { l: [number, number]; b: [number, number]; h: [number, number]; color: string; roof?: string; windows?: [rows: number, columns: number] };
type Ship = { length: number; beam: number; deck: number; blunt?: boolean; hull: string; boot: string; planks: string; boxes: Box[]; masts?: [l: number, from: number, to: number][]; lights: [l: number, b: number, h: number, color: string][] };
const CONTAINERS = ["#8d4a3a", "#3f6580", "#5d7a58", "#8b8f93", "#a8733f", "#6a4d68"];
const SHIPS: Record<ShipKind, Ship> = {
  ferry: {
    length: 150, beam: 27, deck: 6, hull: "#eeeeea", boot: "#26364c", planks: "#b4ae9f",
    boxes: [
      { l: [-.41, .31], b: [-.44, .44], h: [6, 13], color: "#f3f2ee", roof: "#d9d6cc", windows: [1, 24] },
      { l: [-.35, .23], b: [-.38, .38], h: [13, 19.5], color: "#f3f2ee", roof: "#cfccc2", windows: [1, 19] },
      { l: [.08, .23], b: [-.33, .33], h: [19.5, 25], color: "#e9e8e3", roof: "#c5c2b8", windows: [1, 5] },
      { l: [-.2, -.13], b: [-.1, .1], h: [19.5, 26.5], color: "#c9c6bc", roof: "#3a4048" },
    ],
    masts: [[.15, 25, 34]],
    lights: [[.15, 0, 34, "#fff3d6"], [.3, -.44, 13.5, "#ff5a4f"], [.3, .44, 13.5, "#58f08a"], [-.49, 0, 8, "#fff3d6"]],
  },
  cruise: {
    length: 112, beam: 22, deck: 5, hull: "#2b3652", boot: "#161d2d", planks: "#b9b2a2",
    boxes: [
      { l: [-.42, .26], b: [-.43, .43], h: [5, 11.5], color: "#f1efe9", roof: "#d6d1c4", windows: [1, 18] },
      { l: [-.3, .2], b: [-.36, .36], h: [11.5, 13], color: "#d9d4c6", roof: "#c9c3b3" },
      { l: [.06, .2], b: [-.3, .3], h: [13, 18], color: "#ecebe6", roof: "#c2beb2", windows: [1, 4] },
    ],
    masts: [[.12, 18, 25]],
    lights: [[.12, 0, 25, "#fff3d6"], [.26, -.43, 12, "#ff5a4f"], [.26, .43, 12, "#58f08a"], [-.48, 0, 7, "#fff3d6"]],
  },
  barge: {
    length: 172, beam: 30, deck: 5, blunt: true, hull: "#3c302c", boot: "#6a2e25", planks: "#56514b",
    boxes: [
      ...Array.from({ length: 16 }, (_, i): Box => {
        const stack = i >> 1, side = i & 1, from = -.27 + stack * .0875, tiers = 1 + Math.round(sceneSeed(i * 7 + 3) * 1.3);
        return { l: [from, from + .08], b: side ? [.02, .42] : [-.42, -.02], h: [5, 5 + tiers * 6.5], color: CONTAINERS[Math.floor(sceneSeed(i * 13 + 5) * CONTAINERS.length)] };
      }),
      { l: [-.47, -.34], b: [-.4, .4], h: [5, 14], color: "#ecebe6", roof: "#bdb9ad", windows: [1, 3] },
      { l: [-.45, -.37], b: [-.3, .3], h: [14, 19.5], color: "#ecebe6", roof: "#bdb9ad", windows: [1, 2] },
    ],
    masts: [[-.41, 19.5, 27]],
    lights: [[-.41, 0, 27, "#fff3d6"], [.46, -.45, 6.5, "#ff5a4f"], [.46, .45, 6.5, "#58f08a"], [-.5, 0, 9, "#fff3d6"]],
  },
  taxi: {
    length: 56, beam: 15, deck: 3.4, hull: "#f0efea", boot: "#1d7a86", planks: "#c0b9a8",
    boxes: [{ l: [-.3, .2], b: [-.4, .4], h: [3.4, 9], color: "#f2f1ec", roof: "#2b3440", windows: [1, 7] }],
    lights: [[.1, 0, 10.5, "#fff3d6"], [.3, -.42, 4.5, "#ff5a4f"], [.3, .42, 4.5, "#58f08a"]],
  },
  speedboat: {
    length: 34, beam: 11, deck: 2.6, hull: "#f4f3ef", boot: "#c8362e", planks: "#d9d4c8",
    boxes: [{ l: [-.08, .16], b: [-.36, .36], h: [2.6, 5.6], color: "#27323d", roof: "#1b232b" }],
    lights: [[.1, 0, 6.5, "#fff3d6"]],
  },
};
export const shipLength = (kind: ShipKind) => SHIPS[kind].length;
export const shipBeam = (kind: ShipKind) => SHIPS[kind].beam;

// Light per registered plate (x right, y up, z toward the window): `sky` falls on
// upward faces, `side` on walls, and `key` is the sun or moon from `from`. At
// dusk the sun is behind the ships, so the walls facing the window stay dark and
// only decks and roofs catch the warm sky, as the photographed towers do.
type Vec = [number, number, number];
const LIGHT: Record<PlateName, { sky: Vec; side: Vec; key: Vec; from: Vec; haze: string; mist: number; lit: number; glass: string }> = {
  day: { sky: [.78, .82, .88], side: [.4, .45, .55], key: [.42, .4, .36], from: [-.34, .8, .5], haze: "#b6c9df", mist: .14, lit: 0, glass: "#1c2a3a" },
  sunset: { sky: [.31, .26, .3], side: [.15, .15, .21], key: [.6, .32, .19], from: [-.7, .26, -.66], haze: "#8f6f78", mist: .18, lit: .7, glass: "#10131d" },
  night: { sky: [.1, .12, .2], side: [.05, .06, .11], key: [.1, .13, .2], from: [-.5, .7, -.5], haze: "#1b2440", mist: .2, lit: .8, glass: "#070a12" },
};
const rgb = (hex: string): Vec => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];

export type ShipSprite = { canvas: HTMLCanvasElement; originX: number; originY: number };
/** Sprite pixels per world unit: enough for a 1.5x display of the nearest ship. */
export const SPRITE_SCALE = 2;
const HEADING_STEP = Math.PI / 30;
const sprites = new Map<string, ShipSprite>();
let spritePlate: PlateName | null = null;

/** A hull seen from the window at this heading, lit for the plate. Drawn once, then reused. */
export function shipSprite(kind: ShipKind, plate: PlateName, heading: number): ShipSprite {
  if (plate !== spritePlate) { sprites.clear(); spritePlate = plate; }
  const step = Math.round(heading / HEADING_STEP), key = `${kind}|${step}`;
  let sprite = sprites.get(key);
  if (!sprite) { sprite = drawShip(kind, plate, step * HEADING_STEP); sprites.set(key, sprite); }
  return sprite;
}

function drawShip(kind: ShipKind, plate: PlateName, heading: number): ShipSprite {
  const ship = SHIPS[kind], light = LIGHT[plate], K = SPRITE_SCALE;
  const c = Math.cos(heading), s = Math.sin(heading), L = ship.length, B = ship.beam;
  const point = (l: number, b: number, h: number): [number, number] => [(l * L * c - b * B * s) * K, ((l * L * s + b * B * c) * FORESHORTEN - h * RISE) * K];
  const plan: [number, number][] = ship.blunt
    ? [[-.5, -.44], [-.47, -.5], [.42, -.5], [.5, -.32], [.5, .32], [.42, .5], [-.47, .5], [-.5, .44]]
    : [[-.5, -.4], [-.46, -.5], [.2, -.5], [.39, -.31], [.5, 0], [.39, .31], [.2, .5], [-.46, .5], [-.5, .4]];
  const top = Math.max(ship.deck, ...ship.boxes.map(box => box.h[1]), ...(ship.masts ?? []).map(mast => mast[2]));
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [l, b] of plan) for (const h of [0, top]) { const [x, y] = point(l, b, h); minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const margin = 8, originX = margin - minX, originY = margin - minY;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(maxX - minX + margin * 2); canvas.height = Math.ceil(maxY - minY + margin * 2);
  const ctx = canvas.getContext("2d")!;
  ctx.translate(originX, originY); ctx.lineJoin = "round";
  // Lambert shading with the plate's sky and key light; n is (forward, right, up) in ship space.
  const shade = (hex: string, nl: number, nb: number, up: number) => {
    const nx = nl * c - nb * s, nz = nl * s + nb * c, [fx, fy, fz] = light.from;
    const lambert = Math.max(0, nx * fx + up * fy + nz * fz), lift = Math.max(0, Math.min(1, up)), base = rgb(hex);
    return `rgb(${base.map((value, i) => Math.round(Math.min(1, value * (light.side[i] + (light.sky[i] - light.side[i]) * lift + light.key[i] * lambert)) * 255)).join(",")})`;
  };
  const face = (corners: [number, number][], fill: string) => {
    ctx.beginPath(); corners.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
    ctx.fillStyle = fill; ctx.strokeStyle = fill; ctx.lineWidth = .6; ctx.fill(); ctx.stroke();
  };
  const facing = (nl: number, nb: number) => nl * s + nb * c > .02;
  // Hull: the plan runs counter-clockwise, so each edge's outward normal is (db, -dl).
  plan.forEach(([l0, b0], i) => {
    const [l1, b1] = plan[(i + 1) % plan.length], dl = (l1 - l0) * L, db = (b1 - b0) * B, length = Math.hypot(dl, db), nl = db / length, nb = -dl / length;
    if (!facing(nl, nb)) return;
    face([point(l0, b0, 0), point(l1, b1, 0), point(l1, b1, ship.deck), point(l0, b0, ship.deck)], shade(ship.hull, nl, nb, 0));
    face([point(l0, b0, 0), point(l1, b1, 0), point(l1, b1, ship.deck * .34), point(l0, b0, ship.deck * .34)], shade(ship.boot, nl, nb, 0));
  });
  face(plan.map(([l, b]) => point(l, b, ship.deck)), shade(ship.planks, 0, 0, 1));
  const lit: [number, number][][] = [], glazed: [[number, number][], string][] = [];
  const windows = (box: Box, along: "l" | "b", fixed: number, nl: number, nb: number, seed: number) => {
    if (!box.windows) return;
    const [from, to] = along === "l" ? box.l : box.b, run = (to - from) * (along === "l" ? L : B);
    const [rows, columns] = box.windows, count = along === "l" ? columns : Math.max(1, Math.round(columns * run / ((box.l[1] - box.l[0]) * L)));
    const height = (box.h[1] - box.h[0]) / rows, pitch = (to - from) / count;
    for (let row = 0; row < rows; row++) for (let column = 0; column < count; column++) {
      const a0 = from + pitch * (column + .2), a1 = from + pitch * (column + .8), h0 = box.h[0] + height * (row + .34), h1 = box.h[0] + height * (row + .8);
      const corner = (a: number, h: number) => along === "l" ? point(a, fixed, h) : point(fixed, a, h);
      const quad = [corner(a0, h0), corner(a1, h0), corner(a1, h1), corner(a0, h1)];
      if (sceneSeed(seed * 97 + row * 31 + column) < light.lit) lit.push(quad); else glazed.push([quad, shade(light.glass, nl, nb, .5)]);
    }
  };
  const order = ship.boxes.map((box, index) => ({ box, index, depth: box.h[0] * 1e4 + ((box.l[0] + box.l[1]) / 2 * L * s + (box.b[0] + box.b[1]) / 2 * B * c) }));
  order.sort((a, b) => a.depth - b.depth);
  for (const { box, index } of order) {
    const [l0, l1] = box.l, [b0, b1] = box.b, [h0, h1] = box.h;
    const sides: [number, number, [number, number][], "l" | "b", number][] = [
      [1, 0, [point(l1, b0, h0), point(l1, b1, h0), point(l1, b1, h1), point(l1, b0, h1)], "b", l1],
      [-1, 0, [point(l0, b0, h0), point(l0, b1, h0), point(l0, b1, h1), point(l0, b0, h1)], "b", l0],
      [0, 1, [point(l0, b1, h0), point(l1, b1, h0), point(l1, b1, h1), point(l0, b1, h1)], "l", b1],
      [0, -1, [point(l0, b0, h0), point(l1, b0, h0), point(l1, b0, h1), point(l0, b0, h1)], "l", b0],
    ];
    for (const [nl, nb, corners, along, fixed] of sides) {
      if (!facing(nl, nb)) continue;
      face(corners, shade(box.color, nl, nb, 0)); windows(box, along, fixed, nl, nb, index * 4 + (nl > 0 ? 0 : nl < 0 ? 1 : nb > 0 ? 2 : 3));
    }
    face([point(l0, b0, h1), point(l1, b0, h1), point(l1, b1, h1), point(l0, b1, h1)], shade(box.roof ?? box.color, 0, 0, 1));
  }
  for (const [l, from, to] of ship.masts ?? []) {
    const [x0, y0] = point(l, 0, from), [x1, y1] = point(l, 0, to);
    ctx.strokeStyle = shade("#9aa0a6", 0, 0, .6); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  // Soften to the plate's focus and pull the colours toward the local haze.
  const graded = document.createElement("canvas"); graded.width = canvas.width; graded.height = canvas.height;
  const out = graded.getContext("2d")!;
  out.filter = "blur(2.6px)"; out.drawImage(canvas, 0, 0); out.filter = "none";
  out.globalCompositeOperation = "source-atop"; out.globalAlpha = light.mist; out.fillStyle = light.haze; out.fillRect(0, 0, graded.width, graded.height);
  out.globalAlpha = 1; out.globalCompositeOperation = "source-over"; out.translate(originX, originY);
  // Glazing goes on after the softening, so window bands stay readable at this size.
  out.filter = "blur(.9px)";
  for (const [quad, fill] of glazed) { out.fillStyle = fill; out.beginPath(); quad.forEach(([x, y], i) => i ? out.lineTo(x, y) : out.moveTo(x, y)); out.closePath(); out.fill(); }
  // Cabin lights and navigation lights glow over the graded hull.
  if (lit.length) {
    out.filter = "blur(1.1px)"; out.shadowColor = "#ffb15c"; out.shadowBlur = 6; out.fillStyle = "#ffd9a2";
    for (const quad of lit) { out.beginPath(); quad.forEach(([x, y], i) => i ? out.lineTo(x, y) : out.moveTo(x, y)); out.closePath(); out.fill(); }
  }
  out.filter = "none";
  if (light.lit) for (const [l, b, h, color] of ship.lights) {
    const [x, y] = point(l, b, h);
    out.shadowColor = color; out.shadowBlur = 7; out.fillStyle = color; out.beginPath(); out.arc(x, y, 1.3, 0, Math.PI * 2); out.fill();
  }
  canvas.width = canvas.height = 0;
  return { canvas: graded, originX, originY };
}

const KELVIN = 19.47 * Math.PI / 180;
/**
 * Paint what the fleet does to the water into the shader's effect texture:
 * red = wake crests, green = foam, blue = light spilled from lit cabins.
 * `ctx` belongs to a canvas the size of WATER_VIEW.
 */
export function paintWaterEffects(ctx: CanvasRenderingContext2D, fleet: Vessel[], time: number, darkness: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, WATER_VIEW.width, WATER_VIEW.height);
  ctx.translate(-WATER_VIEW.x, -WATER_VIEW.y); ctx.globalCompositeOperation = "lighter";
  for (const vessel of fleet) {
    if (vessel.fade <= 0) continue;
    const ship = SHIPS[vessel.kind], scale = vessel.scale, c = Math.cos(vessel.heading), s = Math.sin(vessel.heading);
    // A water-plane offset (forward, sideways) in plate pixels.
    const at = (forward: number, side: number): [number, number] => [vessel.x + (forward * c - side * s) * scale, vessel.y + (forward * s + side * c) * scale * FORESHORTEN];
    const length = ship.length, beam = ship.beam, pace = Math.min(1, vessel.speed / 14), fade = vessel.fade;
    const taper = (from: [number, number], to: [number, number], left: [number, number], right: [number, number], color: string, strength: number) => {
      const gradient = ctx.createLinearGradient(from[0], from[1], to[0], to[1]);
      gradient.addColorStop(0, `rgba(${color},${strength})`); gradient.addColorStop(.35, `rgba(${color},${strength * .55})`); gradient.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = gradient; ctx.beginPath(); ctx.moveTo(from[0], from[1]); ctx.lineTo(left[0], left[1]); ctx.lineTo(right[0], right[1]); ctx.closePath(); ctx.fill();
    };
    // Kelvin wake: a crest leaves each bow quarter at 19.5 degrees and fades astern.
    const reach = length * (.8 + pace * 1.5), spread = Math.tan(KELVIN), bow = at(length * .4, 0);
    for (const side of [-1, 1]) {
      const end = -length * .4 - reach, outer = side * (beam * .4 + reach * spread);
      taper(bow, at(end, outer), at(end, outer * .8), at(end, outer * 1.2), "255,0,0", fade * (.26 + pace * .34));
    }
    // Transverse waves stay where the hull left them, so they slide astern at the ship's own speed.
    const spacing = length * .34, slide = (time * vessel.speed / spacing) % 1;
    ctx.lineWidth = Math.max(.7, 1.1 * scale); ctx.lineCap = "round";
    for (let wave = 0; wave < 5; wave++) {
      const behind = (wave + slide) * spacing, half = beam * .42 + (behind + length * .8) * spread * .82, x = -length * .5 - behind;
      ctx.strokeStyle = `rgba(255,0,0,${fade * (.2 + pace * .25) * Math.max(0, 1 - behind / (spacing * 5))})`;
      ctx.beginPath(); ctx.moveTo(...at(x + half * .3, -half));
      const [cx, cy] = at(x - half * .34, 0), [ex, ey] = at(x + half * .3, half); ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.stroke();
    }
    // Propeller wash straight astern, widening and breaking up.
    const stern = at(-length * .5, 0), wash = length * (.7 + pace * 1.9);
    taper(stern, at(-length * .5 - wash, 0), at(-length * .5 - wash, -beam * .6), at(-length * .5 - wash, beam * .6), "0,255,0", fade * (.4 + pace * .5));
    ctx.fillStyle = `rgba(0,255,0,${fade * (.25 + pace * .4)})`;
    for (let i = 0; i < 7; i++) {
      const drift = ((time * (.5 + pace) * .35 + i / 7) % 1), [x, y] = at(-length * .5 - drift * wash * .8, (sceneSeed(i + vessel.index * 9) - .5) * beam * (.4 + drift));
      ctx.globalAlpha = 1 - drift; ctx.beginPath(); ctx.ellipse(x, y, (2.5 + drift * 4) * scale, (1 + drift * 1.6) * scale * .5, vessel.heading * .3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Bow wave and the thin foam line along the waterline.
    ctx.strokeStyle = `rgba(0,255,0,${fade * (.35 + pace * .4)})`; ctx.lineWidth = Math.max(.8, 1.3 * scale);
    ctx.beginPath(); ctx.moveTo(...at(length * .3, -beam * .52)); ctx.lineTo(...at(length * .52, 0)); ctx.lineTo(...at(length * .3, beam * .52)); ctx.stroke();
    if (darkness > .3) {
      // Cabin light smears straight down the screen, as reflections do on a river.
      const [x, y] = at(0, beam * .5), half = length * scale * Math.hypot(c, s * FORESHORTEN) * .36, drop = (ship.deck + 12) * scale;
      const glow = ctx.createLinearGradient(0, y, 0, y + drop);
      glow.addColorStop(0, `rgba(0,0,255,${fade * darkness * .5})`); glow.addColorStop(1, "rgba(0,0,255,0)");
      ctx.fillStyle = glow; ctx.fillRect(x - half, y, half * 2, drop);
    }
  }
  ctx.globalCompositeOperation = "source-over";
}
