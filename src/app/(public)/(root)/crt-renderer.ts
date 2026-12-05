/**
 * The classic studio's CRT: a Canvas 2D compositor draws the terminal as a
 * phosphor intensity image, and one small WebGL quad turns it into a curved,
 * glowing tube (barrel mapping, thin scanlines, bloom, glass reflection,
 * channel-change and power collapse/expand). The compositor only redraws when
 * the terminal changes; the shader pass is one draw call per clock frame.
 * Without WebGL the compositor's canvas is shown directly in colour.
 */
import type { FrameClock, FrameInfo, RenderTier } from "./render-clock";
import type { StudioChannelId } from "./studio-events";
import type { StudioTerminal, TermLine } from "./studio-terminal";

export type CrtMeta = {
  id: StudioChannelId;
  title: string;
  number: string;
  lab: string;
  onAir: string;
  caption: string;
};
export type CrtTone = "green" | "amber";

/** Logical drawing space of the glass (397 × 264 plate px, aspect 1.504). */
const W = 420;
const H = 280;
// System monospace faces only (no font download): SF Mono, Menlo, Cascadia or
// Consolas, then the common Linux and Android faces.
const MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, 'Cascadia Mono', Consolas, 'Roboto Mono', 'DejaVu Sans Mono', 'Liberation Mono', 'Noto Sans Mono', monospace";
/**
 * The terminal is drawn at twice the tube's device resolution, so the barrel
 * mapping samples it at a 2:1 reduction (a box filter) instead of bilinear at
 * fractional offsets, which is what used to soften every stroke.
 */
const SUPERSAMPLE = 2;
const MAX_TEXTURE = 2048;

/** Studio plate size (all four phase plates share one geometry). */
export const PLATE = { width: 1774, height: 887 };
/** CRT glass traced from the plates, in plate pixels (inside the black rim). */
export const CRT_BOX = { x: 700, y: 356, width: 397, height: 264 };

/**
 * The visible glass of the photographed tube: straight edges with rounded
 * corners (r ≈ 14 plate px), as a percentage polygon of {@link CRT_BOX}.
 */
