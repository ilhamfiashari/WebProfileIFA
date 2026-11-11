"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, LampDesk, X } from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { solarProgress, type SolarPhase } from "@/lib/solar-phase";
import type { WeatherScene } from "@/lib/local-weather";
import type { useWindowWeather } from "./WeatherWindow";
import styles from "./WindowStudio.module.css";
import StudioLaptop from "./StudioLaptop";
import { StudioBuildingLights, StudioMug } from "./StudioWaterfront";
import { StudioFleet, StudioWater } from "./StudioRiver";
import { StudioTraffic } from "./StudioTraffic";
import StudioFacadeVideo from "./StudioFacadeVideo";
import StudioRobot from "./StudioRobot";
import { StudioCoffeeSteam, StudioKeyboard, StudioMouse } from "./StudioDeskObjects";
import { useStudioAtmosphere } from "./studio-atmosphere";
import { StudioAtmosphereFields, StudioToolbar } from "./StudioSceneControls";
import { layerStyle, phasePlate, StudioClockContext, useStudioLayer, useStudioPlates, type PlateSet } from "./studio-scene-layers";
import { FrameClock } from "./render-clock";
import { hydratePanorama, panoramaView, setPanorama, setPanoramaEnv, usePanorama, type PanoramaQuality } from "./panorama-store";

type Props = { locale: "id" | "en"; weather: ReturnType<typeof useWindowWeather>; onSwitchTheme?: () => void };
const seed = (i: number) => { const value = Math.sin(i * 127.1 + 311.7) * 43758.5453; return value - Math.floor(value); };

const WINDOW_VIEW = { x: 0, y: 0, width: 1672, height: 941 };
const RGB_MODES = ["wave", "spectrum", "cyan", "amber", "off"];
/** Farthest the outdoor view shifts behind the glass, in plate pixels. */
const PARALLAX = { x: 4, y: 1.5 };
const WET = new Set<WeatherScene>(["drizzle", "rain", "storm", "snow"]);
const SUNLESS = new Set<WeatherScene>(["overcast", "fog", "rain", "storm", "snow"]);
const WARM = new Set<SolarPhase>(["dawn", "dusk", "afternoon"]);
let windowShape: Path2D | null = null;
// Rain and snow seeds never change, so they are computed once, not per drop per frame.
const DROPS = Array.from({ length: 240 }, (_, i) => ({ y: seed(i + 1) * 570, fall: 180 + seed(i + 33) * 100, x: seed(i + 3) * 1000, length: 9 + i % 6 }));

// [texture (0 far, 1 near), tile width, top, height, pace, starting offset] in plate pixels.
const CLOUD_BANDS = [[0, 1420, -92, 238, .5, 310], [0, 1680, -30, 262, .78, 1120], [1, 1960, 28, 318, 1.25, 640]] as const;

