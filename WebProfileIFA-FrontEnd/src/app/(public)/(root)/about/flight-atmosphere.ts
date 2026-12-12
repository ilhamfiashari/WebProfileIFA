import type { RainIntensity, WeatherScene } from "@/lib/local-weather";
import type { CockpitMode, CockpitPhase } from "./cockpit-flight";

/**
 * Time of day and weather for the flight scene, as one continuous state that
 * every renderer (city, chase jet) reads on the shared frame clock.
 *
 * - The sun follows the real solar ephemeris for the location and date. Its
 *   path is expressed in the view frame of the canal corridor; the corridor is
 *   aligned so that the day's sunset lies just right of the vanishing point.
 * - "Follow local time" uses the forecast's sunrise and sunset (or the local
 *   clock when they are unavailable). Manual phases are fixed points on the
 *   same path, so a phase change replays the sky in between (night to morning
 *   passes through sunrise).
 * - Weather parameters ease toward the selected scene; nothing jumps.
 * - Environment maps are re-baked only when `envVersion` changes: at the middle
 *   and end of a phase change, once a weather change has settled, or after the
 *   followed sun has drifted a few degrees. Never per frame.
 *
 * No three.js import: this module is plain numbers so it stays allocation-free
 * and testable.
 */

const DEG = Math.PI / 180;
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Day progress: 0 = sunrise, 1 = sunset; below 0 / above 1 is night. */
export const PHASE_PROGRESS: Record<Exclude<CockpitPhase, "night">, number> = {
  dawn: 0.024,
  morning: 0.15,
  day: 0.42,
  afternoon: 0.83,
  dusk: 0.976,
};
/** Deep night on either side of the day; both give the same sun elevation. */
export const NIGHT_PROGRESS = 1.17;

export type WeatherLook = {
  /** Stratus/altostratus deck coverage, 0..1. */
  cover: number;
  /** Cumulus impostor amount, 0..1. */
  cumulus: number;
  /** Cloud darkness (rain shafts, storm), 0..1. */
  dark: number;
  /** Sea-level visibility in metres. */
  visibility: number;
  /** Scale height of the haze/fog in metres. */
  fogHeight: number;
  /** How grey (weather) the haze is, versus sky coloured. */
  tint: number;
  wet: number;
  rain: number;
  snow: number;
  storm: number;
  turbulence: number;
  /** Direct-light reduction by cloud, 0..1. */
  dim: number;
  turbidity: number;
};

const LOOK_KEYS = [
  "cover",
  "cumulus",
  "dark",
  "visibility",
  "fogHeight",
  "tint",
  "wet",
  "rain",
  "snow",
  "storm",
  "turbulence",
  "dim",
  "turbidity",
] as const satisfies readonly (keyof WeatherLook)[];

const look = (values: Partial<WeatherLook>): WeatherLook => ({
  cover: 0.05,
  cumulus: 0.45,
  dark: 0,
  visibility: 60000,
  fogHeight: 900,
  tint: 0.3,
  wet: 0,
  rain: 0,
  snow: 0,
  storm: 0,
  turbulence: 0.06,
  dim: 0,
  turbidity: 4.6,
  ...values,
});

/** Visual targets per scene. "unknown" (no live data) renders a neutral, lightly
 * clouded day; the UI labels it as simulation, never as an observation. */
