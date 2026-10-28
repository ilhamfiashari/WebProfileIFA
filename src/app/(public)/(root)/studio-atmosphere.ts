"use client";

import { useState } from "react";
import { solarPhase, type SolarMode } from "@/lib/solar-phase";
import type { WeatherScene } from "@/lib/local-weather";
import type { useWindowWeather } from "./WeatherWindow";

export const phaseLabels = { auto: ["Otomatis", "Automatic"], dawn: ["Matahari terbit", "Sunrise"], morning: ["Pagi", "Morning"], day: ["Siang", "Day"], afternoon: ["Sore", "Afternoon"], dusk: ["Senja", "Dusk"], night: ["Malam", "Night"] };
export type WeatherMode = "auto" | WeatherScene;
export const previewWeather = ["clear", "overcast", "fog", "drizzle", "rain", "storm", "snow"] as const;

/** Both desktop themes use the forecast's time zone and sunrise/sunset anchors.
 * Preview overrides affect scenery only; live clocks keep telling real time. */
export function useStudioAtmosphere(weather: ReturnType<typeof useWindowWeather>) {
  const [mode, setMode] = useState<SolarMode>("auto");
  const [weatherMode, setWeatherMode] = useState<WeatherMode>("auto");
  const phase = solarPhase(mode, weather.hour, weather.now, weather.weather?.sunrise, weather.weather?.sunset);
  return { mode, setMode, weatherMode, setWeatherMode, phase, scene: weatherMode === "auto" ? weather.scene : weatherMode, preview: mode !== "auto" || weatherMode !== "auto" };
}
