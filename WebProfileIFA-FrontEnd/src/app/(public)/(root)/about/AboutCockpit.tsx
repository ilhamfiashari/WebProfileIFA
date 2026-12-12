"use client";

import { Info, LocateFixed, MapPin, Minus, MoonStar, PanelsTopLeft, Pause, Play, Plus, Settings2, Sun, Volume2, VolumeX, X } from "lucide-react";
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from "react";
import { useLocalWeather } from "@/lib/use-local-weather";
import {
  weatherLabel,
  weatherSceneFor,
  type RainIntensity,
  type WeatherScene,
} from "@/lib/local-weather";
import { WeatherPrecipitation } from "@/components/weather/WeatherPrecipitation";
import { RENDER_QUALITIES, type AnimationQuality } from "../render-clock";
import { studioAudio } from "../studio-audio";
import { studioCopy } from "@/i18n/dictionary/studio";
import { aboutCopy } from "@/i18n/dictionary/about";
import { CanopyRain } from "./CanopyRain";
import { cockpitPhase, FLIGHT_CLOUDS, FLIGHT_LIMITS, MANEUVER_LABELS, type CockpitMode, type FlightManeuver, type LookDirection } from "./cockpit-flight";
import { usePilotFlight } from "./use-pilot-flight";
import { useFlightAtmosphere } from "./use-flight-atmosphere";
import { FlightHud, FlightValue } from "./FlightHud";
import styles from "./AboutCockpit.module.css";

const LOOK_DIRECTION_OPTIONS: { id: LookDirection; idLabel: string; enLabel: string; idHint: string; enHint: string }[] = [
  { id: "front", idLabel: "Depan", enLabel: "Front", idHint: "Pandangan ke depan (arah terbang)", enHint: "Forward view (flight direction)" },
  { id: "back", idLabel: "Belakang", enLabel: "Back", idHint: "Pandangan ke belakang (spion / arah mundur)", enHint: "Rear view (look behind)" },
  { id: "left", idLabel: "Kiri", enLabel: "Left", idHint: "Pandangan ke sisi kiri", enHint: "Look left" },
  { id: "right", idLabel: "Kanan", enLabel: "Right", idHint: "Pandangan ke sisi kanan", enHint: "Look right" },
];

const F35ChaseView = lazy(() => import("./F35ChaseView"));
const CyberpunkCity = lazy(() => import("./CyberpunkCity"));
const TropicalCoast = lazy(() => import("./TropicalCoast"));
// The coast opens at an altitude where shoreline, islands and the volcano are all in view.
const OCEAN_FLIGHT = { speed: 480, altitude: 10000 };
const CITY_FLIGHT = { speed: 400, altitude: 1500 };
const CITY_ALTITUDE_LIMITS = { min: FLIGHT_LIMITS.minAltitude, max: 3000 };
type Preview = "live" | "clear" | "overcast" | "drizzle" | "rain" | "storm" | "fog" | "snow";
const PREVIEWS = ["clear", "overcast", "drizzle", "rain", "storm", "fog", "snow"] as const;
const QUALITY_KEY = "ifa-flight-animation-quality";
const qualityListeners = new Set<() => void>();
let temporaryQuality: AnimationQuality = "auto";