export function crtGlassPolygon() {
  const { width: bw, height: bh } = CRT_BOX;
  const r = 14;
  const points: [number, number][] = [];
  const corner = (cx: number, cy: number, from: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = ((from + i * 15) * Math.PI) / 180;
      points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  corner(r, r, 180);
  corner(bw - r, r, 270);
  corner(bw - r, bh - r, 0);
  corner(r, bh - r, 90);
  const pct = (value: number) => `${(value * 100).toFixed(2)}%`;
  return `polygon(${points.map(([px, py]) => `${pct(px / bw)} ${pct(py / bh)}`).join(", ")})`;
}

// Lucide (ISC) icon geometry for the channel glyphs, matching the cards.
type IconOp =
  | string
  | { rect: [number, number, number, number, number] }
  | { circle: [number, number, number] };
const icons: Record<StudioChannelId, IconOp[]> = {
  cyber: [
    "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
    "m9 12 2 2 4-4",
  ],
  software: ["m18 16 4-4-4-4", "m6 8-4 4 4 4", "m14.5 4-5 16"],
  network: [
    { rect: [16, 16, 6, 6, 1] },
    { rect: [2, 16, 6, 6, 1] },
    { rect: [9, 2, 6, 6, 1] },
    "M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3",
    "M12 12V8",
  ],
  crypto: [
    "M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z",
    { circle: [16.5, 7.5, 0.5] },
  ],
  research: [
    "M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4",
    "M14 13.12c0 2.38 0 6.38-1 8.88",
    "M17.29 21.02c.12-.6.43-2.3.5-3.02",
    "M2 12a10 10 0 0 1 18-6",
    "M21.8 16c.2-2 .131-5.354 0-6",
    "M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2",
    "M8.65 22c.21-.66.45-1.32.57-2",
    "M9 6.8a6 6 0 0 1 9 5.2v2",
  ],
  insights: [{ circle: [12, 16, 1] }, { rect: [3, 10, 18, 12, 2] }, "M7 10V7a5 5 0 0 1 10 0v3"],
  terminal: ["m7 11 2-2-2-2", "M11 13h4", { rect: [3, 3, 18, 18, 2] }],
};
const iconPaths = new Map<StudioChannelId, Path2D>();
function iconPath(id: StudioChannelId) {
  let path = iconPaths.get(id);
  if (path) return path;
  path = new Path2D();
  for (const op of icons[id]) {
    if (typeof op === "string") path.addPath(new Path2D(op));
    else if ("rect" in op) {
      const [x, y, w, h, r] = op.rect;
      path.roundRect(x, y, w, h, r);
    } else {
      const [cx, cy, r] = op.circle;
      path.moveTo(cx + r, cy);
      path.arc(cx, cy, r, 0, Math.PI * 2);
    }
  }
  iconPaths.set(id, path);
  return path;
}

const intensity: Record<TermLine["kind"], number> = {
  cmd: 1,
  out: 0.74,
  ok: 0.9,
  warn: 1,
  dim: 0.5,
};
const tints: Record<CrtTone, [number, number, number]> = {
  green: [0.36, 1, 0.55],
  amber: [1, 0.64, 0.18],
};

type Layout = {
  header: number;
  headerSize: number;
  titleY: number;
  titleSize: number;
  box: [number, number, number, number];
  rowY: number;
  rowH: number;
  rows: number;
  mono: number;
  statusY: number;
  statusSize: number;
  footerY: number;
  footerSize: number;
};
const regular: Layout = {
  header: 29,
  headerSize: 12.5,
  titleY: 54,
  titleSize: 19,
  box: [24, 64, 372, 164],
  rowY: 86,
  rowH: 21.5,
  rows: 6,
  mono: 15.5,
  statusY: 219,
  statusSize: 10.5,
  footerY: 252,
  footerSize: 12.5,
};
// Phones: the glass is under 170 CSS px wide, so fewer, larger rows.
const compact: Layout = {
  header: 31,
  headerSize: 14,
  titleY: 59,
  titleSize: 21,
  box: [24, 69, 372, 162],
  rowY: 96,
  rowH: 25,
  rows: 5,
  mono: 19,
  statusY: 0,
  statusSize: 0,
  footerY: 258,
  footerSize: 13,
};

/** Draws one terminal frame. `mono` = white intensities for the shader. */
class Compositor {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sans = "Inter, ui-sans-serif, system-ui, sans-serif";
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
    const family = getComputedStyle(canvas).fontFamily;
    if (family) this.sans = family;
  }

  draw(
    view: ReturnType<StudioTerminal["view"]>,
    meta: CrtMeta,
    options: {
      mono: boolean;
      tone: CrtTone;
      cursor: boolean;
      dot: boolean;
      compact: boolean;
      time: number;
      flash: number;
    },
  ) {
    const { ctx, canvas } = this;
    const L = options.compact ? compact : regular;
    const [tr, tg, tb] = tints[options.tone];
    const paint = (level: number) => {
      if (options.mono) {
        const v = Math.round(255 * level);
        return `rgb(${v} ${v} ${v})`;
      }
      // Fallback: phosphor colour with a whitish core for the brightest text.
      const core = Math.max(0, level - 0.8) * 2.2;
      const channel = (t: number) => Math.round(255 * Math.min(1, level * t + core * (1 - t)));
      return `rgb(${channel(tr)} ${channel(tg)} ${channel(tb)})`;
    };
    const sy = canvas.height / H;
    // Baselines on whole texture pixels keep horizontal strokes from straddling rows.
    const snap = (y: number) => Math.round(y * sy) / sy;
    ctx.setTransform(canvas.width / W, 0, 0, sy, 0, 0);
    ctx.fillStyle = options.mono ? "#000" : "#030806";
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "alphabetic";
    ctx.letterSpacing = "0px";

    // Header: live dot, lab label, channel number.
    if (options.dot) {
      ctx.fillStyle = paint(1);
      ctx.beginPath();
      ctx.arc(29, L.header - L.headerSize * 0.36, L.headerSize * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = `700 ${L.headerSize}px ${this.sans}`;
    ctx.letterSpacing = `${L.headerSize * 0.09}px`;
    ctx.fillStyle = paint(0.95);
    ctx.textAlign = "left";
    ctx.fillText(meta.lab, 29 + L.headerSize * 0.7, snap(L.header));
    ctx.textAlign = "right";
    ctx.fillText(`CH / ${meta.number}`, 396, snap(L.header));

    // Title row: icon, channel name, on-air tag.
    const iconSize = L.titleSize * 0.95;
    ctx.save();
    ctx.translate(26, L.titleY - iconSize * 0.86);
    ctx.scale(iconSize / 24, iconSize / 24);
    ctx.strokeStyle = paint(0.95);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(iconPath(meta.id));
    ctx.restore();
    ctx.letterSpacing = "0px";
    ctx.textAlign = "left";
    ctx.font = `700 ${L.titleSize}px ${this.sans}`;
    ctx.fillStyle = paint(1);
    const onAirWidth = options.compact ? 0 : 104;
    let title = meta.title;
    while (title.length > 4 && ctx.measureText(title).width > 396 - 32 - iconSize - onAirWidth)
      title = title.slice(0, -2);
    if (title !== meta.title) title = `${title.trimEnd()}…`;
    ctx.fillText(title, 30 + iconSize, snap(L.titleY));
    if (!options.compact) {
      ctx.font = `700 10px ${this.sans}`;
      ctx.letterSpacing = "0.8px";
      ctx.textAlign = "right";
      ctx.fillStyle = paint(0.66);
      ctx.fillText(meta.onAir, 396, snap(L.titleY - 1));
    }

    // Terminal box.
    const [bx, by, bw, bh] = L.box;
    ctx.strokeStyle = paint(0.5);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 4);
    ctx.stroke();

    // Subtle animated phosphor telemetry sweep along the top edge of the terminal box.
    if (!options.compact) {
      const sweepPos = ((options.time * 0.28) % 1) * (bw - 44);
      ctx.fillStyle = paint(0.75);
      ctx.fillRect(bx + 12 + sweepPos, by - 0.6, 20, 1.4);
      ctx.fillStyle = paint(0.28);
      ctx.fillRect(bx + 6 + sweepPos, by - 0.5, 32, 1.1);
    }

    ctx.letterSpacing = "0px";
    ctx.textAlign = "left";
    ctx.font = `500 ${L.mono}px ${MONO}`;
    const charWidth = ctx.measureText("M").width || L.mono * 0.6;
    const maxChars = Math.max(8, Math.floor((bw - 22) / charWidth));
    const rows: { text: string; kind: TermLine["kind"] }[] = [];
    // Wrap like a terminal, preferring the last space of each row.
    const wrap = (text: string, kind: TermLine["kind"]) => {
      const parts = [];
      let rest = text;
      while (rest.length > maxChars) {
        const space = rest.lastIndexOf(" ", maxChars);
        const cut = space > maxChars * 0.5 ? space : maxChars;
        parts.push({ text: rest.slice(0, cut), kind });
        rest = `  ${rest.slice(cut).trimStart()}`;
      }
      parts.push({ text: rest, kind });
      return parts;
    };
    const liveRows = view.live === null ? [] : wrap(view.live, "cmd");
    const room = L.rows - liveRows.length;
    for (let i = view.lines.length - 1; i >= 0 && rows.length < room; i--) {
      const wrapped = wrap(view.lines[i].text, view.lines[i].kind);
      rows.unshift(...wrapped.slice(Math.max(0, wrapped.length - (room - rows.length))));
    }
    rows.push(...liveRows.slice(-L.rows));
    const textX = bx + 11;
    rows.forEach((row, index) => {
      const isNewest = index === rows.length - 1 && view.live === null;
      const boost = isNewest ? options.flash * 0.14 : 0;
      ctx.fillStyle = paint(Math.min(1, intensity[row.kind] + boost));
      ctx.font = `${row.kind === "cmd" || row.kind === "warn" ? 600 : 500} ${L.mono}px ${MONO}`;
      ctx.fillText(row.text, textX, snap(L.rowY + index * L.rowH));
    });
    if (view.live !== null && options.cursor) {
      const last = rows[rows.length - 1];
      const index = rows.length - 1;
      const x = textX + (last ? last.text.length : 0) * charWidth + 1;
      ctx.fillStyle = paint(0.95);
      ctx.fillRect(
        Math.min(x, bx + bw - 10),
        snap(L.rowY + index * L.rowH) - L.mono * 0.78,
        charWidth * 0.62,
        L.mono * 0.92,
      );
    }

    // Status strip with the channel's indicators + live phosphor mini-visualizer.
    if (L.statusSize) {
      ctx.fillStyle = paint(0.22);
      ctx.fillRect(bx + 8, L.statusY - 17, bw - 16, 1);
      ctx.font = `600 ${L.statusSize}px ${MONO}`;
      ctx.fillStyle = paint(0.68);
      const maxStatusW = bw - 116;
      let statusText = view.status;
      while (statusText.length > 8 && ctx.measureText(statusText).width > maxStatusW) {
        statusText = `${statusText.slice(0, -2)}…`;
      }
      ctx.fillText(statusText, textX, snap(L.statusY));

      // Live channel-specific telemetry scope on the right side of the status strip.
      this.drawScope(meta.id, bx + bw - 96, L.statusY - 13, 86, 14, options.time, paint);
    }

    // Footer: caption and live animated signal bars + TX/RX pulse.
    ctx.font = `700 ${L.footerSize}px ${this.sans}`;
    ctx.letterSpacing = `${L.footerSize * 0.11}px`;
    ctx.fillStyle = paint(0.86);
    ctx.fillText(meta.caption, 26, snap(L.footerY));
    ctx.letterSpacing = "0px";
    const txGlow = 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(options.time * 5.2));
    ctx.fillStyle = paint(txGlow);
    ctx.beginPath();
    ctx.arc(361, L.footerY - L.footerSize * 0.34, 2.2, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const wave = 0.82 + 0.22 * Math.sin(options.time * 3.4 + i * 1.15);
      const h = L.footerSize * (0.34 + i * 0.21) * wave;
      ctx.fillStyle = paint(i < 3 ? 0.92 : 0.48 + 0.36 * (0.5 + 0.5 * Math.sin(options.time * 2.7)));
      ctx.fillRect(370 + i * 7, L.footerY - h, 3.8, h);
    }
  }

  private drawScope(
    id: StudioChannelId,
    x: number,
    y: number,
    w: number,
    h: number,
    t: number,
    paint: (level: number) => string,
  ) {
    const { ctx } = this;
    ctx.save();
    ctx.strokeStyle = paint(0.24);
    ctx.lineWidth = 0.8;
    ctx.strokeRect(x, y, w, h);

    if (id === "cyber") {
      // Mini IDS radar + live anomaly waveform.
      const cx = x + 9;
      const cy = y + h / 2;
      const r = 5.2;
      ctx.strokeStyle = paint(0.55);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      const ang = t * 2.8;
      ctx.strokeStyle = paint(0.98);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      ctx.stroke();

      ctx.strokeStyle = paint(0.88);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i <= 22; i++) {
        const px = x + 19 + (i / 22) * (w - 22);
        const spike = Math.sin(i * 0.9 - t * 6.5) * Math.cos(i * 0.35 + t * 2.1);
        const py = y + h / 2 + spike * (h * 0.36);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (id === "crypto") {
      // Live SHA-256 / AES cipher block diffusion matrix (3 × 12 cells).
      const cols = 12;
      const rows = 3;
      const cw = (w - 6) / cols;
      const ch = (h - 4) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const hash = Math.sin((c + 1) * 12.9898 + (r + 1) * 78.233 + Math.floor(t * 7) * 0.73);
          const bit = hash - Math.floor(hash);
          const sweep = 0.5 + 0.5 * Math.sin(t * 4.2 - c * 0.45);
          ctx.fillStyle = paint(bit > 0.45 ? 0.28 + sweep * 0.68 : 0.12);
          ctx.fillRect(x + 3 + c * cw + 0.7, y + 2 + r * ch + 0.6, cw - 1.4, ch - 1.2);
        }
      }
    } else if (id === "network") {
      // Multi-band live packet throughput spectrum analyzer.
      const bars = 12;
      const bw = (w - 8) / bars;
      for (let i = 0; i < bars; i++) {
        const mag =
          0.22 +
          0.74 *
            Math.abs(Math.sin(t * 4.4 + i * 0.72) * Math.cos(t * 1.9 - i * 0.41));
        const bh = Math.max(2, mag * (h - 3));
        ctx.fillStyle = paint(0.45 + mag * 0.52);
        ctx.fillRect(x + 4 + i * bw, y + h - 1.5 - bh, bw - 1.8, bh);
      }
    } else if (id === "software") {
      // SAST / CI pipeline scanning blocks.
      const cells = 10;
      const cw = (w - 8) / cells;
      const head = (t * 4.6) % cells;
      for (let i = 0; i < cells; i++) {
        const dist = ((head - i) % cells + cells) % cells;
        const level = dist < 1.3 ? 1 : dist < 4 ? 0.68 : 0.24;
        ctx.fillStyle = paint(level);
        ctx.fillRect(x + 4 + i * cw, y + 3, cw - 2, h - 6);
      }
    } else if (id === "research") {
      // Convergence oscilloscope curve with moving cursor.
      ctx.strokeStyle = paint(0.85);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const px = x + 3 + u * (w - 6);
        const env = Math.exp(-u * 1.6);
        const py = y + h - 2.5 - (1 - env * (0.55 + 0.45 * Math.cos(u * 10 - t * 3.8))) * (h - 5);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      const dotU = (t * 0.35) % 1;
      ctx.fillStyle = paint(1);
      ctx.fillRect(x + 2 + dotU * (w - 6), y + 2, 1.5, h - 4);
    } else if (id === "insights") {
      // Connected citation graph nodes with traveling pulse.
      const pts: [number, number][] = [
        [x + 8, y + h * 0.65],
        [x + 26, y + h * 0.3],
        [x + 44, y + h * 0.72],
        [x + 62, y + h * 0.32],
        [x + 78, y + h * 0.58],
      ];
      ctx.strokeStyle = paint(0.42);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      const activeIdx = Math.floor(t * 2.5) % pts.length;
      pts.forEach(([px, py], idx) => {
        ctx.fillStyle = paint(idx === activeIdx ? 1 : 0.58);
        ctx.beginPath();
        ctx.arc(px, py, idx === activeIdx ? 2.4 : 1.5, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      // Interactive shell equalizer.
      const bars = 10;
      const bw = (w - 8) / bars;
      for (let i = 0; i < bars; i++) {
        const mag = 0.25 + 0.68 * (0.5 + 0.5 * Math.sin(t * 5.1 + i * 0.95));
        const bh = Math.max(2, mag * (h - 3));
        ctx.fillStyle = paint(0.45 + mag * 0.5);
        ctx.fillRect(x + 4 + i * bw, y + h - 1.5 - bh, bw - 2, bh);
      }
    }
    ctx.restore();
  }
}

const VERT = `attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uGlowTex;
uniform float uTime;
uniform float uSwitch;
uniform vec2 uScale;
uniform float uBeam;
uniform float uDot;
uniform float uOn;
uniform vec3 uTint;
uniform float uMotion;
uniform float uGlow;
uniform float uAmbient;
uniform vec2 uRes;
uniform float uScanDepth;
uniform float uRatio;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = vUv - 0.5;
  vec2 pa = p * vec2(1.0, 0.665);
  float r2 = dot(pa, pa);
  // Slight barrel mapping of a convex tube; 1:1 at the centre.
  vec2 q = p * (1.0 + 0.16 * r2);
  float sw = uSwitch > 0.0 ? sin(uSwitch * 3.14159) : 0.0;
  vec2 uv = q / uScale + 0.5;
  if (sw > 0.0) {
    float band = floor(uv.y * 72.0);
    uv.x += (hash(vec2(band, floor(uTime * 40.0))) - 0.5) * 0.035 * sw * sw;
    if (uSwitch > 0.5) uv.y += (1.0 - uSwitch) * 0.12;
  }
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  vec3 col = vec3(0.0);
  if (uOn > 0.5) {
    // The strokes: one tap of the supersampled terminal (a clean 2:1 reduction).
    float l = texture2D(uTex, uv).r * inside;
    // The halo: a separately blurred copy, so it glows behind the glyphs
    // instead of smearing offset copies over them.
    float g = 0.0;
    if (uGlow > 0.0) {
      vec2 o = vec2(1.4, 1.0) / vec2(140.0, 94.0);
      g = texture2D(uGlowTex, uv).r * 0.55;
      g += (texture2D(uGlowTex, uv + o).r + texture2D(uGlowTex, uv - o).r
        + texture2D(uGlowTex, uv + vec2(o.x, -o.y)).r + texture2D(uGlowTex, uv + vec2(-o.x, o.y)).r) * 0.1125;
      g *= inside;
    }
    // Scanlines locked to whole device pixels (period 3), following the
    // curvature; bright strokes widen the beam and fill the gaps, as on a tube.
    float line = gl_FragCoord.y + (q.y - p.y) * uRes.y;
    float scan = 1.0 - uScanDepth * (0.5 + 0.5 * cos(line * 2.0943951)) * (1.0 - 0.7 * smoothstep(0.35, 1.0, l));
    float e = l * scan + g * uGlow * 0.8;
    e += 0.11 * inside * (1.0 - r2 * 2.6);
    if (sw > 0.0) e = mix(e, hash(floor(gl_FragCoord.xy / max(uRatio, 1.0)) + fract(uTime * 7.0)) * 0.5, sw * 0.62);
    if (uMotion > 0.0) {
      e *= 1.0 + (hash(vec2(floor(uTime * 60.0), 3.0)) - 0.5) * 0.024;
      float roll = 1.0 - fract(uTime * 0.11);
      e *= 1.0 + 0.05 * smoothstep(0.07, 0.0, abs(uv.y - roll));
    }
    e *= uBeam;
    col = uTint * e + vec3(0.88, 1.0, 0.9) * smoothstep(0.8, 1.3, e) * 0.32;
    if (uScale.y < 0.12) {
      float hx = max(0.5 * uScale.x, 0.002);
      float hy = max(0.5 * uScale.y, 0.004);
      float beam = exp(-(q.y * q.y) / (hy * hy) * 1.4) * (1.0 - smoothstep(hx * 0.8, hx + 0.012, abs(q.x)));
      col += mix(uTint, vec3(1.0), 0.6) * beam * 1.25;
    }
  }
  if (uDot > 0.0) col += mix(uTint, vec3(1.0), 0.7) * exp(-r2 / 0.0007) * uDot;
  // Glass: dark tube face, soft edge falloff under the bezel, room reflection.
  float d = pow(pow(abs(p.x * 2.0), 6.0) + pow(abs(p.y * 2.0), 6.0), 1.0 / 6.0);
  vec3 glass = vec3(0.03, 0.04, 0.037) * (1.0 - 0.4 * d * d);
  col = (glass + col) * mix(0.42, 1.0, smoothstep(1.02, 0.74, d));
  float spec = exp(-(pow((p.x + 0.2) / 0.3, 2.0) + pow((p.y - 0.31) / 0.09, 2.0))) * 0.06;
  float sheen = 0.03 * smoothstep(-0.5, 0.5, p.y) * (1.0 - d * 0.6);
  float rim = smoothstep(0.86, 0.98, d) * smoothstep(0.0, 0.5, p.y) * 0.05;
  col += vec3(1.0, 0.97, 0.92) * (spec + sheen + rim) * uAmbient;
  gl_FragColor = vec4(col, 1.0);
}`;

type Gl = {
  gl: WebGLRenderingContext;
  texture: WebGLTexture;
  glow: WebGLTexture;
  u: Record<string, WebGLUniformLocation | null>;
};

const glCache = new WeakMap<HTMLCanvasElement, Gl>();
function createGl(canvas: HTMLCanvasElement): Gl | null {
  const cached = glCache.get(canvas);
  if (cached && !cached.gl.isContextLost()) return cached;
  const made = buildGl(canvas);
  if (made) glCache.set(canvas, made);
  return made;
}

function buildGl(canvas: HTMLCanvasElement): Gl | null {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
    console.warn("CRT shader unavailable; using the 2D screen.", gl.getShaderInfoLog(s));
    return null;
  };
  const vs = shader(gl.VERTEX_SHADER, VERT);
  const fs = shader(gl.FRAGMENT_SHADER, FRAG);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const makeTexture = (unit: number) => {
    const t = gl.createTexture();
    if (!t) return null;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const glow = makeTexture(1);
  const texture = makeTexture(0);
  if (!texture || !glow) return null;
  const names = [
    "uTex",
    "uGlowTex",
    "uTime",
    "uSwitch",
    "uScale",
    "uBeam",
    "uDot",
    "uOn",
    "uTint",
    "uMotion",
    "uGlow",
    "uAmbient",
    "uRes",
    "uScanDepth",
    "uRatio",
  ];
  const u = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));
  gl.uniform1i(u.uTex, 0);
  gl.uniform1i(u.uGlowTex, 1);
  return { gl, texture, glow, u };
}

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const SWITCH_S = 0.34;
const POWER_OFF_S = 0.55;
const POWER_ON_S = 0.7;

