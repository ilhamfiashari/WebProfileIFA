import { studioAudio } from "./studio-audio";
import type { RainIntensity, WeatherScene } from "@/lib/local-weather";
import type { FrameClock, FrameInfo, RenderTier } from "./render-clock";
import {
  PLATE_WIDTH,
  WINDOW_HORIZON,
  WINDOW_PANES,
  WINDOW_REGION,
  WINDOW_SKY_BOX,
  WINDOW_SKYLINE,
  WINDOW_SUN,
  type WindowPlate,
  lampSilhouettePath,
  skylineAt,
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
  /** Cloud cover of the main (cumulus/stratocumulus) layer, 0..1. */
  cover: number;
  /** Thin high cirrus, and low ragged scud under rain clouds. */
  cirrus: number;
  scud: number;
  cloudDark: number;
  /** How much direct sun (or moon) light reaches the clouds. */
  sunVis: number;
  /** Lowers the cloud base (rain clouds hang low and look large). */
  low: number;
  /** Drift speed of the clouds when there is no live wind reading. */
  wind: number;
  /** Depth of the cloud deck (towering storm clouds are deep). */
  thick: number;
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
    cover: 0.24,
    cirrus: 0.5,
    scud: 0,
    cloudDark: 0,
    sunVis: 1,
    low: 0,
    wind: 0.8,
    thick: 0.9,
    fog: 0,
    blur: 0,
    haze: 0,
    streaks: 0,
    drops: 0,
    storm: 0,
  },
  partly: {
    overcast: 0.04,
    cover: 0.46,
    cirrus: 0.4,
    scud: 0,
    cloudDark: 0.06,
    sunVis: 0.95,
    low: 0,
    wind: 0.9,
    thick: 0.9,
    fog: 0,
    blur: 0,
    haze: 0,
    streaks: 0,
    drops: 0,
    storm: 0,
  },
  cloudy: {
    overcast: 0.3,
    cover: 0.88,
    cirrus: 0.12,
    scud: 0.1,
    cloudDark: 0.28,
    sunVis: 0.5,
    low: 0.25,
    wind: 1,
    thick: 0.65,
    fog: 0.06,
    blur: 0.08,
    haze: 0,
    streaks: 0,
    drops: 0,
    storm: 0,
  },
  humid: {
    overcast: 0.1,
    cover: 0.38,
    cirrus: 0.3,
    scud: 0,
    cloudDark: 0.08,
    sunVis: 0.8,
    low: 0.1,
    wind: 0.6,
    thick: 0.6,
    fog: 0.14,
    blur: 0.1,
    haze: 0.05,
    streaks: 0,
    drops: 0.12,
    storm: 0,
  },
  drizzle: {
    overcast: 0.45,
    cover: 0.95,
    cirrus: 0,
    scud: 0.35,
    cloudDark: 0.5,
    sunVis: 0.28,
    low: 0.6,
    wind: 1.2,
    thick: 0.8,
    fog: 0.12,
    blur: 0.18,
    haze: 0.03,
    streaks: 0.18,
    drops: 0.3,
    storm: 0,
  },
  rain: {
    overcast: 0.6,
    cover: 1,
    cirrus: 0,
    scud: 0.55,
    cloudDark: 0.74,
    sunVis: 0.14,
    low: 0.8,
    wind: 1.5,
    thick: 1.1,
    fog: 0.26,
    blur: 0.5,
    haze: 0.05,
    streaks: 0.42,
    drops: 0.72,
    storm: 0,
  },
  storm: {
    overcast: 0.78,
    cover: 1,
    cirrus: 0,
    scud: 0.85,
    cloudDark: 0.95,
    sunVis: 0.05,
    low: 1,
    wind: 2.4,
    thick: 1.8,
    fog: 0.26,
    blur: 0.6,
    haze: 0.06,
    streaks: 0.6,
    drops: 1,
    storm: 1,
  },
  fog: {
    overcast: 0.3,
    cover: 0.6,
    cirrus: 0,
    scud: 0,
    cloudDark: 0.12,
    sunVis: 0.35,
    low: 0.45,
    wind: 0.5,
    thick: 0.5,
    fog: 0.85,
    blur: 0.3,
    haze: 0.04,
    streaks: 0,
    drops: 0,
    storm: 0,
  },
};
const WEATHER_KEYS = Object.keys(WEATHER.clear) as (keyof Weather)[];

