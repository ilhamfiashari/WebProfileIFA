"use client";

import {
  CalendarDays,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  LocateFixed,
  MoonStar,
  Sun,
  SunMedium,
  ThermometerSun,
} from "lucide-react";
import { type CSSProperties } from "react";
import { useLocalWeather } from "@/lib/use-local-weather";
import { weatherLabel, type WeatherScene } from "@/lib/local-weather";
import { WeatherPrecipitation } from "@/components/weather/WeatherPrecipitation";
import styles from "./DashboardWelcomeHero.module.css";

type HeroFact = { label: string; value: string };
type Props = {
  name: string;
  eyebrow: string;
  description: string;
  facts: HeroFact[];
  locale?: string;
  className?: string;
  animatedSky?: boolean;
  layout?: "inline" | "weather-wide";
};

const CLOUDS = [
  {
    top: 5,
    scale: 1.2,
    duration: 110,
    progress: 0.62,
    opacity: 0.85,
    staticX: 60,
  },
  {
    top: 26,
    scale: 0.85,
    duration: 88,
    progress: 0.86,
    opacity: 0.75,
    staticX: 80,
  },
  {
    top: 14,
    scale: 1.4,
    duration: 140,
    progress: 0.38,
    opacity: 0.8,
    staticX: 44,
  },
  {
    top: 30,
    scale: 1,
    duration: 100,
    progress: 0.12,
    opacity: 0.7,
    staticX: 68,
  },
  {
    top: 20,
    scale: 0.75,
    duration: 78,
    progress: 0.74,
    opacity: 0.7,
    staticX: 88,
  },
  {
    top: 9,
    scale: 1,
    duration: 124,
    progress: 0.93,
    opacity: 0.75,
    staticX: 54,
  },
  {
    top: 33,
    scale: 0.9,
    duration: 96,
    progress: 0.5,
    opacity: 0.65,
    staticX: 72,
  },
  {
    top: 2,
    scale: 0.8,
    duration: 82,
    progress: 0.25,
    opacity: 0.7,
    staticX: 92,
  },
];

const STARS = Array.from({ length: 26 }, (_, index) => ({
  left: `${40 + ((index * 37 + 9) % 58)}%`,
  top: `${3 + ((index * 23 + 5) % 38)}%`,
  size: `${1 + ((index * 7) % 3) * 0.7}px`,
  duration: `${2.6 + ((index * 13) % 29) / 8}s`,
  delay: `-${((index * 17) % 40) / 8}s`,
}));

function getMoment(locale: string, timezone: string, now: number, hour: number) {
  const greeting =
    locale === "en"
      ? hour < 6 || hour >= 18
        ? "Good night"
        : hour < 11
          ? "Good morning"
          : hour < 15
            ? "Good afternoon"
            : "Good evening"
      : hour < 6 || hour >= 18
        ? "Selamat malam"
        : hour < 11
          ? "Selamat pagi"
          : hour < 15
            ? "Selamat siang"
            : "Selamat sore";
  return {
    date: new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: timezone,
    }).format(now),
    greeting,
  };
}

function WeatherIcon({ scene, isNight }: { scene: WeatherScene; isNight: boolean }) {
  if (scene === "storm") return <CloudLightning size={22} aria-hidden="true" />;
  if (scene === "snow") return <CloudSnow size={22} aria-hidden="true" />;
  if (scene === "rain") return <CloudRain size={22} aria-hidden="true" />;
  if (scene === "drizzle") return <CloudDrizzle size={22} aria-hidden="true" />;
  if (scene === "fog") return <CloudFog size={22} aria-hidden="true" />;
  if (scene === "overcast") return <Cloud size={22} aria-hidden="true" />;
  if (scene === "partly-cloudy") return isNight ? <CloudMoon size={22} aria-hidden="true" /> : <CloudSun size={22} aria-hidden="true" />;
  if (scene === "hot" && !isNight) return <ThermometerSun size={22} aria-hidden="true" />;
  return isNight ? <MoonStar size={22} aria-hidden="true" /> : <Sun size={22} aria-hidden="true" />;
}