export type CrtControllerOptions = {
  container: HTMLElement;
  glCanvas: HTMLCanvasElement;
  textCanvas: HTMLCanvasElement;
  clock: FrameClock;
  terminal: StudioTerminal;
  /** Called on every clock frame in which the terminal buffer changed. */
  onTerminalChange?: () => void;
};

/**
 * Owns the CRT rendering for one screen. All animation runs inside a single
 * stage of the studio's shared {@link FrameClock}; React only calls setters.
 */
export class CrtController {
  private opts: CrtControllerOptions;
  private compositor: Compositor;
  private gl: Gl | null;
  private removeStage: () => void;
  private removeTier: () => void;
  private resize: ResizeObserver;
  private meta: CrtMeta | null = null;
  private pendingMeta: CrtMeta | null = null;
  private tone: CrtTone = "green";
  private motion = true;
  private ambient = 1;
  private time = 0;
  private dirty = true;
  private compact = false;
  private seenVersion = -1;
  private cursorOn = true;
  private dotOn = true;
  private scopeTick = -1;
  private flash = 0;
  private switchT = -1;
  private power: "on" | "off" | "turning-on" | "turning-off" = "on";
  private powerT = 0;
  private width = 0;
  private height = 0;
  private ratio = 1;
  private lost = false;
  /** The phosphor halo: a small blurred copy of the terminal (140 × 94). */
  private glowCanvas: HTMLCanvasElement;
  private glowCtx: CanvasRenderingContext2D | null;

