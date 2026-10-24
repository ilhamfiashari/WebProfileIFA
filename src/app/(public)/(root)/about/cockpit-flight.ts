/** Camera-space units: +z is distance ahead, +y is below the horizon. */
export type FlightCloud = { x: number; y: number; z: number; width: number; opacity: number; heightScale?: number };
export const FLIGHT_CLOUD_DEPTH = { near: 100, far: 14000, mistFar: 3000 } as const;
// Requested visual scenario, not cloud-height measurements from surface weather.
export const FLIGHT_CLOUDS = { base: 10000, baseClearance: 13000, top: 30000, entry: 27000, density: 85, minDensity: 20, maxDensity: 100 } as const;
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

export type CockpitPhase = "dawn" | "morning" | "day" | "afternoon" | "dusk" | "night";
export type CockpitMode = "auto" | CockpitPhase;

/** Prefer today's absolute sunrise/sunset at the weather location. Only use the
 * shared local-zone clock while that forecast is unavailable or out of date. */
export function cockpitPhase(
  mode: CockpitMode,
  hour: number,
  now: number | null = null,
  sunrise?: number | null,
  sunset?: number | null,
): CockpitPhase {
  if (mode !== "auto") return mode;
  const valid =
    now !== null &&
    typeof sunrise === "number" &&
    typeof sunset === "number" &&
    Number.isFinite(sunrise) &&
    Number.isFinite(sunset) &&
    sunset > sunrise &&
    now >= sunrise - 6 * 3600_000 &&
    now <= sunset + 6 * 3600_000;
  if (valid) {
    const dawn = sunrise!;
    const dusk = sunset!;
    const time = now!;
    const warm = 35 * 60_000;
    if (time < dawn - warm || time > dusk + warm) return "night";
    if (time <= dawn + warm) return "dawn";
    if (time >= dusk - warm) return "dusk";
    const progress = (time - dawn) / (dusk - dawn);
    return progress < 0.32 ? "morning" : progress > 0.72 ? "afternoon" : "day";
  }
  return hour < 5 || hour >= 19
    ? "night"
    : hour < 7
      ? "dawn"
      : hour < 11
        ? "morning"
        : hour < 15
          ? "day"
          : hour < 17
            ? "afternoon"
            : "dusk";
}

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

/** Illustrative control mixing, in degrees. Hinges use smooth, bounded motion. */
export function flightControlSurfaces(bank: number, pitch: number, rollRate = 0, pitchRate = 0) {
  const roll = bounded(bank * 0.22 + rollRate * 0.18, -18, 18);
  const elevator = bounded(-pitch * 0.85 - pitchRate * 0.2, -16, 16);
  return {
    leftFlaperon: roll,
    rightFlaperon: -roll,
    leftStabilator: bounded(elevator + roll * 0.3, -20, 20),
    rightStabilator: bounded(elevator - roll * 0.3, -20, 20),
    rudder: bounded(bank * 0.075 + rollRate * 0.08, -10, 10),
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

export type PilotInput = {
  x: number;
  y: number;
  targetSpeed?: number;
  targetAltitude?: number | null;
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
  if (dt === 0) return state.opticalDistance === undefined
    ? { ...state, opticalDistance: state.distance * 1.1 } : state;
  const roll = dampAttitude(state.bank, state.bankRate, bounded(input.x, -1, 1) * 28, dt);
  const bank = roll.angle;
  const rad = Math.PI / 180;
  const altitudeHold =
    typeof input.targetAltitude === "number" &&
    Number.isFinite(input.targetAltitude) &&
    Math.abs(input.y) < 0.1;
  const altitudeError = altitudeHold
    ? bounded(input.targetAltitude!, FLIGHT_LIMITS.minAltitude, FLIGHT_LIMITS.maxAltitude) - state.altitude
    : 0;
  let commandedPitch = altitudeHold
    ? Math.max(
        -8,
        Math.min(8, Math.atan2(altitudeError * 0.3048 * 0.12, state.speed * 0.514444) / rad),
      )
    : Math.max(-1, Math.min(1, -input.y)) * 11;
  if ((state.altitude >= FLIGHT_LIMITS.maxAltitude && commandedPitch > 0) ||
      (state.altitude <= FLIGHT_LIMITS.minAltitude && commandedPitch < 0)) commandedPitch = 0;
  const pitchMotion = dampAttitude(state.pitch, state.pitchRate, commandedPitch, dt);
  const pitch = pitchMotion.angle;
  const targetSpeed = bounded(Number.isFinite(input.targetSpeed) ? input.targetSpeed! : FLIGHT_DEFAULTS.speed,
    FLIGHT_LIMITS.minSpeed, FLIGHT_LIMITS.maxSpeed);
  const desiredSpeed = bounded(targetSpeed - pitch * 0.25 - Math.abs(bank) * 0.05,
    FLIGHT_LIMITS.minSpeed, FLIGHT_LIMITS.maxSpeed);
  const speed = bounded(
    state.speed +
    Math.max(
      -32 * dt,
      Math.min(32 * dt, dampFlight(state.speed, desiredSpeed, dt * 0.24) - state.speed),
    ), FLIGHT_LIMITS.minSpeed, FLIGHT_LIMITS.maxSpeed);
  const heading =
    (state.heading + ((9.80665 * Math.tan(bank * rad)) / (speed * 0.514444) / rad) * dt + 360) %
    360;
  const climb = (speed * 0.514444 * Math.sin(pitch * rad)) / 0.3048;
  const altitude = bounded(state.altitude + climb * dt, FLIGHT_LIMITS.minAltitude, FLIGHT_LIMITS.maxAltitude);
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
  // The wingman flies an independent, continuous formation maneuver, not a
  // pointer-tethered target. Attitude follows path derivatives, not random wobble.
  const t = state.elapsed;
  const pathBearing = 4 + Math.sin(t * 0.23) * 8 + Math.sin(t * 0.51) * 1.2;
  const bearingRate = Math.cos(t * 0.23) * 8 * 0.23 + Math.cos(t * 0.51) * 1.2 * 0.51;
  const height = Math.sin(t * 0.19) * 140 + Math.sin(t * 0.37) * 35;
  const climbRate = Math.cos(t * 0.19) * 140 * 0.19 + Math.cos(t * 0.37) * 35 * 0.37;
  const headingDelta = ((state.heading - FLIGHT_DEFAULTS.heading + 540) % 360) - 180;
  const bearing = Math.max(
    -24,
    Math.min(24, pathBearing - headingDelta),
  );
  const range = 2.4 + Math.sin(t * 0.11) * 0.16;
  const radius = (range / 5) * 44;
  const angle = (bearing * Math.PI) / 180;
  const sweep = (state.elapsed * 72) % 360;
  const separation = Math.abs(((sweep - bearing + 540) % 360) - 180);
  return {
    bearing,
    range,
    sweep,
    detected: separation < 12,
    offsetX: Math.tan(angle) * 0.35,
    offsetY: -height / (range * 1000) * 0.8 - state.pitch * 0.004,
    bank: bounded(bearingRate * 5, -15, 15),
    pitch: Math.atan2(climbRate, 800 * 0.514444) * 180 / Math.PI,
    relativeHeight: height,
    radarX: 50 + Math.sin(angle) * radius,
    radarY: 50 - Math.cos(angle) * radius,
  };
}