function subscribeQuality(listener: () => void) {
  qualityListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    qualityListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readQuality(): AnimationQuality {
  try {
    const value = localStorage.getItem(QUALITY_KEY) as AnimationQuality | null;
    return value && RENDER_QUALITIES.includes(value) ? value : temporaryQuality;
  } catch {
    return temporaryQuality;
  }
}

function saveQuality(value: AnimationQuality) {
  temporaryQuality = value;
  try { localStorage.setItem(QUALITY_KEY, value); } catch { /* Use the in-memory choice. */ }
  for (const listener of qualityListeners) listener();
}

type View = "fps" | "tps";
/** Attribution links for the CC BY 4.0 chase-view model (public/models/f35). */
const F35_MODEL = {
  source: "https://sketchfab.com/3d-models/lockheed-martin-f35-lightning-ii-db911de503c74285a8d506951df786d6",
  author: "https://sketchfab.com/andertan",
  license: "https://creativecommons.org/licenses/by/4.0/",
};

/*
 * Static parts of the cockpit, memoised: a view switch (FPS/TPS) or any
 * control change re-renders the cockpit, but these only re-render when their
 * own props change. Their live values are written by the frame loop.
 */
const Precipitation = memo(WeatherPrecipitation);
const CockpitStars = memo(function CockpitStars() {
  return (
    <div className={styles.stars}>
      {Array.from({ length: 52 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37.17 + 7) % 98}%`,
            top: `${(i * 13.27 + 3) % 43}%`,
            animationDelay: `${-i * 0.37}s`,
            width: `${1 + (i % 4) * 0.35}px`,
            height: `${1 + (i % 4) * 0.35}px`,
          }}
        />
      ))}
    </div>
  );
});
const CockpitDeck = memo(function CockpitDeck({
  scene,
  leadVisible,
  sweepRef,
  contactRef,
  readoutRef,
}: {
  scene: WeatherScene;
  leadVisible: boolean;
  sweepRef: RefObject<HTMLElement | null>;
  contactRef: RefObject<HTMLElement | null>;
  readoutRef: RefObject<HTMLElement | null>;
}) {
  return (
    <div className={styles.deck} data-cockpit-frame="integrated">
      <div className={styles.canopy} aria-hidden="true" />
      <div className={styles.screens} data-ui aria-hidden="true">
        <div className={styles.radar}>
          <span>AIR / TRACK · SIM</span>
          <div className={styles.radarFace}>
            <i ref={sweepRef} className={styles.radarSweep} />
            <svg viewBox="0 0 100 100" fill="none">
              <circle cx="50" cy="50" r="45" />
              <circle cx="50" cy="50" r="30" />
              <circle cx="50" cy="50" r="15" />
              <path d="M50 4v92M4 50h92m39 0 7-4 7 4-7 4z" />
            </svg>
            {leadVisible && <b ref={contactRef} className={styles.radarContact} data-formation-contact="01">
              <i />
              <em>01</em>
            </b>}
          </div>
          {leadVisible && <small ref={readoutRef} className={styles.trackReadout}>
            01 · 2.4 KM
          </small>}
        </div>
        <div className={styles.navigation}>
          <span>NAV / F-35A</span>
          <div className={styles.movingMap} />
          <svg viewBox="0 0 240 140" fill="none">
            <path
              className={styles.terrain}
              d="M0 51q25-30 45-9t43-8 37 15 43-20 72-2M0 95q38-16 60-4t51-19 58 14 71-10M25 0v140M70 0v140M115 0v140M160 0v140M205 0v140M0 25h240M0 70h240M0 115h240"
            />
            <path className={styles.route} d="M122 145V-10" />
            {[18, 48, 105, 132].map((y) => (
              <circle cx="122" cy={y} r="2" key={y} />
            ))}
            <g className={styles.navAircraft}>
              <path d="m119 73 3-20 3 20 12 8v4l-13-4-1 11-1-2-1 2-1-11-13 4v-4z" />
            </g>
          </svg>
          <small>
            <FlightValue name="latitude" /> / <FlightValue name="longitude" />
          </small>
        </div>
        <div className={styles.systems}>
          <span>F-35 LIGHTNING II</span>
          <p>
            SPD <FlightValue name="speed" /> KTS
          </p>
          <p>
            ALT <FlightValue name="altitude" /> FT
          </p>
          <p>
            HDG <FlightValue name="heading" />°
          </p>
          <p>
            FUEL <FlightValue name="fuel" />%
          </p>
          <p>
            G <FlightValue name="g" /> · α <FlightValue name="aoa" />
          </p>
          <p>WX {scene.toUpperCase()}</p>
          <small>FLIGHT SIMULATION</small>
        </div>
      </div>
      <span className={styles.panelLed} aria-hidden="true" />
    </div>
  );
});

type Environment = "ocean" | "city";

export function AboutCockpit({ locale, environments = ["city", "ocean"], defaultEnvironment = "city" }: {
  locale: "id" | "en";
  /** Environments the admin left switched on; the select is hidden when only one remains. */
  environments?: Environment[];
  defaultEnvironment?: Environment;
}) {
  const c = aboutCopy[locale];
  const initialFlight = defaultEnvironment === "ocean" ? OCEAN_FLIGHT : CITY_FLIGHT;
  const local = useLocalWeather();
  const root = useRef<HTMLDivElement>(null);
  const displayTrigger = useRef<HTMLButtonElement>(null);
  const displayDialog = useRef<HTMLDialogElement>(null);
  const coastalStart = defaultEnvironment === "ocean";
  const [mode, setMode] = useState<CockpitMode>(coastalStart ? "morning" : "auto");
  const [environment, setEnvironment] = useState<Environment>(defaultEnvironment);
  const [view, setView] = useState<View>("tps");
  const [lookDir, setLookDir] = useState<LookDirection>("front");
  const [hudVisible, setHudVisible] = useState(false);
  const [leadVisible, setLeadVisible] = useState(false);
  const [labelsVisible, setLabelsVisible] = useState(false);
  const [preview, setPreview] = useState<Preview>(coastalStart ? "clear" : "live");
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const jetSound = useSyncExternalStore(studioAudio.subscribe, studioAudio.getJetEnabled, () => false);
  const weatherSound = useSyncExternalStore(studioAudio.subscribe, studioAudio.getWeatherEnabled, () => false);
  const [targetSpeed, setTargetSpeed] = useState<number>(initialFlight.speed);
  const [targetAltitude, setTargetAltitude] = useState<number>(initialFlight.altitude);
  const [holdAltitude, setHoldAltitude] = useState(false);
  const [cloudDensity, setCloudDensity] = useState<number>(FLIGHT_CLOUDS.density);
  const densityRef = useRef<number>(FLIGHT_CLOUDS.density / 100);
  const [worldReady, setWorldReady] = useState(false);
  const [worldProgress, setWorldProgress] = useState(6);
  const [jetReady, setJetReady] = useState(false);
  const [jetTimedOut, setJetTimedOut] = useState(false);
  const handleWorldProgress = useCallback((value: number) => {
    setWorldProgress((prev) => (value > prev ? value : prev));
  }, []);
  const handleWorldReady = useCallback(() => {
    setWorldProgress(100);
    setWorldReady(true);
  }, []);
  const handleJetReady = useCallback(() => {
    setJetReady(true);
  }, []);
  useEffect(() => {
    if (!worldReady || jetReady) return;
    const timer = window.setTimeout(() => setJetTimedOut(true), 1800);
    return () => window.clearTimeout(timer);
  }, [worldReady, jetReady]);
  const sceneReady = worldReady && (jetReady || jetTimedOut || view === "fps");
  const loadPercent = sceneReady
    ? 100
    : Math.min(99, Math.round(worldProgress * 0.86 + (jetReady ? 14 : 4)));
  const loadSubtitle = sceneReady
    ? c.sceneLoading.ready
    : worldProgress >= 84
      ? c.sceneLoading.shaders
      : environment === "ocean"
        ? c.sceneLoading.ocean
        : c.sceneLoading.city;
  const phase = cockpitPhase(
    mode,
    local.hour,
    local.now,
    local.weather?.sunrise,
    local.weather?.sunset,
  );
  const night = phase === "night";
  const rise = local.weather?.sunrise,
    set = local.weather?.sunset;
  const solarValid =
    local.now !== null &&
    typeof rise === "number" &&
    typeof set === "number" &&
    Number.isFinite(rise) &&
    Number.isFinite(set) &&
    set > rise &&
    local.now >= rise - 6 * 3600_000 &&
    local.now <= set + 6 * 3600_000;
  const sunProgress =
    mode === "auto" && solarValid
      ? Math.max(0, Math.min(1, (local.now! - rise!) / (set! - rise!)))
      : { dawn: 0, morning: 0.25, day: 0.5, afternoon: 0.75, dusk: 1, night: 0.5 }[phase];
  const sunUp =
    !night && (mode !== "auto" || !solarValid || (local.now! >= rise! && local.now! <= set!));
  const sunPosition = {
    "--solar-x": 56 + 22 * sunProgress,
    "--solar-y": 42 - 24 * Math.sin(Math.PI * sunProgress),
  } as CSSProperties;
  const localTime =
    local.now === null
      ? "—"
      : new Intl.DateTimeFormat(locale, {
          timeZone: local.timeZone,
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        }).format(local.now);
  const scene: WeatherScene = preview === "live" ? weatherSceneFor(local.weather, night) : preview;
  const intensity: RainIntensity =
    preview === "live"
      ? local.intensity
      : preview === "drizzle"
        ? "light"
        : preview === "rain" || preview === "storm"
          ? "heavy"
          : preview === "snow"
            ? "moderate"
            : "none";
  const quality = useSyncExternalStore(subscribeQuality, readQuality, () => "auto" as const);
  const running = visible && !paused && !reduced && quality !== "off";
  // Gusts from the weather reach the flight model one frame later (the
  // atmosphere advances after the pilot on the shared clock).
  const turbulenceRef = useRef(0);
  const {
    viewportRef,
    worldRef,
    overlayRef,
    celestialRef,
    leadRef,
    contactRef,
    sweepRef,
    readoutRef,
    ladderRef,
    bankRef,
    flightRef,
    cameraRef,
    clock,
    resetFlight,
    startManeuver,
    maneuver,
    onPointerMove,
    resetInput,
    onKeyDown,
  } = usePilotFlight(
    running,
    local.location.latitude,
    local.location.longitude,
    targetSpeed,
    holdAltitude ? targetAltitude : null,
    initialFlight,
    environment === "city" ? CITY_ALTITUDE_LIMITS : undefined,
    view,
    turbulenceRef,
    // Both environments are 3D worlds whose own camera banks and pitches.
    "city",
    lookDir,
  );
  useEffect(() => {
    if (quality !== "off") clock.setQuality(quality);
  }, [clock, quality]);
  useEffect(() => {
    densityRef.current = cloudDensity / 100;
    clock.invalidate();
  }, [cloudDensity, clock]);
  useEffect(() => { clock.invalidate(); }, [leadVisible, clock]);
  const hourFormat = useMemo(() => new Intl.DateTimeFormat("en-GB", {
    timeZone: local.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }), [local.timeZone]);
  const clockParts = local.now === null ? null : hourFormat.format(local.now).split(":");
  const atmosphere = useFlightAtmosphere(clock, {
    mode, phase, now: local.now,
    hour: clockParts ? Number(clockParts[0]) + Number(clockParts[1]) / 60 : local.hour,
    sunrise: local.weather?.sunrise, sunset: local.weather?.sunset,
    latitude: local.location.latitude, scene, intensity,
    // Observations only in live mode; previews never borrow live numbers.
    windSpeed: preview === "live" ? local.weather?.windSpeed ?? null : null,
    cloudCover: preview === "live" ? local.weather?.cloudCover ?? null : null,
  }, turbulenceRef);

  useEffect(() => {
    studioAudio.ensureGestureUnlock();
    return () => {
      studioAudio.silenceJet();
      studioAudio.silenceWeather();
    };
  }, []);
  useEffect(() => {
    studioAudio.setWeatherAmbience(running, scene, local.weather?.windSpeed ?? 16);
    return () => studioAudio.silenceWeather();
  }, [running, scene, local.weather?.windSpeed]);
  useEffect(() => {
    if (!running) {
      studioAudio.silenceJet();
      return;
    }
    const remove = clock.add(45, () => {
      const f = flightRef.current;
      const liveSpeed = f.speed || targetSpeed;
      const span = Math.max(1, FLIGHT_LIMITS.maxSpeed - FLIGHT_LIMITS.minSpeed);
      const speedNorm = Math.max(0, Math.min(1, (liveSpeed - FLIGHT_LIMITS.minSpeed) / span));
      const burner = Math.max(0, Math.min(1, (targetSpeed - 500) / Math.max(1, FLIGHT_LIMITS.maxSpeed - 500)));
      const pose = f.maneuverPose;
      studioAudio.updateJet({
        active: running,
        speedNorm,
        burner,
        view,
        maneuvering: maneuver !== null,
        bank: f.bank + (pose?.roll ?? 0) * 0.25,
        pitch: f.pitch + (pose?.pitch ?? 0) * 0.3,
        g: f.g + (pose ? Math.abs(pose.side) * 1.4 + Math.abs(pose.pitch) * 0.035 : 0),
        aoa: f.aoa + (pose ? Math.abs(pose.pitch) * 0.22 : 0),
        rollRate: f.bankRate + (pose ? pose.roll * 0.2 : 0),
        pitchRate: f.pitchRate,
      });
    });
    return () => {
      remove();
      studioAudio.silenceJet();
    };
  }, [clock, flightRef, running, targetSpeed, view, maneuver]);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!root.current) return;
    let inView = false;
    const update = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer.observe(root.current);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  const status =
    preview !== "live"
      ? weatherLabel(scene, locale, intensity)
      : local.weather
        ? `${Math.round(local.weather.temperature)}°C · ${weatherLabel(scene, locale, intensity)}`
        : local.loading
          ? c.loading
          : `${c.weatherUnavailable} · ${c.simulationMode}`;
  const solar =
    local.weather?.sunrise && local.weather?.sunset
      ? `${c.dawn} ${new Intl.DateTimeFormat(locale, { timeZone: local.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(local.weather.sunrise)} · ${c.dusk} ${new Intl.DateTimeFormat(locale, { timeZone: local.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(local.weather.sunset)}`
      : c.solarFallback;

  const nextEnvironment: Environment | null =
    environments.length > 1
      ? environments[(environments.indexOf(environment) + 1) % environments.length]
      : null;
  const switchEnvironment = (next: Environment) => {
    const profile = next === "city" ? CITY_FLIGHT : OCEAN_FLIGHT;
    setWorldReady(false);
    setWorldProgress(10);
    setEnvironment(next);
    setTargetSpeed(profile.speed);
    setTargetAltitude(profile.altitude);
    setHoldAltitude(false);
    resetFlight(profile);
  };
  const skySummary = `${c[phase]} · ${weatherLabel(scene, locale, intensity)}`;
  const footerLocation = local.weather
    ? `${local.locationName || c.unavailable} · ${Math.round(local.weather.temperature)}°C`
    : local.loading
      ? c.loading
      : `${local.locationName || c.unavailable} · ${c.simulationMode}`;

  return (
    <div className={styles.cockpitShell}>
    <div
      ref={root}
      className={styles.cockpit}
      data-view={view}
      data-look-dir={lookDir}
      data-environment={environment}
      data-world="3d"
      data-hud={hudVisible}
      data-lead={leadVisible}
      data-labels={labelsVisible}
      data-phase={phase}
      data-night={night}
      data-weather={scene}
      data-intensity={intensity}
      data-quality={quality}
      data-paused={!running}
      data-user-paused={paused}
      data-scene-ready={sceneReady}
      aria-label={c.flight}
    >
      <div
        ref={viewportRef}
        className={styles.viewport}
        tabIndex={0}
        aria-label={c.pilotControls}
        onPointerMove={onPointerMove}
        onPointerLeave={resetInput}
        onBlur={resetInput}
        onKeyDown={onKeyDown}
        onKeyUp={resetInput}
      >
        <div className={styles.stage}>
          <div ref={worldRef} className={styles.world} aria-hidden="true">
            {environment === "city" && (
              <Suspense fallback={<div className={styles.cityFallback} />}>
                <CyberpunkCity running={running} phase={phase} scene={scene}
                  camera={view} flightRef={flightRef} cameraRef={cameraRef} clock={clock} atmosphere={atmosphere}
                  onProgress={handleWorldProgress} onReady={handleWorldReady} />
              </Suspense>
            )}
            {environment === "ocean" && (
              <Suspense fallback={<div className={styles.cityFallback} />}>
                <TropicalCoast running={running} phase={phase} scene={scene} camera={view}
                  flightRef={flightRef} cameraRef={cameraRef} clock={clock} atmosphere={atmosphere}
                  densityRef={densityRef} densityValue={cloudDensity}
                  onProgress={handleWorldProgress} onReady={handleWorldReady} />
              </Suspense>
            )}
            <div ref={overlayRef} className={styles.worldOverlay}>
              <div ref={celestialRef} className={styles.celestial}>
                <CockpitStars />
                <span className={styles.sun} data-sun-up={sunUp} style={sunPosition} />
                <span className={styles.moon} />
              </div>
            {leadVisible && <div ref={leadRef} className={styles.leadAircraft} data-formation-aircraft="01">
              <div className={styles.airframe}>
                <div className={styles.fighterImage} />
                <div className={styles.jetExhaust} data-lead-exhaust>
                  <span className={styles.engineHeat} />
                  <span className={styles.jetPlume} />
                  <span className={styles.jetCore} />
                </div>
                <i className={styles.portLight} />
                <i className={styles.starboardLight} />
                <i className={styles.beaconLight} />
                <span className={styles.wingVapor} />
                <span className={styles.wingVaporRight} />
              </div>
            </div>}
            </div>
            <div className={styles.fog} />
            {scene === "storm" && (
              <div className={styles.lightning}>
                <svg viewBox="0 0 100 100">
                  <path d="m72 8-13 17 6 2-17 18 9-3-13 23M59 25l-12-2-9 10" />
                </svg>
              </div>
            )}
          </div>
          {/* Stays mounted in both views: the camera flies between cockpit and
              chase position instead of the jet popping in and out. */}
          <Suspense
            fallback={
              <div className={styles.chaseAircraft}>
                <div className={styles.chaseFallback} />
              </div>
            }
          >
            <F35ChaseView phase={phase} scene={scene} throttle={targetSpeed}
              flightRef={flightRef} cameraRef={cameraRef} clock={clock} atmosphere={atmosphere}
              onReady={handleJetReady} />
          </Suspense>
          <div
            className={styles.sceneLoader}
            data-ready={sceneReady}
            role="status"
            aria-live="polite"
            aria-hidden={sceneReady}
          >
            <div className={styles.sceneLoaderGrid} aria-hidden="true" />
            <div className={styles.sceneLoaderCard}>
              <div className={styles.sceneLoaderRadar} aria-hidden="true">
                <svg className={styles.sceneLoaderRing} viewBox="0 0 80 80" fill="none">
                  <circle cx="40" cy="40" r="34" className={styles.sceneLoaderTrack} />
                  <circle cx="40" cy="40" r="24" className={styles.sceneLoaderInnerTrack} />
                  <circle cx="40" cy="40" r="34" className={styles.sceneLoaderArc} />
                </svg>
                <span className={styles.sceneLoaderSweep} />
                <svg className={styles.sceneLoaderJet} viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2.5 14.3 10l6.2 4.2v2L14.3 14l-.7 5.2 2.2 1.5V22L12 20.8 8.2 22v-1.3l2.2-1.5L9.7 14l-6.2 2.2v-2L9.7 10 12 2.5Z" />
                </svg>
              </div>
              <div className={styles.sceneLoaderMeta}>
                <span className={styles.sceneLoaderTitle}>{c.sceneLoading.title}</span>
                <span className={styles.sceneLoaderSub}>{loadSubtitle}</span>
                <div className={styles.sceneLoaderBar} aria-hidden="true">
                  <span
                    className={styles.sceneLoaderBarFill}
                    style={{ transform: `scaleX(${loadPercent / 100})` }}
                  />
                </div>
              </div>
              <span className={styles.sceneLoaderPct}>{loadPercent}%</span>
            </div>
          </div>
          <div className={styles.rainGlass}>
            <Precipitation
              scene={scene}
              intensity={intensity}
              windSpeed={local.weather?.windSpeed}
            />
          </div>
          {/* Beads and runners on the canopy itself, only from the cockpit and only in rain. */}
          {view === "fps" && (scene === "drizzle" || scene === "rain" || scene === "storm") &&
            <CanopyRain scene={scene} intensity={intensity} flightRef={flightRef} clock={clock} atmosphere={atmosphere} />}
          <div className={styles.readingScrim} aria-hidden="true" />
          <svg className={styles.dither} aria-hidden="true">
            <filter id="ifa-scene-grain">
              <feTurbulence
                type="fractalNoise"
                baseFrequency=".85"
                numOctaves="3"
                stitchTiles="stitch"
                seed="8"
              />
            </filter>
            <rect width="100%" height="100%" filter="url(#ifa-scene-grain)" />
          </svg>
          <FlightHud ladderRef={ladderRef} bankRef={bankRef} visible={hudVisible} />
          <CockpitDeck scene={scene} leadVisible={leadVisible} sweepRef={sweepRef} contactRef={contactRef} readoutRef={readoutRef} />
        </div>
      </div>
      {labelsVisible && (
        <div className={styles.sceneLabels} data-flight-labels>
          <div className={styles.location}>
            <span className={styles.liveDot} aria-hidden="true" />
            <div>
              <strong>{local.locationName || c.unavailable}</strong>
              <small>
                {preview === "live" ? c.actual : c.preview} · {status}
              </small>
            </div>
            <button
              type="button"
              onClick={local.locate}
              disabled={local.locating}
              title={c.location}
              aria-label={c.location}
            >
              <LocateFixed size={15} />
            </button>
          </div>
          <p className={styles.caption}>
            {localTime} · {c[phase]} · {solar}
          </p>
        </div>
      )}
    </div>
    <div className={styles.footer} data-ui>
      <div className={styles.sceneTools}>
        <p className={styles.footerLocation} title={solar}>
          <MapPin size={16} aria-hidden="true" />
          <span>{footerLocation}</span>
        </p>
        <span className={styles.skyStatus} title={solar}>
          {night ? <MoonStar size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
          <span>
            {preview !== "live" && <small>{c.preview}: </small>}
            {skySummary}
          </span>
        </span>
        <div className={styles.toolActions}>
          {nextEnvironment && (
            <button
              type="button"
              onClick={() => switchEnvironment(nextEnvironment)}
              title={nextEnvironment === "ocean" ? (locale === "id" ? "Pesisir tropis" : "Tropical coast") : (locale === "id" ? "Kota cyberpunk" : "Cyberpunk city")}
            >
              <PanelsTopLeft size={16} aria-hidden="true" />
              <span>{c.switchTheme}</span>
            </button>
          )}
          <select
            aria-label={locale === "id" ? "Manuver pesawat" : "Aircraft maneuver"}
            value={maneuver ?? ""}
            disabled={!running || maneuver !== null}
            onChange={(event) => {
              if (!event.target.value) return;
              const nextManeuver = event.target.value as FlightManeuver;
              startManeuver(nextManeuver);
              studioAudio.playJetManeuver(nextManeuver, view);
            }}
          >
            <option value="">{locale === "id" ? "Pilih manuver" : "Choose maneuver"}</option>
            {Object.entries(MANEUVER_LABELS).map(([key, names]) => (
              <option key={key} value={key}>
                {names[locale === "id" ? 0 : 1]}
              </option>
            ))}
          </select>
          <div className={styles.viewSwitchGroup} role="group" aria-label={c.cameraView}>
            {(["fps", "tps"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                title={value === "fps" ? c.firstPerson : c.thirdPerson}
                aria-label={value === "fps" ? c.firstPerson : c.thirdPerson}
                onClick={() => {
                  setView(value);
                  resetInput();
                }}
              >
                {value.toUpperCase()}
              </button>
            ))}
          </div>
          <div
            className={styles.viewSwitchGroup}
            role="group"
            aria-label={locale === "id" ? "Arah pandangan kamera" : "Camera look direction"}
          >
            {LOOK_DIRECTION_OPTIONS.map((opt) => {
              const label = locale === "id" ? opt.idLabel : opt.enLabel;
              const hint = locale === "id" ? opt.idHint : opt.enHint;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={lookDir === opt.id}
                  title={hint}
                  onClick={() => {
                    setLookDir(opt.id);
                    resetInput();
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className={styles.pauseBtn}
            aria-pressed={jetSound}
            title={
              jetSound
                ? locale === "id" ? "Suara pesawat F-35 aktif (klik untuk matikan)" : "F-35 flight sound on (click to mute)"
                : locale === "id" ? "Suara pesawat F-35 mati (klik untuk nyalakan)" : "F-35 flight sound muted (click to enable)"
            }
            aria-label={
              jetSound
                ? locale === "id" ? "Matikan suara pesawat" : "Mute flight sound"
                : locale === "id" ? "Nyalakan suara pesawat" : "Enable flight sound"
            }
            onClick={() => studioAudio.toggleJet()}
          >
            {jetSound ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className={styles.pauseBtn}
            aria-pressed={paused}
            title={paused ? c.play : c.pause}
            aria-label={paused ? c.play : c.pause}
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          </button>
          <button
            ref={displayTrigger}
            type="button"
            aria-haspopup="dialog"
            aria-label={c.controlsButton}
            onClick={() => displayDialog.current?.showModal()}
          >
            <Settings2 size={16} aria-hidden="true" />
            <span>{c.controlsButton}</span>
          </button>
        </div>
      </div>
      <p className={styles.footerHint}>
        <Info size={15} aria-hidden="true" />
        <span>{c.pilotFooterHint}</span>
      </p>
    </div>
    <dialog
      ref={displayDialog}
      className={styles.settingsModal}
      data-ui
      aria-labelledby="about-flight-display-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) displayDialog.current?.close();
      }}
      onClose={() => displayTrigger.current?.focus({ preventScroll: true })}
    >
      <div className={styles.settingsHeader}>
        <div>
          <h2 id="about-flight-display-title">{c.controlsButton}</h2>
          <p>{c.flight} · {localTime} · {c[phase]}</p>
        </div>
        <button
          type="button"
          aria-label={c.flightDisplay.close}
          onClick={() => displayDialog.current?.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.settingsFields}>
        <label className={styles.settingsField}>
          <span>{studioCopy[locale].panel.quality}</span>
          <select value={quality} onChange={(event) => saveQuality(event.target.value as AnimationQuality)}>
            {RENDER_QUALITIES.map(option => (
              <option key={option} value={option}>{studioCopy[locale].panel.qualities[option]}</option>
            ))}
          </select>
        </label>
        {environments.length > 1 && (
          <label className={styles.settingsField}>
            <span>{locale === "id" ? "Lingkungan penerbangan" : "Flight environment"}</span>
            <select
              value={environment}
              onChange={(event) => switchEnvironment(event.target.value as Environment)}
            >
              {environments.includes("ocean") && (
                <option value="ocean">{locale === "id" ? "Pesisir tropis" : "Tropical coast"}</option>
              )}
              {environments.includes("city") && (
                <option value="city">{locale === "id" ? "Kota cyberpunk" : "Cyberpunk city"}</option>
              )}
            </select>
          </label>
        )}
        <label className={styles.settingsField}>
          <span>{locale === "id" ? "Arah pandangan kamera" : "Camera look direction"}</span>
          <select
            value={lookDir}
            onChange={(event) => {
              setLookDir(event.target.value as LookDirection);
              resetInput();
            }}
          >
            {LOOK_DIRECTION_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {locale === "id" ? opt.idHint : opt.enHint}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.settingsField}>
          <span>{c.timeMode}</span>
          <select
            title={solar}
            value={mode}
            onChange={(event) => setMode(event.target.value as CockpitMode)}
          >
            {(["auto", "dawn", "morning", "day", "afternoon", "dusk", "night"] as const).map(
              (value) => (
                <option key={value} value={value}>
                  {c[value]}
                </option>
              ),
            )}
          </select>
        </label>
        <label className={styles.settingsField}>
          <span>{c.preview}</span>
          <select
            value={preview}
            onChange={(event) => setPreview(event.target.value as Preview)}
          >
            <option value="live">{c.actual}</option>
            {PREVIEWS.map((value) => (
              <option key={value} value={value}>
                {value === "clear" ? c.sunny : c[value]}
              </option>
            ))}
          </select>
        </label>
        {environment === "ocean" && (
          <div className={styles.settingsField}>
            <div className={styles.settingsFieldHead}>
              <label htmlFor="about-cloud-density">{c.cloudDensity}</label>
              <output htmlFor="about-cloud-density">{cloudDensity}%</output>
            </div>
            <div className={styles.settingsRangeRow}>
              <input
                id="about-cloud-density"
                type="range"
                min={FLIGHT_CLOUDS.minDensity}
                max={FLIGHT_CLOUDS.maxDensity}
                step="1"
                value={cloudDensity}
                aria-label={c.cloudDensity}
                aria-valuetext={`${cloudDensity}%`}
                onChange={(event) => setCloudDensity(Number(event.target.value))}
              />
            </div>
          </div>
        )}
        <div className={styles.settingsField}>
          <div className={styles.settingsFieldHead}>
            <span>{c.throttle}</span>
            <output>{targetSpeed} KTS</output>
          </div>
          <div className={styles.settingsRangeRow}>
            <button
              type="button"
              className={styles.settingsStepBtn}
              aria-label={c.decreaseSpeed}
              onClick={() => setTargetSpeed((value) => Math.max(FLIGHT_LIMITS.minSpeed, value - 30))}
            >
              <Minus size={14} />
            </button>
            <input
              type="range"
              min={FLIGHT_LIMITS.minSpeed}
              max={FLIGHT_LIMITS.maxSpeed}
              step="1"
              value={targetSpeed}
              aria-label={c.throttle}
              aria-valuetext={`${targetSpeed} knots`}
              onChange={(event) => setTargetSpeed(Number(event.target.value))}
            />
            <button
              type="button"
              className={styles.settingsStepBtn}
              aria-label={c.increaseSpeed}
              onClick={() => setTargetSpeed((value) => Math.min(FLIGHT_LIMITS.maxSpeed, value + 30))}
            >
              <Plus size={14} />
            </button>
          </div>
          <div className={styles.settingsSubMeta}>
            <span>
              {c.actualSpeed}: <FlightValue name="speed" /> KTS
            </span>
          </div>
        </div>
        <div className={styles.settingsField}>
          <div className={styles.settingsFieldHead}>
            <span>
              {c.selectedAltitude}
              {environment === "ocean" && " (AGL)"}
            </span>
            <output>{targetAltitude.toLocaleString("en-US")} FT</output>
          </div>
          <div className={styles.settingsRangeRow}>
            <button
              type="button"
              className={styles.settingsStepBtn}
              aria-label={c.decreaseAltitude}
              onClick={() => {
                setTargetAltitude((value) =>
                  Math.max(FLIGHT_LIMITS.minAltitude, value - (environment === "city" ? 500 : 2000)),
                );
                setHoldAltitude(true);
              }}
            >
              <Minus size={14} />
            </button>
            <input
              type="range"
              min={FLIGHT_LIMITS.minAltitude}
              max={environment === "city" ? CITY_ALTITUDE_LIMITS.max : FLIGHT_LIMITS.maxAltitude}
              step="500"
              value={targetAltitude}
              aria-label={c.selectedAltitude}
              aria-valuetext={`${targetAltitude} feet`}
              onChange={(event) => {
                setTargetAltitude(Number(event.target.value));
                setHoldAltitude(true);
              }}
            />
            <button
              type="button"
              className={styles.settingsStepBtn}
              aria-label={c.increaseAltitude}
              onClick={() => {
                setTargetAltitude((value) =>
                  Math.min(
                    environment === "city" ? CITY_ALTITUDE_LIMITS.max : FLIGHT_LIMITS.maxAltitude,
                    value + (environment === "city" ? 500 : 2000),
                  ),
                );
                setHoldAltitude(true);
              }}
            >
              <Plus size={14} />
            </button>
          </div>
          <div className={styles.settingsSubMeta}>
            <span>
              {c.actualAltitude}: <FlightValue name="altitude" /> FT
            </span>
            <button
              type="button"
              className={styles.altHoldBtn}
              aria-pressed={holdAltitude}
              aria-label={c.altitudeHold}
              title={holdAltitude ? c.altitudeManual : c.altitudeHold}
              onClick={() => setHoldAltitude((value) => !value)}
            >
              ALT HOLD
            </button>
          </div>
        </div>
        <div className={styles.settingsToggles}>
          <label className={styles.settingsCheck}>
            <input
              type="checkbox"
              checked={hudVisible}
              onChange={(event) => setHudVisible(event.target.checked)}
            />
            <span>HUD</span>
          </label>
          <label className={styles.settingsCheck}>
            <input
              type="checkbox"
              checked={leadVisible}
              onChange={(event) => setLeadVisible(event.target.checked)}
            />
            <span>{c.flightDisplay.lead}</span>
          </label>
          <label className={styles.settingsCheck}>
            <input
              type="checkbox"
              checked={labelsVisible}
              onChange={(event) => setLabelsVisible(event.target.checked)}
            />
            <span>{c.flightDisplay.labels}</span>
          </label>
          <label className={styles.settingsCheck}>
            <input
              type="checkbox"
              checked={jetSound}
              onChange={(event) => studioAudio.setJetEnabled(event.target.checked)}
            />
            <span>{locale === "id" ? "Suara pesawat F-35" : "F-35 flight sound"}</span>
          </label>
          <label className={styles.settingsCheck}>
            <input
              type="checkbox"
              checked={weatherSound}
              onChange={(event) => studioAudio.setWeatherEnabled(event.target.checked)}
            />
            <span>{locale === "id" ? "Suara cuaca & badai" : "Weather & storm sound"}</span>
          </label>
        </div>
      </div>
      <div className={styles.settingsCredits}>
        <strong>{c.flightDisplay.credits}</strong>
        <p data-model-credit>
          {c.modelCredit.lead}{" "}
          <a href={F35_MODEL.source} target="_blank" rel="noopener noreferrer">
            &ldquo;F-35 Lightning II&rdquo;
          </a>{" "}
          {c.modelCredit.by}{" "}
          <a href={F35_MODEL.author} target="_blank" rel="noopener noreferrer">
            andertan
          </a>
          {" · "}
          <a href={F35_MODEL.license} target="_blank" rel="noopener noreferrer">
            CC BY 4.0
          </a>
          {" · "}
          {c.modelCredit.modified}
        </p>
        <p>
          {c.simulatorNote}{" "}
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
            Open-Meteo
          </a>
        </p>
      </div>
      <button
        type="button"
        className={styles.settingsDone}
        onClick={() => displayDialog.current?.close()}
      >
        {locale === "id" ? "Nikmati penerbangan" : "Enjoy the flight"}
      </button>
    </dialog>
    </div>
  );
}
