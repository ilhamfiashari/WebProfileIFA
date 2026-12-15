"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Info, LampDesk, X } from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { solarProgress, type SolarPhase } from "@/lib/solar-phase";
import type { WeatherScene } from "@/lib/local-weather";
import type { useWindowWeather } from "./WeatherWindow";
import styles from "./WindowStudio.module.css";
import { homeProfileIntro } from "./home-profile";
import StudioLaptop, { LAPTOP_SETTINGS, laptopLabel } from "./StudioLaptop";
import { StudioBuildingLights, StudioMug } from "./StudioWaterfront";
import { StudioFleet, StudioWater } from "./StudioRiver";
import { StudioTraffic } from "./StudioTraffic";
import { drawStudioAirTraffic } from "./studio-air-traffic";
import { StudioBridge, StudioBridgeBed } from "./StudioBridge";
import StudioFacadeVideo from "./StudioFacadeVideo";
import StudioRobot from "./StudioRobot";
import { StudioBook, type BookEntry } from "./StudioBook";
import { StudioCat } from "./StudioCat";
import { StudioIot } from "./StudioIot";
import { StudioHeadphones } from "./StudioHeadphones";
import { StudioLeaves } from "./StudioLeaves";
import { StudioCurtain } from "./StudioCurtain";
import { StudioDrone } from "./StudioDrone";
import { StudioCoffeeSteam, StudioMouse } from "./StudioDeskObjects";
import { RGB_MODES, rgbLabel, StudioKeyboard } from "./StudioKeyboard";
import { useStudioAtmosphere } from "./studio-atmosphere";
import { studioAudio } from "./studio-audio";
import { StudioAtmosphereFields, StudioSoundFields, StudioToolbar } from "./StudioSceneControls";
import { phasePlate, StudioClockContext, useStudioLayer, WINDOW_OPENING } from "./studio-scene-layers";
import { StudioGlass } from "./StudioGlass";
import { StudioPlant } from "./StudioPlant";
import { LAMP_TONES, lampToneLabel, StudioLamp } from "./StudioLamp";
import { RENDER_QUALITIES, FrameClock } from "./render-clock";
import { studioCopy } from "@/i18n/dictionary/studio";
import { hydratePanorama, setPanorama, setPanoramaEnv, usePanorama, type PanoramaQuality } from "./panorama-store";

type Props = { contents: BookEntry[]; locale: "id" | "en"; weather: ReturnType<typeof useWindowWeather>; onSwitchTheme?: () => void };
const seed = (i: number) => { const value = Math.sin(i * 127.1 + 311.7) * 43758.5453; return value - Math.floor(value); };

const WINDOW_VIEW = { x: 0, y: 0, width: 1672, height: 941 };
const WET = new Set<WeatherScene>(["drizzle", "rain", "storm", "snow"]);
const SUNLESS = new Set<WeatherScene>(["overcast", "fog", "rain", "storm", "snow"]);
const WARM = new Set<SolarPhase>(["dawn", "dusk", "afternoon"]);
const CLOUD_TEXTURE = { width: 384, height: 96 };
let windowShape: Path2D | null = null;
let cachedClouds: readonly [HTMLCanvasElement, HTMLCanvasElement] | null = null;
let cachedSkyMask: HTMLCanvasElement | null = null;
// Rain and snow seeds never change, so they are computed once, not per drop per frame.
const DROPS = Array.from({ length: 240 }, (_, i) => ({ y: seed(i + 1) * 570, fall: 180 + seed(i + 33) * 100, x: seed(i + 3) * 1000, length: 9 + i % 6 }));

// [texture (0 far, 1 near), tile width, top, height, pace, starting offset] in plate pixels.
const CLOUD_BANDS = [[0, 1420, -92, 238, .5, 310], [0, 1680, -30, 262, .78, 1120], [1, 1960, 28, 318, 1.25, 640]] as const;

