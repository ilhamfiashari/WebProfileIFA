import type { Artwork } from "../../(root)/skills/profile-interests";

type Brush = CanvasRenderingContext2D;
type Point = [number, number];
export type Scene = Artwork | "wave";
const { sin, cos, exp, PI } = Math;
const tau = 2 * PI;

// All drawings use a 600 × 300 viewBox, with the origin at its centre.
const inks: Record<Artwork, string> = {
  terrain: "#53ecd4", network: "#68a8ff", knot: "#ffb866", signals: "#65eab5",
  layers: "#a098ff", neurons: "#e398ff", algorithm: "#ff937e", embedded: "#59d4fe",
  architecture: "#6fb4ff",
};

function path(ctx: Brush, points: Point[], color: string, opacity: number, width = 1, fill = false) {
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.lineWidth = width;
  if (fill) {
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}

function light(ctx: Brush, x: number, y: number, color: string, radius: number, opacity: number) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(1, color + "00");
  ctx.globalAlpha = opacity;
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function node(ctx: Brush, [x, y]: Point, color: string, r: number) {
  light(ctx, x, y, color, 7 * r, 0.4);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#efffff";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fill();
}

// A repeatable scatter keeps fine details still as the geometry moves.
function noise(i: number) {
  const n = sin(i * 78.233 + 12.9898) * 43758.5453;
  return n - Math.floor(n);
}

function wave(ctx: Brush, t: number, dark: boolean, mx: number, my: number) {
  const ramp = ctx.createLinearGradient(-300, 0, 300, 0);
  ramp.addColorStop(0, dark ? "#5289ff" : "#1646bf");
  ramp.addColorStop(0.38, dark ? "#62f5ef" : "#009596");
  ramp.addColorStop(0.68, dark ? "#568fff" : "#265feb");
  ramp.addColorStop(1, dark ? "#b098ff" : "#6a38dc");
  ctx.fillStyle = ctx.strokeStyle = ramp;
  ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
  for (let row = 0; row < 62; row++) {
    const f = row / 61;
    ctx.beginPath();
    ctx.globalAlpha = 0.18 + 0.52 * Math.pow(sin(f * PI), 2);
    for (let i = 0; i <= 164; i++) {
      const x = i * 3.8 - 310;
      const a = x * 0.016 + t * 0.38 + f * 2.6;
      const y = 29 * my * exp(-(((x - mx * 250) / 105) ** 2)) + 52 * sin(a) + 28 * cos(1.7 * a - f * 6 + t * 0.27)
        + 56 * (f - 0.5) + 16 * sin(x * 0.029 + f * 3.3 - t * 0.65);
      const size = 0.95 + 0.9 * sin(f * PI) + 0.45 * cos(x * 0.05 + f * 8 - t * 2);
      if (row % 9 === 0) ctx.lineTo(x, y);
      else ctx.rect(x, y, size, size);
    }
    if (row % 9 === 0) {
      ctx.globalAlpha = 0.46;
      ctx.lineWidth = 0.65;
      ctx.stroke();
    } else {
      ctx.fill();
    }
  }
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 270; i++) {
    const size = 0.5 + noise(i + 2) * 1.6;
    ctx.fillRect(noise(i) * 600 - 300, noise(i + 1) * 250 - 125 + 6 * sin(t + i), size, size);
  }
}

// Pixel columns carry a short message. As the scan passes each column,
// samples leave the image surface, align into glyphs, then settle back.
const message = [
  "11111 11111 01110",
  "00100 10000 10001",
  "00100 11110 11111",
  "00100 10000 10001",
  "11111 10000 10001",
];

