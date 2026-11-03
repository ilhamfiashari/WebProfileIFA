import type { RainIntensity, WeatherScene } from "@/lib/local-weather";
import type { FrameClock, FrameInfo, RenderTier } from "./render-clock";
import {
  PLATE_WIDTH,
  WINDOW_HORIZON,
  WINDOW_LAMP,
  WINDOW_PANES,
  WINDOW_REGION,
  WINDOW_SKYLINE,
  type WindowPlate,
} from "./window-geometry";

/**
 * The studio window as real glass. The photographed view is re-rendered
 * inside the traced panes by one WebGL quad, so weather can change the sky
 * (clouds, overcast, lightning), the distance (fog, rain haze) and the glass
 * itself (drops, reflection, sheen) without ever drawing on the frame or the
 * lamp. Outside the glass the same pass only adds depth: a rebate shadow on
 * the glass edge, rim light on the frame and a soft shadow under the sill.
 * Everything runs inside one stage of the studio's shared {@link FrameClock}.
 */
export type WindowMode =
  | "clear"
  | "partly"
  | "cloudy"
  | "humid"
  | "drizzle"
  | "rain"
  | "storm"
  | "fog";

/** Maps the live (or previewed) scene onto what the window can show. */
export function windowModeFor(scene: WeatherScene): WindowMode {
  switch (scene) {
    case "partly-cloudy":
      return "partly";
    case "overcast":
    case "snow":
      return "cloudy";
    case "dew":
      return "humid";
    case "drizzle":
    case "rain":
    case "storm":
    case "fog":
      return scene;
    default:
      // Clear, hot and unknown (loading or failed) keep the photographed view.
      return "clear";
  }
}

type Weather = {
  overcast: number;
  clouds: number;
  cloudDark: number;
  fog: number;
  blur: number;
  haze: number;
  streaks: number;
  drops: number;
  storm: number;
};
const WEATHER: Record<WindowMode, Weather> = {
  clear: {
    overcast: 0,
    clouds: 0,
    cloudDark: 0,
    fog: 0,
    blur: 0,
    haze: 0,
    streaks: 0,
    drops: 0,
    storm: 0,
  },
  partly: {
    overcast: 0.08,
    clouds: 0.42,
    cloudDark: 0.1,
    fog: 0,
    blur: 0,
    haze: 0,
    streaks: 0,
    drops: 0,
    storm: 0,
  },
  cloudy: {
    overcast: 0.36,
    clouds: 0.64,
    cloudDark: 0.3,
    fog: 0.06,
    blur: 0.08,
    haze: 0,
    streaks: 0,
    drops: 0,
    storm: 0,
  },
  humid: {
    overcast: 0.12,
    clouds: 0.2,
    cloudDark: 0.1,
    fog: 0.14,
    blur: 0.1,
    haze: 0.05,
    streaks: 0,
    drops: 0.12,
    storm: 0,
  },
  drizzle: {
    overcast: 0.5,
    clouds: 0.66,
    cloudDark: 0.38,
    fog: 0.12,
    blur: 0.18,
    haze: 0.03,
    streaks: 0.18,
    drops: 0.3,
    storm: 0,
  },
  rain: {
    overcast: 0.66,
    clouds: 0.8,
    cloudDark: 0.52,
    fog: 0.26,
    blur: 0.5,
    haze: 0.05,
    streaks: 0.42,
    drops: 0.72,
    storm: 0,
  },
  storm: {
    overcast: 0.82,
    clouds: 0.9,
    cloudDark: 0.8,
    fog: 0.26,
    blur: 0.6,
    haze: 0.06,
    streaks: 0.6,
    drops: 1,
    storm: 1,
  },
  fog: {
    overcast: 0.3,
    clouds: 0,
    cloudDark: 0.1,
    fog: 0.85,
    blur: 0.3,
    haze: 0.04,
    streaks: 0,
    drops: 0,
    storm: 0,
  },
};
const WEATHER_KEYS = Object.keys(WEATHER.clear) as (keyof Weather)[];

type Phase = {
  overcast: [number, number, number];
  cloudLit: [number, number, number];
  cloudShade: [number, number, number];
  fog: [number, number, number];
  /** Strength of the room's reflection on the glass (a dark outside mirrors more). */
  reflection: number;
  /** Daylight outside, 0..1, and how much of the room light comes from the lamp. */
  daylight: number;
  lamp: number;
  twinkle: number;
  /** Plate x of the sun (the light that crosses the sill). */
  sunX: number;
};
const PHASES: Record<WindowPlate, Phase> = {
  sunrise: {
    overcast: [0.6, 0.56, 0.58],
    cloudLit: [0.93, 0.74, 0.66],
    cloudShade: [0.36, 0.31, 0.36],
    fog: [0.8, 0.74, 0.73],
    reflection: 0.05,
    daylight: 0.8,
    lamp: 0.35,
    twinkle: 0,
    sunX: 1613,
  },
  day: {
    overcast: [0.56, 0.58, 0.62],
    cloudLit: [0.86, 0.84, 0.82],
    cloudShade: [0.34, 0.36, 0.4],
    fog: [0.76, 0.77, 0.79],
    reflection: 0.035,
    daylight: 1,
    lamp: 0.25,
    twinkle: 0,
    sunX: 1634,
  },
  dusk: {
    overcast: [0.46, 0.38, 0.44],
    cloudLit: [0.82, 0.55, 0.52],
    cloudShade: [0.25, 0.2, 0.27],
    fog: [0.58, 0.5, 0.55],
    reflection: 0.08,
    daylight: 0.5,
    lamp: 0.65,
    twinkle: 0.5,
    sunX: 1608,
  },
  night: {
    overcast: [0.12, 0.14, 0.2],
    cloudLit: [0.3, 0.33, 0.42],
    cloudShade: [0.07, 0.08, 0.12],
    fog: [0.17, 0.19, 0.25],
    reflection: 0.13,
    daylight: 0,
    lamp: 1,
    twinkle: 1,
    sunX: 1640,
  },
};

