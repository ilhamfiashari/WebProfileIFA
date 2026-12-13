"use client";

import { useSyncExternalStore } from "react";
import { RENDER_QUALITIES, type AnimationQuality } from "./render-clock";
import type { SolarPhase } from "@/lib/solar-phase";
import type { WeatherScene } from "@/lib/local-weather";

/**
 * One source of truth for the panorama workspace. The settings dialog reads it
 * through React; canvases and rigs read `panoramaEnv` or subscribe directly, so
 * no object needs a React render to follow another one.
 */
export type PanoramaQuality = AnimationQuality;
export type LampTone = "warm" | "neutral" | "cool";
export type PanoramaSettings = {
  paused: boolean;
  quality: PanoramaQuality;
  /** Brightness the lamp returns to when it is switched on again (5-100). */
  lampLevel: number;
  lampOn: boolean;
  lampTone: LampTone;
  rgb: string;
  rgbColor: string;
  rgbLevel: number;
  robot: string;
  robotLevel: 1 | 2 | 3;
  laptop: string;
};

const DEFAULTS: PanoramaSettings = { paused: false, quality: "auto", lampLevel: 75, lampOn: true, lampTone: "warm", rgb: "wave", rgbColor: "#22d3ee", rgbLevel: 100, robot: "auto", robotLevel: 1, laptop: "auto" };
const KEY = "ifa-panorama-v1";
const listeners = new Set<() => void>();
let state = DEFAULTS;

const emit = () => { for (const listener of listeners) listener(); };
export const getPanorama = () => state;
export function subscribePanorama(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function setPanorama(patch: Partial<PanoramaSettings>) {
  state = { ...state, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* Private mode: the choice lasts for this visit. */ }
  emit();
}
/** Saved choices are applied after mount, so the server and first client render agree. */
export function hydratePanorama() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!saved || typeof saved !== "object") return;
    const next = { ...DEFAULTS };
    for (const key of Object.keys(DEFAULTS) as (keyof PanoramaSettings)[]) {
      const value = (saved as Record<string, unknown>)[key];
      if (typeof value === typeof DEFAULTS[key]) (next as Record<string, unknown>)[key] = value;
    }
    if (!RENDER_QUALITIES.includes(next.quality)) next.quality = DEFAULTS.quality;
    if (next.robotLevel !== 2 && next.robotLevel !== 3) next.robotLevel = 1;
    state = next; emit();
  } catch { /* Corrupt or unavailable storage keeps the defaults. */ }
}
export function usePanorama() {
  return useSyncExternalStore(subscribePanorama, getPanorama, () => DEFAULTS);
}

/** How strongly artificial light reads against the sky, 0 at noon and 1 at night. */
const DARKNESS: Record<SolarPhase, number> = { day: 0, morning: .12, afternoon: .5, dawn: .62, dusk: .8, night: 1 };
const WETNESS: Partial<Record<WeatherScene, number>> = { drizzle: .35, rain: .7, storm: 1, snow: .2 };

/**
 * Live scene conditions, written by the studio and read inside draw calls.
 * A plain mutable object: reading it never allocates or re-renders.
 */
export const panoramaEnv = { phase: "day" as SolarPhase, scene: "clear" as WeatherScene, darkness: 0, wet: 0, wind: 12, lamp: .75, phaseSince: 0 };
export function setPanoramaEnv(phase: SolarPhase, scene: WeatherScene, wind: number, lamp: number, elapsed: number) {
  if (phase !== panoramaEnv.phase) panoramaEnv.phaseSince = elapsed;
  panoramaEnv.phase = phase; panoramaEnv.scene = scene;
  panoramaEnv.darkness = DARKNESS[phase]; panoramaEnv.wet = WETNESS[scene] ?? 0;
  panoramaEnv.wind = wind; panoramaEnv.lamp = lamp;
}