type Rgb = [number, number, number];
type Phase = {
  overcast: Rgb;
  fog: Rgb;
  /** The clear sky above the photographed horizon glow: mid height and zenith. */
  skyMid: Rgb;
  skyTop: Rgb;
  /** Sun (or moon) light on the clouds, sky light from above, and light from below. */
  sunColor: Rgb;
  ambientTop: Rgb;
  ambientLow: Rgb;
  /**
   * Elevation of the light used for shading the clouds. At sunrise and dusk
   * the sun is under the deck, so it lights the cloud bases from below.
   */
  lightElevation: number;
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
    fog: [0.8, 0.74, 0.73],
    skyMid: [0.78, 0.66, 0.68],
    skyTop: [0.4, 0.5, 0.74],
    sunColor: [1.05, 0.62, 0.38],
    ambientTop: [0.5, 0.52, 0.66],
    ambientLow: [0.74, 0.46, 0.4],
    lightElevation: -0.04,
    reflection: 0.05,
    daylight: 0.8,
    lamp: 0.35,
    twinkle: 0,
    sunX: 1613,
  },
  day: {
    overcast: [0.56, 0.58, 0.62],
    fog: [0.76, 0.77, 0.79],
    skyMid: [0.62, 0.72, 0.86],
    skyTop: [0.3, 0.5, 0.8],
    sunColor: [1.08, 1.02, 0.94],
    ambientTop: [0.68, 0.75, 0.88],
    ambientLow: [0.54, 0.56, 0.6],
    lightElevation: 0.45,
    reflection: 0.035,
    daylight: 1,
    lamp: 0.25,
    twinkle: 0,
    sunX: 1634,
  },
  dusk: {
    overcast: [0.46, 0.38, 0.44],
    fog: [0.58, 0.5, 0.55],
    skyMid: [0.7, 0.46, 0.52],
    skyTop: [0.24, 0.24, 0.44],
    sunColor: [1.05, 0.5, 0.3],
    ambientTop: [0.42, 0.35, 0.52],
    ambientLow: [0.78, 0.38, 0.32],
    lightElevation: -0.04,
    reflection: 0.08,
    daylight: 0.5,
    lamp: 0.65,
    twinkle: 0.5,
    sunX: 1608,
  },
  night: {
    overcast: [0.12, 0.14, 0.2],
    fog: [0.17, 0.19, 0.25],
    skyMid: [0.045, 0.075, 0.16],
    skyTop: [0.016, 0.032, 0.085],
    sunColor: [0.36, 0.4, 0.5],
    ambientTop: [0.05, 0.066, 0.11],
    ambientLow: [0.22, 0.14, 0.09],
    lightElevation: 0.3,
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
uniform sampler2D uView, uPrev, uBlur, uMask, uSky, uDrops, uRoom, uClouds;
uniform float uMix, uTime, uFlash, uFlashX, uHorizon, uRefl, uDay, uLamp, uTwinkle, uSunX, uDropsOn;
uniform float uCloudsOn, uSunVis;
uniform vec4 uRegion, uSkyBox;
uniform vec2 uCloudRes;
uniform vec4 uW1; // overcast, cover, cloudDark, fog
uniform vec4 uW2; // blur, haze, streaks, storm
uniform vec4 uSunA, uSunB; // current and previous plate: sun or moon x, y, radius, isMoon
uniform vec3 uOvercast, uFogColor, uSkyMid, uSkyTop, uSunColor;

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

// The clear sky behind the clouds: the photographed horizon glow (rows 96-99
// of the room texture, per column) fading up into the phase's sky colours.
vec3 skyBase(vec2 p) {
  float bx = clamp((p.x - uSkyBox.x) / uSkyBox.z, 0.0, 1.0);
  vec3 hz = mix(texture2D(uRoom, vec2(bx, 0.99)).rgb, texture2D(uRoom, vec2(bx, 0.97)).rgb, uMix);
  float h = clamp((uHorizon - p.y) / (uHorizon - 12.0), 0.0, 1.0);
  vec3 c = mix(hz, uSkyMid, smoothstep(0.03, 0.5, h));
  c = mix(c, uSkyTop, smoothstep(0.35, 1.05, h));
  // A few faint stars on clear nights (light pollution hides the rest).
  if (uTwinkle > 0.0) {
    vec2 cell = floor(p / 3.0);
    vec2 at = cell * 3.0 + 0.5 + 2.0 * vec2(hash(cell + 5.0), hash(cell + 9.0));
    float star = step(0.993, hash(cell + 17.0)) * exp(-dot(p - at, p - at) * 1.6);
    float tw = 0.75 + 0.25 * sin(uTime * (1.3 + 2.0 * hash(cell)) + hash(cell + 1.0) * 6.28);
    c += vec3(0.78, 0.84, 1.0) * star * tw * 0.42 * uTwinkle * smoothstep(0.25, 0.7, h);
  }
  return c;
}
// The sun, or the moon at night, with its glow (s = x, y, radius, isMoon).
vec3 orb(vec2 p, vec4 s, float vis) {
  if (vis <= 0.0) return vec3(0.0);
  float d = length(p - s.xy);
  if (s.w > 0.5) {
    vec2 m = (p - s.xy) / s.z;
    float disc = smoothstep(1.0 + 1.1 / s.z, 1.0 - 1.1 / s.z, length(m));
    float maria = noise(m * 2.6 + 3.7) * 0.65 + noise(m * 6.1 + 1.3) * 0.35;
    vec3 moon = vec3(0.92, 0.94, 0.99) * (0.9 - 0.24 * smoothstep(0.42, 0.75, maria)) * (1.0 - 0.16 * dot(m, m));
    vec3 halo = vec3(0.5, 0.6, 0.86) * (exp(-d / (s.z * 1.5)) * 0.2 + exp(-d / (s.z * 6.0)) * 0.07);
    return (moon * disc + halo) * vis;
  }
  float disc = smoothstep(s.z + 1.0, s.z - 1.0, d);
  vec3 glow = uSunColor * (exp(-d / (s.z * 2.2)) * 0.42 + exp(-d / (s.z * 10.0)) * 0.2);
  return (vec3(1.0, 0.97, 0.9) * disc * 1.3 + glow) * vis;
}

vec3 outside(sampler2D view, vec2 uv, vec2 p, float sky, float depth, float drop, vec3 skyCol, float cloudA) {
  vec3 col = texture2D(view, uv).rgb;
  vec3 soft = texture2D(uBlur, uv).rgb;
  // Rain haze softens the distance (never inside a drop, which focuses sharply).
  col = mix(col, soft, uW2.x * pow(depth, 0.9) * (1.0 - drop));
  float l = lum(col);
  if (uCloudsOn > 0.5) {
    // The rendered sky and its drifting clouds replace the photographed sky.
    col = mix(col, skyCol, sky);
  } else {
    vec3 grey = uOvercast * (0.78 + 0.55 * l) * (1.0 - 0.38 * uW2.w);
    col = mix(col, grey, uW1.x * sky * 0.92);
  }
  // Distant lightning: a short glow behind and inside the clouds, sky only.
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
  // Dark rain clouds still show through the wet haze; fog itself stays milky.
  fogK *= 1.0 - 0.6 * sky * cloudA * smoothstep(0.2, 0.6, uW1.z);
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

  // Sky and clouds (rendered at reduced resolution by the cloud pass).
  vec3 skyCol = vec3(0.0);
  float cloudA = 0.0;
  if (uCloudsOn > 0.5) {
    vec2 pR = uRegion.xy + uvR * uRegion.zw;
    vec3 base = skyBase(pR);
    base = mix(base, uOvercast * (0.84 + 0.4 * lum(base)) * (1.0 - 0.5 * uW2.w), uW1.x * 0.92);
    base += (orb(pR, uSunA, uSunVis * uMix) + orb(pR, uSunB, uSunVis * (1.0 - uMix))) * (1.0 - 0.8 * uW1.x);
    vec2 cu = (pR - uSkyBox.xy) / uSkyBox.zw;
    // Four taps half a texel apart smooth the upscale of the reduced-size pass.
    vec2 cuv = vec2(cu.x, 1.0 - cu.y);
    vec2 ct = 0.5 / uCloudRes;
    vec4 cl = (texture2D(uClouds, cuv + vec2(-ct.x, -ct.y)) + texture2D(uClouds, cuv + vec2(ct.x, -ct.y))
      + texture2D(uClouds, cuv + vec2(-ct.x, ct.y)) + texture2D(uClouds, cuv + vec2(ct.x, ct.y))) * 0.25;
    skyCol = base * (1.0 - cl.a) + cl.rgb;
    cloudA = cl.a;
  }
  float skyNow = texture2D(uSky, uvR).r;
  float depthNow = max(skyNow, pow(depthLand, 2.0));
  vec3 col = outside(uView, uvR, p, skyNow, depthNow, drop, skyCol, cloudA);
  if (uMix < 1.0) {
    float skyPrev = texture2D(uSky, uvR).g;
    col = mix(outside(uPrev, uvR, p, skyPrev, max(skyPrev, pow(depthLand, 2.0)), drop, skyCol, cloudA), col, uMix);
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
  vec3 room = texture2D(uRoom, vec2(vUv.x, vUv.y * 0.955)).rgb;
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

// The clouds, rendered premultiplied at reduced resolution into a texture the
// window pass samples only over the photographed sky (behind hills, city,
// frame and lamp). Three fbm layers on a bounded sky dome, so clouds shrink,
// flatten and slow toward the horizon and the far layers drift slowest:
// high cirrus, the main cumulus layer and low scud under rain clouds. The
// main layer is self-shadowed by a short march toward the sun (or moon), gets
// a silver lining where it is thin near the light, and is lit from below by
// the horizon glow (warm at sunrise and dusk, city light at night).
const CLOUD_FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uRoom;
uniform vec4 uBox, uSkyBox;
uniform float uEye, uTime, uSteps, uGust;
uniform vec2 uWind;
uniform vec4 uC1; // cover, dark, sunVis, haze
uniform vec4 uC2; // cirrus, scud, low, thickness
uniform vec4 uSun; // plate x, y of the light
uniform vec3 uLight; // direction to the light (y = its elevation)
uniform vec3 uSunColor, uAmbTop, uAmbLow, uHazeColor;
const float F = 520.0;
const float CX = 1480.0;
const mat2 ROT = mat2(1.6, 1.2, -1.2, 1.6);

float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), u.x), u.y);
}
float fbm(vec2 p, int oct) {
  float v = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 5; i++) {
    if (i >= oct) break;
    v += a * noise(p);
    n += a;
    p = ROT * p + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return v / n;
}
// Sky-dome coordinates of plate point p for a layer at height h: lateral
// position and distance, bounded so the horizon never pinches to a line.
vec2 dome(vec2 p, float h) {
  float e = max(uEye - p.y, 0.0) / F;
  float z = h / (e + 0.11 * h);
  return vec2((p.x - CX) / F * z, z);
}
// The main layer's density at p: a warped shape eroded by puffy detail.
float cumulus(vec2 p, float h, bool detail) {
  vec2 w = dome(p, h);
  vec2 q = vec2(w.x * 1.5, w.y * 0.75) + uWind;
  // One advected field for every scale: the billows travel together instead
  // of changing shape independently as a scrolling texture.
  vec2 warp = vec2(fbm(q * 0.48 + 3.1, 3), fbm(q * 0.48 + 8.3, 3)) - 0.5;
  q += warp * (0.48 + 0.12 * uGust);
  q.x += sin(q.y * 0.9 + uTime * 0.13) * 0.045 * uGust;
  float mass = fbm(q * 0.72, detail ? 5 : 3);
  float lobes = fbm(q * 2.1 + 11.4, detail ? 4 : 2);
  float n = mix(mass, lobes, 0.27);
  float d = (n - mix(0.59, 0.29, uC1.x)) / 0.14;
  if (detail && d > -0.3 && d < 1.0) {
    vec2 r = q * 3.6;
    float b = abs(noise(r) * 2.0 - 1.0) * 0.6 + abs(noise(ROT * r * 1.8) * 2.0 - 1.0) * 0.4;
    d -= b * 0.38 * (1.0 - clamp(d, 0.0, 1.0));
  }
  return d;
}