export const WEATHER_LOOKS: Record<WeatherScene, WeatherLook> = {
  unknown: look({ cover: 0.08, cumulus: 0.5 }),
  clear: look({ cover: 0.02, cumulus: 0.42, visibility: 85000, fogHeight: 800, turbidity: 3.2 }),
  hot: look({
    cover: 0.02,
    cumulus: 0.24,
    visibility: 40000,
    fogHeight: 1100,
    tint: 0.5,
    turbidity: 7.5,
  }),
  "partly-cloudy": look({ cover: 0.18, cumulus: 0.72, visibility: 65000, turbidity: 5 }),
  overcast: look({
    cover: 0.9,
    cumulus: 0.85,
    dark: 0.32,
    visibility: 30000,
    fogHeight: 1000,
    tint: 0.55,
    dim: 0.5,
    turbidity: 8,
    turbulence: 0.18,
  }),
  fog: look({
    cover: 0.7,
    cumulus: 0.15,
    dark: 0.15,
    // T3: 2.6 km (was 1.8 km) so the nearest towers keep their silhouettes.
    visibility: 2600,
    fogHeight: 420,
    tint: 0.88,
    wet: 0.35,
    dim: 0.4,
    turbidity: 9,
    turbulence: 0.12,
  }),
  dew: look({
    cover: 0.2,
    cumulus: 0.4,
    visibility: 18000,
    fogHeight: 650,
    tint: 0.35,
    wet: 0.3,
    turbidity: 7,
  }),
  drizzle: look({
    cover: 0.93,
    cumulus: 0.7,
    dark: 0.45,
    visibility: 16000,
    fogHeight: 1000,
    tint: 0.7,
    wet: 0.6,
    rain: 0.2,
    dim: 0.55,
    turbidity: 9,
    turbulence: 0.3,
  }),
  rain: look({
    cover: 0.98,
    cumulus: 0.62,
    dark: 0.62,
    visibility: 9000,
    fogHeight: 900,
    tint: 0.8,
    wet: 1,
    rain: 0.75,
    dim: 0.66,
    turbidity: 10,
    turbulence: 0.55,
  }),
  storm: look({
    cover: 1,
    cumulus: 0.9,
    dark: 0.86,
    visibility: 6500,
    fogHeight: 900,
    tint: 0.85,
    wet: 1,
    rain: 1,
    storm: 1,
    dim: 0.78,
    turbidity: 10,
    turbulence: 1,
  }),
  snow: look({
    cover: 0.95,
    cumulus: 0.5,
    dark: 0.3,
    visibility: 6000,
    fogHeight: 900,
    tint: 0.85,
    wet: 0.2,
    rain: 0.7,
    snow: 1,
    dim: 0.5,
    turbidity: 9,
    turbulence: 0.3,
  }),
};

export type AtmosphereTarget = {
  mode: CockpitMode;
  phase: CockpitPhase;
  /** Absolute ms (null before hydration). */
  now: number | null;
  /** Fractional local hour at the weather location (clock fallback). */
  hour: number;
  sunrise?: number | null;
  sunset?: number | null;
  latitude: number;
  scene: WeatherScene;
  intensity: RainIntensity;
  /** Live observations only (null = unknown, never invented). */
  windSpeed: number | null;
  cloudCover: number | null;
};

export type Atmosphere = {
  progress: number;
  /** Phase transition, in progress units (null when settled). */
  from: number;
  to: number;
  t: number;
  duration: number;
  /** Sun direction in the view frame (x right, y up, -z ahead). */
  sun: [number, number, number];
  /** Sun elevation in radians. */
  elevation: number;
  /** 1 = full daylight, 0 = night. */
  day: number;
  /** 1 = deep night (shared hook for window lights, `nightFactor`). */
  night: number;
  /** Blue-hour amount (sun just below the horizon). */
  twilight: number;
  /** Golden-hour amount (sun low above the horizon). */
  golden: number;
  look: WeatherLook;
  target: WeatherLook;
  /** Wind across the corridor in m/s (+x), and accumulated cloud drift in metres. */
  wind: number;
  drift: number;
  /** Lightning: current flash (0..1), view-frame direction and strike counter. */
  flash: number;
  flashDir: [number, number, number];
  strike: number;
  strikeAt: number;
  nextStrike: number;
  /** True when the strike draws a visible bolt (others are sheet lightning). */
  bolt: boolean;
  elapsed: number;
  /** Bumped whenever a renderer should re-bake its environment map. */
  envVersion: number;
  envElevation: number;
  envMidpoint: boolean;
  envWeather: number;
  /** Bumped whenever any visual parameter changed this frame. */
  version: number;
  initialized: boolean;
  /** Last target seen (progress and weather key), to tell a pause from a change. */
  goal: number;
  targetKey: number;
};

export function createAtmosphere(): Atmosphere {
  return {
    progress: PHASE_PROGRESS.day,
    from: 0,
    to: 0,
    t: 0,
    duration: 0,
    sun: [0, 1, 0],
    elevation: Math.PI / 2,
    day: 1,
    night: 0,
    twilight: 0,
    golden: 0,
    look: { ...WEATHER_LOOKS.unknown },
    target: { ...WEATHER_LOOKS.unknown },
    wind: 4,
    drift: 0,
    flash: 0,
    flashDir: [0, 0.1, -1],
    strike: 0,
    strikeAt: -10,
    nextStrike: 4,
    bolt: false,
    elapsed: 0,
    envVersion: 0,
    envElevation: 0,
    envMidpoint: false,
    envWeather: 0,
    version: 0,
    initialized: false,
    goal: Number.NaN,
    targetKey: -1,
  };
}