function revealImage(ctx: Brush, t: number, ink: string) {
  const scanX = 265 * sin(t * 0.73);
  const strength = exp(-((scanX / 145) ** 4));
  ctx.globalCompositeOperation = "lighter";
  const sweep = ctx.createLinearGradient(scanX - 52, 0, scanX + 52, 0);
  sweep.addColorStop(0, ink + "00");
  sweep.addColorStop(0.5, ink + "54");
  sweep.addColorStop(1, ink + "00");
  ctx.globalAlpha = 0.66;
  ctx.fillStyle = sweep;
  ctx.fillRect(scanX - 52, -120, 104, 242);
  path(ctx, [[scanX, -120], [scanX, 122]], ink, 0.66, 1.3);
  for (let i = 0; i < 48; i++) {
    const y = noise(i) * 230 - 115;
    const dx = 59 * (noise(i + 33) * 2 - 1);
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.58 * (1 - Math.abs(dx) / 65);
    ctx.fillRect(scanX + dx, y, 2 + noise(i + 15) * 12, 2.4);
  }
  ctx.font = "11px monospace";
  for (let i = 0; i < 24; i++) {
    const x = i * 16 - 184;
    const digit = "IFA".charCodeAt(Math.floor(i / 8)) >> (7 - i % 8) & 1;
    ctx.globalAlpha = 0.32 + 0.65 * exp(-(((x - scanX) / 55) ** 2));
    ctx.fillText(String(digit), x, 121);
  }
  message.forEach((line, row) => {
    for (let col = 0; col < line.length; col++) {
      if (line[col] !== "1") continue;
      const x = (col - 8) * 8;
      const lock = Math.min(1, strength * 1.6);
      const u = x + (1 - lock) * 220 * (noise(row * 20 + col) - 0.5);
      const y = (row - 2) * 8 * lock + (1 - lock) * (87 - 40 * cos(x * 0.056 + row + t));
      ctx.globalAlpha = 0.4 + lock * 0.6;
      ctx.fillStyle = "#cefff7";
      ctx.fillRect(u, y, 2 + 4 * lock, 2 + 4 * lock);
    }
  });
}

// A block carries a pulse to its successor along an inclined orbit.
// Paint the far half first so the central braid passes in front of it.
function blockOrbit(ctx: Brush, t: number, ink: string, front: boolean) {
  const orbit = (angle: number): Point => [
    222 * cos(angle), 68 * sin(angle) - 41 * cos(angle),
  ];
  const offset = front ? 0 : PI;
  path(ctx, Array.from({ length: 91 }, (_, i) => orbit(offset + i * PI / 90)), ink, front ? 0.66 : 0.32);
  for (let i = 0; i < 7; i++) {
    const a = t * 0.28 + i * tau / 7 + 0.4;
    if ((sin(a) > 0) !== front) continue;
    const [x, y] = orbit(a);
    const size = 15 + 4 * sin(a);
    const phase = (t * 1.45 + 7 - i) % 7;
    const flash = exp(-((phase - 0.16) ** 2) * 9);
    const vertex = (j: number, top: boolean): Point => {
      const angle = t * 0.48 + j * PI / 2 + 0.55;
      return [x + size * cos(angle), y + size * (0.46 * sin(angle) + (top ? -0.64 : 0.64))];
    };
    for (let j = 0; j < 4; j++) {
      const side = [vertex(j, true), vertex(j + 1, true), vertex(j + 1, false), vertex(j, false), vertex(j, true)];
      path(ctx, side, "#2c1e17", 0.74, 1, true);
      path(ctx, side, ink, 0.88, 1.3);
    }
    const lid = Array.from({ length: 5 }, (_, j) => vertex(j, true));
    path(ctx, lid, ink, 0.46 + flash * 0.45, 1, true);
    path(ctx, lid, "#ffecd1", 0.95, 1.45);
    light(ctx, x, y, ink, size * 2.1, 0.22 + flash * 0.58);
    if (phase < 1) {
      const head = a + phase * tau / 7;
      path(ctx, [orbit(head - 0.095), orbit(head)], "#ffe8ae", 0.95, 2);
      node(ctx, orbit(head), ink, 3);
    }
  }
}