  constructor(opts: CrtControllerOptions) {
    this.opts = opts;
    this.compositor = new Compositor(opts.textCanvas);
    this.glowCanvas = document.createElement("canvas");
    this.glowCanvas.width = 140;
    this.glowCanvas.height = 94;
    this.glowCtx = this.glowCanvas.getContext("2d", { alpha: false });
    this.gl = createGl(opts.glCanvas);
    opts.container.dataset.renderer = this.gl ? "webgl" : "canvas";
    opts.glCanvas.addEventListener("webglcontextlost", this.onLost);
    this.resize = new ResizeObserver(() => this.measure());
    this.resize.observe(opts.container);
    this.measure();
    this.removeStage = opts.clock.add(20, this.frame);
    this.removeTier = opts.clock.onTier(() => {
      this.width = 0;
      this.measure();
    });
  }

  private onLost = (event: Event) => {
    // Keep the screen alive on the 2D canvas; a reload brings WebGL back.
    event.preventDefault();
    this.lost = true;
    this.gl = null;
    this.opts.container.dataset.renderer = "canvas";
    this.dirty = true;
    this.opts.clock.invalidate();
  };

  private measure() {
    const rect = this.opts.container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // The tube is small (about 190 CSS px on desktop, 85 on phones) and the
    // shader is one cheap pass, so every tier renders at the full device ratio:
    // a CSS-upscaled canvas would blur the text. Low only loses supersampling.
    const tier: RenderTier = this.opts.clock.tier;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const width = Math.round(rect.width * ratio);
    const height = Math.round(rect.height * ratio);
    this.compact = rect.width < 170;
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.opts.glCanvas.width = width;
    this.opts.glCanvas.height = height;
    // Supersampled terminal texture (the 2D fallback shows it at device size).
    const factor = this.gl
      ? Math.min(tier === "low" ? 1.5 : SUPERSAMPLE, MAX_TEXTURE / Math.max(width, height))
      : 1;
    this.opts.textCanvas.width = Math.round(width * factor);
    this.opts.textCanvas.height = Math.round(height * factor);
    this.dirty = true;
    this.opts.clock.invalidate();
  }

