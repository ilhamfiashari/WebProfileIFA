import { useSyncExternalStore } from "react";

/**
 * Per-viewer settings of the classic studio objects (keyboard RGB, desk lamp,
 * wall map, shelf lights, the simulated network, the two mascots and the
 * animation quality),
 * kept in localStorage. Storage can be missing or throw (private windows,
 * blocked site data); the desk then simply starts from the defaults.
 */
export type RgbMode = "static" | "wave" | "breathing" | "reactive" | "off";
export type LampTone = "warm" | "neutral" | "cool";
/** Simulated network activity of the router, cables and map (Balanced by default). */
export type NetActivity = "calm" | "balanced" | "busy";
/** Animation quality: High / Balanced / Low map to render-clock tiers; Off stops the studio clock. */
export type StudioQuality = "high" | "balanced" | "low" | "off";
/**
 * How a shelf light shines: steady, an eased blink, a slow breathing pulse
 * or a subtle neon flicker (all at most ~3 changes a second; steady with
 * reduced motion).
 */
export type ShelfMode = "steady" | "blink" | "pulse" | "flicker";
export type DeskSettings = {
  rgbMode: RgbMode;
  /** `#rrggbb`. */
  rgbColor: string;
  /** 0..1. */
  rgbBrightness: number;
  lampOn: boolean;
  /** 0..1.5, where 1 is the photographed lamp. */
  lampLevel: number;
  lampTone: LampTone;
  /** Animated packets and twinkling nodes on the wall map. */
  mapMotion: boolean;
  /** Amber geometric shelf lamp: on/off and brightness 0.2..1.5 (1 = as photographed). */
  amberOn: boolean;
  amberLevel: number;
  /** Blue neon cloud sign: on/off and intensity 0.2..1.5. */
  cloudOn: boolean;
  cloudLevel: number;
  amberMode: ShelfMode;
  cloudMode: ShelfMode;
  /** Speed of the shelf lights' blink, pulse and flicker: 0.5..1.5 (1 = normal). */
  shelfSpeed: number;
  netActivity: NetActivity;
  /** The flying robot: animated (flight, look, manoeuvres) or holding one hover pose. */
  robotMotion: boolean;
  /** Short automatic patrols between the map and the window. */
  robotPatrol: boolean;
  /** A double-click in the scene sends the robot there (it follows the pointer briefly). */
  robotFollow: boolean;
  /** The elastic professor on the desk: animated or holding one pose. */
  professorMotion: boolean;
  quality: StudioQuality;
};

export const RGB_MODES: readonly RgbMode[] = ["static", "wave", "breathing", "reactive", "off"];
export const LAMP_TONES: readonly LampTone[] = ["warm", "neutral", "cool"];
export const NET_ACTIVITY: readonly NetActivity[] = ["calm", "balanced", "busy"];
export const QUALITIES: readonly StudioQuality[] = ["high", "balanced", "low", "off"];
export const SHELF_MODES: readonly ShelfMode[] = ["steady", "blink", "pulse", "flicker"];
export const RGB_PRESETS = [
  "#7b5cff",
  "#00d0ff",
  "#2bff88",
  "#ffb020",
  "#ff3d6e",
  "#ffffff",
] as const;

const KEY = "ifa-studio-desk";
const DEFAULTS: DeskSettings = {
  rgbMode: "wave",
  rgbColor: "#7b5cff",
  rgbBrightness: 0.8,
  lampOn: true,
  lampLevel: 1,
  lampTone: "warm",
  mapMotion: true,
  amberOn: true,
  amberLevel: 1,
  cloudOn: true,
  cloudLevel: 1,
  amberMode: "steady",
  cloudMode: "steady",
  shelfSpeed: 1,
  netActivity: "balanced",
  robotMotion: true,
  robotPatrol: true,
  robotFollow: true,
  professorMotion: true,
  quality: "balanced",
};

const clamp = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;