/** Periodic four-octave cloud noise; `salt` gives each layer its own shapes. */
function cloudTexture(salt: number, baseCells: number, floor: number, gain: number) {
  const clouds = document.createElement("canvas");
  clouds.width = CLOUD_TEXTURE.width; clouds.height = CLOUD_TEXTURE.height;
  const cloud = clouds.getContext("2d")!;
  const noise = (x: number, y: number, cells: number) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const hash = (px: number, py: number) => seed(((px % cells + cells) % cells) * 173 + py * 331 + salt);
    const top = hash(ix, iy) * (1 - sx) + hash(ix + 1, iy) * sx;
    const bottom = hash(ix, iy + 1) * (1 - sx) + hash(ix + 1, iy + 1) * sx;
    return top * (1 - sy) + bottom * sy;
  };
  const cloudPixels = cloud.createImageData(clouds.width, clouds.height);
  for (let y = 0; y < clouds.height; y++) for (let x = 0; x < clouds.width; x++) {
    let density = 0;
    for (let octave = 0; octave < 4; octave++) {
      const cells = baseCells * 2 ** octave;
      density += noise(x / clouds.width * cells, y / clouds.height * cells * .6, cells) * .53 ** octave;
    }
    const envelope = Math.sin(y / (clouds.height - 1) * Math.PI) ** 1.5;
    const alpha = Math.max(0, Math.min(1, (density - floor) * gain)) * envelope;
    const shade = 204 + Math.min(36, density * 26 + y / clouds.height * 8);
    const offset = (y * clouds.width + x) * 4;
    cloudPixels.data[offset] = shade; cloudPixels.data[offset + 1] = shade + 3;
    cloudPixels.data[offset + 2] = shade + 7; cloudPixels.data[offset + 3] = alpha * 210;
  }
  cloud.putImageData(cloudPixels, 0, 0);
  return clouds;
}

