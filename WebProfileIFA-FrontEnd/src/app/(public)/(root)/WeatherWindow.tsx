"use client";

import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Droplets, LocateFixed, Moon, RefreshCw, Sun, Volume2, VolumeX, Wind, X } from "lucide-react";
import { type CSSProperties, useRef, useSyncExternalStore } from "react";
import { useLocalWeather } from "@/lib/use-local-weather";
import { weatherLabel, type RainIntensity, type WeatherScene as Scene } from "@/lib/local-weather";
import { WeatherPrecipitation } from "@/components/weather/WeatherPrecipitation";
import type { SolarMode } from "@/lib/solar-phase";
import { phaseLabels, type WeatherMode } from "./studio-atmosphere";
import { studioAudio } from "./studio-audio";
import styles from "./WeatherWindow.module.css";

export { useLocalWeather as useWindowWeather } from "@/lib/use-local-weather";
type WindowWeather = ReturnType<typeof useLocalWeather>;
const WEATHER_DIALOG_ID = "weather-window-details";

export function windowWeatherLabel(scene: Scene, locale: "id" | "en", intensity?: RainIntensity) {
  return weatherLabel(scene, locale, intensity);
}

function displayLocation(data: WindowWeather, locale: "id" | "en") {
  return data.locationName ?? (locale === "en"
    ? data.resolvingPlace ? "Finding area name…" : "Area name unavailable"
    : data.resolvingPlace ? "Mencari nama daerah…" : "Nama daerah belum tersedia");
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
  const { scene, isNight, weather, intensity } = data;
  const wet = ["rain", "drizzle", "storm", "dew"].includes(scene);
  const label = weatherLabel(scene, locale, data.intensity);
  return (
    <span className={styles.scene} data-weather={scene} data-night={isNight} data-intensity={intensity} aria-hidden="true" style={{ "--cloud-density": Math.min(1, .35 + (weather?.cloudCover ?? 65) / 100), "--rain-drift": `${Math.min(22, 8 + (weather?.windSpeed ?? 12) * .4)}cqh` } as CSSProperties}>
      <span className={styles.sky} />
      {isNight ? <><span className={styles.stars}>{Array.from({ length: 15 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 8) % 100}%`, top: `${(i * 19 + 7) % 67}%`, animationDelay: `${-i * .7}s` }} />)}</span><span className={styles.moon} /></> : <span className={styles.sun} />}
      <span className={styles.clouds}><i /><i /><i /></span>
      <span className={styles.landscape} />
      {!isNight && <span className={styles.sunlight} />}
      <span className={styles.mist} />
      <WeatherPrecipitation scene={scene} intensity={intensity} windSpeed={weather?.windSpeed} className={styles.precipitation} />
      {wet && <span className={styles.glassDrops}>{Array.from({ length: scene === "dew" ? 32 : 23 }, (_, i) => <i key={i} style={{ left: `${(i * 43.3 + 4) % 96}%`, top: `${(i * 29.9 + 15) % 96}%`, width: `${1 + i % 4 * .55}cqw`, height: `${1.5 + i % 4 * .9}cqw`, animationDelay: `${-i * 1.7}s`, animationDuration: `${13 + i % 12}s` }} />)}</span>}
      <span className={styles.lightning} />
      <span className={styles.glass} />
      <span className={styles.readout}>
        <span className={styles.readoutMain}><ConditionIcon scene={scene} night={isNight} /><strong>{weather ? `${Math.round(weather.temperature)}°C` : "—°"}</strong></span>
        <span className={styles.condition}>{data.loading && !weather ? locale === "id" ? "Memuat cuaca…" : "Loading weather…" : label}</span>
      </span>
      <span className={styles.windowLocation}><LocateFixed aria-hidden="true" /><span>{displayLocation(data, locale)}</span></span>
    </span>
  );
}

/**
 * Live readout on the photographed window glass of the classic studio: a
 * frosted card over the plate's window, never a painted (fake) reading.
 */
function GlassCard({ data, locale }: { data: WindowWeather; locale: "id" | "en" }) {
  const english = locale === "en";
  const unavailable = !data.weather && (data.failed || data.stale);
  const label = data.weather
    ? weatherLabel(data.scene, locale, data.intensity)
    : unavailable
      ? english ? "Weather unavailable" : "Cuaca tidak tersedia"
      : english ? "Loading weather…" : "Memuat cuaca…";
  return (
    <span className={styles.glassCardBody} data-state={data.weather ? "live" : unavailable ? "unavailable" : "loading"} aria-hidden="true">
      <span className={styles.glassCardMain}>
        <ConditionIcon scene={data.weather ? data.scene : "unknown"} night={data.isNight} />
        <strong>{data.weather ? `${Math.round(data.weather.temperature)}°C` : "—°C"}</strong>
      </span>
      <span className={styles.glassCardLabel}>{label}</span>
      <span className={styles.glassCardPlace}>
        <LocateFixed aria-hidden="true" />
        <span>{unavailable ? english ? "simulation mode" : "mode simulasi" : displayLocation(data, locale)}</span>
      </span>
    </span>
  );
}

const WINDOW_WEATHER_CHOICES = ["auto", "clear", "overcast", "drizzle", "rain", "storm", "fog"] as const;

export function WeatherWindow({
  locale,
  data,
  variant = "window",
  atmosphere,
}: {
  locale: "id" | "en";
  data: WindowWeather;
  variant?: "window" | "card";
  atmosphere?: {
    mode: SolarMode;
    setMode: (mode: SolarMode) => void;
    weatherMode: WeatherMode;
    setWeatherMode: (mode: WeatherMode) => void;
  };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const english = locale === "en";
  const weatherSound = useSyncExternalStore(
    studioAudio.subscribe,
    studioAudio.getWeatherEnabled,
    () => false,
  );
  const label = weatherLabel(data.scene, locale, data.intensity);
  const location = data.location.source === "device" ? displayLocation(data, locale) : `ITERA, ${displayLocation(data, locale)}`;
  const open = () => {
    studioAudio.unlock();
    dialog.current?.showModal();
  };
  return (
    <>
      <button type="button" className={variant === "card" ? styles.glassCard : styles.window} data-room-night={data.isNight} onClick={open} aria-haspopup="dialog" aria-controls={WEATHER_DIALOG_ID} aria-label={`${english ? "Weather window" : "Jendela cuaca"}: ${location}, ${data.weather ? `${Math.round(data.weather.temperature)}°C, ` : ""}${label}. ${english ? "Open details" : "Buka detail"}`} title={english ? "View local weather" : "Lihat cuaca setempat"}>
        {variant === "card" ? <GlassCard data={data} locale={locale} /> : <>
          <span className={styles.pane}><WindowScene data={data} locale={locale} /></span>
          <span className={styles.handle} aria-hidden="true" />
          <span className={styles.sill} aria-hidden="true" />
        </>}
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
          <div className={styles.soundPanel}>
            <div className={styles.soundRow}>
              <button
                type="button"
                className={styles.soundToggle}
                aria-pressed={weatherSound}
                onClick={() => studioAudio.toggleWeather()}
              >
                {weatherSound ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
                <span>
                  {english
                    ? weatherSound ? "Weather sound: On" : "Weather sound: Muted"
                    : weatherSound ? "Suara cuaca: Nyala" : "Suara cuaca: Mati"}
                </span>
              </button>
              {data.scene === "storm" && weatherSound && (
                <button
                  type="button"
                  className={styles.thunderBtn}
                  onClick={() => {
                    studioAudio.unlock();
                    studioAudio.playThunder(1.1);
                  }}
                >
                  <CloudLightning size={15} aria-hidden="true" />
                  <span>{english ? "Thunder" : "Petir"}</span>
                </button>
              )}
            </div>
            {atmosphere && (
              <div className={styles.climateRow}>
                <label>
                  <span>{english ? "Climate / weather" : "Suasana iklim"}</span>
                  <select
                    value={atmosphere.weatherMode}
                    onChange={(event) => {
                      studioAudio.unlock();
                      atmosphere.setWeatherMode(event.target.value as WeatherMode);
                    }}
                  >
                    {WINDOW_WEATHER_CHOICES.map((value) => (
                      <option key={value} value={value}>
                        {value === "auto"
                          ? english ? "Actual weather" : "Cuaca aktual"
                          : value === "overcast"
                            ? english ? "Cloudy" : "Berawan"
                            : weatherLabel(value, locale)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>{english ? "Time of day" : "Waktu"}</span>
                  <select
                    value={atmosphere.mode}
                    onChange={(event) => atmosphere.setMode(event.target.value as SolarMode)}
                  >
                    {Object.entries(phaseLabels).map(([value, labels]) => (
                      <option key={value} value={value}>
                        {labels[english ? 1 : 0]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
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
  const location = data.location.source === "device" ? displayLocation(data, locale) : `${displayLocation(data, locale)} · ITERA`;
  return (
    <button type="button" className={styles.mobileStatus} aria-haspopup="dialog" aria-controls={WEATHER_DIALOG_ID} onClick={() => {
      const dialog = document.getElementById(WEATHER_DIALOG_ID);
      if (dialog instanceof HTMLDialogElement) dialog.showModal();
    }}>
      <LocateFixed size={18} aria-hidden="true" />
      <span><strong>{location}</strong><small>{weatherLabel(data.scene, locale, data.intensity)}</small></span>
      <b>{data.weather ? `${Math.round(data.weather.temperature)}°C` : "—°"}</b>
      <span aria-hidden="true">↗</span>
    </button>
  );
}
