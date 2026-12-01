"use client";

import { LocateFixed, Moon, Pause, Play, Sun, Sunrise, Sunset, Minus, Plus, Eye, EyeOff, PanelBottom, SlidersHorizontal, X } from "lucide-react";
import { lazy, memo, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { useLocalWeather } from "@/lib/use-local-weather";
import {
  weatherLabel,
  weatherSceneFor,
  type RainIntensity,
  type WeatherScene,
} from "@/lib/local-weather";
import { WeatherPrecipitation } from "@/components/weather/WeatherPrecipitation";
import { aboutCopy } from "@/i18n/dictionary/about";
import { CanopyRain } from "./CanopyRain";
import { cockpitPhase, FLIGHT_CLOUDS, FLIGHT_LIMITS, type CockpitMode, type FlightManeuver } from "./cockpit-flight";
import { usePilotFlight } from "./use-pilot-flight";
import { useFlightAtmosphere } from "./use-flight-atmosphere";
import { FlightHud, FlightValue } from "./FlightHud";
import styles from "./AboutCockpit.module.css";

const F35ChaseView = lazy(() => import("./F35ChaseView"));
const CyberpunkCity = lazy(() => import("./CyberpunkCity"));
const TropicalCoast = lazy(() => import("./TropicalCoast"));
// The coast opens at an altitude where shoreline, islands and the volcano are all in view.
const OCEAN_FLIGHT = { speed: 480, altitude: 10000 };
const CITY_FLIGHT = { speed: 400, altitude: 1500 };
const CITY_ALTITUDE_LIMITS = { min: FLIGHT_LIMITS.minAltitude, max: 3000 };
type Preview = "live" | "clear" | "overcast" | "drizzle" | "rain" | "storm" | "fog" | "snow";
const PREVIEWS = ["clear", "overcast", "drizzle", "rain", "storm", "fog", "snow"] as const;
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

export function AboutCockpit({ locale, environments = ["city", "ocean"], defaultEnvironment = "ocean" }: {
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
  const [hudVisible, setHudVisible] = useState(!coastalStart);
  const [navigationVisible, setNavigationVisible] = useState(!coastalStart);
  const [leadVisible, setLeadVisible] = useState(!coastalStart);
  const [labelsVisible, setLabelsVisible] = useState(false);
  const [preview, setPreview] = useState<Preview>(coastalStart ? "clear" : "live");
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [targetSpeed, setTargetSpeed] = useState<number>(initialFlight.speed);
  const [targetAltitude, setTargetAltitude] = useState<number>(initialFlight.altitude);
  const [holdAltitude, setHoldAltitude] = useState(false);
  const [cloudDensity, setCloudDensity] = useState<number>(FLIGHT_CLOUDS.density);
  const densityRef = useRef<number>(FLIGHT_CLOUDS.density / 100);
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
  const running = visible && !paused && !reduced;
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
  );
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

  return (
    <div
      ref={root}
      className={styles.cockpit}
      data-view={view}
      data-environment={environment}
      data-world="3d"
      data-hud={hudVisible}
      data-navigation={navigationVisible}
      data-lead={leadVisible}
      data-labels={labelsVisible}
      data-phase={phase}
      data-night={night}
      data-weather={scene}
      data-intensity={intensity}
      data-paused={!running}
      data-user-paused={paused}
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
                  camera={view} flightRef={flightRef} cameraRef={cameraRef} clock={clock} atmosphere={atmosphere} />
              </Suspense>
            )}
            {environment === "ocean" && (
              <Suspense fallback={<div className={styles.cityFallback} />}>
                <TropicalCoast running={running} phase={phase} scene={scene} camera={view}
                  flightRef={flightRef} cameraRef={cameraRef} clock={clock} atmosphere={atmosphere} densityRef={densityRef} densityValue={cloudDensity} />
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
              flightRef={flightRef} cameraRef={cameraRef} clock={clock} atmosphere={atmosphere} />
          </Suspense>
          <div key={environment} className={styles.cloudPassage} data-cloud-passage aria-hidden="true" />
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
      <div className={styles.viewActions} data-ui>
        <button type="button" className={styles.hudToggle} aria-pressed={hudVisible}
          aria-controls="about-flight-hud" aria-label={hudVisible ? c.hideHud : c.showHud}
          title={hudVisible ? c.hideHud : c.showHud} onClick={() => setHudVisible(value => !value)}>
          {hudVisible ? <Eye size={14} /> : <EyeOff size={14} />}<span>HUD</span>
        </button>
        <button type="button" className={styles.hudToggle}
          aria-expanded={navigationVisible} aria-controls="about-flight-navigation"
          aria-label={navigationVisible ? c.hideNavigation : c.showNavigation}
          title={navigationVisible ? c.hideNavigation : c.showNavigation}
          onClick={() => setNavigationVisible(value => !value)}>
          <PanelBottom size={14} /><span>NAV</span>
        </button>
        <button ref={displayTrigger} type="button" className={styles.hudToggle} aria-haspopup="dialog"
          aria-label={c.flightDisplay.title} onClick={() => displayDialog.current?.showModal()}>
          <SlidersHorizontal size={14} aria-hidden="true" />{c.flightDisplay.button}
        </button>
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
      <div id="about-flight-navigation" className={styles.bottomNavigation} hidden={!navigationVisible}>
      <div className={styles.flightControls} data-ui aria-label={c.pilotControls}>
        <select className={styles.maneuver} aria-label={locale === "id" ? "Manuver pesawat" : "Aircraft maneuver"}
          value={maneuver ?? ""} disabled={!running || maneuver !== null}
          onChange={event => {
            if (!event.target.value) return;
            setView("tps");
            startManeuver(event.target.value as FlightManeuver);
          }}>
          <option value="">{locale === "id" ? "Pilih manuver" : "Choose maneuver"}</option>
          <option value="roll-left">{locale === "id" ? "Guling kiri" : "Left roll"}</option>
          <option value="roll-right">{locale === "id" ? "Guling kanan" : "Right roll"}</option>
          <option value="climb">{locale === "id" ? "Menanjak" : "Climb"}</option>
          <option value="dive">{locale === "id" ? "Menukik" : "Dive"}</option>
        </select>
        {environment === "ocean" && <div className={styles.cloudControl}>
          <label htmlFor="about-cloud-density">{c.cloudDensity}</label>
          <input id="about-cloud-density" type="range" min={FLIGHT_CLOUDS.minDensity}
            max={FLIGHT_CLOUDS.maxDensity} step="1" value={cloudDensity}
            aria-label={c.cloudDensity} aria-valuetext={`${cloudDensity}%`}
            onChange={event => setCloudDensity(Number(event.target.value))} />
          <output htmlFor="about-cloud-density">{cloudDensity}%</output>
        </div>}
        <fieldset className={styles.flightControl}>
          <legend>{c.throttle}</legend>
          <div className={styles.controlReadout}>
            <output>{targetSpeed}</output>
            <span>KTS</span>
            <small>
              {c.actualSpeed} <FlightValue name="speed" />
            </small>
          </div>
          <div className={styles.leverRow}>
            <button
              type="button"
              aria-label={c.decreaseSpeed}
              onClick={() => setTargetSpeed((value) => Math.max(FLIGHT_LIMITS.minSpeed, value - 30))}
            >
              <Minus size={12} />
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
              aria-label={c.increaseSpeed}
              onClick={() => setTargetSpeed((value) => Math.min(FLIGHT_LIMITS.maxSpeed, value + 30))}
            >
              <Plus size={12} />
            </button>
          </div>
        </fieldset>
        <fieldset className={styles.flightControl}>
          <legend>{c.selectedAltitude}</legend>
          <div className={styles.controlReadout}>
            <output>{targetAltitude.toLocaleString("en-US")}</output>
            <span>FT</span>
            <button
              type="button"
              className={styles.altHold}
              aria-pressed={holdAltitude}
              aria-label={c.altitudeHold}
              title={holdAltitude ? c.altitudeManual : c.altitudeHold}
              onClick={() => setHoldAltitude((value) => !value)}
            >
              ALT HOLD
            </button>
          </div>
          <div className={styles.leverRow}>
            <button
              type="button"
              aria-label={c.decreaseAltitude}
              onClick={() => {
                setTargetAltitude((value) => Math.max(FLIGHT_LIMITS.minAltitude, value - (environment === "city" ? 500 : 2000)));
                setHoldAltitude(true);
              }}
            >
              <Minus size={12} />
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
              aria-label={c.increaseAltitude}
              onClick={() => {
                setTargetAltitude((value) => Math.min(
                  environment === "city" ? CITY_ALTITUDE_LIMITS.max : FLIGHT_LIMITS.maxAltitude,
                  value + (environment === "city" ? 500 : 2000),
                ));
                setHoldAltitude(true);
              }}
            >
              <Plus size={12} />
            </button>
          </div>
        </fieldset>
      </div>
      <div className={styles.controls} data-ui>
        {environments.length > 1 && <select aria-label={locale === "id" ? "Lingkungan penerbangan" : "Flight environment"}
          value={environment} onChange={event => {
            const next = event.target.value as Environment;
            const profile = next === "city" ? CITY_FLIGHT : OCEAN_FLIGHT;
            setEnvironment(next);
            setTargetSpeed(profile.speed);
            setTargetAltitude(profile.altitude);
            setHoldAltitude(false);
            resetFlight(profile);
          }}>
          {environments.includes("ocean") && <option value="ocean">{locale === "id" ? "Pesisir tropis" : "Tropical coast"}</option>}
          {environments.includes("city") && <option value="city">{locale === "id" ? "Kota cyberpunk" : "Cyberpunk city"}</option>}
        </select>}
        <div className={styles.switches} role="group" aria-label={c.cameraView}>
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
              <span>{value.toUpperCase()}</span>
            </button>
          ))}
        </div>
        <select
          aria-label={c.timeMode}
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
        <select
          aria-label={c.preview}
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
        <button
          type="button"
          className={styles.pause}
          aria-pressed={paused}
          title={paused ? c.play : c.pause}
          aria-label={paused ? c.play : c.pause}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <span className={styles.phaseIcon} title={c[phase]} aria-hidden="true">
          {night ? (
            <Moon size={13} />
          ) : phase === "dawn" ? (
            <Sunrise size={13} />
          ) : phase === "dusk" ? (
            <Sunset size={13} />
          ) : (
            <Sun size={13} />
          )}
        </span>
      </div>
      </div>
      <dialog ref={displayDialog} className={styles.displayDialog} data-ui aria-labelledby="about-flight-display-title"
        onClose={() => displayTrigger.current?.focus({ preventScroll: true })}>
        <div className={styles.displayHeading}>
          <h2 id="about-flight-display-title">{c.flightDisplay.title}</h2>
          <button type="button" aria-label={c.flightDisplay.close} onClick={() => displayDialog.current?.close()}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <label className={styles.displayOption}>
          <input type="checkbox" checked={leadVisible} onChange={event => setLeadVisible(event.target.checked)} />
          {c.flightDisplay.lead}
        </label>
        <label className={styles.displayOption}>
          <input type="checkbox" checked={labelsVisible} onChange={event => setLabelsVisible(event.target.checked)} />
          {c.flightDisplay.labels}
        </label>
        <div className={styles.displayCredits}>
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
          <p>{c.simulatorNote} <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></p>
        </div>
      </dialog>
    </div>
  );
}