/** Animate only the outside of the photographed window, in the plate's coordinates. */
function WindowMotion({ phase, scene, progress, cloudCover, windSpeed }: { phase: SolarPhase; scene: WeatherScene; progress: number; cloudCover: number; windSpeed: number }) {
  const flashAt = useRef(0);
  const buffers = useRef<{ patterns: readonly [CanvasPattern, CanvasPattern]; skyMask: HTMLCanvasElement; cloudLayer: HTMLCanvasElement } | null>(null);
  const { canvasRef, redraw } = useStudioLayer(WINDOW_VIEW, (ctx, elapsed, canvas, report) => {
    const layers = buffers.current;
    if (!layers) return;
    const { patterns, skyMask, cloudLayer } = layers;
    const layerContext = cloudLayer.getContext("2d")!;
    const skyHeight = cloudLayer.height;
    const night = phase === "night";
    const wet = WET.has(scene);
    // Frame, foliage and the foreground laptop occlude the outdoor animation.
    ctx.clip(windowShape ??= new Path2D(WINDOW_OPENING));
    layerContext.clearRect(0, 0, 1672, skyHeight);
    // The sun rises/sets with solar progress and is occluded by the same
    // buildings and moving clouds. The dusk/night plates retain their orb.
    const sunny = !night && phase !== "dusk" && !SUNLESS.has(scene);
    if (sunny) {
      const sx = 510 + progress * 735, sy = 215 - Math.sin(progress * Math.PI) * 275;
      const glow = layerContext.createRadialGradient(sx, sy, 4, sx, sy, 57);
      glow.addColorStop(0, "#ffe8ad60"); glow.addColorStop(1, "#ffe8ad00");
      layerContext.fillStyle = glow; layerContext.fillRect(sx - 57, sy - 57, 114, 114);
      layerContext.fillStyle = "#fff0cc"; layerContext.beginPath(); layerContext.arc(sx, sy, 8.5, 0, Math.PI * 2); layerContext.fill();
    }
    layerContext.globalAlpha = (night ? .5 : .4) + cloudCover / 100 * .44;
    // Each band's periodic noise is sampled as one continuous fill. Overlapping
    // translucent tiles would double their alpha along the seam.
    const drift = 5 + Math.min(30, windSpeed) * .32;
    for (const [texture, tile, top, height, pace, lead] of CLOUD_BANDS) {
      const origin = 380 + (elapsed * drift * pace + lead) % tile;
      const scale = tile / CLOUD_TEXTURE.width;
      layerContext.save();
      layerContext.translate(origin, top);
      layerContext.scale(scale, height / CLOUD_TEXTURE.height);
      layerContext.fillStyle = patterns[texture];
      layerContext.fillRect((382 - origin) / scale, 0, 958 / scale, CLOUD_TEXTURE.height);
      layerContext.restore();
    }
    layerContext.globalAlpha = 1;
    layerContext.globalCompositeOperation = "source-atop";
    layerContext.fillStyle = night ? "rgba(38,61,102,.42)" : WARM.has(phase) ? "rgba(255,187,151,.2)" : "rgba(244,249,255,.12)";
    layerContext.fillRect(0, 0, 1672, skyHeight);
    // Shade just the moving cloud pixels before adding aircraft and clipping
    // to the skyline. Preserve the warm/cool light of the underlying plate.
    const rainShade = scene === "storm" ? 0.58 : scene === "rain" ? 0.38 : scene === "drizzle" ? 0.16 : 0;
    if (rainShade) {
      layerContext.fillStyle = night ? `rgba(12,24,45,${rainShade})` : `rgba(46,62,82,${rainShade})`;
      layerContext.fillRect(382, 0, 958, skyHeight);
    }
    layerContext.globalCompositeOperation = "source-over";
    const { aircraft, balloons } = drawStudioAirTraffic(layerContext, elapsed, phase, scene, windSpeed);
    layerContext.globalCompositeOperation = "destination-in";
    layerContext.drawImage(skyMask, 0, 0);
    layerContext.globalCompositeOperation = "source-over";
    ctx.drawImage(cloudLayer, 0, 0);
    if (wet) {
      const count = scene === "drizzle" ? 55 : scene === "storm" ? 240 : 140;
      const snow = scene === "snow";
      ctx.strokeStyle = night ? "rgba(177,203,229,.29)" : "rgba(234,241,249,.42)";
      ctx.fillStyle = "#e1eaf1bb";
      ctx.lineWidth = .7;
      // One path per frame: every streak shares the same stroke style.
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const drop = DROPS[i];
        const y = (drop.y + elapsed * drop.fall) % 570;
        const x = 382 + ((drop.x + elapsed * 16) % 1000);
        if (snow) { const flake = x + Math.sin(elapsed + i) * 4; ctx.moveTo(flake + 1.1, y); ctx.arc(flake, y, 1.1, 0, Math.PI * 2); }
        else { ctx.moveTo(x, y); ctx.lineTo(x - 2, y + drop.length); }
      }
      if (snow) ctx.fill(); else ctx.stroke();
    }
    if (scene === "fog") { ctx.fillStyle = "#c9d6e34d"; ctx.fillRect(382, 160, 958, 390); }
    if (scene === "storm") {
      // Lightning comes at uneven intervals, often as a double flash.
      if (!flashAt.current) flashAt.current = elapsed + 0.8;
      const since = elapsed - flashAt.current;
      if (since >= 0 && since < 0.4) {
        if (since < 0.12 || (since > 0.22 && seed(flashAt.current) > 0.5)) {
          ctx.fillStyle = "rgba(205,224,255,.3)"; ctx.fillRect(382, 0, 960, 550);
        }
      } else if (since >= 0.4) {
        studioAudio.lightning();
        flashAt.current = elapsed + 5 + seed(elapsed) * 6;
      }
    } else {
      flashAt.current = 0;
    }
    if (report) {
      canvas.dataset.motionTime = elapsed.toFixed(2);
      canvas.dataset.cloudOffset = (elapsed * 13).toFixed(2);
      canvas.dataset.cloudLayers = String(CLOUD_BANDS.length);
      canvas.dataset.cloudCover = String(cloudCover);
      canvas.dataset.aircraft = String(aircraft);
      canvas.dataset.balloons = String(balloons);
      canvas.dataset.sunVisible = String(sunny);
    }
  }, `${phase}|${scene}|${progress}|${cloudCover}|${windSpeed}`, { maxWidth: 1672 });
  useEffect(() => {
    const [far, near] = (cachedClouds ??= [cloudTexture(0, 4, .68, 2.2), cloudTexture(4099, 3, .64, 1.8)]);
    // Extract a feathered roofline from the registered daylight plate once per session.
    const skyHeight = 330;
    const skyMask = cachedSkyMask ?? document.createElement("canvas");
    if (!cachedSkyMask) {
      skyMask.width = 1672; skyMask.height = skyHeight;
      const mask = skyMask.getContext("2d")!;
      const fallback = mask.createLinearGradient(0, 30, 0, 105);
      fallback.addColorStop(0, "#fff"); fallback.addColorStop(1, "#fff0");
      mask.fillStyle = fallback; mask.fillRect(382, 0, 958, skyHeight);
    }
    const cloudLayer = document.createElement("canvas");
    cloudLayer.width = 1672; cloudLayer.height = skyHeight;
    const layerContext = cloudLayer.getContext("2d")!;
    const farPattern = layerContext.createPattern(far, "repeat-x");
    const nearPattern = layerContext.createPattern(near, "repeat-x");
    if (!farPattern || !nearPattern) return;
    buffers.current = { patterns: [farPattern, nearPattern], skyMask, cloudLayer };
    redraw.current?.();
    if (cachedSkyMask) {
      return () => { buffers.current = null; };
    }
    const mask = skyMask.getContext("2d")!;
    const daylight = new window.Image();
    daylight.onload = () => {
      const sample = document.createElement("canvas"); sample.width = 1672; sample.height = 941;
      const sampleContext = sample.getContext("2d", { willReadFrequently: true })!;
      sampleContext.drawImage(daylight, 0, 0, 1672, 941);
      const pixels = sampleContext.getImageData(382, 0, 958, skyHeight).data;
      const boundary = new Uint16Array(958).fill(skyHeight);
      for (let x = 0; x < 958; x++) {
        let solid = 0;
        for (let y = 15; y < skyHeight; y++) {
          const offset = (y * 958 + x) * 4;
          solid = pixels[offset + 2] < 202 && pixels[offset + 1] < 182 && pixels[offset] < 190 ? solid + 1 : 0;
          if (solid >= 3) { boundary[x] = y - 2; break; }
        }
      }
      const silhouette = mask.createImageData(958, skyHeight);
      for (let x = 0; x < 958; x++) {
        const roof = Math.min(boundary[x], boundary[Math.max(0, x - 1)], boundary[Math.min(957, x + 1)]);
        for (let y = 0; y < skyHeight; y++) {
          const offset = (y * 958 + x) * 4;
          const edge = Math.max(0, Math.min(1, (roof - y + 1) / 3));
          const horizon = Math.max(0, Math.min(1, (skyHeight - y) / 40));
          silhouette.data[offset] = silhouette.data[offset + 1] = silhouette.data[offset + 2] = 255;
          silhouette.data[offset + 3] = edge * horizon * 255;
        }
      }
      mask.clearRect(0, 0, 1672, skyHeight); mask.putImageData(silhouette, 382, 0);
      sample.width = sample.height = 0;
      cachedSkyMask = skyMask;
      redraw.current?.();
    };
    daylight.src = "/images/home/panorama-studio-day.webp";
    return () => { daylight.onload = null; buffers.current = null; };
  }, [redraw]);
  return <canvas ref={canvasRef} className={styles.windowMotion} aria-hidden="true" data-window-motion />;
}

