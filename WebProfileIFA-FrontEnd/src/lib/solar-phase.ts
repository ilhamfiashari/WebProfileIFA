export type SolarPhase = "dawn" | "morning" | "day" | "afternoon" | "dusk" | "night";
export type SolarMode = "auto" | SolarPhase;

/** The local forecast anchors sunrise and sunset; the clock fallback keeps the
 * scene useful while location permission or the weather service is unavailable. */
export function solarPhase(
  mode: SolarMode,
  hour: number,
  now: number | null = null,
  sunrise?: number | null,
  sunset?: number | null,
): SolarPhase {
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
    const warm = 35 * 60_000;
    if (now! < sunrise! - warm || now! > sunset! + warm) return "night";
    if (now! <= sunrise! + warm) return "dawn";
    if (now! >= sunset! - warm) return "dusk";
    const progress = (now! - sunrise!) / (sunset! - sunrise!);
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

export function solarProgress(phase: SolarPhase, now: number | null, sunrise?: number | null, sunset?: number | null) {
  if (
    now !== null && typeof sunrise === "number" && typeof sunset === "number" &&
    Number.isFinite(sunrise) && Number.isFinite(sunset) && sunset > sunrise &&
    now >= sunrise - 35 * 60_000 && now <= sunset + 35 * 60_000
  ) return Math.max(0, Math.min(1, (now - sunrise) / (sunset - sunrise)));
  return { dawn: 0, morning: 0.25, day: 0.5, afternoon: 0.75, dusk: 1, night: 0.5 }[phase];
}
