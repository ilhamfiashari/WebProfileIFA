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
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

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
    options: { mono: boolean; tone: CrtTone; cursor: boolean; dot: boolean; compact: boolean },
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
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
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
    ctx.fillText(meta.lab, 29 + L.headerSize * 0.7, L.header);
    ctx.textAlign = "right";
    ctx.fillText(`CH / ${meta.number}`, 396, L.header);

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
    ctx.fillText(title, 30 + iconSize, L.titleY);
    if (!options.compact) {
      ctx.font = `700 10px ${this.sans}`;
      ctx.letterSpacing = "0.8px";
      ctx.textAlign = "right";
      ctx.fillStyle = paint(0.66);
      ctx.fillText(meta.onAir, 396, L.titleY - 1);
    }

    // Terminal box.
    const [bx, by, bw, bh] = L.box;
    ctx.strokeStyle = paint(0.5);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 4);
    ctx.stroke();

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
      ctx.fillStyle = paint(intensity[row.kind]);
      ctx.font = `${row.kind === "cmd" || row.kind === "warn" ? 600 : 500} ${L.mono}px ${MONO}`;
      ctx.fillText(row.text, textX, L.rowY + index * L.rowH);
    });
    if (view.live !== null && options.cursor) {
      const last = rows[rows.length - 1];
      const index = rows.length - 1;
      const x = textX + (last ? last.text.length : 0) * charWidth + 1;
      ctx.fillStyle = paint(0.95);
      ctx.fillRect(
        Math.min(x, bx + bw - 10),
        L.rowY + index * L.rowH - L.mono * 0.78,
        charWidth * 0.62,
        L.mono * 0.92,
      );
    }

    // Status strip with the channel's indicators.
    if (L.statusSize) {
      ctx.fillStyle = paint(0.2);
      ctx.fillRect(bx + 8, L.statusY - 17, bw - 16, 1);
      ctx.font = `600 ${L.statusSize}px ${MONO}`;
      ctx.fillStyle = paint(0.64);
      ctx.fillText(view.status, textX, L.statusY);
    }

    // Footer: caption and signal bars.
    ctx.font = `700 ${L.footerSize}px ${this.sans}`;
    ctx.letterSpacing = `${L.footerSize * 0.11}px`;
    ctx.fillStyle = paint(0.86);
    ctx.fillText(meta.caption, 26, L.footerY);
    ctx.letterSpacing = "0px";
    for (let i = 0; i < 4; i++) {
      const h = L.footerSize * (0.35 + i * 0.22);
      ctx.fillStyle = paint(i < 3 ? 0.9 : 0.45);
      ctx.fillRect(370 + i * 7, L.footerY - h, 3.8, h);
    }
  }
}

const VERT = `attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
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
uniform float uScan;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float lum(vec2 uv) { return texture2D(uTex, uv).r; }
void main() {
  vec2 p = vUv - 0.5;
  vec2 pa = p * vec2(1.0, 0.665);
  float r2 = dot(pa, pa);
  // Slight barrel mapping of a convex tube; 1:1 at the centre keeps text sharp.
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
    float l = lum(uv) * inside;
    float g = 0.0;
    if (uGlow > 0.0) {
      vec2 a = uTexel * 1.6;
      vec2 b = uTexel * 5.0;
      g = lum(uv + vec2(a.x, 0.0)) + lum(uv - vec2(a.x, 0.0)) + lum(uv + vec2(0.0, a.y)) + lum(uv - vec2(0.0, a.y));
      g += 0.7 * (lum(uv + b) + lum(uv - b) + lum(uv + vec2(b.x, -b.y)) + lum(uv + vec2(-b.x, b.y)));
      g = g / 6.8 * inside;
    }
    float scan = 1.0 - 0.17 * (0.5 + 0.5 * cos(uv.y * uScan * 6.28318));
    float e = l * scan + g * uGlow * 1.05;
    e += 0.11 * inside * (1.0 - r2 * 2.6);
    if (sw > 0.0) e = mix(e, hash(floor(vUv * vec2(240.0, 170.0)) + fract(uTime * 7.0)) * 0.5, sw * 0.62);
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
  const texture = gl.createTexture();
  if (!texture) return null;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const names = [
    "uTex",
    "uTexel",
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
    "uScan",
  ];
  const u = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));
  gl.uniform1i(u.uTex, 0);
  return { gl, texture, u };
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
  private switchT = -1;
  private power: "on" | "off" | "turning-on" | "turning-off" = "on";
  private powerT = 0;
  private width = 0;
  private height = 0;
  private lost = false;

  constructor(opts: CrtControllerOptions) {
    this.opts = opts;
    this.compositor = new Compositor(opts.textCanvas);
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
    const tier: RenderTier = this.opts.clock.tier;
    // On phones the tube is under 200 CSS px, so even Low affords the full
    // device ratio there (a ~240 × 170 px texture) to keep the text legible.
    const cap = rect.width < 200 ? 3 : tier === "low" ? 1.25 : 2;
    const ratio = Math.min(window.devicePixelRatio || 1, cap);
    const width = Math.round(rect.width * ratio);
    const height = Math.round(rect.height * ratio);
    this.compact = rect.width < 170;
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    for (const canvas of [this.opts.glCanvas, this.opts.textCanvas]) {
      canvas.width = width;
      canvas.height = height;
    }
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
      this.dirty = true;
      this.opts.onTerminalChange?.();
    }
    const cursor = !this.motion || Math.floor(this.time * 1.9) % 2 === 0;
    const dot = !this.motion || Math.floor(this.time * 1.1) % 2 === 0;
    if (cursor !== this.cursorOn || dot !== this.dotOn) {
      this.cursorOn = cursor;
      this.dotOn = dot;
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
      });
      if (gl) {
        gl.gl.bindTexture(gl.gl.TEXTURE_2D, gl.texture);
        gl.gl.texImage2D(
          gl.gl.TEXTURE_2D,
          0,
          gl.gl.RGBA,
          gl.gl.RGBA,
          gl.gl.UNSIGNED_BYTE,
          this.opts.textCanvas,
        );
      }
    }
    if (!gl) {
      this.opts.container.dataset.power = on ? "on" : "off";
      return;
    }
    const { u } = gl;
    const g = gl.gl;
    g.viewport(0, 0, this.width, this.height);
    // Glow taps scale with the glyphs (the layout is resolution independent).
    g.uniform2f(u.uTexel, 1 / 430, 1 / 286);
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
    g.uniform1f(u.uScan, Math.min(200, Math.max(60, this.height / 3)));
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  };

  get usingWebGl() {
    return Boolean(this.gl) && !this.lost;
  }
}