/** Solar declination (radians) for an absolute time; ±0.5° accuracy is plenty here. */
export function solarDeclination(time: number) {
  const start = Date.UTC(new Date(time).getUTCFullYear(), 0, 1);
  const day = (time - start) / 86400000;
  return -23.44 * DEG * Math.cos(((2 * Math.PI) / 365.24) * (day + 10));
}

/** Hour angle of sunset (radians) for a latitude and declination. */
function sunsetHourAngle(latitude: number, declination: number) {
  return Math.acos(clamp(-Math.tan(latitude * DEG) * Math.tan(declination), -1, 1));
}

/** Sun in local east/north/up for an hour angle (radians, + = afternoon). */
function sunEnu(latitude: number, declination: number, hourAngle: number, out: number[]) {
  const lat = latitude * DEG;
  out[0] = -Math.cos(declination) * Math.sin(hourAngle);
  out[1] =
    Math.sin(declination) * Math.cos(lat) -
    Math.cos(declination) * Math.sin(lat) * Math.cos(hourAngle);
  out[2] =
    Math.sin(declination) * Math.sin(lat) +
    Math.cos(declination) * Math.cos(lat) * Math.cos(hourAngle);
  return out;
}

const enu = [0, 0, 0];
/** View-frame sun direction for a day progress. `dayHours` comes from the
 * forecast when available, otherwise from the latitude and date. */
export function sunDirection(
  progress: number,
  latitude: number,
  time: number,
  dayHours: number | null,
  out: [number, number, number],
) {
  const declination = solarDeclination(time);
  const h0 = sunsetHourAngle(latitude, declination);
  const halfDay = dayHours ? clamp(dayHours, 6, 18) * 7.5 * DEG : h0;
  const hourAngle = (progress - 0.5) * 2 * halfDay;
  // Corridor heading: the sunset azimuth less 10°, so the low sun sits in view.
  sunEnu(latitude, declination, h0, enu);
  const heading = Math.atan2(enu[0], enu[1]) - 10 * DEG;
  sunEnu(latitude, declination, hourAngle, enu);
  const fx = Math.sin(heading),
    fy = Math.cos(heading);
  out[0] = enu[0] * Math.cos(heading) - enu[1] * Math.sin(heading);
  out[1] = enu[2];
  out[2] = -(enu[0] * fx + enu[1] * fy);
  const length = Math.hypot(out[0], out[1], out[2]) || 1;
  out[0] /= length;
  out[1] /= length;
  out[2] /= length;
  return out;
}

function validSolar(target: AtmosphereTarget) {
  const { now, sunrise, sunset } = target;
  return (
    now !== null &&
    typeof sunrise === "number" &&
    typeof sunset === "number" &&
    Number.isFinite(sunrise) &&
    Number.isFinite(sunset) &&
    sunset > sunrise &&
    now >= sunrise - 14 * 3600_000 &&
    now <= sunset + 14 * 3600_000
  );
}

/** Target day progress for the selected mode. */
export function targetProgress(target: AtmosphereTarget, current: number) {
  if (target.mode === "auto") {
    const p = validSolar(target)
      ? (target.now! - target.sunrise!) / (target.sunset! - target.sunrise!)
      : (target.hour - 6) / 12;
    // Beyond these the sun is far below the horizon and the sky no longer changes.
    return clamp(p, -0.25, 1.25);
  }
  if (target.phase === "night") return current >= 0.35 ? NIGHT_PROGRESS : 1 - NIGHT_PROGRESS;
  return PHASE_PROGRESS[target.phase];
}

const FAIR = new Set<WeatherScene>(["clear", "hot", "partly-cloudy", "dew"]);
/** Weather look target, refined by the live observation when there is one. */
export function targetLook(target: AtmosphereTarget, out: WeatherLook) {
  const base = WEATHER_LOOKS[target.scene] ?? WEATHER_LOOKS.unknown;
  Object.assign(out, base);
  if (target.scene === "rain" || target.scene === "drizzle") {
    out.rain *= target.intensity === "heavy" ? 1.25 : target.intensity === "light" ? 0.6 : 1;
    out.rain = clamp(out.rain, 0.12, 1);
  }
  // Fair-weather scenes follow the measured cloud cover.
  if (target.cloudCover !== null && FAIR.has(target.scene)) {
    const cover = clamp(target.cloudCover / 100, 0, 1);
    out.cumulus = clamp(0.18 + cover * 0.75, 0, 0.95);
    out.cover = clamp((cover - 0.35) * 0.6, 0.02, 0.5);
  }
  return out;
}

