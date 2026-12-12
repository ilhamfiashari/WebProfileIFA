export type WeatherConditions = {
  temperature: number;
  feelsLike: number;
  code: number;
  isDay: boolean;
  timezone: string;
  time: string;
  /** Absolute milliseconds from the location's daily solar forecast. */
  sunrise?: number | null;
  sunset?: number | null;
  humidity: number | null;
  dewPoint: number | null;
  cloudCover: number | null;
  precipitation: number | null;
  windSpeed: number | null;
  receivedAt: number;
  locationKey: string;
};

export type WeatherScene = "unknown" | "clear" | "hot" | "partly-cloudy" | "overcast" | "fog" | "dew" | "drizzle" | "rain" | "storm" | "snow";
export type RainIntensity = "none" | "light" | "moderate" | "heavy";

export function weatherSceneFor(weather: WeatherConditions | null, isNight: boolean): WeatherScene {
  if (!weather) return "unknown";
  const { code } = weather;
  if ([95, 96, 97, 99].includes(code)) return "storm";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if ([51, 53, 55, 56, 57].includes(code)) return "drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rain";
  if ([45, 48].includes(code)) return "fog";
  if (code === 3) return "overcast";
  if (isNight && weather.humidity !== null && weather.humidity >= 90 && weather.dewPoint !== null && weather.temperature - weather.dewPoint <= 2) return "dew";
  if (!isNight && weather.feelsLike >= 33 && [0, 1, 2].includes(code)) return "hot";
  if (code === 2) return "partly-cloudy";
  return code === 0 || code === 1 ? "clear" : "unknown";
}

/** WMO codes determine precipitation type; amounts refine rain density only.
 * A drizzle code must never be turned into heavy rain by a model's interval sum.
 */
export function rainIntensityFor(weather: WeatherConditions | null): RainIntensity {
  if (!weather) return "none";
  if ([51, 53, 55, 56, 57].includes(weather.code)) return "light";
  if ([65, 67, 82, 95, 96, 97, 99].includes(weather.code)) return "heavy";
  if ([61, 63, 66, 80, 81].includes(weather.code)) {
    if ((weather.precipitation ?? 0) >= 4) return "heavy";
    return [61, 80].includes(weather.code) ? "light" : "moderate";
  }
  return "none";
}

const LABELS: Record<WeatherScene, [string, string]> = {
  unknown: ["Cuaca belum tersedia", "Weather unavailable"],
  clear: ["Cerah", "Clear"],
  hot: ["Cerah & panas", "Sunny & hot"],
  "partly-cloudy": ["Cerah berawan", "Partly cloudy"],
  overcast: ["Awan tebal", "Overcast"],
  fog: ["Berkabut", "Foggy"],
  dew: ["Udara lembap", "Humid air"],
  drizzle: ["Gerimis", "Drizzle"],
  rain: ["Hujan", "Rain"],
  storm: ["Badai petir", "Thunderstorm"],
  snow: ["Bersalju", "Snow"],
};

export function weatherLabel(scene: WeatherScene, locale: "id" | "en", intensity?: RainIntensity) {
  if (scene === "rain" && intensity === "heavy") return locale === "en" ? "Heavy rain" : "Hujan lebat";
  if (scene === "rain" && intensity === "light") return locale === "en" ? "Light rain" : "Hujan ringan";
  return LABELS[scene][locale === "en" ? 1 : 0];
}

export function placeFromGeocode(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const result = value as Record<string, unknown>;
  const details = result.localityInfo;
  const administrative = details && typeof details === "object" ? (details as Record<string, unknown>).administrative : null;
  const areas = Array.isArray(administrative)
    ? administrative.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    : [];
  const district = result.countryCode === "ID"
    ? areas.find((area) => /kabupaten|kota|regency|municipality/i.test(`${area.name ?? ""} ${area.description ?? ""}`))
    : null;
  const candidates = [district?.name, result.city, result.locality, result.principalSubdivision, result.countryName];
  const candidate = candidates.find((item): item is string => typeof item === "string" && item.trim().length > 0);
  if (!candidate) return null;
  const name = candidate.trim().replace(/^(Kabupaten|Kota)\s+/i, "").replace(/\s+(Regency|Municipality)$/i, "");
  return (name === "South Lampung" ? "Lampung Selatan" : name).slice(0, 90) || null;
}

/** A named, explicitly approximate fallback only around the known campus.
 * Never assign Lampung Selatan to an unrelated or unavailable GPS location.
 */
export function campusAreaName(latitude: number, longitude: number): string | null {
  const km = Math.hypot((latitude + 5.3582642) * 111.32, (longitude - 105.3148127) * 110.83);
  return km <= 2 ? "Sekitar ITERA, Lampung Selatan" : null;
}