/** Weather stays in this small client boundary; dashboard data remains server-rendered. */
export function DashboardWelcomeHero({
  name,
  eyebrow,
  description,
  facts,
  locale = "id",
  className = "",
  animatedSky = false,
  layout = "inline",
}: Props) {
  const data = useLocalWeather();
  const { now, hour, timeZone, isNight, scene, intensity, weather: currentWeather, location, locationName, locating, resolvingPlace, failed: weatherError, locate } = data;
  const moment = now === null ? null : getMoment(locale, timeZone, now, hour);
  const english = locale === "en";
  const conditionLabel = weatherLabel(scene, english ? "en" : "id", intensity);
  const greeting = moment?.greeting ?? (english ? "Welcome" : "Selamat datang");

  return (
    <section
      aria-label={`${eyebrow} — ${greeting}, ${name}`}
      data-weather={scene}
      data-intensity={intensity}
      className={`${styles.hero} ${isNight ? styles.night : styles.day} ${animatedSky ? styles.animated : ""} ${layout === "weather-wide" ? styles.weatherWide : ""} ${className}`}
    >
      <div className={styles.backdrop} aria-hidden="true" />
      {animatedSky && (
        <div className={styles.sky} aria-hidden="true">
          {now !== null && (isNight ? <div className={styles.moon}>
            <span />
          </div> : <div className={styles.sun}>
            <span />
          </div>)}
          {now !== null && isNight && <div className={styles.stars}>
            {STARS.map((star, index) => (
              <i
                key={index}
                style={{
                  left: star.left,
                  top: star.top,
                  width: star.size,
                  height: star.size,
                  animationDuration: star.duration,
                  animationDelay: star.delay,
                }}
              />
            ))}
          </div>}
          <div className={styles.clouds}>
            {CLOUDS.map((cloud, index) => (
              <div
                key={index}
                className={styles.cloud}
                style={
                  {
                    "--top": `${cloud.top}%`,
                    "--scale": cloud.scale,
                    "--opacity": cloud.opacity,
                    "--sx": `${cloud.staticX}%`,
                    animationDuration: `${cloud.duration}s`,
                    animationDelay: `${-cloud.progress * cloud.duration}s`,
                  } as CSSProperties
                }
              />
            ))}
          </div>
        </div>
      )}
      <div className={styles.atmosphere} aria-hidden="true" />
      <WeatherPrecipitation scene={scene} intensity={intensity} windSpeed={currentWeather?.windSpeed} className={styles.precipitation} />

      <div className={styles.content}>
        <div className={styles.copy}>
          <p className={styles.dateLine}>
            <CalendarDays size={15} aria-hidden="true" />
            <span>{moment?.date ?? (english ? "Local time" : "Waktu setempat")}</span>
          </p>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h1>
            {greeting}, <span>{name}</span>
          </h1>
          <p className={styles.description}>{description}</p>
        </div>

        <div className={styles.footer}>
          <div className={styles.weather} aria-live="polite">
            <span className={styles.weatherIcon}>
              <WeatherIcon scene={scene} isNight={isNight} />
            </span>
            <span className={styles.weatherCopy}>
              <strong>
                {currentWeather
                  ? `${Math.round(currentWeather.temperature)}°C · ${conditionLabel}`
                  : locating
                    ? english
                      ? "Finding your location…"
                      : "Mencari lokasi Anda…"
                    : weatherError || data.stale
                      ? english
                        ? "Weather unavailable"
                        : "Cuaca belum tersedia"
                      : english
                        ? "Loading weather…"
                        : "Memuat cuaca…"}
              </strong>
              <small>
                {locating
                  ? english
                    ? "Waiting for location access"
                    : "Menunggu izin lokasi"
                  : locationName
                    ? location.source === "campus" ? `${locationName} · ITERA` : locationName
                    : resolvingPlace
                      ? english ? "Finding area name…" : "Mencari nama daerah…"
                      : english ? "Area name unavailable" : "Nama daerah belum tersedia"}
                {currentWeather &&
                  ` · ${english ? "Feels like" : "Terasa"} ${Math.round(currentWeather.feelsLike)}°C`}
              </small>
              <small className={styles.credit}>
                {english ? "Weather by " : "Cuaca oleh "}
                <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
                  Open-Meteo
                </a>
              </small>
            </span>
            <button
              type="button"
              className={styles.locateButton}
              onClick={locate}
              disabled={locating}
              title={english ? "Update my location" : "Perbarui lokasi saya"}
              aria-label={english ? "Update my location" : "Perbarui lokasi saya"}
            >
              <LocateFixed size={17} aria-hidden="true" />
            </button>
          </div>
          <div className={styles.factList}>
            {facts.slice(0, 3).map((fact) => (
              <div key={fact.label} className={styles.fact}>
                <strong>{fact.value}</strong>
                <span>{fact.label}</span>
              </div>
            ))}
          </div>
          <div className={styles.timeMode}>
            {isNight ? (
              <MoonStar size={17} aria-hidden="true" />
            ) : (
              <SunMedium size={17} aria-hidden="true" />
            )}
            <span>
              {isNight ? (english ? "Night" : "Mode malam") : english ? "Day" : "Mode siang"}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