const VERT = `attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Plate coordinates are pixels of the 1774 × 887 photo, y down. Panes:
// main x 1274-1683 (top 60.5 -> 20.5, bottom 410.5 -> 416.5), right x 1743.5+.
const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uView, uPrev, uBlur, uMask, uSky, uDrops, uRoom;
uniform float uMix, uTime, uFlash, uFlashX, uHorizon, uRefl, uDay, uLamp, uTwinkle, uSunX, uDropsOn;
uniform vec4 uRegion;
uniform vec4 uW1; // overcast, clouds, cloudDark, fog
uniform vec4 uW2; // blur, haze, streaks, storm
uniform vec3 uOvercast, uCloudLit, uCloudShade, uFogColor;

float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
  return v;
}
// Distances inside a pane to its left, right, top and bottom edges.
vec4 paneEdges(vec2 p, float l, float r, float t, float ts, float b, float bs) {
  return vec4(p.x - l, r - p.x, p.y - (t + (p.x - l) * ts), (b + (p.x - l) * bs) - p.y);
}
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

vec3 outside(sampler2D view, vec2 uv, vec2 p, float sky, float depth, float drop) {
  vec3 col = texture2D(view, uv).rgb;
  vec3 soft = texture2D(uBlur, uv).rgb;
  // Rain haze softens the distance (never inside a drop, which focuses sharply).
  col = mix(col, soft, uW2.x * pow(depth, 0.9) * (1.0 - drop));
  float l = lum(col);
  // Overcast: the sky turns to a lit grey that still remembers where the sun is.
  vec3 grey = uOvercast * (0.78 + 0.55 * l) * (1.0 - 0.38 * uW2.w);
  col = mix(col, grey, uW1.x * sky * 0.92);
  // Drifting clouds, sky only.
  float cover = uW1.y;
  float cloudA = 0.0;
  if (cover > 0.0 && sky > 0.0) {
    vec2 q = vec2(p.x * 0.0042 + uTime * 0.008, p.y * 0.0105 - uTime * 0.0006);
    float n = fbm(q + vec2(0.0, fbm(q * 0.7 + 3.1) * 0.6));
    float edge = 1.0 - cover;
    cloudA = smoothstep(edge * 0.9, edge * 0.9 + 0.32, n) * sky;
    // Lit tops and darker bellies: the shade follows the density below.
    float body = fbm(q * 1.9 + 5.3);
    float below = fbm(q + vec2(0.0, 0.05));
    float shade = clamp(uW1.z + (0.52 - body) * 1.3 + (below - n) * 2.5, 0.0, 1.0);
    vec3 cloud = mix(uCloudLit, uCloudShade, shade) * (1.0 - 0.4 * uW2.w);
    cloud *= 0.82 + 0.36 * l;
    col = mix(col, cloud, cloudA * 0.88);
  }
  // Distant lightning: a short glow behind the clouds, sky only.
  if (uFlash > 0.0) {
    float spread = exp(-pow((p.x - uFlashX) / 190.0, 2.0));
    col += uFlash * sky * (0.35 + 0.65 * cloudA) * (0.45 + 0.55 * spread) * vec3(0.12, 0.13, 0.16);
  }
  // Land under a grey sky loses sun and colour; lights keep shining.
  float land = 1.0 - sky;
  float lights = smoothstep(0.55, 0.85, l) * (1.0 - uDay);
  col = mix(col, vec3(l), 0.3 * uW1.x * land * (1.0 - lights));
  col *= 1.0 - (0.24 * uW1.x * uDay + 0.18 * uW2.w) * land * (1.0 - lights);
  // Night city: a faint, slow shimmer on lit windows only.
  if (uTwinkle > 0.0) {
    float cell = hash(floor(p / 3.0));
    float flick = noise(vec2(cell * 40.0, uTime * (0.6 + cell)));
    col *= 1.0 + uTwinkle * lights * land * (flick - 0.5) * 0.14;
  }
  // Fog grows with distance, so far hills go first.
  float fogK = 1.0 - exp(-3.2 * pow(depth, 1.5));
  col = mix(col, uFogColor * (0.92 + 0.16 * l), uW1.w * fogK / 0.96);
  // Rain falling between the window and the city.
  if (uW2.z > 0.0) {
    float x = p.x + p.y * 0.08;
    float lane = floor(x / 2.6);
    float r = hash(vec2(lane, 7.0));
    float v = fract(p.y / (60.0 + r * 70.0) - uTime * (1.4 + r * 1.2) + r * 13.0);
    float streak = step(0.72, r) * smoothstep(0.0, 0.04, v) * (1.0 - smoothstep(0.05, 0.5, v));
    col = mix(col, uOvercast * 1.25 + 0.06, streak * uW2.z * 0.22 * (0.4 + 0.6 * depth));
  }
  return col;
}

void main() {
  vec2 p = uRegion.xy + vUv * uRegion.zw;
  vec4 mask = texture2D(uMask, vUv);
  float glass = mask.r;
  float lamp = mask.g;
  vec4 skyM = texture2D(uSky, vUv);
  vec4 main = paneEdges(p, 1274.0, 1683.0, 60.5, -40.0 / 409.0, 410.5, 6.0 / 409.0);
  vec4 right = paneEdges(p, 1743.5, 1900.0, 12.0, -3.0 / 30.5, 421.5, 0.5 / 30.5);
  float inMain = step(0.0, min(min(main.x, main.y), min(main.z, main.w)));
  vec4 e = inMain > 0.5 ? main : right;
  float edgeIn = min(min(e.x, e.y), min(e.z, e.w));

  // Distance for fog and haze: sky is farthest, the bottom of the pane nearest.
  float depthLand = clamp((416.0 - p.y) / (416.0 - uHorizon), 0.0, 1.0);

  // Water on the glass: a normal map (rg), thickness (b) and coverage (a).
  vec4 d = texture2D(uDrops, vUv) * uDropsOn;
  float drop = smoothstep(0.18, 0.42, d.a);
  vec2 n = (d.rg - 0.5) * 2.0 * drop;
  vec2 bend = -n * (16.0 + 18.0 * d.b) / uRegion.zw;
  vec2 uvR = clamp(vUv + bend, 0.0, 1.0);

  float skyNow = texture2D(uSky, uvR).r;
  float depthNow = max(skyNow, pow(depthLand, 2.0));
  vec3 col = outside(uView, uvR, p, skyNow, depthNow, drop);
  if (uMix < 1.0) {
    float skyPrev = texture2D(uSky, uvR).g;
    col = mix(outside(uPrev, uvR, p, skyPrev, max(skyPrev, pow(depthLand, 2.0)), drop), col, uMix);
  }

  // A film of condensation dulls the glass a little in wet weather.
  col = mix(col, uOvercast * 0.9 + 0.04, uW2.y * (1.0 - drop * 0.8));

  // Drops: a darker rim where they bend the frame and ground into view, and a
  // small highlight from the room light above and to the left.
  if (drop > 0.0) {
    float rim = smoothstep(0.35, 0.95, length(n));
    col *= 1.0 - rim * 0.42 * drop;
    vec3 nn = normalize(vec3(n, 0.9));
    float spec = pow(max(dot(nn, normalize(vec3(-0.45, -0.6, 0.65))), 0.0), 24.0);
    col += spec * drop * (0.22 + 0.3 * uLamp) * vec3(1.0, 0.93, 0.82);
    col = mix(col, col * 1.06 + 0.015, drop * (1.0 - rim));
  }

  // Reflection of the room: a blurred, mirrored room, and the lamp mirrored
  // just behind itself. Screen blend, stronger when it is dark outside.
  vec3 room = texture2D(uRoom, vUv).rgb;
  vec2 centre = vec2(887.0, 443.0);
  // The lamp stands a hand's width in front of the glass; its mirror image is
  // that much farther away, so it appears smaller, toward the view's centre.
  vec2 ps = centre + (p - centre) / 0.72;
  vec2 uvS = (ps - uRegion.xy) / uRegion.zw;
  float ghost = texture2D(uMask, uvS).g * step(0.0, uvS.x) * step(uvS.x, 1.0) * step(0.0, uvS.y) * step(uvS.y, 1.0);
  vec3 lampGhost = (texture2D(uView, uvS).rgb + texture2D(uView, uvS + vec2(0.004, 0.0)).rgb) * 0.5 * ghost;
  vec3 refl = room * uRefl * 0.6 + lampGhost * uRefl;
  // Sheen: two soft diagonal bands across the glass.
  float diag = (p.x - 1274.0) * 0.8 + p.y;
  float sheen = exp(-pow((diag - 330.0) / 70.0, 2.0)) * 0.6 + exp(-pow((diag - 520.0) / 26.0, 2.0)) * 0.4;
  refl += sheen * (0.018 + 0.012 * uDay) * vec3(0.95, 0.97, 1.0);
  col = 1.0 - (1.0 - col) * (1.0 - clamp(refl, 0.0, 1.0));

  // Frame depth: the glass sits in a rebate, so its edge falls into shadow,
  // deepest under the head of the frame.
  float rebate = exp(-max(edgeIn, 0.0) / 3.2);
  float topSide = step(e.z, min(min(e.x, e.y), e.w));
  float sideFace = step(min(e.x, e.y), min(e.z, e.w));
  col *= 1.0 - rebate * (0.3 + 0.28 * topSide + 0.06 * sideFace);

  // Outside the glass: rim light on the frame lip next to the glass, a soft
  // shadow under the sill, and daylight crossing the sill between mullions.
  float outFrame = clamp(1.0 - glass - lamp, 0.0, 1.0);
  vec4 me = paneEdges(p, 1274.0, 1683.0, 60.5, -40.0 / 409.0, 410.5, 6.0 / 409.0);
  vec4 re = paneEdges(p, 1743.5, 1900.0, 12.0, -3.0 / 30.5, 421.5, 0.5 / 30.5);
  float rimD = min(max(-min(min(me.x, me.y), min(me.z, me.w)), 0.0), max(-min(min(re.x, re.y), min(re.z, re.w)), 0.0));
  vec3 rimCol = mix(vec3(1.0, 0.72, 0.45) * uLamp * 0.7, uOvercast + vec3(0.18), uDay);
  // A bevelled lip: a dark contact line where the glass meets the frame,
  // then a narrow lit face a few pixels out.
  float nearFrame = step(1263.0, p.x) * step(p.y, 440.0);
  vec3 add = rimCol * smoothstep(1.2, 2.6, rimD) * exp(-max(rimD - 2.6, 0.0) / 2.5) * (0.07 + 0.05 * uDay) * nearFrame;
  float sillShadow = smoothstep(456.0, 460.0, p.y) * (1.0 - smoothstep(460.0, 492.0, p.y)) * step(1214.0, p.x);
  float shadow = sillShadow * (0.1 + 0.07 * uDay) + (1.0 - smoothstep(0.0, 1.4, rimD)) * 0.35 * nearFrame;
  // Light through the panes lands on the sill lip; the mullion shades it,
  // shifted away from the sun.
  float slant = (uSunX - 1480.0) * 0.06;
  float lx = p.x + slant;
  float through = smoothstep(1270.0, 1285.0, lx) * (1.0 - smoothstep(1678.0, 1692.0, lx)) + smoothstep(1738.0, 1750.0, lx);
  float lip = smoothstep(437.0, 440.0, p.y) * (1.0 - smoothstep(444.0, 456.0, p.y));
  add += vec3(1.0, 0.86, 0.66) * lip * through * 0.06 * uDay;
  shadow += lip * (1.0 - through) * 0.1 * uDay * step(1262.0, p.x);
  // At night the lamp, standing right of the left jamb, throws its shadow
  // onto the wall beside it.
  shadow += uLamp * 0.1 * (1.0 - smoothstep(1200.0, 1209.0, p.x)) * step(p.y, 320.0);
  add *= outFrame;
  shadow *= outFrame;

  gl_FragColor = vec4(col * glass + add * (1.0 - glass), glass + shadow * (1.0 - glass));
}`;