  /** Channel metadata. While switching, the swap happens behind the static burst. */
  setMeta(meta: CrtMeta, animate: boolean) {
    const changed = this.meta && this.meta.id !== meta.id;
    if (changed && animate && this.motion && this.power === "on" && this.opts.clock.isRunning) {
      this.pendingMeta = meta;
      this.switchT = 0;
    } else {
      this.meta = meta;
      this.pendingMeta = null;
      this.dirty = true;
    }
    this.opts.clock.invalidate();
  }

  setTone(tone: CrtTone) {
    if (tone === this.tone) return;
    this.tone = tone;
    this.dirty = true;
    this.opts.clock.invalidate();
  }

  /** `motion` false = reduced motion: no flicker, rolling band or transitions. */
  setMotion(motion: boolean) {
    this.motion = motion;
    this.dirty = true;
    this.opts.clock.invalidate();
  }

  setAmbient(value: number) {
    this.ambient = value;
    this.opts.clock.invalidate();
  }

  setPower(on: boolean) {
    const current = this.power === "on" || this.power === "turning-on";
    if (on === current) return;
    const animate = this.motion && this.opts.clock.isRunning;
    this.power = animate ? (on ? "turning-on" : "turning-off") : on ? "on" : "off";
    this.powerT = 0;
    this.dirty = true;
    this.opts.clock.invalidate();
  }

