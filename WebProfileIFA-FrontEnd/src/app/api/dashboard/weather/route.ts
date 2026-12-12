import { NextResponse } from "next/server";

type OpenMeteoResponse = {
  timezone?: unknown;
  utc_offset_seconds?: unknown;
  daily?: { sunrise?: unknown[]; sunset?: unknown[] };
  current?: {
    temperature_2m?: unknown;
    apparent_temperature?: unknown;
    weather_code?: unknown;
    is_day?: unknown;
    time?: unknown;
    relative_humidity_2m?: unknown;
    dew_point_2m?: unknown;
    cloud_cover?: unknown;
    precipitation?: unknown;
    wind_speed_10m?: unknown;
  };
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const latitude = body?.latitude;
  const longitude = body?.longitude;

  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return NextResponse.json({ message: "Koordinat tidak valid." }, { status: 400 });
  }

  // A hundredth of a degree is sufficient for local weather, and lets nearby
  // viewers share the same upstream cache entry without keeping GPS precision.
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", latitude.toFixed(2));
  url.searchParams.set("longitude", longitude.toFixed(2));
  url.searchParams.set("current", "temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,dew_point_2m,cloud_cover,precipitation,wind_speed_10m");
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("daily", "sunrise,sunset");
  url.searchParams.set("forecast_days", "1");

  try {
    const response = await fetch(url, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status}`);
    const data = (await response.json()) as OpenMeteoResponse;
    const current = data.current;
    if (
      !current ||
      typeof current.temperature_2m !== "number" ||
      typeof current.apparent_temperature !== "number" ||
      typeof current.weather_code !== "number" ||
      (current.is_day !== 0 && current.is_day !== 1) ||
      typeof current.time !== "string" ||
      typeof data.timezone !== "string"
    ) {
      throw new Error("Open-Meteo response missing current weather");
    }

    // ISO timestamps use the provider's location offset, never the server zone.
    const solarTime = (value: unknown) => {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value) || typeof data.utc_offset_seconds !== "number" || !Number.isFinite(data.utc_offset_seconds)) return null;
      const timestamp = Date.parse(`${value}Z`) - data.utc_offset_seconds * 1000;
      return Number.isFinite(timestamp) ? timestamp : null;
    };
    return NextResponse.json(
      {
        temperature: current.temperature_2m,
        feelsLike: current.apparent_temperature,
        code: current.weather_code,
        isDay: current.is_day === 1,
        time: current.time,
        timezone: data.timezone,
        sunrise: solarTime(data.daily?.sunrise?.[0]),
        sunset: solarTime(data.daily?.sunset?.[0]),
        humidity: typeof current.relative_humidity_2m === "number" && Number.isFinite(current.relative_humidity_2m) ? current.relative_humidity_2m : null,
        dewPoint: typeof current.dew_point_2m === "number" && Number.isFinite(current.dew_point_2m) ? current.dew_point_2m : null,
        cloudCover: typeof current.cloud_cover === "number" && Number.isFinite(current.cloud_cover) ? current.cloud_cover : null,
        precipitation: typeof current.precipitation === "number" && Number.isFinite(current.precipitation) ? current.precipitation : null,
        windSpeed: typeof current.wind_speed_10m === "number" && Number.isFinite(current.wind_speed_10m) ? current.wind_speed_10m : null,
      },
      { headers: { "Cache-Control": "private, max-age=0" } },
    );
  } catch (error) {
    console.error("Dashboard weather request failed:", error);
    return NextResponse.json({ message: "Cuaca belum tersedia." }, { status: 503 });
  }
}