function sanitize(raw: Partial<DeskSettings> | null): DeskSettings {
  if (!raw || typeof raw !== "object") return DEFAULTS;
  return {
    rgbMode: RGB_MODES.includes(raw.rgbMode as RgbMode)
      ? (raw.rgbMode as RgbMode)
      : DEFAULTS.rgbMode,
    rgbColor:
      typeof raw.rgbColor === "string" && /^#[0-9a-f]{6}$/i.test(raw.rgbColor)
        ? raw.rgbColor.toLowerCase()
        : DEFAULTS.rgbColor,
    rgbBrightness: clamp(raw.rgbBrightness, 0, 1, DEFAULTS.rgbBrightness),
    lampOn: typeof raw.lampOn === "boolean" ? raw.lampOn : DEFAULTS.lampOn,
    lampLevel: clamp(raw.lampLevel, 0, 1.5, DEFAULTS.lampLevel),
    lampTone: LAMP_TONES.includes(raw.lampTone as LampTone)
      ? (raw.lampTone as LampTone)
      : DEFAULTS.lampTone,
    mapMotion: typeof raw.mapMotion === "boolean" ? raw.mapMotion : DEFAULTS.mapMotion,
    amberOn: typeof raw.amberOn === "boolean" ? raw.amberOn : DEFAULTS.amberOn,
    amberLevel: clamp(raw.amberLevel, 0.2, 1.5, DEFAULTS.amberLevel),
    cloudOn: typeof raw.cloudOn === "boolean" ? raw.cloudOn : DEFAULTS.cloudOn,
    cloudLevel: clamp(raw.cloudLevel, 0.2, 1.5, DEFAULTS.cloudLevel),
    amberMode: SHELF_MODES.includes(raw.amberMode as ShelfMode)
      ? (raw.amberMode as ShelfMode)
      : DEFAULTS.amberMode,
    cloudMode: SHELF_MODES.includes(raw.cloudMode as ShelfMode)
      ? (raw.cloudMode as ShelfMode)
      : DEFAULTS.cloudMode,
    shelfSpeed: clamp(raw.shelfSpeed, 0.5, 1.5, DEFAULTS.shelfSpeed),
    netActivity: NET_ACTIVITY.includes(raw.netActivity as NetActivity)
      ? (raw.netActivity as NetActivity)
      : DEFAULTS.netActivity,
    robotMotion: typeof raw.robotMotion === "boolean" ? raw.robotMotion : DEFAULTS.robotMotion,
    robotPatrol: typeof raw.robotPatrol === "boolean" ? raw.robotPatrol : DEFAULTS.robotPatrol,
    robotFollow: typeof raw.robotFollow === "boolean" ? raw.robotFollow : DEFAULTS.robotFollow,
    professorMotion:
      typeof raw.professorMotion === "boolean" ? raw.professorMotion : DEFAULTS.professorMotion,
    quality: QUALITIES.includes(raw.quality as StudioQuality)
      ? (raw.quality as StudioQuality)
      : DEFAULTS.quality,
  };
}

let current: DeskSettings | null = null;
const listeners = new Set<() => void>();

function read(): DeskSettings {
  if (current) return current;
  try {
    current = sanitize(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    current = DEFAULTS;
  }
  return current;
}

export function getDeskSettings() {
  return typeof window === "undefined" ? DEFAULTS : read();
}

export function setDeskSettings(patch: Partial<DeskSettings>) {
  const next = sanitize({ ...read(), ...patch });
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Without storage the choice still applies for this visit.
  }
  for (const listener of listeners) listener();
}

/** Back to the defaults for every studio object (and forget the stored choice). */
export function resetDeskSettings() {
  current = DEFAULTS;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing stored, or storage is blocked: the defaults apply either way.
  }
  for (const listener of listeners) listener();
}

export function subscribeDeskSettings(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    current = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useDeskSettings() {
  return useSyncExternalStore(subscribeDeskSettings, getDeskSettings, () => DEFAULTS);
}
