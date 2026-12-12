/**
 * The world map printed on the pegboard of the classic studio plates
 * (1774 × 887 plate pixels, all four phases pixel-aligned).
 *
 * Projection, fitted to the print: the Natural Earth 1:110m land outline was
 * projected with several cylindrical families and its land raster correlated
 * with the plate's dark land mask. Gall stereographic won (IoU 0.66, against
 * equirectangular 0.63, Miller 0.64 and Robinson 0.58), with central meridian
 * 11.06° E and a slight shear of the print (x grows by 11.9 px per unit of
 * Gall y). The print is hand-drawn, not a survey, so 29 coastline features
 * were then registered locally (translation only, chamfer distance) and the
 * residuals are blended in by a Gaussian warp (σ 22 px) that fades to zero
 * away from them. See `studio-upgrade/s4-report.md` for the overlay proof.
 *
 * Nodes: 31 of the glowing nodes baked into the plates sit within 8.5 px of a
 * real city under this fit (Auckland 12 px: the print's New Zealand is too
 * small to register); the live LEDs are placed exactly over those baked
 * glows. Eight cities without a baked glow are live-only, projected from
 * their coordinates and nudged at most 2.2 px onto the printed land.
 * Five baked glows lie in the printed ocean; they are suppressed by a
 * plate-matched fill (see {@link MAP_SUPPRESS}).
 */

export const MAP_REGION = { x: 470, y: 70, width: 550, height: 290 } as const;

/** Printed map area, minus the CRT casing that stands in front of its lower right. */
export const MAP_CLIP = [
  478, 78, 1012, 78, 1012, 321, 672, 321, 662, 324, 656, 332, 653, 350, 478, 350,
] as const;

const GALL = {
  x0: 731.746,
  y0: 243.135,
  sx: 85.858,
  sy: 97.862,
  lon0: 11.063,
  shear: 11.91,
} as const;

/** Local residuals of the print: [x, y, dx, dy] in projected plate pixels. */
const WARP: readonly (readonly [number, number, number, number])[] = [
  [538.3, 171.0, 1, 0],
  [598.3, 202.3, -5, -2],
  [613.8, 181.4, -2, -2],
  [600.1, 150.0, 2, -2],
  [590.9, 225.4, -6, -1],
  [659.8, 134.5, 0, -2],
  [619.0, 229.2, -7, 2],
  [657.8, 254.2, -10, 1],
  [638.8, 283.6, -10, 0],
  [599.6, 267.7, 2, -4],
  [716.4, 182.5, 3, 1],
  [755.0, 136.7, 1, -1],
  [695.4, 222.5, 4, 1],
  [718.3, 236.4, 5, 1],
  [737.4, 274.6, 9, 1],
  [761.7, 272.7, 6, -1],
  [786.7, 228.8, 2, 1],
  [782.5, 269.6, 6, 4],
  [744.8, 191.6, 5, 4],
  [790.6, 211.5, 1, 1],
  [835.8, 220.4, 1, 0],
  [901.1, 195.7, -1, -1],
  [878.9, 253.8, 0, -3],
  [882.4, 282.6, 13, 3],
  [913.3, 265.7, 7, 5],
  [935.8, 283.9, 6, 3],
  [912.9, 294.3, 10, 2],
  [879.0, 120.8, -3, -2],
  [965.7, 151.1, -14, 1],
];
const WARP_SIGMA2 = 2 * 22 * 22;
const WARP_PRIOR = 0.25;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Plate pixel of a latitude/longitude on the printed map. */
export function projectLatLon(lat: number, lon: number): [number, number] {
  const l = ((((lon - GALL.lon0 + 180) % 360) + 360) % 360) - 180;
  const gy = (1 + Math.SQRT1_2) * Math.tan(rad(lat) / 2);
  const x = GALL.x0 + GALL.sx * rad(l) + GALL.shear * gy;
  const y = GALL.y0 - GALL.sy * gy;
  let wx = 0;
  let wy = 0;
  let den = WARP_PRIOR;
  for (const [cx, cy, dx, dy] of WARP) {
    const w = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / WARP_SIGMA2);
    wx += w * dx;
    wy += w * dy;
    den += w;
  }
  return [x + wx / den, y + wy / den];
}