  /** Redraw on the next frame (terminal changed while the clock is paused). */
  invalidate() {
    this.opts.clock.invalidate();
  }

  dispose() {
    this.removeStage();
    this.removeTier();
    this.resize.disconnect();
    this.opts.glCanvas.removeEventListener("webglcontextlost", this.onLost);
    // The canvas (and its context) may be reused by a remount, so the context
    // is not force-lost here; it goes away with the canvas element.
    this.gl = null;
  }

  private frame = (frame: FrameInfo) => {
    const dt = frame.dt;
    const { terminal } = this.opts;
    const animating = this.motion && dt > 0;
    if (animating) this.time += dt;
    const powered = this.power === "on" || this.power === "turning-on";
    if (powered && animating) terminal.tick(dt * 1000);
    if (terminal.version !== this.seenVersion) {
      this.seenVersion = terminal.version;
      this.flash = 1;
      this.dirty = true;
      this.opts.onTerminalChange?.();
    }
    if (animating && this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 2.8);
    }
    const cursor = !this.motion || Math.floor(this.time * 1.9) % 2 === 0;
    const dot = !this.motion || Math.floor(this.time * 1.1) % 2 === 0;
    const scopeHz = frame.tier === "low" ? 4 : 10;
    const nextScopeTick = !this.motion || !powered ? -1 : Math.floor(this.time * scopeHz);
    if (cursor !== this.cursorOn || dot !== this.dotOn || nextScopeTick !== this.scopeTick) {
      this.cursorOn = cursor;
      this.dotOn = dot;
      this.scopeTick = nextScopeTick;
      this.dirty = true;
    }

