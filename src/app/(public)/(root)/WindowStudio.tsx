"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, LampDesk, X } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { solarProgress, type SolarPhase } from "@/lib/solar-phase";
import type { WeatherScene } from "@/lib/local-weather";
import type { useWindowWeather } from "./WeatherWindow";
import styles from "./WindowStudio.module.css";
import StudioLaptop from "./StudioLaptop";
import { StudioBoats, StudioBuildingLights, StudioMug, StudioWater } from "./StudioWaterfront";
import StudioFacadeVideo from "./StudioFacadeVideo";
import StudioRobot from "./StudioRobot";
import { StudioCoffeeSteam, StudioKeyboard, StudioMouse } from "./StudioDeskObjects";
import { useStudioAtmosphere } from "./studio-atmosphere";
import { StudioAtmosphereFields, StudioToolbar } from "./StudioSceneControls";
import { phasePlate } from "./studio-scene-layers";

type Props = { locale: "id" | "en"; weather: ReturnType<typeof useWindowWeather>; onSwitchTheme: () => void };
const seed = (i: number) => { const value = Math.sin(i * 127.1 + 311.7) * 43758.5453; return value - Math.floor(value); };

/** Animate only the outside of the photographed window, in the plate's coordinates. */
function WindowMotion({ phase, scene, running, progress, cloudCover, windSpeed }: { phase: SolarPhase; scene: WeatherScene; running: boolean; progress: number; cloudCover: number; windSpeed: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const settings = useRef({ phase, scene, running, progress, cloudCover, windSpeed });
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => { settings.current = { phase, scene, running, progress, cloudCover, windSpeed }; redraw.current?.(); }, [phase, scene, running, progress, cloudCover, windSpeed]);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0, elapsed = 0, last = 0, visible = true;
    const clouds = document.createElement("canvas");
    clouds.width = 768; clouds.height = 192;
    const cloud = clouds.getContext("2d")!;
    const noise = (x: number, y: number, cells: number) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const hash = (px: number, py: number) => seed(((px % cells + cells) % cells) * 173 + py * 331);
      const top = hash(ix, iy) * (1 - sx) + hash(ix + 1, iy) * sx;
      const bottom = hash(ix, iy + 1) * (1 - sx) + hash(ix + 1, iy + 1) * sx;
      return top * (1 - sy) + bottom * sy;
    };
    const cloudPixels = cloud.createImageData(clouds.width, clouds.height);
    for (let y = 0; y < clouds.height; y++) for (let x = 0; x < clouds.width; x++) {
      let density = 0;
      for (let octave = 0; octave < 5; octave++) {
        const cells = 4 * 2 ** octave;
        density += noise(x / clouds.width * cells, y / clouds.height * cells * .6, cells) * .53 ** octave;
      }
      const envelope = Math.sin(y / (clouds.height - 1) * Math.PI) ** 1.5;
      const alpha = Math.max(0, Math.min(1, (density - .68) * 2.2)) * envelope;
      const shade = 204 + Math.min(36, density * 26 + y / clouds.height * 8);
      const offset = (y * clouds.width + x) * 4;
      cloudPixels.data[offset] = shade; cloudPixels.data[offset + 1] = shade + 3;
      cloudPixels.data[offset + 2] = shade + 7; cloudPixels.data[offset + 3] = alpha * 210;
    }
    cloud.putImageData(cloudPixels, 0, 0);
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
    const layerContext = cloudLayer.getContext("2d")!;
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
    const render = () => {
      ctx.setTransform(canvas!.width / 1672, 0, 0, canvas!.height / 941, 0, 0);
      ctx.clearRect(0, 0, 1672, 941);
      const config = settings.current;
      const night = config.phase === "night";
      const wet = ["drizzle", "rain", "storm", "snow"].includes(config.scene);
      ctx.save();
      // Frame, foliage and the foreground laptop occlude the outdoor animation.
      ctx.beginPath(); ctx.moveTo(382, 0); ctx.lineTo(1340, 0); ctx.lineTo(1340, 550);
      ctx.lineTo(1292, 550); ctx.lineTo(1292, 447); ctx.lineTo(996, 442); ctx.lineTo(982, 547);
      ctx.lineTo(756, 538); ctx.lineTo(699, 435); ctx.lineTo(490, 426); ctx.lineTo(405, 496); ctx.lineTo(382, 496); ctx.closePath(); ctx.clip();
      layerContext.clearRect(0, 0, 1672, skyHeight);
      // The sun rises/sets with solar progress and is occluded by the same
      // buildings and moving clouds. The dusk/night plates retain their orb.
      const sunny = !night && config.phase !== "dusk" && !["overcast", "fog", "rain", "storm", "snow"].includes(config.scene);
      if (sunny) {
        const sx = 510 + config.progress * 735, sy = 215 - Math.sin(config.progress * Math.PI) * 275;
        const glow = layerContext.createRadialGradient(sx, sy, 4, sx, sy, 57);
        glow.addColorStop(0, "#ffe8ad60"); glow.addColorStop(1, "#ffe8ad00");
        layerContext.fillStyle = glow; layerContext.fillRect(sx - 57, sy - 57, 114, 114);
        layerContext.fillStyle = "#fff0cc"; layerContext.beginPath(); layerContext.arc(sx, sy, 8.5, 0, Math.PI * 2); layerContext.fill();
      }
      layerContext.globalAlpha = (night ? .5 : .4) + config.cloudCover / 100 * .44;
      for (let layer = 0; layer < 3; layer++) {
        const travel = (elapsed * (8 + Math.min(30, config.windSpeed) * .35 + layer * 5.5)) % 1100;
        for (let tile = -1; tile < 2; tile++) layerContext.drawImage(clouds, 380 + tile * 1100 + travel, -85 + layer * 76, 1100, 250);
      }
      layerContext.globalAlpha = 1;
      layerContext.globalCompositeOperation = "source-atop";
      layerContext.fillStyle = night ? "rgba(38,61,102,.42)" : ["dawn", "dusk", "afternoon"].includes(config.phase) ? "rgba(255,187,151,.2)" : "rgba(244,249,255,.12)";
      layerContext.fillRect(0, 0, 1672, skyHeight);
      layerContext.globalCompositeOperation = "destination-in";
      layerContext.drawImage(skyMask, 0, 0);
      layerContext.globalCompositeOperation = "source-over";
      ctx.drawImage(cloudLayer, 0, 0);
      ctx.globalAlpha = 1;
      // Maglev headlights move on the existing elevated waterfront corridor.
      const train = (elapsed * 22) % 480;
      ctx.fillStyle = night ? "#94efff" : "#d0e6e9";
      for (let car = 0; car < 4; car++) ctx.fillRect(850 + train + car * 5, 352 + (train + car * 5) * .115, 4, 1.7);
      if (wet) {
        const count = config.scene === "drizzle" ? 55 : config.scene === "storm" ? 240 : 140;
        ctx.strokeStyle = night ? "rgba(177,203,229,.29)" : "rgba(234,241,249,.42)";
        ctx.lineWidth = .7;
        for (let i = 0; i < count; i++) {
          const y = (seed(i + 1) * 570 + elapsed * (180 + seed(i + 33) * 100)) % 570;
          const x = 382 + ((seed(i + 3) * 1000 + elapsed * 16) % 1000);
          if (config.scene === "snow") { ctx.fillStyle = "#e1eaf1bb"; ctx.beginPath(); ctx.arc(x + Math.sin(elapsed + i) * 4, y, 1.1, 0, Math.PI * 2); ctx.fill(); }
          else { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 9 + i % 6); ctx.stroke(); }
        }
      }
      if (config.scene === "fog") { ctx.fillStyle = "#c9d6e34d"; ctx.fillRect(382, 160, 958, 390); }
      if (config.scene === "storm" && elapsed % 12 > 8 && elapsed % 12 < 8.12) {
        ctx.fillStyle = "rgba(205,224,255,.24)"; ctx.fillRect(382, 0, 960, 550);
      }
      ctx.restore();
      canvas!.dataset.motionTime = elapsed.toFixed(2);
      canvas!.dataset.cloudOffset = (elapsed * 13).toFixed(2);
      canvas!.dataset.cloudLayers = "3";
      canvas!.dataset.cloudCover = String(config.cloudCover);
      canvas!.dataset.sunVisible = String(sunny);
    };
    const tick = (now: number) => {
      frame = 0;
      if (last && settings.current.running && visible && !document.hidden) elapsed += Math.min(.08, (now - last) / 1000);
      last = now; render();
      if (settings.current.running && visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const update = () => { cancelAnimationFrame(frame); frame = 0; last = 0; render(); if (settings.current.running && visible && !document.hidden) frame = requestAnimationFrame(tick); };
    redraw.current = update;
    const resize = () => { canvas.width = Math.min(1672, Math.round(canvas.clientWidth * Math.min(1.5, devicePixelRatio))); canvas.height = Math.round(canvas.width * 941 / 1672); update(); };
    const observer = new ResizeObserver(resize); observer.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }); intersection.observe(canvas);
    document.addEventListener("visibilitychange", update); resize();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); intersection.disconnect(); document.removeEventListener("visibilitychange", update); daylight.onload = null; redraw.current = null; };
  }, []);
  return <canvas ref={canvasRef} className={styles.windowMotion} aria-hidden="true" data-window-motion />;
}