function perimeter(ctx: Brush, t: number, ink: string) {
  const sweep = t * 0.82;
  for (let i = 0; i < 32; i++) {
    ctx.globalAlpha = 0.32 * (1 - i / 32);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 117 + i * 0.52, sweep + i * 0.016, sweep + PI - i * 0.016);
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const a = tau * noise(i + 14);
    const f = (t * 0.41 + i / 9) % 1;
    const r = 286 - f * 166;
    const p: Point = [cos(a) * r, sin(a) * r];
    const ink2 = i % 3 === 0 ? "#ff9979" : "#79fbff";
    path(ctx, [p, [cos(a) * (r + 25), sin(a) * (r + 25)]], ink2, 0.68, 1.4);
    node(ctx, p, ink2, 1.9);
    if (f > 0.8) light(ctx, cos(a) * 120, sin(a) * 120, ink2, 26, (f - 0.8) * 3);
  }
  ctx.globalCompositeOperation = "source-over";
  const shield: Point[] = [[0,-43],[37,-28],[34,6],[24,25],[0,43],[-24,25],[-34,6],[-37,-28],[0,-43]];
  path(ctx, shield, "#061631", 0.92, 1, true);
  path(ctx, shield, "#aff9ff", 0.96, 2.5);
  path(ctx, [[-16,0],[-4,12],[18,-12]], "#a1f9ff", 0.95, 4);
  light(ctx, 0, 0, ink, 53, 0.18 + 0.12 * cos(t * 3));
}

function telemetry(ctx: Brush, t: number, ink: string) {
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.6 - i * 0.13;
    ctx.ellipse(0, -70, 18 + i * 12, 18 + i * 12, t * 0.7, i * 2.1, i * 2.1 + 4.3);
    ctx.stroke();
  }
  for (let k = 0; k < 2; k++) {
    const samples: Point[] = [];
    for (let i = 0; i < 98; i++) {
      const a = (i + t * 36) * 0.17;
      const y = 9 * sin(a) * cos(a * 0.33) + 4 * cos(a * 2.7 + k * 1.7);
      const x = k ? i + 142 : i - 246;
      samples.push([x, y + (k ? 115 : -84)]);
    }
    path(ctx, samples, ink, 0.68, 1.35);
    node(ctx, samples[97], ink, 1.8);
  }
}

// Each contour is a scanline of the same height field. The darker front
// faces hide the lines behind them, like a stack of image slices.
function terrain(ctx: Brush, t: number, ink: string) {
  light(ctx, -48, -50, ink, 150, 0.15);
  for (let z = -38; z <= 48; z++) {
    const points: Point[] = [];
    const scan = exp(-(((z - 24 * sin(t)) / 3) ** 2));
    for (let x = -314; x <= 314; x += 4) {
      const ridge = 133 * exp(-(((x + z * 2 + 42) / 84) ** 2 + ((z + 9) / 26) ** 2))
        + 104 * exp(-(((x - z * 1.4 - 114) / 91) ** 2 + ((z - 2) / 22) ** 2));
      const h = ridge * (0.98 + 0.09 * sin(x * 0.052 + z * 0.26 + t) + 0.035 * cos(x * 0.15 + z * 0.53));
      points.push([x, 55 + z * 2.55 - h + 11 * cos(x * 0.025 + z * 0.17 + t * 0.3)]);
    }
    path(ctx, [...points, [314, 190], [-314, 190]], "#061c22", 0.85, 1, true);
    path(ctx, points, ink, 0.24 + 0.47 * (1 - Math.abs(z) / 50) + scan * 0.23, 1.12);
    if (z % 5 === 0) {
      ctx.fillStyle = "#cbfff9";
      for (let i = 0; i < points.length; i += 3) ctx.fillRect(...points[i], 1.5, 1.5);
    }
  }
}