function useNow(step: number) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    let timer = 0;
    const tick = () => { const instant = Date.now(); setNow(instant); timer = window.setTimeout(tick, step - instant % step); };
    timer = window.setTimeout(tick, 0);
    return () => clearTimeout(timer);
  }, [step]);
  return now;
}

type ClockProps = { locale: "id" | "en"; timeZone: string; place: string | undefined; clockMode: string; customTime: string; customClockStarted: number | null; onOpen: () => void };
/** The ticking clock owns its own state, so a second tick re-renders only this button. */
function StudioClock({ locale, timeZone, place, clockMode, customTime, customClockStarted, onOpen }: ClockProps) {
  const now = useNow(1000);
  const [manualHours, manualMinutes, manualSeconds = 0] = customTime.split(":").map(Number);
  const customElapsed = now !== null && customClockStarted !== null ? Math.max(0, Math.floor((now - customClockStarted) / 1000)) : 0;
  const seconds = (manualHours * 3600 + manualMinutes * 60 + manualSeconds + customElapsed) % 86400;
  const customDisplay = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(value => String(value).padStart(2, "0")).join(":"); // taste-skill-ignore: zero padding is required for the HH:MM:SS clock.
  const time = clockMode === "custom" ? customDisplay : now ? new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone }).formatToParts(now).filter(part => ["hour", "minute", "second"].includes(part.type)).map(part => part.value).join(":") : "--:--:--";
  return <button type="button" className={styles.clock} onClick={onOpen} aria-label={`${locale === "en" ? "Clock settings" : "Atur jam"}: ${time}`}><time dateTime={time.includes("--") ? undefined : time}>{time}</time><small>{place}</small></button>;
}