export type MapTone = "orange" | "blue";
export type MapNode = {
  id: string;
  en: string;
  /** Indonesian name. */
  id_: string;
  lat: number;
  lon: number;
  /** Plate pixel of the LED. */
  x: number;
  y: number;
  tone: MapTone;
  /** True when the LED sits over a glow baked into the plates. */
  baked: boolean;
};

/** The studio itself (ITERA, Lampung Selatan). */
export const MAP_HOME = "bandar-lampung";

// Baked nodes: refined glow centroids. Comments give the fitted city position.
export const MAP_NODES: readonly MapNode[] = [
  {
    id: "los-angeles",
    en: "Los Angeles",
    id_: "Los Angeles",
    lat: 34.05,
    lon: -118.24,
    x: 548.8,
    y: 196.0,
    tone: "blue",
    baked: true,
  }, // fit 544.4,191.8 · 6.1 px
  {
    id: "mexico-city",
    en: "Mexico City",
    id_: "Kota Meksiko",
    lat: 19.43,
    lon: -99.13,
    x: 572.8,
    y: 212.3,
    tone: "blue",
    baked: true,
  }, // fit 566.0,213.5 · 7.0 px
  {
    id: "houston",
    en: "Houston",
    id_: "Houston",
    lat: 29.76,
    lon: -95.37,
    x: 570.8,
    y: 197.4,
    tone: "blue",
    baked: true,
  }, // 3.2 px
  {
    id: "chicago",
    en: "Chicago",
    id_: "Chicago",
    lat: 41.88,
    lon: -87.63,
    x: 589.2,
    y: 181.7,
    tone: "blue",
    baked: true,
  }, // 4.1 px
  {
    id: "detroit",
    en: "Detroit",
    id_: "Detroit",
    lat: 42.33,
    lon: -83.05,
    x: 590.8,
    y: 171.1,
    tone: "orange",
    baked: true,
  }, // 8.2 px
  {
    id: "toronto",
    en: "Toronto",
    id_: "Toronto",
    lat: 43.65,
    lon: -79.38,
    x: 597.5,
    y: 174.6,
    tone: "blue",
    baked: true,
  }, // 5.1 px
  {
    id: "halifax",
    en: "Halifax",
    id_: "Halifax",
    lat: 44.65,
    lon: -63.57,
    x: 625.2,
    y: 165.9,
    tone: "blue",
    baked: true,
  }, // 7.2 px
  {
    id: "st-johns",
    en: "St. John's",
    id_: "St. John's",
    lat: 47.56,
    lon: -52.71,
    x: 644.1,
    y: 164.1,
    tone: "orange",
    baked: true,
  }, // 4.1 px
  {
    id: "edmonton",
    en: "Edmonton",
    id_: "Edmonton",
    lat: 53.55,
    lon: -113.49,
    x: 560.6,
    y: 159.0,
    tone: "blue",
    baked: true,
  }, // 4.6 px
  {
    id: "reykjavik",
    en: "Reykjavík",
    id_: "Reykjavík",
    lat: 64.15,
    lon: -21.94,
    x: 698.0,
    y: 137.1,
    tone: "blue",
    baked: true,
  }, // 2.6 px
  {
    id: "warsaw",
    en: "Warsaw",
    id_: "Warsawa",
    lat: 52.23,
    lon: 21.01,
    x: 754.8,
    y: 156.1,
    tone: "blue",
    baked: true,
  }, // 7.0 px
  {
    id: "amsterdam",
    en: "Amsterdam",
    id_: "Amsterdam",
    lat: 52.37,
    lon: 4.9,
    x: 736.4,
    y: 158.8,
    tone: "blue",
    baked: true,
  }, // 3.5 px
  {
    id: "istanbul",
    en: "Istanbul",
    id_: "Istanbul",
    lat: 41.01,
    lon: 28.98,
    x: 766.2,
    y: 181.0,
    tone: "orange",
    baked: true,
  }, // 3.2 px
  {
    id: "ankara",
    en: "Ankara",
    id_: "Ankara",
    lat: 39.93,
    lon: 32.86,
    x: 777.0,
    y: 181.3,
    tone: "orange",
    baked: true,
  }, // 4.0 px
  {
    id: "tbilisi",
    en: "Tbilisi",
    id_: "Tbilisi",
    lat: 41.72,
    lon: 44.78,
    x: 794.4,
    y: 176.4,
    tone: "blue",
    baked: true,
  }, // 5.1 px
  {
    id: "tehran",
    en: "Tehran",
    id_: "Teheran",
    lat: 35.69,
    lon: 51.39,
    x: 796.5,
    y: 187.2,
    tone: "blue",
    baked: true,
  }, // 4.5 px
  {
    id: "islamabad",
    en: "Islamabad",
    id_: "Islamabad",
    lat: 33.68,
    lon: 73.05,
    x: 832.0,
    y: 190.0,
    tone: "blue",
    baked: true,
  }, // 2.8 px
  {
    id: "casablanca",
    en: "Casablanca",
    id_: "Casablanca",
    lat: 33.57,
    lon: -7.59,
    x: 708.7,
    y: 196.7,
    tone: "blue",
    baked: true,
  }, // 5.2 px
  {
    id: "quito",
    en: "Quito",
    id_: "Quito",
    lat: -0.18,
    lon: -78.47,
    x: 589.9,
    y: 245.0,
    tone: "orange",
    baked: true,
  }, // 4.8 px
  {
    id: "la-paz",
    en: "La Paz",
    id_: "La Paz",
    lat: -16.5,
    lon: -68.15,
    x: 601.0,
    y: 270.1,
    tone: "orange",
    baked: true,
  }, // 8.1 px
  {
    id: "belem",
    en: "Belém",
    id_: "Belém",
    lat: -1.46,
    lon: -48.5,
    x: 633.8,
    y: 241.7,
    tone: "orange",
    baked: true,
  }, // 4.5 px
  {
    id: "johannesburg",
    en: "Johannesburg",
    id_: "Johannesburg",
    lat: -26.2,
    lon: 28.05,
    x: 765.8,
    y: 279.1,
    tone: "orange",
    baked: true,
  }, // 7.9 px
  {
    id: "singapore",
    en: "Singapore",
    id_: "Singapura",
    lat: 1.35,
    lon: 103.82,
    x: 871.2,
    y: 236.0,
    tone: "orange",
    baked: true,
  }, // 4.4 px
  {
    id: "kuching",
    en: "Kuching",
    id_: "Kuching",
    lat: 1.55,
    lon: 110.35,
    x: 884.0,
    y: 231.9,
    tone: "orange",
    baked: true,
  }, // 8.3 px
  {
    id: "balikpapan",
    en: "Balikpapan",
    id_: "Balikpapan",
    lat: -1.27,
    lon: 116.83,
    x: 894.2,
    y: 238.5,
    tone: "blue",
    baked: true,
  }, // 6.6 px
  {
    id: "manila",
    en: "Manila",
    id_: "Manila",
    lat: 14.6,
    lon: 120.98,
    x: 905.7,
    y: 219.0,
    tone: "orange",
    baked: true,
  }, // 6.5 px
  {
    id: "tokyo",
    en: "Tokyo",
    id_: "Tokyo",
    lat: 35.68,
    lon: 139.69,
    x: 923.9,
    y: 192.0,
    tone: "orange",
    baked: true,
  }, // 6.2 px
  {
    id: "ulaanbaatar",
    en: "Ulaanbaatar",
    id_: "Ulaanbaatar",
    lat: 47.89,
    lon: 106.91,
    x: 888.6,
    y: 174.2,
    tone: "blue",
    baked: true,
  }, // 7.9 px
  {
    id: "jayapura",
    en: "Jayapura",
    id_: "Jayapura",
    lat: -2.53,
    lon: 140.7,
    x: 930.9,
    y: 249.5,
    tone: "blue",
    baked: true,
  }, // 0.2 px
  {
    id: "cairns",
    en: "Cairns",
    id_: "Cairns",
    lat: -16.92,
    lon: 145.77,
    x: 943.4,
    y: 269.1,
    tone: "orange",
    baked: true,
  }, // 6.7 px
  {
    id: "auckland",
    en: "Auckland",
    id_: "Auckland",
    lat: -36.85,
    lon: 174.76,
    x: 961.3,
    y: 300.0,
    tone: "orange",
    baked: true,
  }, // 12.4 px, on the printed NZ
  // Live-only nodes (fitted position nudged onto the printed land).
  {
    id: "san-francisco",
    en: "San Francisco",
    id_: "San Francisco",
    lat: 37.77,
    lon: -122.42,
    x: 540,
    y: 184,
    tone: "blue",
    baked: false,
  },
  {
    id: "new-york",
    en: "New York",
    id_: "New York",
    lat: 40.71,
    lon: -74.01,
    x: 608,
    y: 179,
    tone: "blue",
    baked: false,
  },
  {
    id: "london",
    en: "London",
    id_: "London",
    lat: 51.51,
    lon: -0.13,
    x: 726,
    y: 163,
    tone: "blue",
    baked: false,
  },
  {
    id: "frankfurt",
    en: "Frankfurt",
    id_: "Frankfurt",
    lat: 50.11,
    lon: 8.68,
    x: 740,
    y: 168,
    tone: "blue",
    baked: false,
  },
  {
    id: "sao-paulo",
    en: "São Paulo",
    id_: "São Paulo",
    lat: -23.55,
    lon: -46.63,
    x: 634,
    y: 276,
    tone: "orange",
    baked: false,
  },
  {
    id: "jakarta",
    en: "Jakarta",
    id_: "Jakarta",
    lat: -6.21,
    lon: 106.85,
    x: 879,
    y: 252,
    tone: "orange",
    baked: false,
  },
  {
    id: "bandar-lampung",
    en: "Bandar Lampung",
    id_: "Bandar Lampung",
    lat: -5.43,
    lon: 105.26,
    x: 876,
    y: 248,
    tone: "orange",
    baked: false,
  },
  {
    id: "sydney",
    en: "Sydney",
    id_: "Sydney",
    lat: -33.87,
    lon: 151.21,
    x: 941,
    y: 296,
    tone: "orange",
    baked: false,
  },
];

