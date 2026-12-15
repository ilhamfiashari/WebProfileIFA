import type { Artwork } from "../../(root)/skills/profile-interests";

type Brush = CanvasRenderingContext2D;
type Point = [number, number];
export type Scene = Artwork | "wave";
const { sin, cos, exp, PI } = Math;
const tau = 2 * PI;

// All drawings use a 600 × 300 viewBox, with the origin at its centre.
const inks: Record<Artwork, string> = {
  terrain: "#53ecd4", network: "#68a8ff", knot: "#ffb866", signals: "#65eab5",
  neurons: "#e398ff",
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

// A pulse travels through the same space as the sample grid. Split each
// instrument ring at the image plane so the wave passes through its centre.
function wave(ctx: Brush, t: number, dark: boolean, mx: number, my: number) {
  const project = camera(.13 * sin(t * .4) + mx * .24, .22 + .16 * my, 850);
  const ink = dark ? "#69eaff" : "#006f9e";
  const ramp = ctx.createLinearGradient(-300, 0, 300, 0);
  ramp.addColorStop(0, dark ? "#5289ff" : "#1646bf");
  ramp.addColorStop(.38, dark ? "#62f5ef" : "#009596");
  ramp.addColorStop(.68, dark ? "#568fff" : "#265feb");
  ramp.addColorStop(1, dark ? "#b098ff" : "#6a38dc");
  const rings = (front: boolean) => {
    for (let k = -1; k <= 1; k++) {
      const orbit = camera(.39 + k * .14 + .22 * sin(t * .6) + mx * .29, my * .24 + k * .12);
      const at = (a: number, r: number) => orbit(k * 22, r * sin(a), r * cos(a));
      const radius = 118 - 11 * Math.abs(k);
      const points: Point[] = [];
      for (let j = 0; j <= 120; j++) {
        const a = j * tau / 120 + t * .22;
        const v = at(a, radius);
        if ((v.depth > 0) !== front) {
          if (points.length > 1) path(ctx, points, ink, front ? .65 : .22, 1.2);
          points.length = 0;
          continue;
        }
        points.push(v.p);
        if (k === 0 && !(j % 2)) path(ctx, [v.p, at(a, radius - (j % 10 ? 4 : 10)).p], ink, front ? .78 : .27, 1.5);
      }
      if (points.length > 1) path(ctx, points, ink, front ? .65 : .22, 1.2);
      const head = at(t * (k ? -.65 : .84) + k * 2, radius);
      if ((head.depth > 0) === front) node(ctx, head.p, ink, 3.3 * head.scale);
    }
  };
  const pulse = (t * 105 + 330) % 720 - 360;
  const sample = (x: number, f: number) => {
    const twist = x * .014 - t * .72;
    const y = 49 * sin(x * .016 + t * .55) + 17 * cos(x * .036 - t * .38)
      + 25 * my * exp(-(((x - mx * 250) / 105) ** 2));
    const a = twist + f * 1.55;
    const r = 34 + 12 * cos(twist * 1.5) + 13 * exp(-(((x - pulse) / 42) ** 2));
    return project(x, y + r * sin(a), 64 * cos(a) + f * 36);
  };
  ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
  rings(false);
  ctx.fillStyle = ctx.strokeStyle = ramp;
  for (let row = 0; row <= 48; row++) {
    const f = row / 24 - 1;
    ctx.beginPath();
    ctx.globalAlpha = .23 + .39 * cos(f * PI / 2) ** 2;
    for (let i = 0; i <= 164; i++) {
      const x = i * 4 - 328;
      const { p, scale } = sample(x, f);
      const size = (1.35 + .42 * sin(x * .05 + f * 8 - t * 2)) * scale;
      if (row % 8 === 0) ctx.lineTo(...p);
      else ctx.rect(...p, size, size);
    }
    if (row % 8 === 0) {
      ctx.globalAlpha = .55;
      ctx.lineWidth = .85;
      ctx.stroke();
    } else ctx.fill();
  }
  for (let j = 0; j <= 20; j++) {
    const f = j / 10 - 1;
    const trail = Array.from({ length: 13 }, (_, i) => sample(pulse - 48 + 4 * i, f).p);
    path(ctx, trail, ink, .55, 1.1);
    if (j % 4 === 0) node(ctx, trail[12], ink, 2.7);
  }
  rings(true);
  ctx.fillStyle = ramp;
  for (let i = 0; i < 260; i++) {
    const { p, scale } = project((noise(i) * 760 + t * 9) % 760 - 380, noise(i + 1) * 275 - 138, noise(i + 2) * 370 - 185);
    ctx.globalAlpha = .42 * scale;
    ctx.fillRect(...p, scale * 1.8, scale * 1.8);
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
function blockOrbit(ctx: Brush, t: number, ink: string, front: boolean, project: Camera) {
  const location = (angle: number): Vec => [212 * cos(angle), -36 * cos(angle), 145 * sin(angle)];
  const orbit = (angle: number) => project(...location(angle)).p;
  const offset = front ? 0 : PI;
  path(ctx, Array.from({ length: 91 }, (_, i) => orbit(offset + i * PI / 90)), ink, front ? 0.66 : 0.32);
  for (let i = 0; i < 7; i++) {
    const a = t * 0.28 + i * tau / 7 + 0.4;
    if ((sin(a) > 0) !== front) continue;
    const [u, v, w] = location(a);
    const { p: [x, y], scale } = project(u, v, w);
    const size = 17;
    const phase = (t * 1.45 + 7 - i) % 7;
    const flash = exp(-((phase - 0.16) ** 2) * 9);
    const vertex = (j: number, top: boolean): Point => {
      const angle = t * 0.48 + j * PI / 2 + 0.55;
      return project(u + size * cos(angle), v + (top ? -11 : 11), w + size * sin(angle)).p;
    };
    for (let j = 0; j < 4; j++) {
      const side = [vertex(j, true), vertex(j + 1, true), vertex(j + 1, false), vertex(j, false), vertex(j, true)];
      if (side[0][0] < side[1][0]) continue;
      path(ctx, side, j % 2 ? "#673617" : "#311e14", .94, 1, true);
      path(ctx, side, ink, 0.88, 1.3);
    }
    const lid = Array.from({ length: 5 }, (_, j) => vertex(j, true));
    path(ctx, lid, ink, 0.46 + flash * 0.45, 1, true);
    path(ctx, lid, "#ffecd1", 0.95, 1.45);
    light(ctx, x, y, ink, size * scale * 2.1, 0.22 + flash * 0.58);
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

// Y points down, Z toward the viewer. Rotate the scene before projecting it;
// keep camera-space depth for occlusion, lighting and apparent particle size.
type Vec = [number, number, number];
function camera(yaw: number, pitch: number, distance = 780) {
  const a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch);
  return (x: number, y: number, z: number) => {
    const depth = z * a - x * b;
    const depthZ = depth * c - y * d;
    const scale = distance / (distance - depthZ);
    const p: Point = [(x * a + z * b) * scale, (y * c + depth * d) * scale];
    return { p, depth: depthZ, scale };
  };
}
type Camera = ReturnType<typeof camera>;

function terrain(ctx: Brush, t: number, ink: string, mx: number, my: number) {
  const project = camera(.115 * sin(t * .47) + mx * .17, .4 + .06 * my, 970);
  const scan = 124 * sin(t * .85);
  const columns: Point[][] = [];
  const scanLine: Point[] = [];
  // A sampling plane intersects the height field. Its trace remains on
  // the relief while the extracted pixels rise through the plane.
  const top = (x: number) => project(x, -106, scan).p;
  const plane = [top(-212), top(212), project(212, 55, scan).p, project(-212, 55, scan).p];
  path(ctx, plane, ink, .085, 1, true);
  path(ctx, plane.slice(0, 2), ink, .58, 1.4);
  for (let x = -210; x <= 210; x += 14) {
    path(ctx, [top(x), project(x, -99, scan).p], ink, .66);
  }
  // The scan lifts image samples out of the relief before they form the glyph.
  for (let z = -204; z <= 212; z += 6) {
    const row: Point[] = [];
    const strength = exp(-(((z - scan) / 17) ** 2));
    for (let i = 0; i <= 130; i++) {
      const x = i * 6 - 390;
      const peak = 132 * exp(-(((x + z * .43 + 53) / 80) ** 2 + ((z + 30) / 115) ** 2))
        + 96 * exp(-(((x - z * .32 - 114) / 76) ** 2 + (z / 95) ** 2));
      const ripple = 8 * sin(x * .031 + z * .021 + t * .65) + 4 * cos(x * .07 - z * .045);
      const h = 56 - peak * (1 + .06 * sin(x * .08 + t + z * .05)) + ripple;
      const { p } = project(x, h, z);
      row.push(p);
      if (Math.abs(z - scan) < 3 && Math.abs(x) <= 212) scanLine.push(p);
      if (i % 3 === 0) (columns[i] ??= []).push(p);
      if (strength > .25 && i % 4 === 0) {
        const lift = 28 + 64 * noise(i);
        const [u, v] = project(x, h - lift * strength, z).p;
        path(ctx, [p, [u, v]], ink, .38 * strength);
        ctx.fillStyle = "#cdfff4";
        ctx.globalAlpha = strength;
        ctx.fillRect(u - 2, v - 2, 4, 4);
      }
    }
    path(ctx, [...row, [440, 250], [-440, 250]], "#051c22", .94, 1, true);
    path(ctx, row, strength > .68 ? "#c3fff9" : ink, .4 + .45 * strength, 1.1 + strength);
  }
  columns.forEach(line => path(ctx, line, ink, .18, .85));
  path(ctx, scanLine, "#dbffff", .75, 1.8);
  scanLine.forEach((p, i) => {
    if (i % 8 === 0) node(ctx, p, ink, 2.3);
  });
  revealImage(ctx, t, ink);
}

function network(ctx: Brush, t: number, ink: string, mx: number, my: number) {
  const project = camera(t * .18 + mx * .58, .31 + .21 * sin(t * .37) + my * .35);
  const sphere = (lat: number, lon: number, r = 108) =>
    project(r * cos(lat) * sin(lon), r * sin(lat), r * cos(lat) * cos(lon));
  light(ctx, 0, 0, ink, 166, .3);
  ctx.globalCompositeOperation = "lighter";
  // Longitudes, latitudes and moving packets share one rotating globe.
  for (let j = -23; j <= 23; j++) {
    const latitude = j * PI / 48;
    const count = Math.round(136 * cos(latitude));
    ctx.fillStyle = ink;
    for (let i = 0; i < count; i++) {
      const { p, depth, scale } = sphere(latitude, i * tau / count);
      ctx.globalAlpha = depth < 0 ? .09 : .28 + .39 * noise(i + j * 85);
      ctx.fillRect(...p, 1.55 * scale, 1.55 * scale);
    }
  }
  // A second shell marks the boundary. Moving meridians brighten on
  // approach and disappear behind the globe.
  for (let j = 0; j < 9; j++) {
    const a = j * tau / 9 - t * .54;
    const rail = Array.from({ length: 49 }, (_, i) => sphere(i * PI / 48 - PI / 2, a, 121));
    path(ctx, rail.filter(v => v.depth > 0).map(v => v.p), "#92ceff", .43, .95);
    const cap = rail[Math.floor((t * .27 + noise(j)) % 1 * 48)];
    if (cap.depth > 0) node(ctx, cap.p, ink, 2.15);
  }
  for (let i = 0; i < 22; i++) {
    const start = noise(i + 42) * tau;
    const latitude = noise(i + 14) * 2 - 1;
    const route = Array.from({ length: 39 }, (_, j) => {
      const u = j / 38;
      return sphere(latitude * (1 - 1.6 * u), start + u * (1 + noise(i)), 108 + 28 * sin(PI * u));
    });
    const head = Math.floor((t * .39 + noise(i)) % 1 * 38);
    const point = route[head];
    path(ctx, route.map(v => v.p), ink, route[19].depth > 0 ? .49 : .09, 1.2);
    if (point.depth > 0) {
      path(ctx, route.slice(Math.max(0, head - 5), head + 1).map(v => v.p), "#87edff", .93, 2);
      node(ctx, point.p, ink, 2.4 * point.scale);
    }
  }
  for (let i = 0; i < 2; i++) {
    const orbit = camera(.12 * mx, .18 + .08 * i + .06 * my);
    ctx.save();
    ctx.rotate((i ? 1 : -1) * (.32 + .08 * sin(t * .6)));
    const ring = Array.from({ length: 121 }, (_, j) => {
      const a = j * tau / 120 + t * .68 + i * 2;
      return orbit(197 * cos(a), 0, 157 * sin(a)).p;
    });
    path(ctx, ring, ink, .72, 1.35);
    node(ctx, ring[0], ink, 3);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(11 * mx, 8 * my);
  perimeter(ctx, t, ink);
  ctx.restore();
}

// Project a tubular trefoil as depth-sorted cross sections. The near arcs
// eclipse the far arcs, and bright bands travel through the braid.
function knot(ctx: Brush, t: number, ink: string, mx: number, my: number) {
  const orbitView = camera(.08 * sin(t * .4) + mx * .12, .42 + my * .14, 960);
  blockOrbit(ctx, t, ink, false, orbitView);
  const project = camera(.38 * sin(t * .37) + mx * .48, -.26 + .27 * cos(t * .48) + my * .42);
  const sections = Array.from({ length: 360 }, (_, i) => {
    const a = i * tau / 360, b = a * 3, r = 83 + 34 * cos(b);
    const v = project(r * cos(2 * a + t * .17) * 1.2, r * sin(2 * a + t * .17) * .85, 48 * sin(b));
    return { ...v, a };
  });
  const slices = sections.map(({ p, depth, scale, a }, i) => {
    const before = sections[(i + 359) % 360].p, after = sections[(i + 1) % 360].p;
    const angle = Math.atan2(after[1] - before[1], after[0] - before[0]);
    return { p, depth, a, angle, scale, length: Math.hypot(after[1] - before[1], after[0] - before[0]) / 2 };
  });
  const metal = ctx.createLinearGradient(0, -16, 0, 16);
  for (const [i, color] of ["#ffd197", "#9d490f", "#f28732", "#fff1b9", "#eaa052", "#81370d", "#542713", "#ffbd6a"].entries())
    metal.addColorStop(i / 7, color);
  for (const { p, depth, angle, scale, length, a } of slices.sort((a, b) => a.depth - b.depth)) {
    ctx.save();
    ctx.translate(...p);
    ctx.rotate(angle);
    ctx.scale(1, scale);
    ctx.globalAlpha = 1;
    const w = length + 1.8;
    ctx.fillStyle = "#331607";
    ctx.fillRect(-w / 2, -16, w, 32);
    ctx.fillStyle = metal;
    ctx.globalAlpha = .65 + depth / 295 + .11 * sin(a * 6 - t);
    ctx.fillRect(-w / 2, -16, w, 32);
    ctx.fillStyle = "#fffadd";
    ctx.globalAlpha = .76;
    for (let i = 0; i < 4; i++) {
      const phase = i * PI / 2 + 8 * a - t * 2;
      if (cos(phase) > 0) ctx.fillRect(-w / 2, 14.5 * sin(phase), w, 1.6);
    }
    if ((a * 5 - t * 3) % tau < .095 && sin(a * 5 - t * 3) >= 0) ctx.fillRect(-w / 2, -16, w, 32);
    ctx.restore();
  }
  blockOrbit(ctx, t, ink, true, orbitView);
}

function moduleBase(ctx: Brush, project: Camera, center: Vec, radius: number, ink: string) {
  const [x, y, z] = center;
  const corners = (h: number) => Array.from({ length: 7 }, (_, j) =>
    project(x + radius * cos(j * PI / 3), y - h, z + radius * sin(j * PI / 3)).p);
  const top = corners(10), bottom = corners(0);
  for (let i = 0; i < 6; i++) {
    if (top[i][0] < top[i + 1][0]) continue;
    const wall = [top[i], top[i + 1], bottom[i + 1], bottom[i], top[i]];
    path(ctx, wall, "#0e4747", 1, 1, true);
    path(ctx, wall, ink, .72, 1.4);
  }
  path(ctx, top, "#092b3a", 1, 1, true);
  path(ctx, top, ink, .9, 1.65);
}

function signals(ctx: Brush, t: number, ink: string, mx: number, my: number) {
  const project = camera(.17 * sin(t * .44) + mx * .22, .43 + .11 * my, 1050);
  for (let i = -14; i <= 14; i++) {
    const d = i * 26;
    path(ctx, [project(d, 42, -420).p, project(d, 42, 320).p], ink, .14);
    path(ctx, [project(-450, 42, d).p, project(450, 42, d).p], ink, .14);
  }
  const stations = [[-180, -58], [164, -120], [162, 112], [-124, 134], [0, 0]];
  const hub = project(0, -77, 0).p;
  // Draw the rear sensors first, then the hub, then the foreground pair.
  for (const i of [1, 0, 4, 2, 3]) {
    const [x, z] = stations[i];
    const central = i === 4;
    const height = central ? -77 : -16;
    const top = project(x, height, z).p;
    for (let k = 0; k < 3; k++) {
      const f = (k + t * .94 % 1) / 3, r = 19 + f * (central ? 130 : 68);
      const wave = Array.from({ length: 45 }, (_, j) => project(x + r * cos(j * tau / 44), 40, z + r * sin(j * tau / 44)).p);
      path(ctx, wave, ink, .62 * (1 - f), 1.5);
    }
    moduleBase(ctx, project, [x, 42, z], central ? 50 : 24, ink);
    if (central) {
      for (let k = 0; k < 3; k++)
        moduleBase(ctx, project, [0, 17 - k * 19 + 4 * sin(t * 2 + k), 0], 33 - k * 4, ink);
    }
    path(ctx, [project(x, central ? -32 : 29, z).p, top], ink, .83, 2);
    if (!central) {
      // Each sensor emits a different reading, sampled by a moving packet.
      const phase = t * .6 + i / 4;
      for (let j = -3; j <= 3; j++) {
        const value = 6 + 18 * (.5 + .5 * sin(phase * tau + j * .8 + i));
        const left = x + j * 6;
        path(ctx, [project(left, height - 14, z).p, project(left, height - 14 - value, z).p],
          j ? ink : "#ddfff8", .84, 3.2);
      }
      const route = Array.from({ length: 61 }, (_, j) => {
        const u = j / 60;
        return project(x * (1 - u), height * (1 - u) - 77 * u - 37 * sin(PI * u), z * (1 - u)).p;
      });
      path(ctx, route, ink, .58, 1.4);
      const pulse = Math.floor(phase % 1 * 60);
      path(ctx, route.slice(Math.max(0, pulse - 6), pulse + 1), "#bcffed", .86, 2.8);
      node(ctx, route[pulse], ink, 3.2);
    }
    node(ctx, top, ink, central ? 6.8 : 4);
  }
  ctx.save();
  ctx.translate(hub[0], hub[1] + 70);
  telemetry(ctx, t, ink);
  ctx.restore();
}

function neurons(ctx: Brush, t: number, ink: string, mx: number, my: number) {
  const project = camera(-.37 + .23 * sin(t * .48) + mx * .24, .16 + .1 * cos(t * .33) + my * .15, 1080);
  const progress = (t * 1.55 + 1.3) % 6.5;
  // Input samples and the resulting activation map sit on opposite sides
  // of the network, in parallel planes facing slightly toward the viewer.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 49; i++) {
      const row = Math.floor(i / 7) - 3, col = i % 7 - 3;
      const pixel = (u: number, v: number) => project(side * 251 + u * 6, v * 9, u * 6).p;
      const tile = [pixel(col, row), pixel(col + .76, row), pixel(col + .76, row + .76), pixel(col, row + .76)];
      const signal = side < 0 ? .5 + .5 * sin(t * 2 + i * .77) : Math.exp(-.29 * (row ** 2 + col ** 2));
      const pulse = side < 0 ? progress < 1 : progress > 4.8;
      path(ctx, tile, side < 0 ? "#72cfff" : ink, .13 + signal * (pulse ? .85 : .41), 1, true);
    }
  }
  let previous: Point[] = [];
  [3, 5, 7, 6, 4, 2].forEach((count, layer) => {
    const x = (layer - 2.5) * 79;
    const h = count * 15;
    const active = exp(-(((layer - progress) / .56) ** 2));
    const sheet = [[-h,-56], [h,-56], [h,56], [-h,56], [-h,-56]].map(([y,z]) => project(x, y, z).p);
    path(ctx, sheet, ink, .06 + active * .19, 1, true);
    path(ctx, sheet, ink, .33 + active * .52, 1.2);
    const column: Point[] = [];
    for (let i = 0; i < count * 2; i++) {
      const y = (i % count - (count - 1) / 2) * 29;
      const z = (i < count ? -33 : 33) + 6 * cos(t * 1.6 + layer + i);
      const { p, scale } = project(x, y, z);
      column.push(p);
      previous.forEach((q, j) => {
        const weight = noise(i * 22 + j + layer * 9);
        if (weight < .56) return;
        const pulse = progress - layer + 1;
        path(ctx, [q, p], ink, weight * .34, .92);
        if (pulse > 0 && pulse < 1 && weight > .82) {
          const head: Point = [q[0] + (p[0] - q[0]) * pulse, q[1] + (p[1] - q[1]) * pulse];
          path(ctx, [q, head], "#81dcff", .8, 1.55);
          node(ctx, head, ink, 2.6);
        }
      });
      const r = (3.2 + active * 2.4) * scale;
      node(ctx, p, z > 0 ? ink : "#70cfff", r);
      ctx.beginPath();
      ctx.arc(...p, r * 2, 0, tau);
      ctx.strokeStyle = z > 0 ? ink : "#92dcff";
      ctx.globalAlpha = .5 + active * .49;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    previous = column;
  });
}

export function drawResearchArt(ctx: Brush, scene: Scene, time: number, dark: boolean, mx: number, my: number) {
  ctx.save();
  ctx.clearRect(-300, -150, 600, 300);
  if (scene === "wave") {
    wave(ctx, time, dark, mx, my);
  } else {
    const ink = inks[scene];
    ctx.fillStyle = "#060e1e";
    ctx.fillRect(-300, -150, 600, 300);
    light(ctx, -20, 8, ink, 330, .16);
    ctx.fillStyle = ink;
    for (let i = 0; i < 235; i++) {
      const depth = noise(i);
      ctx.globalAlpha = .12 + depth * .48;
      ctx.fillRect(noise(i + 1) * 620 - 310 - mx * depth * 12, noise(i + 2) * 310 - 155 - my * depth * 8, 1.5, 1.5);
    }
    ctx.translate(7 * mx, 4 * my);
    const scenes = { terrain, network, knot, signals, neurons };
    scenes[scene](ctx, time, ink, mx, my);
  }
  ctx.restore();
}
