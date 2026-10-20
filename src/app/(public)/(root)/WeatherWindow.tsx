"use client";

import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Droplets, LocateFixed, Moon, RefreshCw, Sun, Wind, X } from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";

import styles from "./WeatherWindow.module.css";

type Coordinates = { latitude: number; longitude: number; source: "campus" | "device" };
type Conditions = {
  temperature: number;
  feelsLike: number;
  code: number;
  isDay: boolean;
  timezone: string;
  time: string;
  humidity: number | null;
  dewPoint: number | null;
  cloudCover: number | null;
  precipitation: number | null;
  windSpeed: number | null;
  receivedAt: number;
  locationKey: string;
};
type Scene = "unknown" | "clear" | "hot" | "partly-cloudy" | "overcast" | "fog" | "dew" | "drizzle" | "rain" | "storm" | "snow";

const CAMPUS: Coordinates = { latitude: -5.36, longitude: 105.31, source: "campus" };
const REFRESH_MS = 5 * 60_000;
const STALE_MS = 20 * 60_000;
const WEATHER_DIALOG_ID = "weather-window-details";

const LABELS: Record<Scene, [string, string]> = {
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

function sceneFor(weather: Conditions | null): Scene {
  if (!weather) return "unknown";
  const code = weather.code;
  if ([95, 96, 99].includes(code)) return "storm";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rain";
  if ([51, 53, 55, 56, 57].includes(code)) return "drizzle";
  if ([45, 48].includes(code)) return "fog";
  if (code === 3) return "overcast";
  // Dew is a humidity/dew-point indication, never an invented rain condition.
  if (!weather.isDay && weather.humidity !== null && weather.humidity >= 90 && weather.dewPoint !== null && weather.temperature - weather.dewPoint <= 2) return "dew";
  if (code === 2) return "partly-cloudy";
  if (code === 0 || code === 1) return weather.isDay && weather.feelsLike >= 33 ? "hot" : "clear";
  return "unknown";
}

const numeric = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null;

function placeFromGeocode(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const result = value as Record<string, unknown>;
  const details = result.localityInfo;
  const administrative = details && typeof details === "object" ? (details as Record<string, unknown>).administrative : null;
  const district = result.countryCode === "ID" && Array.isArray(administrative)
    ? administrative.find((item) => item && typeof item === "object" && /kabupaten|kota|regency|municipality/i.test(`${item.name ?? ""} ${item.description ?? ""}`))
    : null;
  const candidate = district?.name ?? result.city ?? result.locality ?? result.principalSubdivision ?? result.countryName;
  if (typeof candidate !== "string") return null;
  const name = candidate.trim().replace(/^(Kabupaten|Kota)\s+/i, "");
  return name ? name.slice(0, 70) : null;
}

export function useWindowWeather() {
  const [location, setLocation] = useState<Coordinates>(CAMPUS);
  const [place, setPlace] = useState<{ key: string; name: string } | null>(null);
  const [locating, setLocating] = useState(true);
  const [conditions, setConditions] = useState<Conditions | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [now, setNow] = useState<number | null>(null);
  const locationRequest = useRef(0);
  const geocodeRequest = useRef<AbortController | null>(null);

  const locate = useCallback(() => {
    const requestId = ++locationRequest.current;
    geocodeRequest.current?.abort();
    setLocating(true);
    if (!navigator.geolocation) {
      setLocation(CAMPUS);
      setPlace(null);
      setLocating(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (requestId !== locationRequest.current) return;
        const latitude = Number(coords.latitude.toFixed(2));
        const longitude = Number(coords.longitude.toFixed(2));
        const key = `${latitude},${longitude}`;
        setLocation({ latitude, longitude, source: "device" });
        setPlace(null);
        setLocating(false);
        // The free reverse geocoder requires a direct browser call with the
        // current device coordinates. Weather continues to use rounded values.
        const controller = new AbortController();
        geocodeRequest.current = controller;
        const timer = window.setTimeout(() => controller.abort(), 7000);
        const url = new URL("https://api.bigdatacloud.net/data/reverse-geocode-client");
        url.searchParams.set("latitude", coords.latitude.toString());
        url.searchParams.set("longitude", coords.longitude.toString());
        url.searchParams.set("localityLanguage", "id");
        void fetch(url, { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" })
          .then((response) => response.ok ? response.json() : null)
          .then((data) => {
            const name = placeFromGeocode(data);
            if (name && requestId === locationRequest.current) setPlace({ key, name });
          })
          .catch(() => {})
          .finally(() => window.clearTimeout(timer));
      },
      () => {
        if (requestId !== locationRequest.current) return;
        setLocation(CAMPUS);
        setPlace(null);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 30 * 60_000 },
    );
  }, []);

  useEffect(() => {
    locate();
    const clock = window.setInterval(() => setNow(Date.now()), 60_000);
    setNow(Date.now());
    return () => { window.clearInterval(clock); locationRequest.current += 1; geocodeRequest.current?.abort(); };
  }, [locate]);

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    let fetchedAt = 0;
    setConditions(null);
    const update = async () => {
      if (inFlight || controller.signal.aborted) return;
      inFlight = true;
      setLoading(true);
      try {
        const response = await fetch("/api/dashboard/weather", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: location.latitude, longitude: location.longitude }),
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Weather unavailable");
        const data = await response.json();
        if (numeric(data.temperature) === null || numeric(data.feelsLike) === null || numeric(data.code) === null || typeof data.isDay !== "boolean" || typeof data.timezone !== "string" || typeof data.time !== "string") throw new Error("Invalid weather response");
        // Validate the IANA zone before using it in the clock formatter.
        new Intl.DateTimeFormat("en", { timeZone: data.timezone }).format();
        if (controller.signal.aborted) return;
        fetchedAt = Date.now();
        setConditions({ ...data, humidity: numeric(data.humidity), dewPoint: numeric(data.dewPoint), cloudCover: numeric(data.cloudCover), precipitation: numeric(data.precipitation), windSpeed: numeric(data.windSpeed), receivedAt: fetchedAt, locationKey: `${location.latitude},${location.longitude}` });
        setFailed(false);
        setNow(fetchedAt);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    const onVisible = () => { if (!document.hidden && Date.now() - fetchedAt >= REFRESH_MS) void update(); };
    void update();
    const timer = window.setInterval(onVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [location, refreshIndex]);

  const current = conditions?.locationKey === `${location.latitude},${location.longitude}` ? conditions : null;
  const stale = current !== null && now !== null && now - current.receivedAt >= STALE_MS;
  const weather = stale ? null : current;
  const timezone = weather?.timezone ?? (location.source === "campus" ? "Asia/Jakarta" : undefined);
  const hour = now === null ? 12 : Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: timezone }).format(now));
  const isNight = weather ? !weather.isDay : hour < 6 || hour >= 18;
  const locationName = location.source === "campus"
    ? "Lampung Selatan"
    : place?.key === `${location.latitude},${location.longitude}`
      ? place.name
      : `${location.latitude.toFixed(2)}°, ${location.longitude.toFixed(2)}°`;

  return { location, locationName, locating, weather, loading, failed, stale, scene: sceneFor(weather), isNight, locate, refresh: () => setRefreshIndex((value) => value + 1) };
}

type WindowWeather = ReturnType<typeof useWindowWeather>;

export function windowWeatherLabel(scene: Scene, locale: "id" | "en") {
  return LABELS[scene][locale === "en" ? 1 : 0];
}

/** A full-size view of the same live weather used by the public hero window. */
export function WeatherLandscape({ data, locale, night }: { data: WindowWeather; locale: "id" | "en"; night?: boolean }) {
  return <div className={styles.landscapeViewport} aria-hidden="true"><WindowScene data={night === undefined ? data : { ...data, isNight: night }} locale={locale} /></div>;
}

function ConditionIcon({ scene, night }: { scene: Scene; night: boolean }) {
  const Icon = scene === "storm" ? CloudLightning : scene === "snow" ? CloudSnow : scene === "rain" ? CloudRain : scene === "drizzle" ? CloudDrizzle : scene === "fog" ? CloudFog : scene === "dew" ? Droplets : scene === "overcast" || scene === "unknown" ? Cloud : scene === "partly-cloudy" ? night ? CloudMoon : CloudSun : night ? Moon : Sun;
  return <Icon aria-hidden="true" strokeWidth={1.5} />;
}

function WindowScene({ data, locale }: { data: WindowWeather; locale: "id" | "en" }) {
  const { scene, isNight, weather } = data;
  const wet = ["rain", "drizzle", "storm", "dew"].includes(scene);
  const precipitation = ["rain", "drizzle", "storm", "snow"].includes(scene);
  const particleCount = scene === "drizzle" ? 18 : scene === "storm" || (weather?.precipitation ?? 0) >= 2 ? 54 : 42;
  const label = LABELS[scene][locale === "en" ? 1 : 0];
  return (
    <span className={styles.scene} data-weather={scene} data-night={isNight} aria-hidden="true" style={{ "--cloud-density": Math.min(1, .35 + (weather?.cloudCover ?? 65) / 100), "--rain-drift": `${Math.min(22, 8 + (weather?.windSpeed ?? 12) * .4)}cqh` } as CSSProperties}>
      <span className={styles.sky} />
      <span className={styles.stars}>{Array.from({ length: 15 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 8) % 100}%`, top: `${(i * 19 + 7) % 67}%`, animationDelay: `${-i * .7}s` }} />)}</span>
      <span className={styles.sun} /><span className={styles.moon} />
      <span className={styles.clouds}><i /><i /><i /></span>
      <span className={styles.landscape} />
      <span className={styles.sunlight} />
      <span className={styles.mist} />
      {precipitation && <span className={styles.precipitation}>{Array.from({ length: particleCount }, (_, i) => <i key={i} style={{ left: `${(i * 73.7 + 7) % 100}%`, "--duration": `${scene === "snow" ? 5 + i % 7 : .72 + i % 8 * .11}s`, "--delay": `${-(i * .47)}s`, "--length": `${3 + i % 6}cqw`, opacity: .26 + i % 5 * .09 } as CSSProperties} />)}</span>}
      {wet && <span className={styles.glassDrops}>{Array.from({ length: scene === "dew" ? 32 : 23 }, (_, i) => <i key={i} style={{ left: `${(i * 43.3 + 4) % 96}%`, top: `${(i * 29.9 + 15) % 96}%`, width: `${1 + i % 4 * .55}cqw`, height: `${1.5 + i % 4 * .9}cqw`, animationDelay: `${-i * 1.7}s`, animationDuration: `${13 + i % 12}s` }} />)}</span>}
      <span className={styles.lightning} />
      <span className={styles.glass} />
      <span className={styles.readout}>
        <span className={styles.readoutMain}><ConditionIcon scene={scene} night={isNight} /><strong>{weather ? `${Math.round(weather.temperature)}°C` : "—°"}</strong></span>
        <span className={styles.condition}>{data.loading && !weather ? locale === "id" ? "Memuat cuaca…" : "Loading weather…" : label}</span>
      </span>
      <span className={styles.windowLocation}><LocateFixed aria-hidden="true" /><span>{data.locationName}</span></span>
    </span>
  );
}

export function WeatherWindow({ locale, data }: { locale: "id" | "en"; data: WindowWeather }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const english = locale === "en";
  const label = LABELS[data.scene][english ? 1 : 0];
  const location = data.location.source === "device" ? data.locationName : `ITERA, ${data.locationName}`;
  const open = () => dialog.current?.showModal();
  return (
    <>
      <button type="button" className={styles.window} data-room-night={data.isNight} onClick={open} aria-haspopup="dialog" aria-controls={WEATHER_DIALOG_ID} aria-label={`${english ? "Weather window" : "Jendela cuaca"}: ${location}, ${data.weather ? `${Math.round(data.weather.temperature)}°C, ` : ""}${label}. ${english ? "Open details" : "Buka detail"}`} title={english ? "View local weather" : "Lihat cuaca setempat"}>
        <span className={styles.pane}><WindowScene data={data} locale={locale} /></span>
        <span className={styles.handle} aria-hidden="true" />
        <span className={styles.sill} aria-hidden="true" />
      </button>
      <dialog id={WEATHER_DIALOG_ID} ref={dialog} className={styles.dialog} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }} aria-labelledby="weather-window-title">
        <div className={styles.dialogHeader}>
          <div><h2 id="weather-window-title">{english ? "Outside the window" : "Di luar jendela"}</h2><p>{location}</p></div>
          <button type="button" aria-label={english ? "Close weather" : "Tutup cuaca"} onClick={() => dialog.current?.close()}><X size={20} /></button>
        </div>
        <div className={styles.preview}><WindowScene data={data} locale={locale} /></div>
        <div className={styles.details}>
          <div className={styles.summary}><ConditionIcon scene={data.scene} night={data.isNight} /><strong>{data.weather ? `${Math.round(data.weather.temperature)}°C` : "—"}</strong><span>{label}<small>{data.isNight ? english ? "Nighttime" : "Malam hari" : english ? "Daytime" : "Siang hari"}</small></span></div>
          {data.weather && <dl className={styles.facts}>
            <div><dt>{english ? "Feels like" : "Terasa"}</dt><dd>{Math.round(data.weather.feelsLike)}°C</dd></div>
            <div><dt><Droplets size={14} /> {english ? "Humidity" : "Kelembapan"}</dt><dd>{data.weather.humidity === null ? "—" : `${Math.round(data.weather.humidity)}%`}</dd></div>
            <div><dt><Wind size={14} /> {english ? "Wind" : "Angin"}</dt><dd>{data.weather.windSpeed === null ? "—" : `${Math.round(data.weather.windSpeed)} km/h`}</dd></div>
          </dl>}
          <p className={styles.status} role="status">{data.stale ? english ? "The last reading has expired. Refresh to get current weather." : "Data terakhir sudah kedaluwarsa. Perbarui untuk melihat cuaca terkini." : data.failed ? english ? "Weather could not be refreshed. Please try again." : "Cuaca belum bisa diperbarui. Silakan coba lagi." : data.locating ? english ? "Finding your location. Showing ITERA weather for now." : "Mencari lokasi Anda. Sementara menampilkan cuaca ITERA." : data.location.source === "campus" ? english ? "Using ITERA as the reference. Allow location access for weather near you." : "Menggunakan acuan ITERA. Izinkan lokasi untuk cuaca di sekitar Anda." : english ? "Weather for your approximate device location." : "Cuaca berdasarkan perkiraan lokasi perangkat Anda."}</p>
          {data.scene === "dew" && <p className={styles.status}>{english ? "High humidity and a temperature close to the dew point indicate possible condensation." : "Kelembapan tinggi dan suhu mendekati titik embun mengindikasikan potensi embun."}</p>}
          <div className={styles.dialogActions}>
            <button type="button" onClick={data.locate} disabled={data.locating}><LocateFixed size={16} />{data.locating ? english ? "Locating…" : "Mencari lokasi…" : english ? "Use my location" : "Gunakan lokasi saya"}</button>
            <button type="button" onClick={data.refresh} disabled={data.loading}><RefreshCw size={16} className={data.loading ? styles.refreshing : undefined} />{english ? "Refresh" : "Perbarui"}</button>
          </div>
          <p className={styles.credit}><span>{data.weather ? `${english ? "Reading" : "Data"}: ${data.weather.time.slice(11, 16)} · ${data.weather.timezone}` : english ? "Refreshes every 5 minutes" : "Diperbarui setiap 5 menit"}</span><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo ↗</a>{data.location.source === "device" && <a href="https://www.bigdatacloud.com/geocoding-apis/free-reverse-geocode-to-city-api" target="_blank" rel="noreferrer">BigDataCloud ↗</a>}</p>
          <p className={styles.sceneNote}>{english ? "The window shows an illustration of ITERA; weather follows the selected location." : "Pemandangan jendela adalah ilustrasi ITERA; cuaca mengikuti lokasi yang digunakan."}</p>
        </div>
      </dialog>
    </>
  );
}

/** Keep the location readable when the studio is scaled down on a phone. */
export function WeatherWindowStatus({ locale, data }: { locale: "id" | "en"; data: WindowWeather }) {
  const english = locale === "en";
  const location = data.location.source === "device" ? data.locationName : `${data.locationName} · ITERA`;
  return (
    <button type="button" className={styles.mobileStatus} aria-haspopup="dialog" aria-controls={WEATHER_DIALOG_ID} onClick={() => {
      const dialog = document.getElementById(WEATHER_DIALOG_ID);
      if (dialog instanceof HTMLDialogElement) dialog.showModal();
    }}>
      <LocateFixed size={18} aria-hidden="true" />
      <span><strong>{location}</strong><small>{LABELS[data.scene][english ? 1 : 0]}</small></span>
      <b>{data.weather ? `${Math.round(data.weather.temperature)}°C` : "—°"}</b>
      <span aria-hidden="true">↗</span>
    </button>
  );
}