const DEFAULT_WIND: Partial<Record<WeatherScene, number>> = {
  storm: 13,
  rain: 8,
  drizzle: 5,
  snow: 4,
  overcast: 6,
};

function dayLength(target: AtmosphereTarget) {
  return validSolar(target) ? (target.sunset! - target.sunrise!) / 3600_000 : null;
}

/**
 * Lightning envelope (0..1): at most two smooth pulses per strike, never a
 * strobe. The leader is folded into one main stroke (60 ms smooth rise, ~110 ms
 * decay); about half the strikes add one weaker restrike 0.30-0.48 s later.
 * With strikes at least 1.5 s apart this is at most two flashes in any second
 * (WCAG 2.3.1 allows three); the scene boost per unit flash is capped by each
 * renderer (city hemisphere, jet) so the frame-mean luminance change stays small.
 */
export const STRIKE_MIN_INTERVAL = 1.5;
/** How much one unit of flash lights each part of the scene. Capped so a
 * storm-night strike changes no 1/12-of-frame region by more than ~0.1
 * relative luminance (measured); the bolt ribbon itself stays at full strength. */
export const FLASH_LIGHT = { sky: 0.2, cityHemi: 0.55, jetHemi: 0.4 };
export function strikeFlash(age: number, seed: number) {
  if (age <= 0 || age >= 0.9) return 0;
  const pulse = (at: number, gain: number) => {
    const x = age - at;
    if (x <= 0) return 0;
    const rise = smooth(0, 0.06, x);
    return gain * rise * Math.exp(-Math.max(0, x - 0.06) / 0.11);
  };
  let value = pulse(0, 1);
  if (seed > 0.5) value += pulse(0.3 + (seed - 0.5) * 0.36, 0.25 + (seed - 0.5) * 0.4);
  // Fade the tail to exactly zero before the window closes (no step at 0.9 s).
  return Math.min(1, value) * (1 - smooth(0.72, 0.9, age));
}

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Advance the atmosphere by `dt` seconds. `animate` is false for paused or
 * reduced-motion static frames: everything lands on its target at once and
 * no lightning is shown.
 */