/** A quadratic Bézier in plate pixels: [ax, ay, cx, cy, bx, by]. */
export type MapSeg = readonly [number, number, number, number, number, number];
export type MapEdge = {
  a: string;
  b: string;
  /** Baked arcs: Béziers fitted to the printed light trails. Live arcs are generated. */
  segs?: readonly MapSeg[];
};

/** The printed light trails, fitted by maximising the ridge response along each curve. */
export const MAP_BAKED_EDGES: readonly MapEdge[] = [
  { a: "los-angeles", b: "pacific-west", segs: [[548.8, 196.0, 502.3, 205.4, 500, 253]] },
  { a: "los-angeles", b: "detroit", segs: [[548.8, 196.0, 581.5, 178.9, 590.8, 171.1]] },
  { a: "los-angeles", b: "houston", segs: [[548.8, 196.0, 554.5, 196.7, 570.8, 197.4]] },
  { a: "los-angeles", b: "mexico-city", segs: [[548.8, 196.0, 551.6, 205.0, 572.8, 212.3]] },
  { a: "los-angeles", b: "edmonton", segs: [[548.8, 196.0, 544.2, 184.2, 560.6, 159.0]] },
  { a: "detroit", b: "halifax", segs: [[590.8, 171.1, 600.4, 175.9, 625.2, 165.9]] },
  { a: "halifax", b: "st-johns", segs: [[625.2, 165.9, 639.2, 164.1, 644.1, 164.1]] },
  { a: "st-johns", b: "reykjavik", segs: [[644.1, 164.1, 661.3, 144.6, 698.0, 137.1]] },
  { a: "reykjavik", b: "warsaw", segs: [[698.0, 137.1, 720.6, 135.7, 754.8, 156.1]] },
  { a: "quito", b: "warsaw", segs: [[589.9, 245.0, 621.3, 145.1, 754.8, 156.1]] },
  { a: "la-paz", b: "belem", segs: [[601.0, 270.1, 620.8, 249.8, 633.8, 241.7]] },
  {
    a: "belem",
    b: "casablanca",
    segs: [
      [633.8, 241.7, 639.6, 230.1, 671, 212],
      [671, 212, 684.6, 201.8, 708.7, 196.7],
    ],
  },
  { a: "casablanca", b: "istanbul", segs: [[708.7, 196.7, 722.1, 189.0, 766.2, 181.0]] },
  { a: "warsaw", b: "istanbul", segs: [[754.8, 156.1, 767.8, 172.8, 766.2, 181.0]] },
  { a: "istanbul", b: "ankara", segs: [[766.2, 181.0, 768.8, 185.9, 777.0, 181.3]] },
  { a: "ankara", b: "tehran", segs: [[777.0, 181.3, 794.0, 178.9, 796.5, 187.2]] },
  { a: "warsaw", b: "tbilisi", segs: [[754.8, 156.1, 783.5, 148.4, 794.4, 176.4]] },
  { a: "warsaw", b: "kuching", segs: [[754.8, 156.1, 863.9, 192.4, 884.0, 231.9]] },
  { a: "warsaw", b: "jayapura", segs: [[754.8, 156.1, 861.2, 146.8, 930.9, 249.5]] },
  // One printed trail Tehran → Kuching, split at Islamabad (de Casteljau, t = 0.35).
  { a: "tehran", b: "islamabad", segs: [[796.5, 187.2, 816.8, 185.6, 832.0, 190.0]] },
  { a: "islamabad", b: "kuching", segs: [[832.0, 190.0, 864.8, 199.8, 884.0, 231.9]] },
  {
    a: "johannesburg",
    b: "singapore",
    segs: [
      [765.8, 279.1, 819.7, 240.8, 850, 240],
      [850, 240, 855.5, 240.1, 871.2, 236.0],
    ],
  },
  { a: "singapore", b: "kuching", segs: [[871.2, 236.0, 880.9, 233.4, 884.0, 231.9]] },
  { a: "kuching", b: "manila", segs: [[884.0, 231.9, 901.9, 224.7, 905.7, 219.0]] },
  { a: "kuching", b: "balikpapan", segs: [[884.0, 231.9, 887.1, 232.9, 894.2, 238.5]] },
  { a: "balikpapan", b: "jayapura", segs: [[894.2, 238.5, 920.9, 249.8, 930.9, 249.5]] },
  { a: "manila", b: "tokyo", segs: [[905.7, 219.0, 911.3, 212.8, 923.9, 192.0]] },
  { a: "manila", b: "jayapura", segs: [[905.7, 219.0, 911.6, 227.0, 930.9, 249.5]] },
  { a: "jayapura", b: "auckland", segs: [[930.9, 249.5, 941.0, 260.2, 961.3, 300.0]] },
  { a: "cairns", b: "auckland", segs: [[943.4, 269.1, 950.3, 275.1, 961.3, 300.0]] },
];