type Gl = {
  gl: WebGLRenderingContext;
  u: Record<string, WebGLUniformLocation | null>;
  tex: Record<"view" | "prev" | "blur" | "mask" | "sky" | "drops" | "room", WebGLTexture>;
};
const TEXTURE_UNITS = ["view", "prev", "blur", "mask", "sky", "drops", "room"] as const;
const UNIFORMS = [
  "uMix",
  "uTime",
  "uFlash",
  "uFlashX",
  "uHorizon",
  "uRefl",
  "uDay",
  "uLamp",
  "uTwinkle",
  "uSunX",
  "uDropsOn",
  "uRegion",
  "uW1",
  "uW2",
  "uOvercast",
  "uCloudLit",
  "uCloudShade",
  "uFogColor",
];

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
    alpha: true,
    premultipliedAlpha: true,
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
    console.warn(
      "Window shader unavailable; showing the photographed view.",
      gl.getShaderInfoLog(s),
    );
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
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const u = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  );
  const tex = {} as Gl["tex"];
  const samplers = ["uView", "uPrev", "uBlur", "uMask", "uSky", "uDrops", "uRoom"];
  for (let i = 0; i < TEXTURE_UNITS.length; i++) {
    const t = gl.createTexture();
    if (!t) return null;
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 0]),
    );
    gl.uniform1i(gl.getUniformLocation(program, samplers[i]), i);
    tex[TEXTURE_UNITS[i]] = t;
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return { gl, u, tex };
}

