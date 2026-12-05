import { solarPhase, type SolarMode, type SolarPhase } from "@/lib/solar-phase";

/** Camera-space units: +z is distance ahead, +y is below the horizon. */
export type FlightCloud = { x: number; y: number; z: number; width: number; opacity: number; heightScale?: number };
export const FLIGHT_CLOUD_DEPTH = { near: 100, far: 14000, mistFar: 3000 } as const;
// Requested visual scenario, not cloud-height measurements from surface weather.
// Clouds gather from `base` and are fully developed at `baseClearance`, then become a deck whose top is `top`.
export const FLIGHT_CLOUDS = { base: 6000, baseClearance: 15000, top: 30000, entry: 27000, density: 5, minDensity: 0, maxDensity: 100 } as const;
/**
 * How the cloud slider maps to what is seen. `share` is the fraction of the whole
 * cloud field that is present, so 20 % is a scattering and 100 % a sea of cloud;
 * `gain` thickens each cloud's opacity and `swell` widens it so neighbours merge.
 */
export function flightCloudDensity(density: number) {
  const v = Math.max(0, Math.min(1, density));
  return { share: v ** 1.25, gain: 0.7 + 0.42 * v, swell: 0.85 + 0.4 * v };
}
export const FLIGHT_VIEW_HORIZON = { fps: 0.31, tps: 0.36 } as const;

/** Aerial scale in metres at the lower central view, mirrored by the surface
 * shader. The pixel footprint filters out unresolved metre-scale wave detail. */
export function projectAerialWater(altitude: number, width: number, height: number, horizon: number = FLIGHT_VIEW_HORIZON.tps) {
  const cameraHeight = Math.max(304.8, altitude * 0.3048);
  const focal = Math.max(1, width) * 0.72;
  const vertical = (horizon - 0.75) * Math.max(1, height) / focal;
  const rayY = vertical / Math.hypot(vertical, 1);
  const range = cameraHeight / Math.max(0.012, -rayY);
  return { cameraHeight, range, footprint: range / focal };
}

export function projectFlightCloud(
  cloud: FlightCloud,
  width: number,
  height: number,
  vanishingX = 0.64,
  vanishingY = 0.36,
) {
  const focal = width * 0.72;
  const scale = focal / Math.max(20, cloud.z);
  return {
    x: width * vanishingX + cloud.x * scale,
    y: height * vanishingY + cloud.y * scale,
    width: cloud.width * scale,
  };
}

export function advanceFlightCloud(cloud: FlightCloud, seconds: number, speed = 180, far: number = FLIGHT_CLOUD_DEPTH.far): FlightCloud {
  // Only depth changes: the camera flies forward, never drags clouds sideways.
  const distance = far - FLIGHT_CLOUD_DEPTH.near;
  const z = ((((cloud.z - FLIGHT_CLOUD_DEPTH.near - speed * seconds) % distance) + distance) % distance) + FLIGHT_CLOUD_DEPTH.near;
  return { ...cloud, z };
}

export function createFlightClouds(count: number, far: number = FLIGHT_CLOUD_DEPTH.far): FlightCloud[] {
  return Array.from({ length: count }, (_, i) => {
    const x = ((i * 733 + 139) % 4800) - 2400;
    const width = 380 + ((i * 89) % 460);
    const heightScale = 0.85 + ((i * 37) % 46) / 100;
    return {
      x,
      // Place the cloud TOP below the viewing corridor, not merely its center.
      // The sprite has height/width 276/840. Side banks sit closer to the wings.
      y: width * (276 / 840) / 2 * Math.max(1, heightScale) + (Math.abs(x) < 500 ? 42 : 12) + ((i * 163) % 380),
      z: FLIGHT_CLOUD_DEPTH.near + ((i * 4339 + 457) % (far - FLIGHT_CLOUD_DEPTH.near)),
      width,
      heightScale,
      opacity: 0.42 + (i % 4) * 0.08,
    };
  });
}