function network(ctx: Brush, t: number, ink: string) {
  const sphere = (lat: number, lon: number): Point => {
    const x = 112 * cos(lat) * sin(lon);
    const y = 112 * sin(lat);
    return [x * 0.94 + y * 0.34, -x * 0.34 + y * 0.94];
  };
  light(ctx, 0, 0, ink, 169, 0.22);
  ctx.globalCompositeOperation = "lighter";
  for (let j = -28; j <= 28; j++) {
    const latitude = j * PI / 58;
    for (let i = -42; i <= 42; i++) {
      const lon = i * PI / 84;
      const p = sphere(latitude, lon);
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.24 + 0.57 * noise(i + j * 85);
      ctx.fillRect(...p, 1.55, 1.55);
    }
  }
  const nodes = Array.from({ length: 82 }, (_, i) =>
    sphere(Math.asin(2 * noise(i * 23) - 1), tau * noise(i + 3) + t * 0.15));
  nodes.forEach((p, i) => {
    for (let j = 0; j < i; j++) {
      const q = nodes[j];
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 49) path(ctx, [p, q], ink, 0.49, 0.84);
    }
    node(ctx, p, ink, 0.7 + noise(i + 87) * 1.65);
  });
  for (let i = 0; i < 3; i++) {
    const ring: Point[] = [];
    const angle = -0.38 + i * 0.32;
    for (let j = 0; j <= 160; j++) {
      const a = j * tau / 160 + t * 0.7 + i * 2;
      const x = (182 + 12 * i) * cos(a), y = (34 + 9 * i) * sin(a);
      ring.push([x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle)]);
    }
    path(ctx, ring, ink, 0.72, 1);
    node(ctx, ring[0], ink, 2.5);
  }
}

// Draw individual strands around a (2,3) torus knot.
function knot(ctx: Brush, t: number, ink: string) {
  blockOrbit(ctx, t, ink, false);
  ctx.save();
  ctx.rotate(0.16 * sin(t * 0.53));
  ctx.globalCompositeOperation = "lighter";
  for (let j = 0; j < 54; j++) {
    const f = j / 54;
    const strand: Point[] = [];
    for (let i = 0; i <= 244; i++) {
      const a = i * tau / 244;
      const b = 3 * a + f * 0.95 + 0.18 * sin(t);
      const r = 91 + (37 + 14 * cos(f * tau)) * cos(b) + 13 * sin(f * tau + 4 * a + t);
      strand.push([1.17 * r * cos(2 * a - 0.27), 0.79 * r * sin(2 * a - 0.27) + 32 * sin(b)]);
    }
    path(ctx, strand, ink, 0.23 + 0.3 * sin(f * PI) ** 6, 1.1);
    if (j % 8 === 0) node(ctx, strand[Math.floor((j * 9 + t * 21) % 244)], ink, 2);
  }
  ctx.restore();
  blockOrbit(ctx, t, ink, true);
}

// Device beacons projected onto the same plane as their expanding signals.
function signals(ctx: Brush, t: number, ink: string) {
  for (let i = -18; i <= 18; i++) {
    const d = i * 22;
    path(ctx, [[d - 345, -134], [d + 290, 152]], ink, 0.11);
    path(ctx, [[d + 345, -134], [d - 290, 152]], ink, 0.11);
  }
  const stations: Point[] = [[-183, 10], [143, -41], [191, 62], [-100, 91], [0, 25]];
  ctx.globalCompositeOperation = "lighter";
  stations.forEach(([x, y], i) => {
    const hub = i === 4;
    const height = hub ? 95 : 38;
    const count = hub ? 8 : 4;
    for (let j = 0; j < count; j++) {
      const progress = (j + (t * 1.15 % 1)) / count;
      const radius = 6 + progress * (hub ? 160 : 70);
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * 0.4, 0, 0, tau);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.98 - progress;
      ctx.stroke();
    }
    light(ctx, x, y, ink, hub ? 47 : 27, 0.5);
    path(ctx, [[x, y], [x, y - height]], ink, 0.85, 1.8);
    if (!hub) {
      const route: Point[] = [];
      for (let k = 0; k <= 80; k++) {
        const f = k / 80;
        route.push([x * (1 - f), (y - height) * (1 - f) - 70 * f - 47 * sin(f * PI)]);
      }
      path(ctx, route, ink, 0.55);
      node(ctx, route[Math.floor((t * 0.48 + i / 4) % 1 * 80)], ink, 2.1);
    }
    node(ctx, [x, y - height], ink, hub ? 6.5 : 3.4);
  });
}