// --- Plate captures -------------------------------------------------------

type Capture = {
  plate: WindowPlate;
  src: string;
  view: HTMLCanvasElement;
  blur: HTMLCanvasElement;
  room: HTMLCanvasElement;
};

const canvas2d = (width: number, height: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  return c;
};

/** The window region of one plate, a softened copy for haze, and a mirrored, blurred room. */
function capturePlate(
  plate: WindowPlate,
  image: HTMLImageElement,
  src: string,
  maxWidth: number,
): Capture | null {
  if (!image.naturalWidth) return null;
  const k = image.naturalWidth / PLATE_WIDTH;
  const { x, y, width, height } = WINDOW_REGION;
  const scale = Math.min(1, maxWidth / (width * k));
  const view = canvas2d(width * k * scale, height * k * scale);
  const vctx = view.getContext("2d");
  if (!vctx) return null;
  vctx.drawImage(image, x * k, y * k, width * k, height * k, 0, 0, view.width, view.height);
  // Halving steps keep the haze smooth (a single large downscale aliases).
  let blur = view;
  for (let i = 0; i < 3; i++) {
    const next = canvas2d(blur.width / 2, blur.height / 2);
    next.getContext("2d")?.drawImage(blur, 0, 0, next.width, next.height);
    blur = next;
  }
  // The room seen in the glass: the CRT wall and desk, mirrored, very soft.
  const tiny = canvas2d(28, 24);
  const tctx = tiny.getContext("2d");
  if (tctx) {
    tctx.translate(tiny.width, 0);
    tctx.scale(-1, 1);
    tctx.drawImage(image, 640 * k, 150 * k, 600 * k, 560 * k, 0, 0, tiny.width, tiny.height);
  }
  const room = canvas2d(112, 96);
  const rctx = room.getContext("2d");
  if (rctx) {
    rctx.imageSmoothingQuality = "high";
    rctx.drawImage(tiny, 0, 0, room.width, room.height);
  }
  return { plate, src, view, blur, room };
}

function pathFrom(points: readonly number[], scale: number) {
  const path = new Path2D();
  for (let i = 0; i < points.length; i += 2) {
    const px = (points[i] - WINDOW_REGION.x) * scale;
    const py = (points[i + 1] - WINDOW_REGION.y) * scale;
    if (i === 0) path.moveTo(px, py);
    else path.lineTo(px, py);
  }
  path.closePath();
  return path;
}

/** R = glass (panes without the lamp), G = lamp. */
function buildMask(width: number, height: number) {
  const c = canvas2d(width, height);
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const scale = c.width / WINDOW_REGION.width;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#f00";
  for (const pane of WINDOW_PANES) ctx.fill(pathFrom(pane, scale));
  const lamp = pathFrom(WINDOW_LAMP, scale);
  ctx.fillStyle = "#0f0";
  ctx.strokeStyle = "#0f0";
  ctx.lineWidth = 1.4 * scale;
  ctx.lineJoin = "round";
  ctx.fill(lamp);
  ctx.stroke(lamp);
  return c;
}

function skyPath(plate: WindowPlate, scale: number) {
  const path = new Path2D();
  for (const ridge of WINDOW_SKYLINE[plate]) {
    // Raised a pixel and a half, so clouds never touch the hills.
    const pts = [
      ridge[0],
      -2,
      ...ridge.map((v, i) => (i % 2 ? v - 1.5 : v)),
      ridge[ridge.length - 2],
      -2,
    ];
    path.addPath(pathFrom(pts, scale));
  }
  return path;
}