/**
 * Live links to the live-only nodes: great-circle paths (slerp on the sphere,
 * projected with the fitted map) with a small lift like the printed trails.
 * `pacific-east` re-enters the map at its right edge: together with the baked
 * Los Angeles trail that leaves at the left edge (south-west, toward the
 * South Pacific) it closes the trans-Pacific route to Auckland.
 */
export const MAP_LIVE_EDGES: readonly MapEdge[] = [
  { a: "san-francisco", b: "los-angeles" },
  { a: "new-york", b: "toronto" },
  { a: "new-york", b: "london" },
  { a: "london", b: "amsterdam" },
  { a: "london", b: "frankfurt" },
  { a: "frankfurt", b: "warsaw" },
  { a: "sao-paulo", b: "la-paz" },
  { a: "sao-paulo", b: "belem" },
  { a: "singapore", b: "jakarta" },
  { a: "jakarta", b: "bandar-lampung" },
  { a: "sydney", b: "cairns" },
  { a: "sydney", b: "auckland" },
  // Re-enters at the right edge at the latitude where the Los Angeles trail leaves.
  { a: "pacific-east", b: "auckland", segs: [[1008, 253, 986, 262, 961.3, 300.0]] },
];

/** Off-map ends of the Pacific route (the map wraps at 168.9° W). */
export const MAP_PACIFIC = {
  west: [500, 253] as const,
  east: [1008, 253] as const,
};