function StudioDate({ locale, timeZone }: { locale: "id" | "en"; timeZone: string | undefined }) {
  const now = useNow(60000);
  return <>{now ? new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "short", timeZone }).format(now) : ""}</>;
}

type PanoramaPlate = "day" | "sunset" | "night";
/** Only fetch the active panorama plate on initial load; mount and crossfade others on demand. */
function PanoramaPlates({ active }: { active: PanoramaPlate }) {
  const [mounted, setMounted] = useState<PanoramaPlate[]>([active]);
  const [loaded, setLoaded] = useState<PanoramaPlate[]>([]);
  const [shown, setShown] = useState<PanoramaPlate>(active);
  if (!mounted.includes(active)) setMounted([...mounted, active]);
  if (shown !== active && loaded.includes(active)) setShown(active);
  return (
    <>
      {mounted.map((variant, index) => (
        <Image
          key={variant}
          src={`/images/home/panorama-studio-${variant}.webp`}
          width={1672}
          height={941}
          alt=""
          loading="eager"
          fetchPriority={index === 0 ? "high" : undefined}
          className={styles.plate}
          data-active={variant === shown}
          onLoad={() => setLoaded((list) => (list.includes(variant) ? list : [...list, variant]))}
          sizes="(max-width: 760px) 100vw, 1400px"
        />
      ))}
    </>
  );
}