/** Periodic five-octave cloud noise; `salt` gives each layer its own shapes. */
function cloudTexture(salt: number, baseCells: number, floor: number, gain: number) {
  const clouds = document.createElement("canvas");
  clouds.width = 768; clouds.height = 192;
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
    for (let octave = 0; octave < 5; octave++) {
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
  const buffers = useRef<{ far: HTMLCanvasElement; near: HTMLCanvasElement; skyMask: HTMLCanvasElement; cloudLayer: HTMLCanvasElement } | null>(null);
  const { canvasRef, redraw } = useStudioLayer(WINDOW_VIEW, (ctx, elapsed, canvas, report) => {
    const layers = buffers.current;
    if (!layers) return;
    const { far, near, skyMask, cloudLayer } = layers;
    const layerContext = cloudLayer.getContext("2d")!;
    const skyHeight = cloudLayer.height;
    const night = phase === "night";
    const wet = WET.has(scene);
    // Frame, foliage and the foreground laptop occlude the outdoor animation.
    ctx.clip(windowShape ??= new Path2D("M382 0 L1340 0 L1340 550 L1292 550 L1292 447 L996 442 L982 547 L756 538 L699 435 L490 426 L405 496 L382 496 Z"));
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
    // High cloud drifts slowly and low cloud faster, each from its own texture and
    // on a tile wider than the window, so no shape is seen twice at once. The
    // sky also answers the pointer at half the city's parallax: it is farther away.
    const drift = 5 + Math.min(30, windSpeed) * .32, lag = -panoramaView.x * .5;
    for (const [texture, tile, top, height, pace, lead] of CLOUD_BANDS) {
      const travel = (elapsed * drift * pace + lead) % tile, source = texture ? near : far;
      for (let copy = -1; copy < 1; copy++) layerContext.drawImage(source, 380 + lag + copy * tile + travel, top, tile + 2, height); // 2 px overlap hides the tile seam
    }
    layerContext.globalAlpha = 1;
    layerContext.globalCompositeOperation = "source-atop";
    layerContext.fillStyle = night ? "rgba(38,61,102,.42)" : WARM.has(phase) ? "rgba(255,187,151,.2)" : "rgba(244,249,255,.12)";
    layerContext.fillRect(0, 0, 1672, skyHeight);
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
    if (scene === "storm" && elapsed % 12 > 8 && elapsed % 12 < 8.12) {
      ctx.fillStyle = "rgba(205,224,255,.24)"; ctx.fillRect(382, 0, 960, 550);
    }
    if (report) {
      canvas.dataset.motionTime = elapsed.toFixed(2);
      canvas.dataset.cloudOffset = (elapsed * 13).toFixed(2);
      canvas.dataset.cloudLayers = String(CLOUD_BANDS.length);
      canvas.dataset.cloudCover = String(cloudCover);
      canvas.dataset.sunVisible = String(sunny);
    }
  }, `${phase}|${scene}|${progress}|${cloudCover}|${windSpeed}`, { maxWidth: 1672 });
  useEffect(() => {
    const far = cloudTexture(0, 4, .68, 2.2), near = cloudTexture(4099, 3, .64, 1.8);
    // Extract a feathered roofline from the registered daylight plate. A column
    // stops at the first solid facade, so bright glass below the roof cannot
    // accidentally become a hole. This avoids visible rectangular exclusions.
    const skyHeight = 330;
    const skyMask = document.createElement("canvas");
    skyMask.width = 1672; skyMask.height = skyHeight;
    const mask = skyMask.getContext("2d")!;
    const fallback = mask.createLinearGradient(0, 30, 0, 105);
    fallback.addColorStop(0, "#fff"); fallback.addColorStop(1, "#fff0");
    mask.fillStyle = fallback; mask.fillRect(382, 0, 958, skyHeight);
    const cloudLayer = document.createElement("canvas");
    cloudLayer.width = 1672; cloudLayer.height = skyHeight;
    buffers.current = { far, near, skyMask, cloudLayer };
    redraw.current?.();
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
      redraw.current?.();
    };
    daylight.src = "/images/home/panorama-studio-day.webp";
    return () => { daylight.onload = null; buffers.current = null; };
  }, [redraw]);
  return <canvas ref={canvasRef} className={styles.windowMotion} aria-hidden="true" data-window-motion />;
}

const SEAM_VIEW = { x: 370, y: 400, width: 420, height: 160 };
let seamEdge: Path2D | null = null;
/**
 * The plant stands in front of the window, so the moving view is clipped around
 * it. This still strip of the room fades in across that clip edge and keeps the
 * city from tearing there when the view shifts.
 */