void main() {
  vec2 p = uBox.xy + vUv * uBox.zw;
  float e = (uEye - p.y) / F;
  if (e <= 0.0) { gl_FragColor = vec4(0.0); return; }
  // Cloud bases fade softly into the haze just above the ridge.
  float far = 1.0 - smoothstep(0.015, 0.16, e);
  vec3 hz = texture2D(uRoom, vec2(clamp((p.x - uSkyBox.x) / uSkyBox.z, 0.0, 1.0), 0.97)).rgb;
  vec3 haze = mix(hz, uHazeColor, 0.3 + 0.55 * uC1.w) * (1.0 - 0.45 * uC1.y);
  vec2 toSun = uSun.xy - p;
  float sd = length(toSun);
  vec2 dir = toSun / max(sd, 1.0);
  float near = exp(-sd / 55.0) + 0.5 * exp(-sd / 180.0);
  vec3 sunLight = uSunColor * uC1.z * (1.0 - 0.8 * uC1.y);
  float darkAmb = 1.0 - 0.55 * uC1.y;
  vec4 acc = vec4(0.0);

  // High cirrus, the farthest layer.
  if (uC2.x > 0.0) {
    vec2 w = dome(p, 2.4);
    vec2 q = vec2(w.x * 0.35, w.y * 0.9) + uWind * vec2(0.3, 0.0) + vec2(31.0, 7.0);
    float n = fbm(q + noise(q * 0.4) * 0.7, 4);
    float a = smoothstep(0.54, 0.86, n) * uC2.x * 0.42 * (1.0 - far);
    vec3 c = sunLight * (0.55 + 1.4 * near) + uAmbTop * 0.8 * darkAmb;
    acc = vec4(mix(c, haze, far * 0.6) * a, a);
  }

  // The main layer, lower when it rains (bigger, closer clouds).
  float h = mix(1.0, 0.62, uC2.z);
  float d = cumulus(p, h, true);
  if (d > 0.0) {
    // Feature size shrinks toward the horizon; the light march scales with it.
    float px = clamp(e * 55.0, 1.5, 22.0);
    float shade = 0.0;
    float s = px;
    for (int k = 0; k < 4; k++) {
      if (float(k) >= uSteps) break;
      shade += max(cumulus(p + dir * s, h, false), 0.0);
      s *= 1.9;
    }
    shade /= max(uSteps, 1.0);
    // Light from above or below: compare with the cloud just under this point.
    float under = max(cumulus(p + vec2(0.0, px * 1.3), h, false), 0.0);
    float body = clamp(d, 0.0, 2.5);
    float edge = 1.0 - smoothstep(0.0, 0.6, body);
    float base = clamp(0.5 + (body - under) * 1.2, 0.0, 1.0);
    float lit = exp(-shade * 2.2 * (0.6 + 0.4 * uC2.w));
    // The sun under the deck (sunrise, dusk) lights the bases, high sun the tops.
    float fromBelow = clamp(-uLight.y * 12.0, 0.0, 1.0);
    float face = mix(1.0 - base * 0.55, 0.45 + base * 0.75, fromBelow);
    vec3 c = sunLight * (lit * face * (0.55 + 0.45 * (1.0 - exp(-body * 3.0))) + near * edge * 2.4);
    c += mix(uAmbTop, uAmbLow, base) * darkAmb * (1.0 - 0.38 * smoothstep(0.3, 1.6, body));
    // Small lit and shaded lobes give the cloud body depth at both noon and night.
    vec2 textureField = vec2(dome(p, h).x * 1.5, dome(p, h).y * 0.75) + uWind;
    float relief = noise(textureField * 4.8 + 4.1) * 0.3
      + noise(ROT * textureField * 8.6 + 13.7) * 0.14;
    c *= 0.8 + relief;
    // Heavy weather: the thickest parts of the deck are darkest.
    c *= 1.0 - uC1.y * (0.2 + 0.5 * smoothstep(0.4, 2.0, body));
    c = mix(c, haze * (0.85 + 0.25 * uC1.z), clamp(far * 0.85 + uC1.w * 0.5, 0.0, 1.0));
    float a = smoothstep(0.0, 0.5, d) * (1.0 - far * 0.75) * (1.0 - uC1.w * 0.3);
    acc = vec4(c * a, a) + acc * (1.0 - a);
  }

  // Low scud under rain clouds: the nearest layer, so it moves fastest.
  if (uC2.y > 0.0) {
    vec2 w = dome(p, 0.42);
    vec2 q = vec2(w.x * 1.3, w.y * 0.8) + uWind * 1.8 + vec2(3.0, 11.0);
    float n = fbm(q + noise(q * 0.8 + uTime * 0.01) * 0.8, 4);
    float a = smoothstep(0.52, 0.8, n) * uC2.y * 0.65 * (1.0 - far);
    vec3 c = mix(uAmbTop, uAmbLow, 0.6) * (0.7 - 0.35 * uC1.y) + sunLight * 0.12;
    acc = vec4(mix(c, haze, far * 0.7) * a, a) + acc * (1.0 - a);
  }
  gl_FragColor = acc;
}`;

type Program = { program: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
type Gl = {
  gl: WebGLRenderingContext;
  u: Record<string, WebGLUniformLocation | null>;
  main: WebGLProgram;
  tex: Record<"view" | "prev" | "blur" | "mask" | "sky" | "drops" | "room", WebGLTexture>;
  /** Null when the cloud shader is unavailable: the photographed sky stays. */
  clouds: (Program & { texture: WebGLTexture; fbo: WebGLFramebuffer }) | null;
};
const TEXTURE_UNITS = ["view", "prev", "blur", "mask", "sky", "drops", "room"] as const;
const CLOUD_UNIT = 7;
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
  "uCloudsOn",
  "uSunVis",
  "uRegion",
  "uSkyBox",
  "uCloudRes",
  "uW1",
  "uW2",
  "uSunA",
  "uSunB",
  "uOvercast",
  "uFogColor",
  "uSkyMid",
  "uSkyTop",
  "uSunColor",
];
const CLOUD_UNIFORMS = [
  "uBox",
  "uSkyBox",
  "uEye",
  "uTime",
  "uSteps",
  "uGust",
  "uLight",
  "uWind",
  "uC1",
  "uC2",
  "uSun",
  "uSunColor",
  "uAmbTop",
  "uAmbLow",
  "uHazeColor",
];

const glCache = new WeakMap<HTMLCanvasElement, Gl>();
function createGl(canvas: HTMLCanvasElement): Gl | null {
  const cached = glCache.get(canvas);
  if (cached && !cached.gl.isContextLost()) return cached;
  const made = buildGl(canvas);
  if (made) glCache.set(canvas, made);
  return made;
}

function linkProgram(gl: WebGLRenderingContext, fragment: string, what: string) {
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
    console.warn(what, gl.getShaderInfoLog(s));
    return null;
  };
  const vs = shader(gl.VERTEX_SHADER, VERT);
  const fs = shader(gl.FRAGMENT_SHADER, fragment);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  // Both programs draw the same quad from attribute 0.
  gl.bindAttribLocation(program, 0, "aPos");
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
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
  const program = linkProgram(
    gl,
    FRAG,
    "Window shader unavailable; showing the photographed view.",
  );
  if (!program) return null;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const u = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  );
  const tex = {} as Gl["tex"];
  const samplers = ["uView", "uPrev", "uBlur", "uMask", "uSky", "uDrops", "uRoom"];
  const blank = () => {
    const t = gl.createTexture();
    if (!t) return null;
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
    return t;
  };
  for (let i = 0; i < TEXTURE_UNITS.length; i++) {
    gl.activeTexture(gl.TEXTURE0 + i);
    const t = blank();
    if (!t) return null;
    gl.uniform1i(gl.getUniformLocation(program, samplers[i]), i);
    tex[TEXTURE_UNITS[i]] = t;
  }
  gl.uniform1i(gl.getUniformLocation(program, "uClouds"), CLOUD_UNIT);
  // The cloud pass renders into a texture; without it the photographed sky stays.
  let clouds: Gl["clouds"] = null;
  const cloudProgram = linkProgram(
    gl,
    CLOUD_FRAG,
    "Cloud shader unavailable; keeping the photographed sky.",
  );
  gl.activeTexture(gl.TEXTURE0 + CLOUD_UNIT);
  const cloudTexture = cloudProgram && blank();
  const fbo = cloudTexture && gl.createFramebuffer();
  if (cloudProgram && cloudTexture && fbo) {
    gl.useProgram(cloudProgram);
    gl.uniform1i(gl.getUniformLocation(cloudProgram, "uRoom"), 6);
    clouds = {
      program: cloudProgram,
      texture: cloudTexture,
      fbo,
      u: Object.fromEntries(
        CLOUD_UNIFORMS.map((name) => [name, gl.getUniformLocation(cloudProgram, name)]),
      ),
    };
    gl.useProgram(program);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return { gl, u, main: program, tex, clouds };
}

// --- Plate captures -------------------------------------------------------

type Capture = {
  plate: WindowPlate;
  src: string;
  view: HTMLCanvasElement;
  blur: HTMLCanvasElement;
  room: HTMLCanvasElement;
  /** The photographed glow just above the land, per column of the sky box (128 × 1). */
  band: HTMLCanvasElement;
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
  const vctx = view.getContext("2d", { willReadFrequently: true });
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
  return { plate, src, view, blur, room, band: horizonBand(plate, view) };
}

/**
 * The colour of the sky just above the land, column by column, measured from
 * the photo (sun glow, haze, city light). The rendered sky starts from it, so
 * the new sky meets the photographed hills without a seam.
 */
function horizonBand(plate: WindowPlate, view: HTMLCanvasElement) {
  const columns = 128;
  const band = canvas2d(columns, 1);
  const vctx = view.getContext("2d");
  const bctx = band.getContext("2d");
  if (!vctx || !bctx) return band;
  const k = view.width / WINDOW_REGION.width;
  const top = Math.max(0, Math.floor((150 - WINDOW_REGION.y) * k));
  const bottom = Math.ceil((262 - WINDOW_REGION.y) * k);
  const pixels = vctx.getImageData(0, top, view.width, bottom - top);
  const sums: (number[] | null)[] = [];
  for (let i = 0; i < columns; i++) {
    const x = WINDOW_SKY_BOX.x + ((i + 0.5) * WINDOW_SKY_BOX.width) / columns;
    // Only glass: not the jamb, nor the mullion between the panes.
    if (x < 1276 || (x > 1681 && x < 1746)) {
      sums.push(null);
      continue;
    }
    const ridge = skylineAt(plate, x);
    const sum = [0, 0, 0, 0];
    for (let py = ridge - 15; py <= ridge - 4; py += 1) {
      for (let dx = -2; dx <= 2; dx++) {
        const vx = Math.round((x + dx - WINDOW_REGION.x) * k);
        const vy = Math.round((py - WINDOW_REGION.y) * k) - top;
        if (vx < 0 || vx >= view.width || vy < 0 || vy >= pixels.height) continue;
        const at = (vy * view.width + vx) * 4;
        sum[0] += pixels.data[at];
        sum[1] += pixels.data[at + 1];
        sum[2] += pixels.data[at + 2];
        sum[3]++;
      }
    }
    sums.push(sum[3] ? sum : null);
  }
  // Fill the frame columns from their neighbours, then soften across columns.
  const colour = (i: number) => {
    for (let r = 0; r < columns; r++) {
      for (const j of [i - r, i + r]) {
        const sum = sums[j];
        if (sum) return [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]];
      }
    }
    return [128, 128, 128];
  };
  const raw = Array.from({ length: columns }, (_, i) => colour(i));
  const image = bctx.createImageData(columns, 1);
  for (let i = 0; i < columns; i++) {
    const mean = [0, 0, 0];
    let n = 0;
    for (let j = Math.max(0, i - 3); j <= Math.min(columns - 1, i + 3); j++) {
      for (let c = 0; c < 3; c++) mean[c] += raw[j][c];
      n++;
    }
    for (let c = 0; c < 3; c++) image.data[i * 4 + c] = Math.round(mean[c] / n);
    image.data[i * 4 + 3] = 255;
  }
  bctx.putImageData(image, 0, 0);
  return band;
}

/** The room reflection (rows 0-95) with the current and previous horizon bands below it. */
function roomAndBands(current: Capture, previous: Capture | null) {
  const c = canvas2d(112, 100);
  const ctx = c.getContext("2d");
  if (!ctx) return current.room;
  ctx.drawImage(current.room, 0, 0, 112, 96);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(current.band, 0, 96, 112, 2);
  ctx.drawImage((previous ?? current).band, 0, 98, 112, 2);
  return c;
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
  const lamp = lampSilhouettePath(WINDOW_REGION.x, WINDOW_REGION.y, scale);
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
  /** Cloud pass: texture size, accumulated wind drift and its own slow clock. */
  private cloudW = 0;
  private cloudH = 0;
  private cloudTime = 0;
  private gust = 0.5;
  private windX = 3.7;
  private windZ = 1.9;
  private cloudFrames = 0;
  /** The cloud texture is stale and must be re-rendered with the next frame. */
  private cloudPass = true;
  /** Live readings (null = none, or a previewed weather): cloud cover 0..100, wind km/h. */
  private liveCover: number | null = null;
  private liveWind: number | null = null;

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
    // Clouds are soft, so their pass renders at a fraction of the output.
    const cloudScale = tier === "high" ? 0.62 : tier === "medium" ? 0.5 : 0.34;
    const cloudW = Math.max(
      48,
      Math.round(((width * WINDOW_SKY_BOX.width) / WINDOW_REGION.width) * cloudScale),
    );
    const cloudH = Math.max(
      24,
      Math.round(((height * WINDOW_SKY_BOX.height) / WINDOW_REGION.height) * cloudScale),
    );
    const clouds = this.g?.clouds;
    if (clouds && (cloudW !== this.cloudW || cloudH !== this.cloudH)) {
      const { gl } = this.g as Gl;
      this.cloudW = cloudW;
      this.cloudH = cloudH;
      gl.activeTexture(gl.TEXTURE0 + CLOUD_UNIT);
      gl.bindTexture(gl.TEXTURE_2D, clouds.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cloudW, cloudH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, clouds.fbo);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        clouds.texture,
        0,
      );
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        (this.g as Gl).clouds = null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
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
    this.cloudPass = true;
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
    put(6, tex.room, roomAndBands(current, previous ?? null));
    this.cloudPass = true;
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
    this.retarget();
    if (!wasWet || WEATHER[mode].drops === 0) {
      this.drops?.clear();
      this.dropsLive = false;
    }
    this.staticDrops = false;
    this.dirty = true;
    this.opts.clock.invalidate();
  }

  /**
   * Live cloud cover (%) and wind speed (km/h) from the weather API, or null
   * when there is no fresh reading or a weather is being previewed. Without
   * them the clouds follow the weather mode alone.
   */
  setLive(cover: number | null, wind: number | null) {
    if (cover === this.liveCover && wind === this.liveWind) return;
    this.liveCover = cover;
    this.liveWind = wind;
    this.retarget();
    this.dirty = true;
    this.opts.clock.invalidate();
  }

  private retarget() {
    const { mode, intensity } = this;
    const base = WEATHER[mode];
    const scale =
      mode === "rain" ? (intensity === "heavy" ? 1.25 : intensity === "light" ? 0.7 : 1) : 1;
    let { cover, wind } = base;
    // A measured cloud cover refines the fair-weather modes (rain is always overcast).
    if (this.liveCover !== null && ["clear", "partly", "cloudy", "humid"].includes(mode))
      cover = cover * 0.4 + (0.1 + 0.86 * Math.min(1, Math.max(0, this.liveCover / 100))) * 0.6;
    // About 12 km/h is the base drift; calm air still moves the clouds a little.
    if (this.liveWind !== null)
      wind = Math.min(3.2, Math.max(mode === "storm" ? 1.6 : 0.3, 0.3 + this.liveWind / 12));
    this.target = {
      ...base,
      cover,
      wind,
      drops: Math.min(1, base.drops * scale),
      streaks: base.streaks * scale,
    };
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
    const moving = weather.drops > 0 || weather.streaks > 0 || weather.storm > 0 || twinkle > 0;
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
    // The clouds drift with the wind on every tier while motion is allowed; the
    // pass re-renders at 30 Hz (10 Hz on Low), which is smooth at their speed.
    let cloudPass = changing || !animated;
    const cloudy = weather.cover > 0 || weather.cirrus > 0 || weather.scud > 0;
    if (this.g?.clouds && cloudy && info.dt > 0 && this.motion) {
      this.cloudTime = (this.cloudTime + info.dt) % 100000;
      // Two slow cycles give intermittent gusts without reversing the wind.
      this.gust = Math.max(0, Math.min(1,
        0.48 + 0.28 * Math.sin(this.cloudTime * 0.31)
        + 0.16 * Math.sin(this.cloudTime * 0.87 + 1.8)));
      const drift = weather.wind * (0.008 + 0.009 * this.gust) * info.dt;
      this.windX = (this.windX - drift) % 4096;
      this.windZ = (this.windZ + drift * 0.17) % 4096;
      this.cloudFrames++;
      if (this.cloudFrames % (info.tier === "low" ? 3 : 2) === 0) {
        this.dirty = true;
        cloudPass = true;
      }
    }
    this.cloudPass = cloudPass || this.cloudPass;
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
      studioAudio.lightning();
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
    const plate = this.shownPlate ?? "day";
    const mixT = this.prevPlate ? easeCss(this.mix) : 1;
    // During a phase cross-fade the sky and cloud light blend between plates.
    const before = PHASES[this.prevPlate ?? plate];
    const blend = (key: "skyMid" | "skyTop" | "sunColor" | "ambientTop" | "ambientLow" | "fog") =>
      phase[key].map((v, i) => before[key][i] + (v - before[key][i]) * mixT);
    const sunA = WINDOW_SUN[plate];
    const sunB = WINDOW_SUN[this.prevPlate ?? plate];
    const horizon =
      WINDOW_HORIZON[this.prevPlate ?? plate] +
      (WINDOW_HORIZON[plate] - WINDOW_HORIZON[this.prevPlate ?? plate]) * mixT;
    const clouds = g.clouds;
    if (clouds && this.cloudPass && this.cloudW) {
      this.cloudPass = false;
      const c = clouds.u;
      gl.bindFramebuffer(gl.FRAMEBUFFER, clouds.fbo);
      gl.viewport(0, 0, this.cloudW, this.cloudH);
      gl.useProgram(clouds.program);
      gl.disable(gl.BLEND);
      const { x, y, width, height } = WINDOW_SKY_BOX;
      gl.uniform4f(c.uBox, x, y, width, height);
      gl.uniform4f(c.uSkyBox, x, y, width, height);
      // Eye level sits a little under the ridge, so the deck never pinches to a line.
      gl.uniform1f(c.uEye, horizon + 16);
      gl.uniform1f(c.uTime, this.cloudTime);
      gl.uniform1f(c.uGust, this.gust);
      const low = this.opts.clock.tier === "low";
      gl.uniform1f(c.uSteps, low ? 2 : this.opts.clock.tier === "high" ? 4 : 3);
      gl.uniform2f(c.uWind, this.windX, this.windZ);
      gl.uniform4f(c.uC1, w.cover, w.cloudDark, w.sunVis, Math.min(1, w.fog + w.haze * 2));
      gl.uniform4f(c.uC2, w.cirrus, w.scud, w.low, w.thick);
      const lx = (sunB.x + (sunA.x - sunB.x) * mixT - 1480) / 520;
      const ly = before.lightElevation + (phase.lightElevation - before.lightElevation) * mixT;
      const ll = Math.hypot(lx, ly, 1);
      gl.uniform3f(c.uLight, lx / ll, ly / ll, 1 / ll);
      gl.uniform4f(
        c.uSun,
        sunB.x + (sunA.x - sunB.x) * mixT,
        sunB.y + (sunA.y - sunB.y) * mixT,
        0,
        0,
      );
      gl.uniform3fv(c.uSunColor, blend("sunColor"));
      gl.uniform3fv(c.uAmbTop, blend("ambientTop"));
      gl.uniform3fv(c.uAmbLow, blend("ambientLow"));
      gl.uniform3fv(c.uHazeColor, blend("fog"));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(g.main);
      gl.enable(gl.BLEND);
    }
    gl.activeTexture(gl.TEXTURE0 + CLOUD_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, clouds ? clouds.texture : null);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const wet = w.drops > 0 && this.drops;
    if (wet && this.drops) {
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, tex.drops);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.drops.canvas);
    }
    gl.uniform1f(u.uMix, mixT);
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
    gl.uniform1f(u.uCloudsOn, clouds && this.cloudW ? 1 : 0);
    gl.uniform1f(u.uSunVis, w.sunVis);
    gl.uniform2f(u.uCloudRes, Math.max(1, this.cloudW), Math.max(1, this.cloudH));
    gl.uniform4f(
      u.uSkyBox,
      WINDOW_SKY_BOX.x,
      WINDOW_SKY_BOX.y,
      WINDOW_SKY_BOX.width,
      WINDOW_SKY_BOX.height,
    );
    gl.uniform4f(u.uSunA, sunA.x, sunA.y, sunA.r, sunA.moon ? 1 : 0);
    gl.uniform4f(u.uSunB, sunB.x, sunB.y, sunB.r, sunB.moon ? 1 : 0);
    gl.uniform3fv(u.uSkyMid, blend("skyMid"));
    gl.uniform3fv(u.uSkyTop, blend("skyTop"));
    gl.uniform3fv(u.uSunColor, blend("sunColor"));
    gl.uniform4f(
      u.uRegion,
      WINDOW_REGION.x,
      WINDOW_REGION.y,
      WINDOW_REGION.width,
      WINDOW_REGION.height,
    );
    gl.uniform4f(u.uW1, w.overcast, w.cover, w.cloudDark, w.fog);
    gl.uniform4f(u.uW2, w.blur, w.haze, w.streaks, w.storm);
    gl.uniform3fv(u.uOvercast, phase.overcast);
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
    ctx.clip(lampSilhouettePath(WINDOW_REGION.x, WINDOW_REGION.y, scale));
    ctx.drawImage(current.view, 0, 0, width, height);
    ctx.restore();
  }
}