/** R = sky of the current plate, G = sky of the previous plate. */
function buildSky(
  width: number,
  height: number,
  current: WindowPlate,
  previous: WindowPlate | null,
) {
  const c = canvas2d(width, height);
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const scale = c.width / WINDOW_REGION.width;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = "#f00";
  ctx.fill(skyPath(current, scale));
  if (previous) {
    ctx.fillStyle = "#0f0";
    ctx.fill(skyPath(previous, scale));
  }
  return c;
}

// --- Drops on the glass ---------------------------------------------------

type Drop = {
  x: number;
  y: number;
  r: number;
  vy: number;
  slide: number;
  trail: number;
  seed: number;
  dead: boolean;
};

/** Seeded so that static frames (Low tier, reduced motion, screenshots) are stable. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PANE_BOUNDS = [
  { x0: 1274, x1: 1683, y0: 20, y1: 417 },
  { x0: 1743.5, x1: 1774, y0: 9, y1: 422 },
];

/**
 * A lightweight drop simulation in plate pixels: drops form, grow by merging,
 * slide when heavy enough at varied speeds, leave small beads behind and wipe
 * the fine droplets in their path. It draws a normal map for the shader.
 */
class DropField {
  canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private beads: HTMLCanvasElement;
  private bctx: CanvasRenderingContext2D;
  private sprite: HTMLCanvasElement;
  private drops: Drop[] = [];
  private random = rng(7);
  private scale: number;
  private fade = 0;
  private spawnBig = 0;
  private spawnSmall = 0;

  constructor(width: number) {
    this.scale = width / WINDOW_REGION.width;
    this.canvas = canvas2d(width, WINDOW_REGION.height * this.scale);
    this.beads = canvas2d(this.canvas.width, this.canvas.height);
    const ctx = this.canvas.getContext("2d");
    const bctx = this.beads.getContext("2d");
    if (!ctx || !bctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
    this.bctx = bctx;
    this.sprite = DropField.makeSprite(64);
  }

  /** A hemispherical drop: normal in RG, thickness in B, coverage in A. */
  private static makeSprite(size: number) {
    const c = canvas2d(size, size);
    const ctx = c.getContext("2d");
    if (!ctx) return c;
    const image = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = ((x + 0.5) / size) * 2 - 1;
        const dy = ((y + 0.5) / size) * 2 - 1;
        const d = Math.sqrt(dx * dx + dy * dy);
        const i = (y * size + x) * 4;
        if (d >= 1) continue;
        const h = Math.sqrt(1 - d * d);
        image.data[i] = Math.round(128 + dx * 127);
        image.data[i + 1] = Math.round(128 + dy * 127);
        image.data[i + 2] = Math.round(h * 255);
        image.data[i + 3] = Math.round(Math.min(1, (1 - d) * 6) * 255);
      }
    }
    ctx.putImageData(image, 0, 0);
    return c;
  }

  private pick(pane = this.random() < 0.93 ? 0 : 1) {
    const b = PANE_BOUNDS[pane];
    return { x: b.x0 + this.random() * (b.x1 - b.x0), y: b.y0 + this.random() * (b.y1 - b.y0) };
  }

  private add(r: number) {
    const { x, y } = this.pick();
    this.drops.push({ x, y, r, vy: 0, slide: 0, trail: 0, seed: this.random(), dead: false });
  }

  private bead(x: number, y: number, r: number) {
    const s = this.scale;
    this.bctx.drawImage(
      this.sprite,
      (x - r - WINDOW_REGION.x) * s,
      (y - r - WINDOW_REGION.y) * s,
      2 * r * s,
      2 * r * s,
    );
  }

  /** A settled field for static frames: no motion, same look every time. */
  fillStatic(amount: number) {
    this.random = rng(11);
    this.drops = [];
    this.bctx.clearRect(0, 0, this.beads.width, this.beads.height);
    const beads = Math.round(1100 * amount);
    for (let i = 0; i < beads; i++) {
      const { x, y } = this.pick();
      this.bead(x, y, 0.7 + this.random() ** 2 * 1.9);
    }
    const count = Math.round(80 * amount);
    for (let i = 0; i < count; i++) this.add(2 + this.random() ** 1.7 * 5.8);
    // A few drops that already ran, as short streaks with beads above them.
    for (let i = 0; i < Math.round(9 * amount); i++) {
      const { x, y } = this.pick(0);
      const r = 3.4 + this.random() * 2.4;
      for (let t = 0; t < 6; t++)
        this.bead(x + Math.sin(t * 1.7) * 0.6, y - t * (5 + this.random() * 6), r * 0.32);
      this.drops.push({ x, y, r, vy: 0, slide: 0, trail: 0, seed: this.random(), dead: false });
    }
    this.draw();
  }

  clear() {
    this.drops = [];
    this.bctx.clearRect(0, 0, this.beads.width, this.beads.height);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  update(dt: number, amount: number, maxDrops: number) {
    const random = this.random;
    // Fine droplets settle continuously and slowly evaporate.
    this.spawnSmall += dt * 260 * amount;
    while (this.spawnSmall >= 1) {
      this.spawnSmall--;
      const { x, y } = this.pick();
      this.bead(x, y, 0.7 + random() ** 2 * 1.8);
    }
    this.fade += dt;
    if (this.fade > 0.5) {
      this.fade = 0;
      this.bctx.globalCompositeOperation = "destination-out";
      this.bctx.fillStyle = `rgba(0,0,0,${0.05 + 0.04 * (1 - amount)})`;
      this.bctx.fillRect(0, 0, this.beads.width, this.beads.height);
      this.bctx.globalCompositeOperation = "source-over";
    }
    this.spawnBig += dt * 14 * amount;
    while (this.spawnBig >= 1 && this.drops.length < maxDrops) {
      this.spawnBig--;
      this.add(2 + random() ** 2 * 5.2);
    }
    if (this.spawnBig >= 1) this.spawnBig = 0;

    const slideAt = 5 - amount * 1.2;
    for (const drop of this.drops) {
      if (drop.dead) continue;
      // Rain keeps landing on standing drops, so they grow.
      if (!drop.slide) drop.r += dt * amount * 0.22 * random();
      if (!drop.slide && drop.r > slideAt && random() < dt * (drop.r - slideAt) * 0.9)
        drop.slide = 1;
      if (!drop.slide) continue;
      // Speed depends on size, with stalls where the glass is drier.
      const target =
        (drop.r - 2.6) *
        (10 + drop.seed * 22) *
        (0.55 + 0.9 * Math.abs(Math.sin(drop.y * 0.045 + drop.seed * 9)));
      drop.vy += (Math.max(4, target) - drop.vy) * Math.min(1, dt * 4);
      const dy = drop.vy * dt;
      drop.y += dy;
      drop.x += Math.sin(drop.y * 0.11 + drop.seed * 20) * dy * 0.12;
      drop.trail += dy;
      // The drop wipes the fine droplets in its path.
      const s = this.scale;
      this.bctx.globalCompositeOperation = "destination-out";
      this.bctx.beginPath();
      this.bctx.arc(
        (drop.x - WINDOW_REGION.x) * s,
        (drop.y - WINDOW_REGION.y) * s,
        drop.r * 0.85 * s,
        0,
        Math.PI * 2,
      );
      this.bctx.fill();
      this.bctx.globalCompositeOperation = "source-over";
      // And leaves a trail of small beads, shrinking a little each time.
      if (drop.trail > 6 + drop.seed * 10) {
        drop.trail = 0;
        if (random() < 0.8)
          this.bead(drop.x, drop.y - drop.r * 1.1, drop.r * (0.2 + random() * 0.18));
        drop.r -= 0.06;
      }
      if (drop.y - drop.r > 424 || drop.r < 1.2) drop.dead = true;
    }
    // Merging: a sliding drop swallows what it touches.
    for (const a of this.drops) {
      if (a.dead || !a.slide) continue;
      for (const b of this.drops) {
        if (b === a || b.dead) continue;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const reach = (a.r + b.r) * 0.75;
        if (dx * dx + dy * dy < reach * reach) {
          const big = a.r >= b.r ? a : b;
          const small = big === a ? b : a;
          big.r = Math.min(10, Math.sqrt(big.r * big.r + small.r * small.r * 0.85));
          big.slide = 1;
          small.dead = true;
        }
      }
    }
    this.drops = this.drops.filter((drop) => !drop.dead);
    this.draw();
  }

  private draw() {
    const { ctx, scale: s } = this;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.beads, 0, 0);
    for (const drop of this.drops) {
      const stretch = 1 + Math.min(0.45, drop.vy * 0.006);
      const w = 2 * drop.r * s;
      const h = w * 1.08 * stretch;
      ctx.drawImage(
        this.sprite,
        (drop.x - WINDOW_REGION.x) * s - w / 2,
        (drop.y - WINDOW_REGION.y) * s - h * 0.42,
        w,
        h,
      );
    }
  }
}