/**
 * Baked glows that lie in the printed ocean (circles) and the two printed
 * trails into the empty Pacific off Chile (Béziers, masked over their seaward
 * part `t0..t1`). They are covered by a fill computed from the plate itself.
 */
export const MAP_SUPPRESS = {
  circles: [
    [578, 299, 19],
    [671, 212, 14],
    [719, 140, 13],
    [850, 240, 17],
    [954, 282, 10],
  ] as readonly (readonly [number, number, number])[],
  strokes: [
    { seg: [578, 299, 582.7, 257.5, 589.9, 245.0] as MapSeg, t0: 0, t1: 0.72, width: 4.5 },
    { seg: [578, 299, 585.2, 292.9, 601.0, 270.1] as MapSeg, t0: 0, t1: 0.62, width: 4.5 },
  ],
} as const;

/** Points of a quadratic Bézier. */
export function sampleSeg(seg: MapSeg, n: number) {
  const out: [number, number][] = [];
  const [ax, ay, cx, cy, bx, by] = seg;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by]);
  }
  return out;
}

/** Great-circle path between two nodes, as plate points, ending exactly on both LEDs. */
export function liveArc(
  from: { lat: number; lon: number; x: number; y: number },
  to: { lat: number; lon: number; x: number; y: number },
  n = 24,
) {
  const v = (lat: number, lon: number) => [
    Math.cos(rad(lat)) * Math.cos(rad(lon)),
    Math.cos(rad(lat)) * Math.sin(rad(lon)),
    Math.sin(rad(lat)),
  ];
  const a = v(from.lat, from.lon);
  const b = v(to.lat, to.lon);
  const omega = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  const [fx, fy] = projectLatLon(from.lat, from.lon);
  const [tx, ty] = projectLatLon(to.lat, to.lon);
  const out: [number, number][] = [];
  let lastX = fx;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s = Math.sin(omega) || 1;
    const ka = omega ? Math.sin((1 - t) * omega) / s : 1 - t;
    const kb = omega ? Math.sin(t * omega) / s : t;
    const x = ka * a[0] + kb * b[0];
    const y = ka * a[1] + kb * b[1];
    const z = ka * a[2] + kb * b[2];
    const lat = (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI;
    const lon = (Math.atan2(y, x) * 180) / Math.PI;
    let [px, py] = projectLatLon(lat, lon);
    // Keep the path continuous if it brushes the map's seam.
    if (Math.abs(px - lastX) > 200)
      px += px > lastX ? -GALL.sx * 2 * Math.PI : GALL.sx * 2 * Math.PI;
    lastX = px;
    // Blend the endpoints onto the LEDs (they are snapped to baked glows or nudged onto land).
    px += (from.x - fx) * (1 - t) + (to.x - tx) * t;
    py += (from.y - fy) * (1 - t) + (to.y - ty) * t;
    // Lift the middle a little, like the printed trails (more for longer routes).
    const lift = Math.min(14, omega * 22) * Math.sin(Math.PI * t);
    out.push([px, py - lift]);
  }
  return out;
}

/** Great-circle distance in km. */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