export default function WindowStudio({ locale, weather, onSwitchTheme }: Props) {
  const en = locale === "en";
  const { mode, setMode, weatherMode, setWeatherMode, phase, scene, preview } = useStudioAtmosphere(weather);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [lamp, setLamp] = useState(75);
  const [rgb, setRgb] = useState("wave");
  const [robot, setRobot] = useState("auto");
  const [laptop, setLaptop] = useState("code");
  const [clockMode, setClockMode] = useState("live");
  const [customTime, setCustomTime] = useState("20:45:00");
  const [customClockStarted, setCustomClockStarted] = useState<number | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches); sync(); query.addEventListener("change", sync);
    let timer: number;
    const tick = () => { const instant = Date.now(); setNow(instant); timer = window.setTimeout(tick, 1000 - instant % 1000); };
    timer = window.setTimeout(tick, 0);
    return () => { clearTimeout(timer); query.removeEventListener("change", sync); };
  }, []);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (settingsOpen && !dialog?.open) dialog?.showModal();
    if (!settingsOpen && dialog?.open) dialog.close();
  }, [settingsOpen]);
  const imagePhase = phasePlate(phase);
  const progress = solarProgress(phase, mode === "auto" ? weather.now : null, weather.weather?.sunrise, weather.weather?.sunset);
  const cloudCover = weatherMode === "auto" ? weather.weather?.cloudCover ?? 55 : scene === "clear" ? 15 : scene === "overcast" || scene === "storm" ? 95 : 75;
  const running = !paused && !reduced;
  const [manualHours, manualMinutes, manualSeconds = 0] = customTime.split(":").map(Number);
  const customElapsed = now !== null && customClockStarted !== null ? Math.max(0, Math.floor((now - customClockStarted) / 1000)) : 0;
  const seconds = (manualHours * 3600 + manualMinutes * 60 + manualSeconds + customElapsed) % 86400;
  const customDisplay = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(value => String(value).padStart(2, "0")).join(":"); // taste-skill-ignore: zero padding is required for the HH:MM:SS clock.
  const time = clockMode === "custom" ? customDisplay : now ? new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: weather.timeZone }).formatToParts(now).filter(part => ["hour", "minute", "second"].includes(part.type)).map(part => part.value).join(":") : "--:--:--";
  const date = now ? new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "short", timeZone: weather.weather?.timezone }).format(now) : "";
  const selectId = "panorama-studio-settings";
  return (
    <section className={styles.studio} data-studio-theme="panorama" data-phase={phase} data-weather={scene} data-preview={preview} data-running={running} data-rgb={rgb} data-robot={robot} data-laptop={laptop} style={{ "--lamp": lamp / 100 } as CSSProperties} aria-label={en ? "Interactive panorama workspace" : "Ruang kerja panorama interaktif"}>
      <div className={styles.scene}>
        <div className={styles.plates} aria-hidden="true">
          {(["day", "sunset", "night"] as const).map(variant => <Image key={variant} src={`/images/home/panorama-studio-${variant}.webp`} width={1672} height={941} alt="" className={styles.plate} data-active={imagePhase === variant} sizes="(max-width: 760px) 100vw, 1400px" />)}
        </div>
        <StudioWater phase={phase} scene={scene} running={running} />
        <StudioBoats phase={phase} scene={scene} running={running} />
        <StudioBuildingLights phase={phase} scene={scene} running={running} />
        <StudioFacadeVideo phase={phase} scene={scene} running={running} />
        <WindowMotion phase={phase} scene={scene} running={running} progress={progress} cloudCover={cloudCover} windSpeed={weather.weather?.windSpeed ?? 12} />
        <span className={styles.weatherShade} aria-hidden="true" />
        <span className={styles.phaseLight} aria-hidden="true" />
        <span className={styles.lampDarkness} aria-hidden="true" />
        <span className={styles.lampPool} aria-hidden="true" />
        <span className={styles.lampBulbDim} aria-hidden="true" />
        <StudioKeyboard phase={phase} scene={scene} running={running} mode={rgb} locale={locale} onChange={() => setRgb(value => { const modes = ["wave", "spectrum", "cyan", "amber", "off"]; return modes[(modes.indexOf(value) + 1) % modes.length]; })} />
        <div className={styles.robotShadow} aria-hidden="true" />
        <StudioRobot mode={robot} running={running} locale={locale} onWave={() => setRobot(value => value === "wave" ? "auto" : "wave")} />
        <StudioMug phase={phase} />
        <StudioCoffeeSteam phase={phase} scene={scene} running={running} />
        <StudioMouse phase={phase} scene={scene} running={running} locale={locale} />
        <StudioLaptop mode={laptop} running={running} reducedMotion={reduced} locale={locale} onChange={() => setLaptop(value => value === "code" ? "globe" : value === "globe" ? "off" : "code")} />
        <button type="button" className={styles.clock} onClick={() => setSettingsOpen(true)} aria-label={`${en ? "Clock settings" : "Atur jam"}: ${time}`}><time dateTime={time.includes("--") ? undefined : time}>{time}</time><small>{weather.locationName ?? weather.timeZone.split("/").pop()?.replaceAll("_", " ")}</small></button>
        <button type="button" className={styles.lampHotspot} onClick={() => setLamp(value => value ? 0 : 75)} aria-pressed={lamp > 0} aria-label={en ? "Toggle desk lamp" : "Nyalakan atau matikan lampu meja"} />
        <div className={styles.intro}>
          <Image src="/images/logo.png" width={965} height={400} alt="IFA — Ilham Firman Ashari" className={styles.logo} />
          <h1>Ilham Firman Ashari</h1>
          <p>{en ? "Informatics lecturer at ITERA. Exploring cybersecurity, IoT, and artificial intelligence." : "Dosen Teknik Informatika ITERA. Meneliti keamanan siber, IoT, dan kecerdasan buatan."}</p>
          <Link href="/about">{en ? "Explore my profile" : "Jelajahi profil saya"}<ArrowRight size={18} /></Link>
        </div>
        <StudioToolbar locale={locale} phase={phase} scene={scene} preview={preview} paused={paused} onPause={() => setPaused(value => !value)} onTheme={onSwitchTheme} onSettings={() => setSettingsOpen(true)} />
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
          <label>{en ? "Clock mode" : "Mode jam"}<select value={clockMode} onChange={event => { setCustomClockStarted(Date.now()); setClockMode(event.target.value); }}><option value="live">{en ? "Live local clock" : "Jam lokal langsung"}</option><option value="custom">{en ? "Set manually" : "Atur manual"}</option></select></label>
          <label>{en ? "Custom clock time" : "Waktu jam manual"}<input type="time" step="1" value={customTime} disabled={clockMode !== "custom"} onChange={event => { setCustomClockStarted(Date.now()); setCustomTime(event.target.value || "00:00:00"); }} /></label>
        </div>
        <p className={styles.settingsNote}>{date} · {en ? "Automatic scenery follows local sunrise, sunset, and weather." : "Pemandangan otomatis mengikuti matahari terbit, terbenam, dan cuaca setempat."}</p>
        <button type="button" className={styles.done} onClick={() => setSettingsOpen(false)}>{en ? "Enjoy the view" : "Nikmati pemandangan"}<ArrowRight size={17} /></button>
      </dialog>
    </section>
  );
}