export default function WindowStudio({ locale, weather, contents, onSwitchTheme }: Props) {
  const en = locale === "en";
  const { mode, setMode, weatherMode, setWeatherMode, phase, scene, preview } = useStudioAtmosphere(weather);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { paused, quality, lampLevel, lampOn, lampTone, rgb, robot, robotLevel, laptop } = usePanorama();
  const lamp = lampOn ? lampLevel : 0;
  const setPaused = (value: boolean) => setPanorama({ paused: value });
  const setLamp = (value: number) => setPanorama(value ? { lampLevel: value, lampOn: true } : { lampOn: false });
  const rgbMode = RGB_MODES.includes(rgb) ? rgb : "wave", robotMode = robot === "idle" || robot === "off" ? robot : "auto";
  const screenSetting = LAPTOP_SETTINGS.includes(laptop) ? laptop : "auto";
  const [reduced, setReduced] = useState(false);
  const [clockMode, setClockMode] = useState("live");
  const [customTime, setCustomTime] = useState("20:45:00");
  const [customClockStarted, setCustomClockStarted] = useState<number | null>(null);
  const [inView, setInView] = useState(true);
  const [clock] = useState(() => new FrameClock({ cadence: { high: 1, medium: 2, low: 2 } }));
  const dialogRef = useRef<HTMLDialogElement>(null);
  const studioRef = useRef<HTMLElement>(null);
  useEffect(hydratePanorama, []);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches); sync(); query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  // One observer for the whole studio replaces one per canvas layer.
  useEffect(() => {
    const root = studioRef.current;
    if (!root) return;
    let intersecting = true;
    const sync = () => setInView(intersecting && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { intersecting = entry.isIntersecting; sync(); }, { rootMargin: "200px" });
    observer.observe(root); document.addEventListener("visibilitychange", sync);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", sync); };
  }, []);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (settingsOpen && !dialog?.open) dialog?.showModal();
    if (!settingsOpen && dialog?.open) dialog.close();
  }, [settingsOpen]);
  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const imagePhase = phasePlate(phase);
  const progress = solarProgress(phase, mode === "auto" ? weather.now : null, weather.weather?.sunrise, weather.weather?.sunset);
  const cloudCover = weatherMode === "auto" ? weather.weather?.cloudCover ?? 55 : scene === "clear" ? 15 : scene === "overcast" || scene === "storm" ? 95 : 75;
  const running = !paused && !reduced && quality !== "off";
  const active = running && inView;
  const wind = weather.weather?.windSpeed ?? 12;
  // Layers read the shared conditions while drawing; publish them before any layer repaints.
  useLayoutEffect(() => { setPanoramaEnv(phase, scene, wind, lamp / 100, clock.elapsed); clock.invalidate(); }, [clock, phase, scene, wind, lamp]);
  useEffect(() => { if (quality !== "off") clock.setQuality(quality); }, [clock, quality]);
  // Reduced motion, Pause and the Off quality leave a single static frame on every layer.
  useEffect(() => {
    clock.setRunning(active);
    if (!active) studioAudio.silenceAll();
  }, [clock, active]);
  useEffect(() => {
    studioAudio.setWeatherAmbience(active, scene, wind);
    return () => studioAudio.silenceWeather();
  }, [active, scene, wind]);
  useEffect(() => {
    const root = studioRef.current;
    const show = () => { if (root) root.dataset.renderTier = clock.tier; };
    show(); const removeTier = clock.onTier(show);
    return () => {
      studioAudio.silenceAll();
      removeTier();
      clock.dispose();
    };
  }, [clock]);
  const selectId = "panorama-studio-settings";
  const weatherSummary = weather.weather
    ? `${Math.round(weather.weather.temperature)}°C`
    : weather.failed || weather.stale
      ? en ? "Weather unavailable · simulation mode" : "Cuaca tidak tersedia · mode simulasi"
      : en ? "Waiting for weather" : "Menunggu data cuaca";
  const location = `${weather.locationName ?? (en ? "Local weather" : "Cuaca setempat")} · ${weatherSummary}`;
  return (
    <StudioClockContext.Provider value={clock}>
    <section ref={studioRef} className={styles.studio} data-studio-theme="panorama" data-phase={phase} data-weather={scene} data-preview={preview} data-running={running} data-quality={quality} data-lamp-tone={lampTone} data-rgb={rgbMode} data-robot={robotMode} data-laptop={screenSetting} style={{ "--lamp": lamp / 100 } as CSSProperties} aria-label={en ? "Interactive panorama workspace" : "Ruang kerja panorama interaktif"}>
      <div className={styles.intro}>
        <Image src="/images/logo.png" width={965} height={400} alt="IFA — Ilham Firman Ashari" className={styles.logo} />
        <h1>Ilham Firman Ashari</h1>
        <p>{homeProfileIntro[locale]}</p>
        <Link href="/about">{en ? "Explore my profile" : "Jelajahi profil saya"}<ArrowRight size={18} /></Link>
      </div>
      <div className={styles.sceneFrame} data-studio-viewport>
      <div className={styles.scene}>
        <div className={styles.plates} aria-hidden="true">
          <PanoramaPlates active={imagePhase} />
          <StudioCurtain phase={phase} />
          <StudioLeaves theme="panorama" src={`/images/home/panorama-studio-${imagePhase}.webp`} />
        </div>
        <div className={styles.outdoor} aria-hidden="true">
          <StudioBridgeBed phase={phase} />
          <StudioWater phase={phase} scene={scene} />
          <StudioFleet phase={phase} />
          <StudioBridge phase={phase} />
          <StudioBuildingLights phase={phase} scene={scene} />
          <StudioTraffic phase={phase} scene={scene} />
          <StudioFacadeVideo phase={phase} active={active} />
          <WindowMotion phase={phase} scene={scene} progress={progress} cloudCover={cloudCover} windSpeed={wind} />
        </div>
        <StudioGlass phase={phase} scene={scene} />
        <span className={styles.glassReflection} aria-hidden="true" />
        <span className={styles.weatherShade} aria-hidden="true" />
        <span className={styles.phaseLight} aria-hidden="true" />
        <span className={styles.lampDarkness} aria-hidden="true" />
        <span className={styles.lampPool} aria-hidden="true" />
        <span className={styles.lampCone} aria-hidden="true" />
        <span className={styles.lampCast} aria-hidden="true" />
        <span className={styles.lampBulb} aria-hidden="true" />
        <span className={styles.lampBulbDim} aria-hidden="true" />
        <StudioPlant phase={phase} />
        <StudioHeadphones locale={locale} />
        <StudioKeyboard phase={phase} locale={locale} />
        <StudioRobot level={robotLevel} mode={robotMode} running={running} locale={locale} />
        <StudioMug phase={phase} />
        <StudioCoffeeSteam phase={phase} />
        <StudioMouse phase={phase} locale={locale} />
        <StudioLaptop setting={screenSetting} reducedMotion={reduced} locale={locale} />
        <StudioClock locale={locale} timeZone={weather.timeZone} place={weather.locationName ?? weather.timeZone.split("/").pop()?.replaceAll("_", " ")} clockMode={clockMode} customTime={customTime} customClockStarted={customClockStarted} onOpen={openSettings} />
        <StudioLamp locale={locale} />
        <StudioIot locale={locale} active={active} />
        <StudioBook locale={locale} entries={contents} />
        <StudioCat phase={phase} locale={locale} />
        <StudioDrone clock={clock} phase={phase} variant="panorama" locale={locale} />
      </div>
      </div>
      <div className={styles.footer}>
        <StudioToolbar locale={locale} phase={phase} scene={scene} preview={preview} paused={paused} onPause={() => setPaused(!paused)} onTheme={onSwitchTheme} onSettings={() => setSettingsOpen(true)} location={location} />
        <p className={styles.hint}>
          <Info size={16} aria-hidden="true" />
          <span>{en ? "Click the robot to choose a maneuver. " : "Klik robot untuk memilih manuver. "}<span className={styles.deskHint}>{en ? "Drag the desk mouse. " : "Geser mouse meja. "}</span>{en ? "Open the notebook for site contents, the headphones for music, or the IoT board for sensor readings." : "Klik buku untuk melihat daftar isi situs, headset untuk musik, atau modul IoT untuk data sensor."}</span>
        </p>
      </div>
      <dialog ref={dialogRef} id={selectId} className={styles.settings} onClose={() => setSettingsOpen(false)} onClick={event => { if (event.target === event.currentTarget) setSettingsOpen(false); }} aria-labelledby="panorama-settings-title">
        <div className={styles.settingsHeader}><div><h2 id="panorama-settings-title">{en ? "Your workspace" : "Ruang kerja Anda"}</h2><p>{en ? "Set the atmosphere and bring the desk to life." : "Atur suasana dan hidupkan objek di meja."}</p></div><button type="button" onClick={() => setSettingsOpen(false)} aria-label={en ? "Close settings" : "Tutup pengaturan"}><X size={20} /></button></div>
        <div className={styles.fields}>
          <StudioAtmosphereFields locale={locale} mode={mode} weatherMode={weatherMode} onMode={setMode} onWeather={setWeatherMode} />
          <StudioSoundFields locale={locale} panorama />
          <label>{en ? "Robot motion" : "Gerakan robot"}
            <select data-studio-robot-mode value={robotMode} onChange={event => setPanorama({ robot: event.target.value })}>
              <option value="auto">{robotLevel === 3
                ? (en ? "Patrol and fly to clicks" : "Patroli dan terbang ke titik klik")
                : (en ? "Look around and follow the pointer" : "Melihat sekitar dan mengikuti pointer")}</option>
              <option value="idle">{robotLevel === 3
                ? (en ? "Hover and fly to clicks" : "Melayang dan terbang ke titik klik")
                : (en ? "Look around only" : "Melihat sekitar saja")}</option>
              <option value="off">{en ? "Still" : "Diam"}</option>
            </select>
          </label>
          <label>
            {en ? "Robot level" : "Level robot"}
            <select data-studio-robot-level value={robotLevel} onChange={event => setPanorama({ robotLevel: event.target.value === "3" ? 3 : event.target.value === "2" ? 2 : 1 })}>
              <option value="1">{en ? "Level 1 · Standard" : "Level 1 · Standar"}</option>
              <option value="2">{en ? "Level 2 · Emerald cape" : "Level 2 · Jubah hijau"}</option>
              <option value="3">{en ? "Level 3 · Flight and aura" : "Level 3 · Terbang dan aura"}</option>
            </select>
          </label>
          <label>{en ? "Laptop screen" : "Layar laptop"}<select data-studio-laptop value={screenSetting} onChange={event => setPanorama({ laptop: event.target.value })}>{LAPTOP_SETTINGS.map(option => <option key={option} value={option}>{laptopLabel(option, locale)}</option>)}</select></label>
          <label>{en ? "Keyboard lighting" : "Lampu keyboard"}<select data-studio-rgb value={rgbMode} onChange={event => setPanorama({ rgb: event.target.value })}>{RGB_MODES.map(option => <option key={option} value={option}>{rgbLabel(option, locale)}</option>)}</select></label>
          <label><span><LampDesk size={16} />{en ? "Desk lamp" : "Lampu meja"} <output>{lamp}%</output></span><input type="range" min="0" max="100" step="5" value={lamp} onChange={event => setLamp(Number(event.target.value))} /></label>
          <label>{en ? "Lamp colour" : "Warna lampu"}<select data-studio-lamp-tone value={lampTone} onChange={event => setPanorama({ lampTone: event.target.value as typeof lampTone })}>{LAMP_TONES.map(tone => <option key={tone} value={tone}>{lampToneLabel(tone, locale)}</option>)}</select></label>
          <label>
            {studioCopy[en ? "en" : "id"].panel.quality}
            <select data-studio-quality value={quality} onChange={event => setPanorama({ quality: event.target.value as PanoramaQuality })}>
              {RENDER_QUALITIES.map(option => (
                <option key={option} value={option}>{studioCopy[en ? "en" : "id"].panel.qualities[option]}</option>
              ))}
            </select>
          </label>
          <label>{en ? "Clock mode" : "Mode jam"}<select value={clockMode} onChange={event => { setCustomClockStarted(Date.now()); setClockMode(event.target.value); }}><option value="live">{en ? "Live local clock" : "Jam lokal langsung"}</option><option value="custom">{en ? "Set manually" : "Atur manual"}</option></select></label>
          <label>{en ? "Custom clock time" : "Waktu jam manual"}<input type="time" step="1" value={customTime} disabled={clockMode !== "custom"} onChange={event => { setCustomClockStarted(Date.now()); setCustomTime(event.target.value || "00:00:00"); }} /></label>
        </div>
        <p className={styles.settingsNote}><StudioDate locale={locale} timeZone={weather.weather?.timezone} /> · {en ? "Automatic scenery follows local sunrise, sunset, and weather." : "Pemandangan otomatis mengikuti matahari terbit, terbenam, dan cuaca setempat."}</p>
        <button type="button" className={styles.done} onClick={() => setSettingsOpen(false)}>{en ? "Enjoy the view" : "Nikmati pemandangan"}<ArrowRight size={17} /></button>
      </dialog>
    </section>
    </StudioClockContext.Provider>
  );
}
