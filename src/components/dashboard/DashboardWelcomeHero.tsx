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
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import styles from "./DashboardWelcomeHero.module.css";

type HeroFact = { label: string; value: string };
type Location = { latitude: number; longitude: number; source: "device" | "campus" };
type Weather = {
  temperature: number;
  feelsLike: number;
  code: number;
  isDay: boolean;
  timezone: string;
  locationKey: string;
};
type WeatherScene =
  | "none"
  | "clear"
  | "hot"
  | "partlyCloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "storm"
  | "snow";
type Props = {
  name: string;
  eyebrow: string;
  description: string;
  facts: HeroFact[];
  locale?: string;
  className?: string;
  animatedSky?: boolean;
};

// Coordinates from the Indonesian government education registry for ITERA.
const CAMPUS: Location = { latitude: -5.3582642, longitude: 105.3148127, source: "campus" };
const WEATHER_REFRESH_MS = 10 * 60 * 1000;
const WEATHER_LABELS: Record<number, [string, string]> = {
  0: ["Cerah", "Clear"],
  1: ["Sebagian besar cerah", "Mostly clear"],
  2: ["Cerah berawan", "Partly cloudy"],
  3: ["Berawan", "Overcast"],
  45: ["Berkabut", "Foggy"],
  48: ["Kabut tebal", "Dense fog"],
  51: ["Gerimis ringan", "Light drizzle"],
  53: ["Gerimis", "Drizzle"],
  55: ["Gerimis lebat", "Heavy drizzle"],
  56: ["Gerimis beku", "Freezing drizzle"],
  57: ["Gerimis beku lebat", "Heavy freezing drizzle"],
  61: ["Hujan ringan", "Light rain"],
  63: ["Hujan", "Rain"],
  65: ["Hujan lebat", "Heavy rain"],
  66: ["Hujan beku", "Freezing rain"],
  67: ["Hujan beku lebat", "Heavy freezing rain"],
  71: ["Salju ringan", "Light snow"],
  73: ["Bersalju", "Snow"],
  75: ["Salju lebat", "Heavy snow"],
  77: ["Butiran salju", "Snow grains"],
  80: ["Hujan sesaat ringan", "Light showers"],
  81: ["Hujan sesaat", "Showers"],
  82: ["Hujan sesaat lebat", "Heavy showers"],
  85: ["Hujan salju ringan", "Light snow showers"],
  86: ["Hujan salju lebat", "Heavy snow showers"],
  95: ["Badai petir", "Thunderstorm"],
  96: ["Badai petir dan es", "Thunderstorm with hail"],
  97: ["Badai petir lebat", "Heavy thunderstorm"],
  99: ["Badai petir dan es lebat", "Heavy thunderstorm with hail"],
};

const PARTICLES = Array.from({ length: 62 }, (_, index) => ({
  left: `${(index * 73.7 + 11) % 100}%`,
  rainDuration: `${0.72 + ((index * 17) % 13) / 18}s`,
  snowDuration: `${5.5 + ((index * 19) % 33) / 5}s`,
  delay: `-${((index * 31) % 91) / 10}s`,
  height: `${13 + ((index * 11) % 24)}px`,
  opacity: 0.18 + ((index * 7) % 11) / 35,
}));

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

function locationKey(location: Location) {
  return `${location.latitude.toFixed(2)},${location.longitude.toFixed(2)},${location.source}`;
}

function weatherScene(weather: Weather | null): WeatherScene {
  if (!weather) return "none";
  const code = weather.code;
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if ([95, 96, 97, 99].includes(code)) return "storm";
  if ([51, 53, 55, 56, 57].includes(code)) return "drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rain";
  if (code === 45 || code === 48) return "fog";
  if (code === 3) return "cloudy";
  if (weather.isDay && weather.feelsLike >= 33 && [0, 1, 2].includes(code)) return "hot";
  if (code === 2) return "partlyCloudy";
  return code === 0 || code === 1 ? "clear" : "none";
}

function getMoment(locale: string, timezone: string) {
  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .find((part) => part.type === "hour")?.value ?? 12,
  );
  const greeting =
    locale === "en"
      ? hour < 11
        ? "Good morning"
        : hour < 15
          ? "Good afternoon"
          : hour < 18
            ? "Good evening"
            : "Good night"
      : hour < 11
        ? "Selamat pagi"
        : hour < 15
          ? "Selamat siang"
          : hour < 18
            ? "Selamat sore"
            : "Selamat malam";
  return {
    date: new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: timezone,
    }).format(now),
    greeting,
    isNight: hour < 6 || hour >= 18,
  };
}