    // Channel change: hold the old picture, swap behind the static burst.
    let switchValue = 0;
    if (this.switchT >= 0) {
      this.switchT += dt / SWITCH_S;
      if (this.pendingMeta && this.switchT >= 0.45) {
        this.meta = this.pendingMeta;
        this.pendingMeta = null;
        this.dirty = true;
      }
      if (this.switchT >= 1 || !animating) {
        this.switchT = -1;
        if (this.pendingMeta) {
          this.meta = this.pendingMeta;
          this.pendingMeta = null;
          this.dirty = true;
        }
      } else switchValue = this.switchT;
    }

    // Power: collapse to a line, then a dot (off); dot, line, raster (on).
    let scaleX = 1;
    let scaleY = 1;
    let beam = 1;
    let dotLevel = 0;
    let on = this.power !== "off";
    if (this.power === "turning-off") {
      this.powerT += dt / POWER_OFF_S;
      const t = this.powerT;
      if (t < 0.5) {
        scaleY = lerp(1, 0.006, ease(t / 0.5));
        beam = 1 + 1.6 * (t / 0.5);
      } else if (t < 0.8) {
        scaleY = 0.006;
        scaleX = lerp(1, 0.004, ease((t - 0.5) / 0.3));
        beam = 2.6;
      } else {
        on = false;
        dotLevel = Math.max(0, 1 - (t - 0.8) / 0.2) * 0.9;
      }
      if (t >= 1 || !animating) this.power = "off";
    } else if (this.power === "turning-on") {
      this.powerT += dt / POWER_ON_S;
      const t = this.powerT;
      if (t < 0.18) {
        on = false;
        dotLevel = t / 0.18;
      } else if (t < 0.42) {
        scaleY = 0.006;
        scaleX = lerp(0.004, 1, ease((t - 0.18) / 0.24));
        dotLevel = Math.max(0, 1 - (t - 0.18) / 0.12);
        beam = 2.4;
      } else {
        const k = (t - 0.42) / 0.58;
        scaleY = lerp(0.006, 1, ease(k));
        beam = lerp(2.2, 1, ease(k));
      }
      if (t >= 1 || !animating) this.power = "on";
    }
    if (this.power === "on") {
      scaleX = 1;
      scaleY = 1;
      beam = 1;
      dotLevel = 0;
      on = true;
    }
    if (this.power === "off") {
      on = false;
      dotLevel = 0;
    }