function WindowSeam({ phase }: { phase: SolarPhase }) {
  const plates = useRef<PlateSet | null>(null);
  const { canvasRef, redraw } = useStudioLayer(SEAM_VIEW, ctx => {
    const image = plates.current?.[phasePlate(phase)]; if (!image) return;
    // Stacked strokes of decreasing width build a soft band without a canvas filter.
    ctx.lineJoin = ctx.lineCap = "round"; ctx.strokeStyle = "#000";
    for (const [width, alpha] of [[30, .16], [24, .2], [18, .3], [12, .45], [7, 1]]) { ctx.lineWidth = width; ctx.globalAlpha = alpha; ctx.stroke(seamEdge ??= new Path2D("M382 496 L405 496 L490 426 L699 435 L756 538")); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-in"; ctx.drawImage(image, 0, 0, 1672, 941);
  }, phase, { animated: false });
  useStudioPlates(value => { plates.current = value; redraw.current?.(); });
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(SEAM_VIEW)} data-scene-object="window-seam" aria-hidden="true" />;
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

export default function WindowStudio({ locale, weather, onSwitchTheme }: Props) {
  const en = locale === "en";
  const { mode, setMode, weatherMode, setWeatherMode, phase, scene, preview } = useStudioAtmosphere(weather);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { paused, quality, lampLevel, lampOn, rgb, robot, laptop } = usePanorama();
  const lamp = lampOn ? lampLevel : 0;
  const setPaused = (value: boolean) => setPanorama({ paused: value });
  const setLamp = (value: number) => setPanorama(value ? { lampLevel: value, lampOn: true } : { lampOn: false });
  const setRgb = (value: string) => setPanorama({ rgb: value });
  const setRobot = (value: string) => setPanorama({ robot: value });
  const setLaptop = (value: string) => setPanorama({ laptop: value });
  const [reduced, setReduced] = useState(false);
  const [clockMode, setClockMode] = useState("live");
  const [customTime, setCustomTime] = useState("20:45:00");
  const [customClockStarted, setCustomClockStarted] = useState<number | null>(null);
  const [inView, setInView] = useState(true);
  const [clock] = useState(() => new FrameClock({ cadence: { high: 1, medium: 2, low: 2 } }));
  const dialogRef = useRef<HTMLDialogElement>(null);
  const studioRef = useRef<HTMLElement>(null);
  const shiftRef = useRef<HTMLDivElement>(null);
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
  // The view beyond the glass answers the pointer a few pixels; the room and frame never move.
  useEffect(() => {
    const root = studioRef.current, shift = shiftRef.current;
    if (!root || !shift) return;
    const settle = () => { panoramaView.x = panoramaView.y = 0; shift.style.removeProperty("--shift-x"); shift.style.removeProperty("--shift-y"); delete shift.dataset.parallax; };
    if (!running || quality === "low" || !matchMedia("(hover: hover) and (pointer: fine)").matches) { settle(); return; }
    shift.dataset.parallax = "on";
    let frame = 0, previous = 0;
    const target = { x: 0, y: 0 };
    const tick = (now: number) => {
      const blend = 1 - Math.exp(-4.5 * (previous ? Math.min(.06, (now - previous) / 1000) : 1 / 60)); previous = now;
      panoramaView.x += (target.x - panoramaView.x) * blend; panoramaView.y += (target.y - panoramaView.y) * blend;
      shift.style.setProperty("--shift-x", `${(panoramaView.x / 16.72).toFixed(4)}cqw`); shift.style.setProperty("--shift-y", `${(panoramaView.y / 16.72).toFixed(4)}cqw`);
      if (Math.abs(target.x - panoramaView.x) + Math.abs(target.y - panoramaView.y) > .01) frame = requestAnimationFrame(tick);
      else { frame = 0; previous = 0; }
    };
    const aim = (x: number, y: number) => { target.x = x; target.y = y; if (!frame) frame = requestAnimationFrame(tick); };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = root.getBoundingClientRect();
      aim(Math.max(-1, Math.min(1, (event.clientX - box.left) / box.width * 2 - 1)) * PARALLAX.x, Math.max(-1, Math.min(1, (event.clientY - box.top) / box.height * 2 - 1)) * PARALLAX.y);
    };
    const rest = () => aim(0, 0);
    root.addEventListener("pointermove", move, { passive: true }); root.addEventListener("pointerleave", rest);
    return () => { cancelAnimationFrame(frame); root.removeEventListener("pointermove", move); root.removeEventListener("pointerleave", rest); settle(); };
  }, [running, quality]);
  // Reduced motion and Pause leave a single static frame on every layer.
  useEffect(() => { clock.setRunning(active); }, [clock, active]);
  useEffect(() => {
    const root = studioRef.current;
    const show = () => { if (root) root.dataset.renderTier = clock.tier; };
    show(); const removeTier = clock.onTier(show);
    return () => { removeTier(); clock.dispose(); };
  }, [clock]);
  const selectId = "panorama-studio-settings";
  return (
    <StudioClockContext.Provider value={clock}>
    <section ref={studioRef} className={styles.studio} data-studio-theme="panorama" data-phase={phase} data-weather={scene} data-preview={preview} data-running={running} data-quality={quality} data-rgb={rgb} data-robot={robot} data-laptop={laptop} style={{ "--lamp": lamp / 100 } as CSSProperties} aria-label={en ? "Interactive panorama workspace" : "Ruang kerja panorama interaktif"}>
      <div className={styles.scene}>
        <div className={styles.plates} aria-hidden="true">
          {(["day", "sunset", "night"] as const).map(variant => <Image key={variant} src={`/images/home/panorama-studio-${variant}.webp`} width={1672} height={941} alt="" className={styles.plate} data-active={imagePhase === variant} sizes="(max-width: 760px) 100vw, 1400px" />)}
        </div>
        <div className={styles.outdoor} aria-hidden="true">
          <div ref={shiftRef} className={styles.outdoorShift}>
            <div className={styles.plates}>
              {(["day", "sunset", "night"] as const).map(variant => <Image key={variant} src={`/images/home/panorama-studio-${variant}.webp`} width={1672} height={941} alt="" className={styles.plate} data-active={imagePhase === variant} sizes="(max-width: 760px) 100vw, 1400px" />)}
            </div>
            <StudioWater phase={phase} scene={scene} />
            <StudioFleet phase={phase} />
            <StudioBuildingLights phase={phase} scene={scene} />
            <StudioTraffic phase={phase} scene={scene} />
            <StudioFacadeVideo phase={phase} active={active} />
            <WindowMotion phase={phase} scene={scene} progress={progress} cloudCover={cloudCover} windSpeed={wind} />
          </div>
        </div>
        <WindowSeam phase={phase} />
        <span className={styles.weatherShade} aria-hidden="true" />
        <span className={styles.phaseLight} aria-hidden="true" />
        <span className={styles.lampDarkness} aria-hidden="true" />
        <span className={styles.lampPool} aria-hidden="true" />
        <span className={styles.lampBulbDim} aria-hidden="true" />
        <StudioKeyboard phase={phase} mode={rgb} locale={locale} onChange={() => setRgb(RGB_MODES[(RGB_MODES.indexOf(rgb) + 1) % RGB_MODES.length])} />
        <div className={styles.robotShadow} aria-hidden="true" />
        <StudioRobot mode={robot} running={running} locale={locale} onWave={() => setRobot(robot === "wave" ? "auto" : "wave")} />
        <StudioMug phase={phase} />
        <StudioCoffeeSteam phase={phase} />
        <StudioMouse phase={phase} locale={locale} />
        <StudioLaptop mode={laptop} running={running} reducedMotion={reduced} locale={locale} onChange={() => setLaptop(laptop === "code" ? "globe" : laptop === "globe" ? "off" : "code")} />
        <StudioClock locale={locale} timeZone={weather.timeZone} place={weather.locationName ?? weather.timeZone.split("/").pop()?.replaceAll("_", " ")} clockMode={clockMode} customTime={customTime} customClockStarted={customClockStarted} onOpen={openSettings} />
        <button type="button" className={styles.lampHotspot} onClick={() => setPanorama({ lampOn: !lampOn })} aria-pressed={lamp > 0} aria-label={en ? "Toggle desk lamp" : "Nyalakan atau matikan lampu meja"} />
        <div className={styles.intro}>
          <Image src="/images/logo.png" width={965} height={400} alt="IFA — Ilham Firman Ashari" className={styles.logo} />
          <h1>Ilham Firman Ashari</h1>
          <p>{en ? "Informatics lecturer at ITERA. Exploring cybersecurity, IoT, and artificial intelligence." : "Dosen Teknik Informatika ITERA. Meneliti keamanan siber, IoT, dan kecerdasan buatan."}</p>
          <Link href="/about">{en ? "Explore my profile" : "Jelajahi profil saya"}<ArrowRight size={18} /></Link>
        </div>
        <StudioToolbar locale={locale} phase={phase} scene={scene} preview={preview} paused={paused} onPause={() => setPaused(!paused)} onTheme={onSwitchTheme} onSettings={() => setSettingsOpen(true)} />
      </div>
      <div className={styles.caption}><span>{weather.locationName ?? (en ? "Local weather" : "Cuaca setempat")} · {weather.weather ? `${Math.round(weather.weather.temperature)}°C` : en ? "Waiting for weather" : "Menunggu data cuaca"}</span><span>{en ? "Drag the desk mouse. Click the robot to hear a greeting, or the laptop to read its screen." : "Geser mouse meja. Klik robot untuk mendengar sapaan, atau laptop untuk membaca layarnya."}</span></div>
      <dialog ref={dialogRef} id={selectId} className={styles.settings} onClose={() => setSettingsOpen(false)} onClick={event => { if (event.target === event.currentTarget) setSettingsOpen(false); }} aria-labelledby="panorama-settings-title">
        <div className={styles.settingsHeader}><div><h2 id="panorama-settings-title">{en ? "Your workspace" : "Ruang kerja Anda"}</h2><p>{en ? "Set the atmosphere and bring the desk to life." : "Atur suasana dan hidupkan objek di meja."}</p></div><button type="button" onClick={() => setSettingsOpen(false)} aria-label={en ? "Close settings" : "Tutup pengaturan"}><X size={20} /></button></div>
        <div className={styles.fields}>
          <StudioAtmosphereFields locale={locale} mode={mode} weatherMode={weatherMode} onMode={setMode} onWeather={setWeatherMode} />
          <label>{en ? "Robot motion" : "Gerakan robot"}<select value={robot} onChange={event => setRobot(event.target.value)}><option value="auto">{en ? "Move and greet" : "Bergerak dan menyapa"}</option><option value="idle">{en ? "Look around" : "Melihat sekitar"}</option><option value="wave">{en ? "Wave" : "Melambaikan tangan"}</option><option value="off">{en ? "Still" : "Diam"}</option></select></label>
          <label>{en ? "Laptop screen" : "Layar laptop"}<select value={laptop} onChange={event => setLaptop(event.target.value)}><option value="code">{en ? "Cybersecurity terminal" : "Terminal keamanan siber"}</option><option value="globe">{en ? "Rotating globe" : "Globe berputar"}</option><option value="off">{en ? "Screen off" : "Layar mati"}</option></select></label>
          <label>{en ? "Keyboard lighting" : "Lampu keyboard"}<select value={rgb} onChange={event => setRgb(event.target.value)}><option value="wave">{en ? "RGB wave" : "Gelombang RGB"}</option><option value="spectrum">{en ? "Color cycle" : "Siklus warna"}</option><option value="cyan">Cyan</option><option value="amber">Amber</option><option value="off">{en ? "Off" : "Mati"}</option></select></label>
          <label><span><LampDesk size={16} />{en ? "Desk lamp" : "Lampu meja"} <output>{lamp}%</output></span><input type="range" min="0" max="100" step="5" value={lamp} onChange={event => setLamp(Number(event.target.value))} /></label>
          <label>{en ? "Animation quality" : "Kualitas animasi"}<select data-studio-quality value={quality} onChange={event => setPanorama({ quality: event.target.value as PanoramaQuality })}><option value="high">{en ? "High" : "Tinggi"}</option><option value="balanced">{en ? "Balanced" : "Seimbang"}</option><option value="low">{en ? "Low" : "Rendah"}</option><option value="off">{en ? "Off (still image)" : "Mati (gambar diam)"}</option></select></label>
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