export function advanceAtmosphere(
  state: Atmosphere,
  target: AtmosphereTarget,
  dt: number,
  animate: boolean,
) {
  const time = target.now ?? Date.now();
  const goal = targetProgress(target, state.progress);
  const hours = dayLength(target);
  const firstFrame = !state.initialized;
  const bakedVersion = state.envVersion;
  let changed = firstFrame;
  targetLook(target, state.target);

  const targetKey = weatherKey(state.target);
  // A pause mid-change freezes the sky where it is; a change made while
  // paused (or under reduced motion) lands on the new target at once.
  const retargeted = goal !== state.goal || targetKey !== state.targetKey;
  state.goal = goal;
  state.targetKey = targetKey;
  if (!animate && !firstFrame && !retargeted) {
    // Frozen as it was (a paused flash stays a still photograph).
  } else if (!animate || firstFrame) {
    let moved = state.progress !== goal || state.duration !== 0;
    state.progress = goal;
    state.duration = 0;
    state.t = 0;
    for (const key of LOOK_KEYS) {
      if (state.look[key] !== state.target[key]) moved = true;
      state.look[key] = state.target[key];
    }
    // A static frame lands on the new look at once, so it is baked at once.
    if (moved) {
      changed = true;
      state.envVersion++;
    }
    state.flash = 0;
  } else {
    // Start (or retarget) a phase change. Deep night is folded onto the side
    // the move needs, so night -> morning passes through sunrise.
    const end = state.duration ? state.to : state.progress;
    if (Math.abs(goal - end) > 0.0035) {
      let start = state.progress;
      const deepNight = start > 1.08 || start < -0.08;
      if (deepNight && goal <= 0.5 && start > 1) start = 1 - start;
      if (deepNight && goal > 0.5 && start < 0) start = 1 - start;
      const distance = Math.abs(goal - start);
      state.from = start;
      state.to = goal;
      state.t = 0;
      // Auto mode drifts by tiny steps: ease them over a couple of seconds.
      state.duration = clamp(2 + distance * 4.2, 2, 6);
      state.envMidpoint = false;
    } else if (!state.duration && state.progress !== goal) {
      state.progress = goal;
      changed = true;
    }
    if (state.duration) {
      state.t = Math.min(state.duration, state.t + dt);
      const x = state.t / state.duration;
      const s = x * x * x * (x * (x * 6 - 15) + 10);
      state.progress = state.from + (state.to - state.from) * s;
      changed = true;
      if (!state.envMidpoint && x >= 0.5) {
        state.envMidpoint = true;
        state.envVersion++;
      }
      if (x >= 1) {
        state.duration = 0;
        state.progress = state.to;
        state.envVersion++;
      }
    }
    // Weather eases in: clouds and haze over ~2 s, wet surfaces dry more slowly.
    let settled = true;
    for (const key of LOOK_KEYS) {
      const from = state.look[key],
        to = state.target[key];
      if (from === to) continue;
      const tau = key === "wet" ? (to > from ? 3 : 8) : key === "rain" || key === "snow" ? 1.2 : 2;
      const scale = key === "visibility" || key === "fogHeight" ? Math.max(Math.abs(to), 1) : 1;
      // Exponential ease plus a small constant rate, so it actually arrives.
      const step = Math.max(Math.abs(to - from) * (1 - Math.exp(-dt / tau)), 0.04 * scale * dt);
      let next = from + Math.sign(to - from) * Math.min(Math.abs(to - from), step);
      if (Math.abs(to - next) < 0.002 * scale) next = to;
      state.look[key] = next;
      changed = true;
      if (Math.abs(to - next) > 0.05 * scale) settled = false;
    }
    if (settled && state.envWeather !== weatherKey(state.target)) {
      state.envWeather = weatherKey(state.target);
      state.envVersion++;
    }
  }
  if (firstFrame || (!animate && retargeted)) state.envWeather = targetKey;

  sunDirection(state.progress, target.latitude, time, hours, state.sun);
  const elevation = Math.asin(clamp(state.sun[1], -1, 1));
  state.elevation = elevation;
  const e = elevation / DEG;
  state.day = smooth(-4, 8, e);
  state.night = 1 - smooth(-11, 1, e);
  state.twilight = smooth(-13, -3, e) * (1 - smooth(-1.5, 3, e));
  state.golden = smooth(-3, 1, e) * (1 - smooth(5, 20, e));
  // Bake after the followed sun has moved a few degrees (auto mode, slowly).
  if (
    !state.duration &&
    state.envVersion === bakedVersion &&
    Math.abs(elevation - state.envElevation) > 3 * DEG
  )
    state.envVersion++;
  if (state.envVersion !== bakedVersion || firstFrame) state.envElevation = elevation;

  const windTarget =
    target.windSpeed !== null
      ? clamp(target.windSpeed / 3.6, 0, 30)
      : (DEFAULT_WIND[target.scene] ?? 3.5);
  state.wind = animate
    ? state.wind + (windTarget - state.wind) * (1 - Math.exp(-dt / 3))
    : windTarget;
  if (animate) state.drift = (state.drift + state.wind * dt) % 1e6;

  // Lightning at irregular intervals (4-15 s), only while animating.
  state.elapsed += animate ? dt : 0;
  if (animate && state.look.storm > 0.5) {
    if (state.elapsed >= state.nextStrike) {
      state.strike++;
      state.strikeAt = state.elapsed;
      const r = hash(state.strike);
      // Irregular: 4-15 s, sometimes sooner, never under STRIKE_MIN_INTERVAL.
      state.nextStrike =
        state.elapsed +
        Math.max(STRIKE_MIN_INTERVAL, 4 + hash(state.strike + 0.5) * 11 + (r > 0.8 ? -2.5 : 0));
      // Strikes land in the visible part of the view (the left is the text column).
      const azimuth = (-18 + hash(state.strike + 0.25) * 70) * DEG;
      const up = (2 + hash(state.strike + 0.75) * 10) * DEG;
      state.flashDir[0] = Math.sin(azimuth) * Math.cos(up);
      state.flashDir[1] = Math.sin(up);
      state.flashDir[2] = -Math.cos(azimuth) * Math.cos(up);
      state.bolt = r > 0.45;
    }
    const flash =
      strikeFlash(state.elapsed - state.strikeAt, hash(state.strike + 0.33)) * state.look.storm;
    if (flash !== state.flash) {
      state.flash = flash;
      changed = true;
    }
  } else if (animate && state.flash !== 0) {
    state.flash = 0;
    changed = true;
  }
  if (animate && state.look.storm <= 0.5) state.nextStrike = state.elapsed + 2.5;

  if (changed) state.version++;
  state.initialized = true;
  return state;
}