// --- Controller -----------------------------------------------------------

export type WindowControllerOptions = {
  canvas: HTMLCanvasElement;
  /** The element holding the plate <img>s (each tagged with data-plate-name). */
  plates: HTMLElement;
  clock: FrameClock;
};

const CROSSFADE_S = 1.1;
const easeCss = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export class WindowController {
  private opts: WindowControllerOptions;
  private g: Gl | null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private removeStage: () => void;
  private removeTier: () => void;
  private resize: ResizeObserver;
  private plate: WindowPlate = "day";
  private shownPlate: WindowPlate | null = null;
  private prevPlate: WindowPlate | null = null;
  private captures = new Map<WindowPlate, Capture>();
  private pending = new Set<string>();
  private disposed = false;
  private mix = 1;
  private mode: WindowMode = "clear";
  private intensity: RainIntensity = "none";
  private target: Weather = { ...WEATHER.clear };
  private weather: Weather = { ...WEATHER.clear };
  private motion = true;
  private dirty = true;
  private staticDrops = false;
  private dropsLive = false;
  private drops: DropField | null = null;
  private time = 0;
  private flash = 0;
  private flashX = 1500;
  private nextFlash = 3;
  private pulses: number[] = [];
  private frameCount = 0;
  private width = 0;
  private height = 0;
  private texSize = 0;
  private lost = false;

  constructor(opts: WindowControllerOptions) {
    this.opts = opts;
    this.g = createGl(opts.canvas);
    if (!this.g) this.ctx2d = opts.canvas.getContext("2d");
    opts.canvas.dataset.windowRenderer = this.g ? "webgl" : "canvas";
    opts.canvas.addEventListener("webglcontextlost", this.onLost);
    opts.plates.addEventListener("load", this.onImageLoad, true);
    this.resize = new ResizeObserver(() => this.measure());
    this.resize.observe(opts.canvas);
    this.measure();
    this.removeStage = opts.clock.add(15, this.frame);
    this.removeTier = opts.clock.onTier(() => {
      this.width = 0;
      this.measure();
    });
  }

  private onLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    this.g = null;
    this.opts.canvas.dataset.windowRenderer = "off";
    // Without the shader the photographed view simply shows through.
    this.opts.canvas.style.visibility = "hidden";
  };

  private onImageLoad = (event: Event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    const name = image.dataset.plateName as WindowPlate | undefined;
    if (!name) return;
    const capture = this.captures.get(name);
    if (capture && capture.src === (image.currentSrc || image.src)) return;
    this.captures.delete(name);
    this.sync();
  };

  private measure() {
    const rect = this.opts.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const tier: RenderTier = this.opts.clock.tier;
    // The view must stay as sharp as the photo around it, so even Low renders
    // at up to 2x (Low draws static frames only).
    const cap = tier === "low" && rect.width >= 220 ? 1.5 : 2;
    const ratio = Math.min(window.devicePixelRatio || 1, cap);
    const width = Math.round(rect.width * ratio);
    const height = Math.round(rect.height * ratio);
    if (width !== this.width || height !== this.height) {
      this.width = width;
      this.height = height;
      this.opts.canvas.width = width;
      this.opts.canvas.height = height;
    }
    // The drop map runs at about 60% of the output, at most 360 px wide.
    const dropWidth = Math.min(360, Math.max(120, Math.round(width * 0.6)));
    if (!this.drops || this.drops.canvas.width !== dropWidth) {
      try {
        this.drops = new DropField(dropWidth);
      } catch {
        this.drops = null;
      }
      this.staticDrops = false;
      this.dropsLive = false;
    }
    this.dirty = true;
    this.opts.clock.invalidate();
  }

  private image(plate: WindowPlate) {
    return this.opts.plates.querySelector<HTMLImageElement>(`img[data-plate-name="${plate}"]`);
  }

  private captureFor(plate: WindowPlate) {
    const existing = this.captures.get(plate);
    if (existing) return existing;
    const image = this.image(plate);
    if (!image || !image.complete || !image.naturalWidth) return null;
    const src = image.currentSrc || image.src;
    if (this.pending.has(src)) return null;
    // The plate <img> reports a density-corrected size (srcset), so decode the
    // same, already cached, file once more for its real pixel size.
    this.pending.add(src);
    const copy = new Image();
    copy.decoding = "async";
    copy.src = src;
    copy
      .decode()
      .then(() => {
        if (this.disposed) return;
        const made = capturePlate(plate, copy, src, Math.max(320, Math.min(1200, this.width)));
        if (made) this.captures.set(plate, made);
        this.sync();
      })
      .catch(() => {
        /* The photographed view stays visible underneath. */
      })
      .finally(() => this.pending.delete(src));
    return null;
  }

  /** Bring the textures in line with the wanted plate once its photo has loaded. */
  private sync() {
    const capture = this.captureFor(this.plate);
    if (!capture) return;
    if (this.shownPlate !== this.plate) {
      const animate = this.shownPlate !== null && this.motion && this.opts.clock.isRunning;
      this.prevPlate = animate ? this.shownPlate : null;
      this.shownPlate = this.plate;
      this.mix = animate ? 0 : 1;
    }
    this.upload();
    this.dirty = true;
    this.opts.clock.invalidate();
  }

  private upload() {
    const g = this.g;
    const current = this.shownPlate && this.captures.get(this.shownPlate);
    if (!current) return;
    const previous = this.prevPlate ? this.captures.get(this.prevPlate) : null;
    const { view } = current;
    if (!g) return;
    const { gl, tex } = g;
    const put = (unit: number, texture: WebGLTexture, source: TexImageSource) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    };
    put(0, tex.view, view);
    put(1, tex.prev, (previous ?? current).view);
    put(2, tex.blur, current.blur);
    if (this.texSize !== view.width) {
      this.texSize = view.width;
      put(3, tex.mask, buildMask(view.width, view.height));
    }
    put(
      4,
      tex.sky,
      buildSky(view.width, view.height, current.plate, previous ? previous.plate : null),
    );
    put(6, tex.room, current.room);
  }

  setPlate(plate: WindowPlate) {
    if (plate === this.plate && this.shownPlate) return;
    this.plate = plate;
    this.sync();
  }

  setWeather(mode: WindowMode, intensity: RainIntensity) {
    if (mode === this.mode && intensity === this.intensity) return;
    const wasWet = WEATHER[this.mode].drops > 0;
    this.mode = mode;
    this.intensity = intensity;
    const base = WEATHER[mode];
    const scale =
      mode === "rain" ? (intensity === "heavy" ? 1.25 : intensity === "light" ? 0.7 : 1) : 1;
    this.target = {
      ...base,
      drops: Math.min(1, base.drops * scale),
      streaks: base.streaks * scale,
    };
    if (!wasWet || base.drops === 0) {
      this.drops?.clear();
      this.dropsLive = false;
    }
    this.staticDrops = false;
    this.dirty = true;
    this.opts.clock.invalidate();
  }

  setMotion(motion: boolean) {
    if (motion === this.motion) return;
    this.motion = motion;
    this.staticDrops = false;
    this.dropsLive = false;
    this.dirty = true;
    this.opts.clock.invalidate();
  }

  dispose() {
    this.disposed = true;
    this.removeStage();
    this.removeTier();
    this.resize.disconnect();
    this.opts.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.opts.plates.removeEventListener("load", this.onImageLoad, true);
  }

  private frame = (info: FrameInfo) => {
    if (!this.shownPlate) {
      this.sync();
      if (!this.shownPlate) return;
    }
    const animated = info.dt > 0 && this.motion && info.tier !== "low";
    const weather = this.weather;
    let changing = false;
    for (const key of WEATHER_KEYS) {
      const goal = this.target[key];
      if (!animated) weather[key] = goal;
      else if (weather[key] !== goal) {
        const next = weather[key] + (goal - weather[key]) * Math.min(1, info.dt * 1.4);
        weather[key] = Math.abs(next - goal) < 0.002 ? goal : next;
        changing = true;
      }
    }
    if (this.mix < 1) {
      this.mix = animated ? Math.min(1, this.mix + info.dt / CROSSFADE_S) : 1;
      if (this.mix >= 1) {
        this.prevPlate = null;
        this.upload();
      }
      changing = true;
    }
    const phase = PHASES[this.shownPlate];
    const twinkle = phase.twinkle * (1 - weather.fog * 0.8);
    const moving =
      weather.clouds > 0 ||
      weather.drops > 0 ||
      weather.streaks > 0 ||
      weather.storm > 0 ||
      twinkle > 0;
    if (animated && moving) {
      this.frameCount++;
      // Clouds and the city shimmer are slow; without water they render at half rate.
      const half = weather.drops === 0 && weather.storm === 0 && !changing;
      if (!half || this.frameCount % 2 === 0) this.dirty = true;
      this.time = (this.time + info.dt) % 2000;
      if (weather.drops > 0 && this.drops) {
        // Rain arriving finds the glass already wet, as it would after a minute.
        if (!this.dropsLive && !this.staticDrops) this.drops.fillStatic(this.target.drops * 0.8);
        this.drops.update(info.dt, weather.drops, info.tier === "high" ? 150 : 100);
        this.staticDrops = false;
        this.dropsLive = true;
      }
      this.lightning(info.dt, weather.storm);
    } else if (this.flash) this.flash = 0;
    if (changing) this.dirty = true;
    // Low tier and reduced motion get a settled field; a pause keeps the live drops.
    const settle = !this.motion || info.tier === "low" || !this.dropsLive;
    if (!animated && settle && weather.drops > 0 && this.drops && !this.staticDrops) {
      this.drops.fillStatic(weather.drops);
      this.staticDrops = true;
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.dirty = false;
    this.render(phase, twinkle);
  };

  /** Distant flashes: one or two short pulses every few seconds, never more than two a second. */
  private lightning(dt: number, storm: number) {
    if (storm <= 0) {
      this.flash = 0;
      return;
    }
    this.nextFlash -= dt;
    if (this.nextFlash <= 0) {
      this.nextFlash = 5 + Math.random() * 8;
      this.flashX = 1320 + Math.random() * 400;
      this.pulses = Math.random() < 0.45 ? [0, -0.55] : [0];
    }
    let flash = 0;
    this.pulses = this.pulses.map((t) => t + dt).filter((t) => t < 0.6);
    for (const t of this.pulses)
      if (t >= 0) flash += Math.exp(-t / 0.09) * (t < 0.04 ? t / 0.04 : 1);
    this.flash = Math.min(1, flash) * storm;
  }

  private render(phase: Phase, twinkle: number) {
    if (this.lost) return;
    const g = this.g;
    if (!g) {
      this.render2d(phase);
      this.publish();
      return;
    }
    const { gl, u, tex } = g;
    const w = this.weather;
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const wet = w.drops > 0 && this.drops;
    if (wet && this.drops) {
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, tex.drops);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.drops.canvas);
    }
    const plate = this.shownPlate ?? "day";
    gl.uniform1f(u.uMix, this.prevPlate ? easeCss(this.mix) : 1);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uFlash, this.flash);
    gl.uniform1f(u.uFlashX, this.flashX);
    gl.uniform1f(u.uHorizon, WINDOW_HORIZON[plate]);
    gl.uniform1f(u.uRefl, phase.reflection * (1 + w.overcast * 0.4));
    gl.uniform1f(u.uDay, phase.daylight * (1 - w.overcast * 0.6));
    gl.uniform1f(u.uLamp, phase.lamp);
    gl.uniform1f(u.uTwinkle, twinkle);
    gl.uniform1f(u.uSunX, phase.sunX);
    gl.uniform1f(u.uDropsOn, wet ? 1 : 0);
    gl.uniform4f(
      u.uRegion,
      WINDOW_REGION.x,
      WINDOW_REGION.y,
      WINDOW_REGION.width,
      WINDOW_REGION.height,
    );
    gl.uniform4f(u.uW1, w.overcast, w.clouds, w.cloudDark, w.fog);
    gl.uniform4f(u.uW2, w.blur, w.haze, w.streaks, w.storm);
    gl.uniform3fv(u.uOvercast, phase.overcast);
    gl.uniform3fv(u.uCloudLit, phase.cloudLit);
    gl.uniform3fv(u.uCloudShade, phase.cloudShade);
    gl.uniform3fv(u.uFogColor, phase.fog);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.publish();
  }

  /** State for tests and styling, written only when it changes. */
  private publish() {
    const data = this.opts.canvas.dataset;
    const plate = this.shownPlate ?? "";
    if (data.weather !== this.mode) data.weather = this.mode;
    if (data.plate !== plate) data.plate = plate;
    const flash = this.flash.toFixed(2);
    if (data.flash !== flash) data.flash = flash;
  }

  /** Without WebGL: the photographed view with the weather's tint and fog, masked to the glass. */
  private render2d(phase: Phase) {
    const ctx = this.ctx2d;
    const current = this.shownPlate && this.captures.get(this.shownPlate);
    if (!ctx || !current) return;
    const { width, height } = this.opts.canvas;
    const w = this.weather;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, width, height);
    const scale = width / WINDOW_REGION.width;
    ctx.save();
    const glass = new Path2D();
    for (const pane of WINDOW_PANES) glass.addPath(pathFrom(pane, scale));
    ctx.clip(glass);
    ctx.drawImage(
      current.blur.width && w.blur > 0.2 ? current.blur : current.view,
      0,
      0,
      width,
      height,
    );
    const tint = (rgb: number[], alpha: number) =>
      `rgba(${rgb.map((v) => Math.round(v * 255)).join(",")},${alpha})`;
    if (w.overcast > 0) {
      ctx.fillStyle = tint(phase.overcast, w.overcast * 0.45);
      ctx.fillRect(0, 0, width, height);
    }
    if (w.fog > 0) {
      const horizon = (WINDOW_HORIZON[current.plate] / WINDOW_REGION.height) * height;
      const fog = ctx.createLinearGradient(0, horizon, 0, height * 0.84);
      fog.addColorStop(0, tint(phase.fog, w.fog * 0.85));
      fog.addColorStop(1, tint(phase.fog, w.fog * 0.15));
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
    // The lamp stands in front of the glass: put it back.
    ctx.save();
    ctx.clip(pathFrom(WINDOW_LAMP, scale));
    ctx.drawImage(current.view, 0, 0, width, height);
    ctx.restore();
  }
}
