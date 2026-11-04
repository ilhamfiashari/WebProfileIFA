import { useSyncExternalStore } from "react";

/**
 * Per-viewer settings of the classic studio desk (keyboard RGB and desk lamp),
 * kept in localStorage. Storage can be missing or throw (private windows,
 * blocked site data); the desk then simply starts from the defaults.
 */
export type RgbMode = "static" | "wave" | "breathing" | "reactive" | "off";
export type LampTone = "warm" | "neutral" | "cool";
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
};

export const RGB_MODES: readonly RgbMode[] = ["static", "wave", "breathing", "reactive", "off"];
export const LAMP_TONES: readonly LampTone[] = ["warm", "neutral", "cool"];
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