function weatherKey(look: WeatherLook) {
  let key = 0;
  for (const k of LOOK_KEYS) key = (key * 31 + Math.round(look[k] * 100)) % 1e9;
  return key;
}

// ---------------------------------------------------------------------------
// Sky radiance (Preetham-Hoffman single scattering, as in three's Sky addon),
// mirrored in GLSL in atmosphere-shaders.ts. Used on the CPU only for the
// light colours: sun transmittance, sky ambient and haze.

const TOTAL_RAYLEIGH = [5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5];
const MIE_CONST = [1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14];
export const SKY = { rayleigh: 2.4, mie: 0.0045, mieG: 0.82, gain: 0.075 };

export type SkyCoefficients = { betaR: number[]; betaM: number[]; sunE: number };
export function skyCoefficients(turbidity: number, sunY: number, out: SkyCoefficients) {
  const c = 0.2 * turbidity * 10e-18;
  for (let i = 0; i < 3; i++) {
    out.betaR[i] = TOTAL_RAYLEIGH[i] * SKY.rayleigh;
    out.betaM[i] = 0.434 * c * MIE_CONST[i] * SKY.mie;
  }
  const zenith = Math.acos(clamp(sunY, -1, 1));
  out.sunE = 1000 * Math.max(0, 1 - Math.exp(-((1.6110731556870734 - zenith) / 1.5)));
  return out;
}

/** Linear extinction along a view ray of elevation sin `y`. */
export function skyExtinction(coefficients: SkyCoefficients, y: number, out: number[]) {
  const zenith = Math.acos(clamp(y, 0, 1));
  const inverse = 1 / (Math.cos(zenith) + 0.15 * Math.pow(93.885 - zenith / DEG, -1.253));
  for (let i = 0; i < 3; i++) {
    out[i] = Math.exp(
      -(coefficients.betaR[i] * 8400 * inverse + coefficients.betaM[i] * 1250 * inverse),
    );
  }
  return out;
}