function chip(ctx: Brush, t: number, ink: string) {
  const iso = (x: number, y: number, h: number): Point => [x - y, (x + y) * 0.54 + h];
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 15; i++) {
      const pin = i * 7 - 49;
      const trace = (x: number, y: number) => side < 2
        ? iso(side ? -x : x, y, 22) : iso(y, side === 2 ? -x : x, 22);
      const a = 75 + Math.abs(pin) * 0.86;
      const track = [trace(53, pin), trace(a, pin), trace(a + 24, pin * 1.7), trace(150 + 150 * noise(i), pin * 1.7)];
      path(ctx, track, ink, i % 3 === 0 ? 0.64 : 0.29, 1.2);
      if (i % 3 === 0) {
        const f = (t * 0.42 + noise(i + side)) % 1;
        const [x, y] = track[2], [u, v] = track[3];
        node(ctx, [x + (u - x) * f, y + (v - y) * f], ink, 1.8);
      }
    }
  }
  for (let j = 0; j < 4; j++) {
    const r = 65 - 4 * j;
    const h = 26 - j * 19 - 2 * j * sin(t);
    const edge = [iso(r, r, h), iso(-r, r, h), iso(-r, -r, h), iso(r, -r, h), iso(r, r, h)];
    path(ctx, edge, "#061c22", 0.94, 1, true);
    path(ctx, edge, ink, 0.8, 1.5);
    for (let i = -r; i < r; i += 6) path(ctx, [iso(i, -r, h), iso(i, r, h)], ink, 0.23);
  }
  const h = -31 - 6 * sin(t);
  light(ctx, 0, h, ink, 82, 0.7);
  for (let i = 0; i < 4; i++) {
    const r = 12 + i * 4;
    path(ctx, [iso(r, r, h), iso(-r, r, h), iso(-r, -r, h), iso(r, -r, h), iso(r, r, h)], "#ecffff", 0.86, 2);
  }
}