    if (!this.width || !this.meta) return;
    const gl = this.gl;
    // During a channel switch the old picture stays on the tube until the swap.
    if (this.dirty && !this.pendingMeta) {
      this.dirty = false;
      this.compositor.draw(terminal.view(), this.meta, {
        mono: Boolean(gl),
        tone: this.tone,
        cursor: this.cursorOn,
        dot: this.dotOn,
        compact: this.compact,
        time: this.time,
        flash: this.flash,
      });
      if (gl) {
        const g = gl.gl;
        g.activeTexture(g.TEXTURE0);
        g.bindTexture(g.TEXTURE_2D, gl.texture);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, this.opts.textCanvas);
        // The halo: downscale (and blur, where canvas filters exist) once per change.
        const glow = this.glowCtx;
        if (glow) {
          glow.imageSmoothingQuality = "high";
          glow.filter = "blur(1.6px)";
          glow.drawImage(this.opts.textCanvas, 0, 0, this.glowCanvas.width, this.glowCanvas.height);
          glow.filter = "none";
          g.activeTexture(g.TEXTURE1);
          g.bindTexture(g.TEXTURE_2D, gl.glow);
          g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, this.glowCanvas);
          g.activeTexture(g.TEXTURE0);
        }
      }
    }
    if (!gl) {
      this.opts.container.dataset.power = on ? "on" : "off";
      return;
    }
    const { u } = gl;
    const g = gl.gl;
    g.viewport(0, 0, this.width, this.height);
    g.uniform2f(u.uRes, this.width, this.height);
    g.uniform1f(u.uRatio, this.ratio);
    // Lighter scanlines where the tube has few device pixels per text row.
    g.uniform1f(u.uScanDepth, this.ratio >= 1.5 ? 0.16 : 0.09);
    g.uniform1f(u.uTime, this.time);
    g.uniform1f(u.uSwitch, switchValue);
    g.uniform2f(u.uScale, scaleX, scaleY);
    g.uniform1f(u.uBeam, beam);
    g.uniform1f(u.uDot, dotLevel);
    g.uniform1f(u.uOn, on ? 1 : 0);
    g.uniform3fv(u.uTint, tints[this.tone]);
    g.uniform1f(u.uMotion, this.motion && dt > 0 ? 1 : 0);
    g.uniform1f(u.uGlow, this.compact ? 0.5 : frame.tier === "low" ? 0.75 : 1);
    g.uniform1f(u.uAmbient, this.ambient);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  };

  get usingWebGl() {
    return Boolean(this.gl) && !this.lost;
  }
}