const fex = [0, 0, 0];
/** Preetham in-scattered radiance for a view direction (no sun disc). */
export function skyRadiance(
  coefficients: SkyCoefficients,
  sun: number[],
  dir: number[],
  out: number[],
) {
  skyExtinction(coefficients, dir[1], fex);
  const cosTheta = dir[0] * sun[0] + dir[1] * sun[1] + dir[2] * sun[2];
  const r = 0.0596831 * (1 + (cosTheta * 0.5 + 0.5) ** 2);
  const g = SKY.mieG,
    g2 = g * g;
  const m = (0.0795775 * (1 - g2)) / Math.pow(1 - 2 * g * cosTheta + g2, 1.5);
  const sunset = clamp((1 - sun[1]) ** 5, 0, 1);
  for (let i = 0; i < 3; i++) {
    const br = coefficients.betaR[i],
      bm = coefficients.betaM[i];
    const ratio = (br * r + bm * m) / (br + bm);
    let lin = Math.pow(coefficients.sunE * ratio * (1 - fex[i]), 1.5);
    lin *= 1 + (Math.sqrt(coefficients.sunE * ratio * fex[i]) - 1) * sunset;
    out[i] = (lin + 0.1 * fex[i]) * 0.04 * SKY.gain;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Light colours derived from the sky model, recomputed only when the state's
// version changes. Shared by the city and the chase jet so both agree.

export type Rgb = [number, number, number];
export type AtmosphereLights = {
  version: number;
  exposure: number;
  sunColor: Rgb;
  sunIntensity: number;
  skyColor: Rgb;
  groundColor: Rgb;
  hemiIntensity: number;
  /** Linear sky radiance at the zenith and the horizon (sky units). */
  zenith: Rgb;
  horizon: Rgb;
  /** Cloud colours: sun-lit, shaded base and ambient. */
  cloudLit: Rgb;
  cloudShade: Rgb;
  /** Grey haze colour for weather. */
  fogTint: Rgb;
  /** Sun light forward-scattered by haze. */
  sunHaze: Rgb;
  sunDisc: Rgb;
  cityGlow: Rgb;
  twilightColor: Rgb;
  betaR: Rgb;
  betaM: Rgb;
  sunE: number;
  /** Haze: sea-level extinction per metre, 1/scale height, far fade start (m). */
  fogDensity: number;
  fogFalloff: number;
  fogFar: number;
  fogTintMix: number;
};

const rgb = (): Rgb => [0, 0, 0];
export function createAtmosphereLights(): AtmosphereLights {
  return {
    version: -1,
    exposure: 1,
    sunColor: rgb(),
    sunIntensity: 0,
    skyColor: rgb(),
    groundColor: rgb(),
    hemiIntensity: 0,
    zenith: rgb(),
    horizon: rgb(),
    cloudLit: rgb(),
    cloudShade: rgb(),
    fogTint: rgb(),
    sunHaze: rgb(),
    sunDisc: rgb(),
    cityGlow: rgb(),
    twilightColor: rgb(),
    betaR: rgb(),
    betaM: rgb(),
    sunE: 0,
    fogDensity: 0,
    fogFalloff: 0,
    fogFar: 0,
    fogTintMix: 0,
  };
}

const coefficients: SkyCoefficients = { betaR: [0, 0, 0], betaM: [0, 0, 0], sunE: 0 };
const scratch = [0, 0, 0],
  scratchDir = [0, 0, 0],
  sunFex = [0, 0, 0];
const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const set = (out: number[], r: number, g: number, b: number) => {
  out[0] = r;
  out[1] = g;
  out[2] = b;
  return out;
};
/** Noon reference (75° sun, clear air): direct-sun and zenith luminance. */
const NOON = (() => {
  const c: SkyCoefficients = { betaR: [0, 0, 0], betaM: [0, 0, 0], sunE: 0 };
  const sun = [0, Math.sin(75 * DEG), -Math.cos(75 * DEG)];
  skyCoefficients(4.6, sun[1], c);
  const t = skyExtinction(c, sun[1], [0, 0, 0]);
  const z = skyRadiance(c, sun, [0, 1, 0], [0, 0, 0]);
  const h = skyRadiance(c, sun, [1, 0.03, 0], [0, 0, 0]);
  return {
    direct: (lum(t) * c.sunE) / 1000,
    zenith: lum(z),
    horizon: lum(h),
    sinElevation: sun[1],
  };
})();
const MOON_SKY = [0.55, 0.65, 0.85];

export function deriveLights(state: Atmosphere, out: AtmosphereLights) {
  const l = state.look,
    sun = state.sun;
  skyCoefficients(l.turbidity, sun[1], coefficients);
  for (let i = 0; i < 3; i++) {
    out.betaR[i] = coefficients.betaR[i];
    out.betaM[i] = coefficients.betaM[i];
  }
  out.sunE = coefficients.sunE;
  // Direct sun: extinction along the sun ray times the solar intensity.
  // Light extinction uses a slightly raised path so the low sun stays golden
  // rather than the model's near-black red at the very horizon.
  skyExtinction(coefficients, Math.max(0.07, sun[1]), sunFex);
  const cloudPass = 1 - l.dim * 0.9;
  const lowSun = smooth(-1.5, 2.5, state.elevation / DEG);
  for (let i = 0; i < 3; i++) scratch[i] = (sunFex[i] * coefficients.sunE) / 1000;
  const direct = lum(scratch);
  const peak = Math.max(scratch[0], scratch[1], scratch[2], 1e-6);
  set(out.sunColor, scratch[0] / peak, scratch[1] / peak, scratch[2] / peak);
  skyRadiance(coefficients, sun, set(scratchDir, 0, 1, 0), out.zenith);
  // Horizon, 90° away from the sun in azimuth: the neutral haze colour.
  const hx = -sun[2],
    hz = sun[0],
    hl = Math.hypot(hx, hz) || 1;
  skyRadiance(coefficients, sun, set(scratchDir, hx / hl, 0.03, hz / hl), out.horizon);
  const zenithLum = lum(out.zenith) + 1e-5;
  // Camera adaptation: low light is exposed up (as a camera would), but never
  // all the way, so dusk and night still read darker than noon.
  // Camera adaptation: light values stay physical (relative to noon) and the
  // exposure follows the scene key, partially (dusk still reads darker).
  // Expose for the darker of the side and forward horizon (looking away from
  // a low sun, the sky in view is the dim anti-solar side).
  const forward = lum(skyRadiance(coefficients, sun, set(scratchDir, 0, 0.05, -1), scratch));
  const horizonLum = Math.min(lum(out.horizon), forward);
  const key =
    (zenithLum / NOON.zenith) * 0.35 +
    (horizonLum / NOON.horizon) * 0.35 +
    ((direct / NOON.direct) * 0.3 * Math.max(sun[1], 0.1)) / NOON.sinElevation;
  const adapted = clamp(Math.pow(1 / Math.max(key, 1e-4), 0.42), 1, 5);
  const night = state.night;
  // Night is lit by the city and the moon at a fixed exposure.
  out.exposure = (adapted + (1.35 - adapted) * night) * (1 - l.dim * 0.22) * (1 - l.storm * 0.28);

  // Direct light, compressed like a camera's response so a low sun still
  // models the city (golden, long shadows) instead of switching off.
  // A sun on the horizon keeps a golden floor (the model's extinction is
  // harsher there than a real sunset looks).
  out.sunIntensity = 3.2 * Math.max(direct / NOON.direct, 0.085 * lowSun) * cloudPass;
  // Sky (hemisphere) light: the zenith colour, desaturated toward grey by cloud.
  const sky = out.skyColor,
    skyLum = zenithLum;
  for (let i = 0; i < 3; i++) sky[i] = out.zenith[i] / skyLum;
  const grey = 0.45 + l.cover * 0.5;
  for (let i = 0; i < 3; i++) sky[i] = sky[i] + (1 - sky[i]) * grey;
  out.hemiIntensity = 1.9 * Math.min(1.3, skyLum / NOON.zenith) * (1 - l.dim * 0.35) + night * 0.45;
  // Moonlit, light-polluted night: a cool sky and a warm city bounce from below.
  for (let i = 0; i < 3; i++) sky[i] = sky[i] * (1 - night) + MOON_SKY[i] * night;
  const bounce = 0.35 * Math.min(1, direct / NOON.direct + 0.25);
  set(
    out.groundColor,
    0.28 * bounce + 0.33 * night,
    0.27 * bounce + 0.25 * night,
    0.25 * bounce + 0.22 * night,
  );

  // Clouds: sun-lit tops, shaded bases (darker with rain), ambient from the sky.
  const sunLight = out.sunIntensity * 0.11;
  const shade = 1 - l.dark * 0.72;
  for (let i = 0; i < 3; i++) {
    const ambient = out.zenith[i] * 0.9 + out.horizon[i] * 0.6;
    out.cloudLit[i] = (out.sunColor[i] * sunLight + ambient) * (1 - l.dark * 0.45);
    out.cloudShade[i] = (ambient * 0.85 + out.sunColor[i] * sunLight * 0.18) * shade;
  }
  // City glow reflected by clouds and haze at night (sodium, neon, LED).
  set(out.cityGlow, 0.05, 0.043, 0.055);
  for (let i = 0; i < 3; i++) {
    out.cloudShade[i] += out.cityGlow[i] * night * (0.6 + l.cover * 1.8);
    out.cloudLit[i] += out.cityGlow[i] * night * (0.3 + l.cover * 1.2);
  }
  // Weather haze colour: grey lit by the remaining daylight.
  const daylight = lum(out.horizon) * 0.7 + direct * 0.05;
  const fogGrey = daylight * (1 - l.dim * 0.5) * (1 - l.dark * 0.5);
  // Dry air: a warm, sunlit haze (dust, humidity); wet air: neutral grey.
  const dry = 1 - Math.min(1, l.wet + l.cover * 0.6);
  set(
    out.fogTint,
    fogGrey * (0.92 + 0.16 * dry) + out.cityGlow[0] * night * 1.4,
    fogGrey * (0.97 + 0.02 * dry) + out.cityGlow[1] * night * 1.4,
    fogGrey * (1.04 - 0.16 * dry) + out.cityGlow[2] * night * 1.4,
  );
  const haze = clamp(0.35 + l.tint * 0.4, 0, 1) * cloudPass * (1 - night);
  for (let i = 0; i < 3; i++) {
    out.sunHaze[i] = out.sunColor[i] * haze * Math.min(1.5, direct / NOON.direct + 0.15) * 0.16;
    out.sunDisc[i] = out.sunColor[i] * 26 * cloudPass * smooth(-2, 0.5, state.elevation / DEG);
  }
  set(out.twilightColor, 0.06, 0.026, 0.012);
  out.fogDensity = 3.9 / Math.max(300, l.visibility);
  out.fogFalloff = 1 / Math.max(80, l.fogHeight);
  out.fogFar = 9500;
  out.fogTintMix = clamp(l.tint * (0.4 + l.cover * 0.6) + night * 0.35, 0, 1);
  out.version = state.version;
  return out;
}