function neurons(ctx: Brush, t: number, ink: string) {
  ctx.globalCompositeOperation = "lighter";
  // The same front crosses each layer in order, from inputs to prediction.
  const progress = (t * 1.85 + 1.6) % 7;
  let previous: Point[] = [];
  [4, 7, 10, 8, 5, 2].forEach((count, layer) => {
    const column: Point[] = [];
    for (let i = 0; i < count; i++) {
      const p: Point = [(layer - 2.5) * 72 + 9 * sin(i + t + layer), (i - (count - 1) / 2) * 26 + 7 * cos(i - t + layer)];
      const activation = exp(-(((layer - progress) / 0.45) ** 2));
      column.push(p);
      if (layer === 0 || layer === 5) {
        const sign = layer === 0 ? -1 : 1;
        for (let k = 0; k < 14; k++) {
          const amplitude = 5 + 14 * activation;
          const h = 2 + amplitude * (1 + sin(k * 0.64 - t * 3 + i)) * 0.5;
          path(ctx, [[p[0] + sign * (16 + k * 4), p[1] + h / 2], [p[0] + sign * (16 + k * 4), p[1] - h / 2]], ink, 0.7, 1.8);
        }
      }
      for (const [j, q] of previous.entries()) {
        const pulse = progress - layer + 1;
        path(ctx, [q, p], ink, 0.11 + 0.3 * noise(i * 22 + j), 0.9);
        if (pulse > 0 && pulse < 1 && (i + j) % 3 === 0) {
          const head: Point = [q[0] + (p[0] - q[0]) * pulse, q[1] + (p[1] - q[1]) * pulse];
          path(ctx, [q, head], "#81dcff", 0.72, 1.55);
          node(ctx, head, ink, 2.1);
        }
      }
      node(ctx, p, ink, 2.4 + 1.5 * noise(i * 9 + layer) + activation * 1.8);
      ctx.beginPath();
      ctx.arc(...p, 7 + activation * 6, 0, tau);
      ctx.strokeStyle = "#92dcff";
      ctx.globalAlpha = 0.34 + activation * 0.53;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    previous = column;
  });
}

function algorithm(ctx: Brush, t: number, ink: string) {
  // Blend a shuffled sequence into ascending order, one bar at a time.
  const step = (1 - cos(t * 0.76)) * 0.5;
  for (let i = 0; i < 38; i++) {
    const x = (i - 18.5) * 10.5;
    const progress = Math.max(0, Math.min(1, step * 1.4 - (i / 38) * 0.4));
    const height = 23 + (noise(i + 9) * (1 - progress) + i / 38 * progress) * 161;
    const y = 94 - height;
    path(ctx, [[x, 94], [x, y]], ink, 0.52, 6);
    path(ctx, [[x, 98], [x, 98 + height * 0.18]], ink, 0.13, 6);
    node(ctx, [x, y], ink, 2.3);
  }
}

function layers(ctx: Brush, t: number, ink: string, kind: Artwork) {
  const count = kind === "layers" ? 3 : 6;
  for (let j = 0; j < count; j++) {
    const y = (j - (count - 1) / 2) * (count === 3 ? 45 : 21) + 6 * sin(j * 0.75 + t);
    const w = kind === "architecture" ? 170 - j * 20 : 132;
    const corners: Point[] = [[0, y - w * 0.5], [w, y], [0, y + w * 0.5], [-w, y], [0, y - w * 0.5]];
    path(ctx, corners, "#171938", 0.85, 1, true);
    path(ctx, corners, ink, 0.9, 1.7);
    light(ctx, 0, y + 22, ink, w, 0.32);
    for (let i = -18; i <= 18; i++) {
      const x = i * w / 38;
      const start: Point = [x - w / 2, y - (x + w / 2) / 2];
      const end: Point = [x + w / 2, y - (x - w / 2) / 2];
      path(ctx, [start, end], ink, 0.28);
      if (i % 3 === 0) {
        const f = (noise(i + 24 * j) + t * 0.25) % 1;
        node(ctx, [start[0] + w * f, start[1] + w * f / 2], ink, 1.6);
      }
    }
  }
}

export function drawResearchArt(ctx: Brush, scene: Scene, time: number, dark: boolean, mx: number, my: number) {
  ctx.save();
  ctx.clearRect(-300, -150, 600, 300);
  if (scene === "wave") {
    wave(ctx, time, dark, mx, my);
  } else {
    const ink = inks[scene];
    ctx.fillStyle = "#070f20";
    ctx.fillRect(-300, -150, 600, 300);
    light(ctx, 0, 0, ink, 362, 0.17);
    ctx.fillStyle = ink;
    for (let i = 0; i < 440; i++) {
      ctx.globalAlpha = 0.16 + noise(i) * 0.55;
      ctx.fillRect(noise(i + 1) * 600 - 300, noise(i + 2) * 300 - 150, 1.5, 1.5);
    }
    ctx.translate(9 * mx, 5 * my);
    ctx.transform(1, mx * 0.036, -my * 0.046, 1, 0, 0);
    switch (scene) {
      case "terrain": terrain(ctx, time, ink); revealImage(ctx, time, ink); break;
      case "network": network(ctx, time, ink); perimeter(ctx, time, ink); break;
      case "knot": knot(ctx, time, ink); break;
      case "signals": signals(ctx, time, ink); telemetry(ctx, time, ink); break;
      case "embedded": chip(ctx, time, ink); break;
      case "algorithm": algorithm(ctx, time, ink); break;
      case "neurons": neurons(ctx, time, ink); break;
      default: layers(ctx, time, ink, scene);
    }
  }
  ctx.restore();
}