function WeatherIcon({ scene, isNight }: { scene: WeatherScene; isNight: boolean }) {
  if (scene === "storm") return <CloudLightning size={22} aria-hidden="true" />;
  if (scene === "snow") return <CloudSnow size={22} aria-hidden="true" />;
  if (scene === "rain") return <CloudRain size={22} aria-hidden="true" />;
  if (scene === "drizzle") return <CloudDrizzle size={22} aria-hidden="true" />;
  if (scene === "fog") return <CloudFog size={22} aria-hidden="true" />;
  if (scene === "cloudy") return <Cloud size={22} aria-hidden="true" />;
  if (scene === "partlyCloudy") return isNight ? <CloudMoon size={22} aria-hidden="true" /> : <CloudSun size={22} aria-hidden="true" />;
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
}: Props) {
  const [location, setLocation] = useState<Location | null>(null);
  const [locating, setLocating] = useState(true);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherError, setWeatherError] = useState(false);
  const [moment, setMoment] = useState<ReturnType<typeof getMoment> | null>(null);

  const locate = useCallback(() => {
    setLocating(true);
    if (!navigator.geolocation) {
      setLocation({ ...CAMPUS });
      setLocating(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation({ latitude: coords.latitude, longitude: coords.longitude, source: "device" });
        setLocating(false);
      },
      () => {
        setLocation({ ...CAMPUS });
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 30 * 60 * 1000 },
    );
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  useEffect(() => {
    if (!location) return;
    const controller = new AbortController();
    const key = locationKey(location);
    const refresh = async () => {
      try {
        const response = await fetch("/api/dashboard/weather", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: location.latitude, longitude: location.longitude }),
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Weather HTTP ${response.status}`);
        const data = await response.json();
        if (
          typeof data.temperature !== "number" ||
          typeof data.feelsLike !== "number" ||
          typeof data.code !== "number" ||
          typeof data.isDay !== "boolean" ||
          typeof data.timezone !== "string"
        )
          throw new Error("Invalid weather data");
        if (!controller.signal.aborted) {
          setWeather({ ...data, locationKey: key });
          setWeatherError(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setWeather(null);
          setWeatherError(true);
        }
      }
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), WEATHER_REFRESH_MS);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [location]);

  const currentWeather =
    location && weather?.locationKey === locationKey(location) ? weather : null;
  const timezone = currentWeather?.timezone ?? "Asia/Jakarta";
  useEffect(() => {
    const refresh = () => {
      try {
        setMoment(getMoment(locale, timezone));
      } catch {
        setMoment(getMoment(locale, "Asia/Jakarta"));
      }
    };
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(interval);
  }, [locale, timezone]);

  const isNight = currentWeather ? !currentWeather.isDay : (moment?.isNight ?? false);
  const scene = weatherScene(currentWeather);
  const english = locale === "en";
  const conditionLabel =
    scene === "hot"
      ? english
        ? "Hot"
        : "Panas"
      : currentWeather
        ? (WEATHER_LABELS[currentWeather.code]?.[english ? 1 : 0] ??
          (english ? "Current weather" : "Cuaca saat ini"))
        : "";
  const greeting = moment?.greeting ?? (english ? "Welcome" : "Selamat datang");
  const hasPrecipitation = ["drizzle", "rain", "storm", "snow"].includes(scene);

  return (
    <section
      aria-label={`${eyebrow} — ${greeting}, ${name}`}
      data-weather={scene}
      className={`${styles.hero} ${isNight ? styles.night : styles.day} ${animatedSky ? styles.animated : ""} ${className}`}
    >
      <div className={styles.backdrop} aria-hidden="true" />
      {animatedSky && (
        <div className={styles.sky} aria-hidden="true">
          <div className={styles.moon}>
            <span />
          </div>
          <div className={styles.sun}>
            <span />
          </div>
          <div className={styles.stars}>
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
          </div>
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
      {hasPrecipitation && (
        <div className={styles.precipitation} aria-hidden="true">
          {PARTICLES.map((particle, index) => (
            <span
              key={index}
              className={styles.particle}
              style={{
                left: particle.left,
                height: particle.height,
                opacity: particle.opacity,
                animationDuration: scene === "snow" ? particle.snowDuration : particle.rainDuration,
                animationDelay: particle.delay,
              }}
            />
          ))}
        </div>
      )}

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
                    : weatherError
                      ? english
                        ? "Weather unavailable"
                        : "Cuaca belum tersedia"
                      : english
                        ? "Loading weather…"
                        : "Memuat cuaca…"}
              </strong>
              <small>
                {locating && !location
                  ? english
                    ? "Waiting for location access"
                    : "Menunggu izin lokasi"
                  : location?.source === "device"
                    ? `${english ? "Your location" : "Lokasi Anda"} (${location.latitude.toFixed(2)}°, ${location.longitude.toFixed(2)}°)`
                    : english
                    ? "Fallback: ITERA Campus"
                    : "Cadangan: Kampus ITERA"}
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