export type CockpitPhase = SolarPhase;
export type CockpitMode = SolarMode;
export const cockpitPhase = solarPhase;

export function dampFlight(current: number, target: number, seconds: number) {
  return current + (target - current) * (1 - Math.exp(-5 * Math.max(0, seconds)));
}

// UI and dynamics share the requested simulator envelope, not certified aircraft data.
export const FLIGHT_LIMITS = { minSpeed: 180, maxSpeed: 1043, minAltitude: 1000, maxAltitude: 50000 } as const;
export const FLIGHT_DEFAULTS = { speed: 800, altitude: 40000, heading: 278 } as const;
const bounded = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const smoothBand = (low: number, high: number, value: number) => {
  const t = bounded((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Visual engine response to actual airspeed, not a certified thrust model. */
export function flightExhaust(speed: number) {
  const power = bounded((speed - FLIGHT_LIMITS.minSpeed) / (FLIGHT_LIMITS.maxSpeed - FLIGHT_LIMITS.minSpeed), 0, 1);
  return {
    power,
    length: 0.35 + 2.55 * power ** 1.3,
    width: 0.52 + 0.48 * power,
    coreScale: 0.45 + 0.6 * power,
    glow: 1 + 5 * power,
    opacity: 0.12 + 0.28 * power,
  };
}

/** Smooth clip envelopes make recycled clouds invisible on both sides of the
 * depth wrap. There are no hard near-camera visibility switches. */
export function flightCloudFade(z: number, foreground = false) {
  const near = foreground ? smoothBand(160, 650, z) : smoothBand(100, 700, z);
  const far = foreground ? 1 - smoothBand(1400, 2350, z) : 1 - smoothBand(9500, FLIGHT_CLOUD_DEPTH.far, z);
  return near * far;
}

/** Integrated cinematic depth speed, separate from geographic travel. */
export function flightOpticalSpeed(speed: number) {
  const boundedSpeed = bounded(speed, FLIGHT_LIMITS.minSpeed, FLIGHT_LIMITS.maxSpeed);
  const power = (boundedSpeed - FLIGHT_LIMITS.minSpeed) / (FLIGHT_LIMITS.maxSpeed - FLIGHT_LIMITS.minSpeed);
  return boundedSpeed * 0.514444 * (0.55 + 1.65 * power ** 1.3);
}

/** Exact critically damped angular response: rate builds before attitude changes,
 * without a frame-rate-dependent lerp or an instantaneous reversal of velocity. */
export function dampAttitude(angle: number, rate: number, target: number, seconds: number) {
  const dt = Math.max(0, seconds), response = 2.6;
  const error = angle - target;
  const impulse = (rate + response * error) * dt;
  const decay = Math.exp(-response * dt);
  return { angle: target + (error + impulse) * decay, rate: (rate - response * impulse) * decay };
}

/** A critically damped second-order follower, stepped in place (no allocation).
 * Same exact solution as `dampAttitude`, with its own natural frequency in rad/s:
 * it never overshoots a held target and is frame-rate independent. */
export type FlightSpring = { value: number; rate: number };
export function stepSpring(spring: FlightSpring, target: number, omega: number, seconds: number) {
  const dt = Math.max(0, seconds);
  const error = spring.value - target;
  const impulse = (spring.rate + omega * error) * dt;
  const decay = Math.exp(-omega * dt);
  spring.value = target + (error + impulse) * decay;
  spring.rate = (spring.rate - omega * impulse) * decay;
  return spring;
}

export type FlightView = "fps" | "tps";
export type LookDirection = "front" | "back" | "left" | "right";
/** Horizontal camera yaw in radians around +Y from forward (-Z):
 * front = 0 (-Z forward), back = π (+Z rear), left = +π/2 (-X), right = -π/2 (+X). */
export const FLIGHT_LOOK_YAW: Record<LookDirection, number> = {
  front: 0,
  back: Math.PI,
  left: Math.PI / 2,
  right: -Math.PI / 2,
};
/** FPS <-> TPS camera move, in seconds. */
export const FLIGHT_VIEW_TRANSITION = 0.6;
/** Share of the aircraft's bank and pitch that the camera itself follows. The
 * outside world tilts on screen by exactly this much, so the chase jet is drawn
 * with the remainder and both always agree about the aircraft's attitude. */
export const FLIGHT_CAMERA_FOLLOW = { roll: 0.35, pitch: 0.2 } as const;

/** Shared camera state for every layer (world, city, ocean, chase jet). */
export type FlightCameraRig = {
  view: FlightView;
  lookDir: LookDirection;
  /** Smoothly damped look yaw in radians around +Y, shared by world and jet cameras. */
  lookYaw: number;
  /** Linear transition progress: 0 = cockpit (FPS), 1 = chase (TPS). */
  progress: number;
  /** Eased progress; every blended quantity uses this. */
  blend: number;
  /** Screen fraction of the optical horizon, blended between the two views. */
  horizon: number;
  /** Attitude (degrees) the camera follows; scaled by FLIGHT_CAMERA_FOLLOW. */
  bank: number;
  pitch: number;
  chaseBank: FlightSpring;
  chasePitch: FlightSpring;
};

export function createCameraRig(view: FlightView, lookDir: LookDirection = "front"): FlightCameraRig {
  const progress = view === "tps" ? 1 : 0;
  return {
    view, lookDir, lookYaw: FLIGHT_LOOK_YAW[lookDir],
    progress, blend: progress,
    horizon: FLIGHT_VIEW_HORIZON[view],
    bank: 0, pitch: 0,
    chaseBank: { value: 0, rate: 0 }, chasePitch: { value: 0, rate: 0 },
  };
}

/** The cockpit camera is rigid. The chase camera follows bank and pitch on a
 * soft spring, so a roll first shows on the jet and the horizon catches up a
 * moment later. A view switch eases over FLIGHT_VIEW_TRANSITION; without
 * animation (paused, reduced motion) it lands on the target at once. */
export function advanceCameraRig(
  rig: FlightCameraRig,
  pilot: Pick<PilotState, "bank" | "pitch">,
  view: FlightView,
  seconds: number,
  animate = true,
  lookDir: LookDirection = rig.lookDir,
) {
  const target = view === "tps" ? 1 : 0;
  const targetYaw = FLIGHT_LOOK_YAW[lookDir];
  if (!animate) {
    // A pause mid-move freezes it where it is; a switch while paused or under
    // reduced motion lands on the new view at once.
    if (view !== rig.view) {
      rig.progress = target;
      rig.chaseBank.value = pilot.bank; rig.chaseBank.rate = 0;
      rig.chasePitch.value = pilot.pitch; rig.chasePitch.rate = 0;
    }
    if (lookDir !== rig.lookDir) {
      rig.lookYaw = targetYaw;
    }
  } else {
    const dt = Math.max(0, seconds);
    const step = dt / FLIGHT_VIEW_TRANSITION;
    rig.progress = target > rig.progress
      ? Math.min(target, rig.progress + step) : Math.max(target, rig.progress - step);
    const dYaw = Math.atan2(Math.sin(targetYaw - rig.lookYaw), Math.cos(targetYaw - rig.lookYaw));
    rig.lookYaw += dYaw * (1 - Math.exp(-dt * 7.2));
    stepSpring(rig.chaseBank, pilot.bank, 3.2, seconds);
    stepSpring(rig.chasePitch, pilot.pitch, 2.6, seconds);
  }
  rig.view = view;
  rig.lookDir = lookDir;
  // Smootherstep: zero velocity and acceleration at both ends, so the move
  // starts and lands without a jolt.
  const p = rig.progress;
  rig.blend = p * p * p * (p * (p * 6 - 15) + 10);
  rig.horizon = FLIGHT_VIEW_HORIZON.fps + (FLIGHT_VIEW_HORIZON.tps - FLIGHT_VIEW_HORIZON.fps) * rig.blend;
  rig.bank = pilot.bank + (rig.chaseBank.value - pilot.bank) * rig.blend;
  rig.pitch = pilot.pitch + (rig.chasePitch.value - pilot.pitch) * rig.blend;
  return rig;
}

/**
 * Illustrative control mixing, in degrees. Hinges use smooth, bounded motion.
 * Deliberately exaggerated so a ~7 degree attitude change is readable on a small
 * chase view: surfaces lead the attitude (the rate terms) and settle as it does.
 * `verticalSpeed` (ft/min) adds elevator on top of pitch while climbing or
 * descending, so a new altitude target is visible in the tail before the nose moves.
 */
export function flightControlSurfaces(
  bank: number,
  pitch: number,
  rollRate = 0,
  pitchRate = 0,
  verticalSpeed = 0,
) {
  const roll = bounded(bank * 0.8 + rollRate * 0.35, -20, 20);
  const climbTrim = bounded(-verticalSpeed / 2500, -6, 6);
  const elevator = bounded(-pitch * 1.9 - pitchRate * 0.4 + climbTrim, -20, 20);
  return {
    leftFlaperon: roll,
    rightFlaperon: -roll,
    // Stabilators move together for pitch and differentially to help the roll.
    leftStabilator: bounded(elevator + roll * 0.55, -20, 20),
    rightStabilator: bounded(elevator - roll * 0.55, -20, 20),
    // Rudders toe into the turn, plus a little with the roll rate.
    rudder: bounded(bank * 0.55 + rollRate * 0.2, -20, 20),
  };
}

/** Cinematic optical cues, derived from actual flight state, never selector values.
 * Nearby cloud depth is compressed to make airspeed readable in a small hero. */
export function flightScenery(state: Pick<PilotState, "speed" | "altitude" | "distance"> & Partial<Pick<PilotState, "opticalDistance">>) {
  const altitude = bounded(state.altitude, FLIGHT_LIMITS.minAltitude, FLIGHT_LIMITS.maxAltitude);
  const speed = bounded(state.speed, FLIGHT_LIMITS.minSpeed, FLIGHT_LIMITS.maxSpeed);
  const power = (speed - FLIGHT_LIMITS.minSpeed) / (FLIGHT_LIMITS.maxSpeed - FLIGHT_LIMITS.minSpeed);
  const cloudPresence = smoothBand(FLIGHT_CLOUDS.base, FLIGHT_CLOUDS.baseClearance, altitude);
  const cloudImmersion = (1 - smoothBand(FLIGHT_CLOUDS.entry, FLIGHT_CLOUDS.top, altitude)) * cloudPresence;
  const cloudCover = 0.9 * cloudPresence;
  return {
    travel: state.opticalDistance ?? state.distance * 1.1,
    cloudCover,
    cloudImmersion,
    cloudPresence,
    // Restore the earlier restrained altitude perspective. No large zoom,
    // horizon jump or cloud-wall displacement when selecting a new altitude.
    groundScale: bounded((28000 / altitude) ** 0.035, 0.98, 1.04),
    groundDrop: bounded((altitude - 28000) / 6000, -2, 2),
    // A separate illustrative deck: 40,000 FT is clearly ABOVE it. Only clouds
    // move relative to camera altitude; the distant mountain remains anchored.
    cloudHeight: bounded((altitude - FLIGHT_CLOUDS.top) * 0.006, -80, 104),
    lensScale: 1.08 - power * 0.08,
    airflow: power,
  };
}

export const MANEUVER_LABELS = {
  "climb": ["Pitch naik", "Pitch up"],
  "dive": ["Pitch turun", "Pitch down"],
  "roll-left": ["Roll kiri", "Left roll"],
  "roll-right": ["Roll kanan", "Right roll"],
  "yaw-left": ["Yaw kiri", "Left yaw"],
  "yaw-right": ["Yaw kanan", "Right yaw"],
  "high-g": ["High-G Turn", "High-G Turn"],
  "barrel": ["Barrel Roll", "Barrel Roll"],
  "split-s": ["Split-S", "Split-S"],
  "scissors": ["Scissors", "Scissors"],
  "rolling-scissors": ["Rolling Scissors", "Rolling Scissors"],
  "spiral": ["Spiral Dive", "Spiral Dive"],
  "cobra": ["Pugachev’s Cobra", "Pugachev’s Cobra"],
} as const;
export type FlightManeuver = keyof typeof MANEUVER_LABELS;
export const MANEUVER_SECONDS = 5;

export function flightManeuverPose(maneuver: FlightManeuver, elapsed: number) {
  const t = bounded(elapsed / MANEUVER_SECONDS, 0, 1);
  const envelope = Math.sin(Math.PI * t) ** 2;
  const ease = (v: number) => v ** 3 * (v * (v * 6 - 15) + 10);
  const spin = ease(t);
  const phase = 2 * Math.PI * spin;
  const arc = Math.sin(phase);
  const lift = (1 - Math.cos(phase)) * 0.5;
  const pose = { x: 0, y: 0, roll: 0, pitch: 0, yaw: 0, side: 0, lift: 0, pitchLimit: 15 };
  switch (maneuver) {
    case "climb":
    case "dive":
      return { ...pose, y: (maneuver === "climb" ? -1 : 1) * envelope, pitchLimit: 25 };
    case "roll-left":
    case "roll-right": {
      const sign = maneuver === "roll-left" ? -1 : 1;
      return { ...pose, x: sign * envelope * 0.56, y: -0.38 * envelope, roll: sign * 360 * spin };
    }
    case "yaw-left":
    case "yaw-right":
      return { ...pose, yaw: (maneuver === "yaw-left" ? -1 : 1) * 22 * envelope };
    case "high-g":
      return { ...pose, x: envelope, roll: 42 * envelope, side: 1.6 * envelope, y: -0.25 * envelope };
    case "barrel":
      return { ...pose, roll: 360 * spin, side: 1.6 * arc, lift: 2.5 * lift, pitch: 14 * arc };
    case "split-s": {
      const entry = ease(Math.min(1, t / 0.34));
      const halfLoop = ease(bounded((t - 0.34) / 0.50, 0, 1));
      const catchUp = ease(bounded((t - 0.62) / 0.38, 0, 1));
      // At the exit the chase view swings back behind the level aircraft.
      return { ...pose, roll: 180 * entry, pitch: 180 * halfLoop, yaw: 180 * catchUp,
        lift: -2 * Math.sin(Math.PI * halfLoop), y: 0.6 * Math.sin(Math.PI * halfLoop) };
    }
    case "scissors":
    case "rolling-scissors": {
      const weave = Math.sin(phase * 1.5) * envelope;
      return { ...pose, x: weave, side: 1.5 * weave, yaw: 16 * weave,
        roll: maneuver === "scissors" ? 34 * weave : 360 * Math.sin(phase) * envelope };
    }
    case "spiral":
      return { ...pose, x: envelope, y: 0.8 * envelope, roll: 40 * envelope, yaw: 18 * arc,
        side: 1.3 * arc, lift: -1.7 * lift };
    case "cobra":
      return { ...pose, pitch: 102 * envelope, lift: 0.9 * envelope };
  }
}

export type PilotInput = {
  x: number;
  y: number;
  targetSpeed?: number;
  pitchLimit?: number;
  targetAltitude?: number | null;
  altitudeLimits?: { min: number; max: number };
  /** Weather turbulence, 0 (still air) .. 1 (storm). Deterministic gusts only. */
  turbulence?: number;
};
export type PilotState = {
  elapsed: number;
  bank: number;
  pitch: number;
  bankRate: number;
  pitchRate: number;
  heading: number;
  speed: number;
  altitude: number;
  latitude: number;
  longitude: number;
  g: number;
  mach: number;
  aoa: number;
  verticalSpeed: number;
  fuel: number;
  distance: number;
  opticalDistance: number;
  altitudeHold: boolean;
  maneuverPose?: ReturnType<typeof flightManeuverPose>;
};
export function createPilotState(latitude: number, longitude: number): PilotState {
  return {
    elapsed: 0,
    bank: 0,
    pitch: 0,
    bankRate: 0,
    pitchRate: 0,
    heading: FLIGHT_DEFAULTS.heading,
    speed: FLIGHT_DEFAULTS.speed,
    altitude: FLIGHT_DEFAULTS.altitude,
    latitude,
    longitude,
    g: 1,
    mach: FLIGHT_DEFAULTS.speed / 592.6,
    aoa: 2.1,
    verticalSpeed: 0,
    fuel: 62,
    distance: 0,
    opticalDistance: 0,
    altitudeHold: false,
  };
}

/** Bounded visual flight model, not aircraft-certified flight dynamics. Pointer
 * commands OUR bank/pitch. Coordinates integrate forward ground travel. */
export function advancePilot(state: PilotState, input: PilotInput, seconds: number): PilotState {
  const dt = Math.max(0, Math.min(0.1, seconds));
  const minAltitude = input.altitudeLimits?.min ?? FLIGHT_LIMITS.minAltitude;
  const maxAltitude = input.altitudeLimits?.max ?? FLIGHT_LIMITS.maxAltitude;
  if (dt === 0) return state.opticalDistance === undefined
    ? { ...state, opticalDistance: state.distance * 1.1 } : state;
  // Gusts: slow, smooth sums of sines on the commanded attitude (at most about
  // ±1.4° bank and ±0.5° pitch in a storm), filtered by the attitude response.
  const turbulence = bounded(input.turbulence ?? 0, 0, 1), t = state.elapsed;
  const gustBank = turbulence * 1.4 * (Math.sin(t * 0.83) * 0.55 + Math.sin(t * 1.91 + 1.3) * 0.3 + Math.sin(t * 3.7 + 0.4) * 0.15);
  const gustPitch = turbulence * 0.5 * (Math.sin(t * 1.17 + 0.6) * 0.6 + Math.sin(t * 2.6 + 2.2) * 0.4);
  const roll = dampAttitude(state.bank, state.bankRate, bounded(input.x, -1, 1) * 28 + gustBank, dt);
  const bank = roll.angle;
  const rad = Math.PI / 180;
  const altitudeHold =
    typeof input.targetAltitude === "number" &&
    Number.isFinite(input.targetAltitude) &&
    Math.abs(input.y) < 0.1;
  const altitudeError = altitudeHold
    ? bounded(input.targetAltitude!, minAltitude, maxAltitude) - state.altitude
    : 0;
  let commandedPitch = altitudeHold
    ? Math.max(
        -8,
        Math.min(8, Math.atan2(altitudeError * 0.3048 * 0.12, state.speed * 0.514444) / rad),
      )
    : bounded(-input.y, -1, 1) * (input.pitchLimit ?? 11);
  commandedPitch += gustPitch;
  if ((state.altitude >= maxAltitude && commandedPitch > 0) ||
      (state.altitude <= minAltitude && commandedPitch < 0)) commandedPitch = 0;
  const pitchMotion = dampAttitude(state.pitch, state.pitchRate, commandedPitch, dt);
  const pitch = pitchMotion.angle;
  const targetSpeed = bounded(Number.isFinite(input.targetSpeed) ? input.targetSpeed! : FLIGHT_DEFAULTS.speed,
    FLIGHT_LIMITS.minSpeed, FLIGHT_LIMITS.maxSpeed);
  const desiredSpeed = bounded(targetSpeed - pitch * 0.25 - Math.abs(bank) * 0.05,
    FLIGHT_LIMITS.minSpeed, FLIGHT_LIMITS.maxSpeed);
  const speedResponse = maxAltitude <= 3000 ? 140 : 32;
  const speed = bounded(
    state.speed +
    Math.max(
      -speedResponse * dt,
      Math.min(speedResponse * dt, dampFlight(state.speed, desiredSpeed, dt * 0.6) - state.speed),
    ), FLIGHT_LIMITS.minSpeed, FLIGHT_LIMITS.maxSpeed);
  const heading =
    (state.heading + ((9.80665 * Math.tan(bank * rad)) / (speed * 0.514444) / rad) * dt + 360) %
    360;
  const climb = (speed * 0.514444 * Math.sin(pitch * rad)) / 0.3048;
  const altitude = bounded(state.altitude + climb * dt, minAltitude, maxAltitude);
  const distance = (speed * 0.514444 * dt) / 6371000;
  const lat = state.latitude * rad;
  const bearing = heading * rad;
  const nextLat = Math.asin(
    Math.sin(lat) * Math.cos(distance) + Math.cos(lat) * Math.sin(distance) * Math.cos(bearing),
  );
  const lon =
    state.longitude +
    Math.atan2(
      Math.sin(bearing) * Math.sin(distance) * Math.cos(lat),
      Math.cos(distance) - Math.sin(lat) * Math.sin(nextLat),
    ) /
      rad;
  return {
    elapsed: state.elapsed + dt,
    bank,
    pitch,
    bankRate: roll.rate,
    pitchRate: pitchMotion.rate,
    heading,
    speed,
    altitude,
    latitude: nextLat / rad,
    longitude: ((lon + 540) % 360) - 180,
    g: Math.max(
      0.6,
      Math.min(2.5, 1 / Math.cos(bank * rad) + pitchMotion.rate * 0.028),
    ),
    mach: speed / 592.6,
    aoa: 2.1 + pitch * 0.22,
    verticalSpeed: ((altitude - state.altitude) / dt) * 60,
    fuel: Math.max(0, state.fuel - (dt * (speed / 480)) / 1600),
    distance: state.distance + speed * 0.514444 * dt,
    opticalDistance: (state.opticalDistance ?? state.distance * 1.1) + flightOpticalSpeed(speed) * dt,
    altitudeHold,
  };
}

export function leadFromPilot(state: PilotState) {
  // A slow independent formation weave. The projected bank responds to the
  // path's curvature through the turnaround; pitch follows the climb rate.
  const t = state.elapsed;
  const weave = t * 0.09, correction = t * 0.17;
  const pathBearing = 4 + Math.sin(weave) * 8 + Math.sin(correction) * 1.2;
  const bearingRate = Math.cos(weave) * 0.72 + Math.cos(correction) * 0.204;
  const bearingAccel = -Math.sin(weave) * 0.0648 - Math.sin(correction) * 0.03468;
  const height = Math.sin(t * 0.14) * 140 + Math.sin(t * 0.27) * 35;
  const climbRate = Math.cos(t * 0.14) * 19.6 + Math.cos(t * 0.27) * 9.45;
  const rad = Math.PI / 180;
  const bearing = ((pathBearing - (state.heading - FLIGHT_DEFAULTS.heading) + 540) % 360) - 180;
  const screenAngle = bounded(bearing, -50, 50) * rad;
  const visibility = 1 - smoothBand(28, 50, Math.abs(bearing));
  const range = 2.4 + Math.sin(t * 0.085) * 0.16;
  const lateral = range * 1000 * bearingAccel * rad;
  const forward = state.speed * 0.514444;
  const radius = (range / 5) * 44;
  const angle = bearing * rad;
  const sweep = (state.elapsed * 72) % 360;
  const separation = Math.abs(((sweep - bearing + 540) % 360) - 180);
  return {
    bearing,
    range,
    sweep,
    detected: separation < 12,
    offsetX: Math.tan(screenAngle) * 0.35,
    visibility,
    offsetY: -height / (range * 1000) * 0.8 - state.pitch * 0.004,
    bank: Math.atan2(lateral, 9.81) / rad,
    pitch: Math.atan2(climbRate, forward) / rad,
    yaw: Math.atan2(range * 1000 * bearingRate * rad, forward) / rad,
    relativeHeight: height,
    radarX: 50 + Math.sin(angle) * radius,
    radarY: 50 - Math.cos(angle) * radius,
  };
}
