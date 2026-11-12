"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { RainIntensity, WeatherScene } from "@/lib/local-weather";
import type { FrameClock } from "../render-clock";
import { FLIGHT_STAGE } from "./use-pilot-flight";
import { FLIGHT_CLOUDS, FLIGHT_LIMITS, type PilotState } from "./cockpit-flight";
import type { FlightAtmosphere } from "./use-flight-atmosphere";
import styles from "./AboutCockpit.module.css";

type Bead = { x: number; y: number; radius: number; born: number };
type Runner = { x: number; y: number; radius: number; wobble: number; trail: number[] };
/** Drops arriving per second on the whole canopy, by weather. */
const ARRIVALS = (scene: WeatherScene, intensity: RainIntensity) => scene === "storm" ? 260 : scene === "drizzle" ? 45 : scene === "rain" ? (intensity === "heavy" ? 190 : intensity === "light" ? 70 : 120) : 0;
const MAX_BEADS = 420, MAX_RUNNERS = 46, TRAIL = 16;

let lens: HTMLCanvasElement | null = null;
/** One water drop seen from inside: dark under its upper edge, bright where it gathers the sky below. */
function lensSprite() {
  if (lens) return lens;
  lens = document.createElement("canvas"); lens.width = lens.height = 48;
  const ctx = lens.getContext("2d")!, body = ctx.createRadialGradient(24, 20, 2, 24, 24, 23);
  body.addColorStop(0, "rgba(16,24,36,.34)"); body.addColorStop(0.55, "rgba(130,155,185,.16)"); body.addColorStop(0.9, "rgba(222,234,248,.4)"); body.addColorStop(1, "rgba(222,234,248,0)");
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(24, 24, 23, 0, Math.PI * 2); ctx.fill();
  const lower = ctx.createLinearGradient(0, 20, 0, 46);
  lower.addColorStop(0, "rgba(240,247,255,0)"); lower.addColorStop(1, "rgba(240,247,255,.78)");
  ctx.fillStyle = lower; ctx.beginPath(); ctx.arc(24, 24, 19, 0, Math.PI); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(17, 15, 2.6, 0, Math.PI * 2); ctx.fill();
  return lens;
}

/**
 * Rain on the outside of the canopy, seen from the cockpit. Drops land as
 * beads; small ones cling, larger ones are driven by the airflow, which
 * streams away from the nose: up and out over the glass, faster with airspeed.
 * A moving drop sweeps up the beads in its path and leaves a thin track of
 * water that thins and breaks into droplets. At low speed gravity has its say
 * and drops also run downward. The layer sits under the cockpit frame, so the
 * frame masks it, and it only wets while the aircraft is below the cloud tops.
 */
export function CanopyRain({ scene, intensity, flightRef, clock, atmosphere }: { scene: WeatherScene; intensity: RainIntensity; flightRef: RefObject<PilotState>; clock: FrameClock; atmosphere: FlightAtmosphere }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let width = 1, height = 1, ratio = 1, vanish = 0.68, seed = 20261111, arrivals = 0;
    const beads: Bead[] = [], runners: Runner[] = [];
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const resize = () => {
      width = Math.max(1, canvas.clientWidth); height = Math.max(1, canvas.clientHeight); ratio = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      vanish = parseFloat(getComputedStyle(canvas).getPropertyValue("--flight-vanish-x")) || 0.68;
      clock.invalidate();
    };
    const observer = new ResizeObserver(resize); observer.observe(canvas); resize();
    const sprite = lensSprite();
    const removeStage = clock.add(FLIGHT_STAGE.hud - 1, ({ dt, report }) => {
      const pilot = flightRef.current, state = atmosphere.state, now = pilot.elapsed;
      // Relative wind: 0 at a slow pass, 1 at full speed.
      const airflow = Math.max(0, Math.min(1, (pilot.speed - FLIGHT_LIMITS.minSpeed) / (FLIGHT_LIMITS.maxSpeed - FLIGHT_LIMITS.minSpeed)));
      const wet = pilot.altitude < FLIGHT_CLOUDS.top ? Math.min(1, (FLIGHT_CLOUDS.top - pilot.altitude) / 3000) : 0;
      // The air parts just below the nose: every drop is pushed away from that point.
      const sourceX = width * vanish, sourceY = height * 0.66, scale = Math.max(0.8, height / 520);
      const flow = (x: number, y: number) => {
        const dx = x - sourceX, dy = y - sourceY, away = Math.hypot(dx, dy) || 1;
        // Mostly along the airflow at speed; gravity shows only when slow.
        const fx = dx / away * (0.25 + airflow * 1.9), fy = dy / away * (0.25 + airflow * 1.9) + (1 - airflow) * 0.55, size = Math.hypot(fx, fy) || 1;
        return { x: fx / size, y: fy / size, pace: (70 + airflow * 620) * (0.45 + away / height) };
      };
      if (dt > 0) {
        arrivals += ARRIVALS(scene, intensity) * wet * dt * (width * height) / (900 * 500);
        while (arrivals >= 1) {
          arrivals--;
          const bead = { x: random() * width, y: random() * height, radius: (1.4 + random() ** 2.2 * 4.2) * scale, born: now };
          if (beads.length >= MAX_BEADS) beads.shift();
          beads.push(bead);
        }
        // Beads fatten as more rain lands on them; a heavy bead lets go and becomes a runner.
        for (let i = beads.length - 1; i >= 0; i--) {
          const bead = beads[i];
          bead.radius += dt * (0.12 + airflow * 0.2) * wet;
          const loose = bead.radius > (5 - airflow * 1.5) * scale || (now - bead.born > 5 + random() * 14);
          if (loose && runners.length < MAX_RUNNERS && bead.radius > 2.6 * scale) { runners.push({ x: bead.x, y: bead.y, radius: bead.radius, wobble: random() * 6.28, trail: [] }); beads.splice(i, 1); }
          else if (now - bead.born > 26) beads.splice(i, 1);
        }
        for (let i = runners.length - 1; i >= 0; i--) {
          const runner = runners[i], wind = flow(runner.x, runner.y);
          // Bigger drops travel faster; all of them weave a little, as water does on glass.
          const pace = wind.pace * (0.5 + runner.radius / 6), weave = Math.sin(now * 5 + runner.wobble + runner.y * 0.03) * 0.28;
          runner.trail.push(runner.x, runner.y); if (runner.trail.length > TRAIL * 2) runner.trail.splice(0, 2);
          runner.x += (wind.x - wind.y * weave) * pace * dt; runner.y += (wind.y + wind.x * weave) * pace * dt;
          for (let j = beads.length - 1; j >= 0; j--) {
            const bead = beads[j];
            // A runner swallows the beads it meets and grows with them.
            if (Math.abs(bead.x - runner.x) < runner.radius + bead.radius && Math.abs(bead.y - runner.y) < runner.radius + bead.radius) { runner.radius = Math.min(9 * scale, Math.hypot(runner.radius, bead.radius * 0.7)); beads.splice(j, 1); }
          }
          // Its wet track breaks into a few tiny droplets behind it.
          if (random() < dt * 5 && beads.length < MAX_BEADS && runner.trail.length > 6) beads.push({ x: runner.trail[0], y: runner.trail[1], radius: (1 + random() * 0.9) * scale, born: now });
          runner.radius -= dt * 0.35 * scale;
          if (runner.radius < 1.3 * scale || runner.x < -30 || runner.x > width + 30 || runner.y < -30 || runner.y > height + 30) runners.splice(i, 1);
        }
        // Out of the rain the glass dries from the airflow.
        if (!wet || !ARRIVALS(scene, intensity)) { if (beads.length) beads.splice(0, Math.ceil(beads.length * dt * 0.8)); }
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height);
      // Drops are lit by the sky behind them: dim at night, bright for an instant in lightning.
      const light = Math.min(1, 0.34 + state.day * 0.56 + state.twilight * 0.2 + state.flash * 0.9);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (const runner of runners) {
        const points = runner.trail;
        for (let i = 2; i < points.length; i += 2) {
          const age = i / points.length;
          ctx.strokeStyle = `rgba(214,228,243,${(0.05 + age * 0.2) * light})`; ctx.lineWidth = runner.radius * (0.25 + age * 0.75);
          ctx.beginPath(); ctx.moveTo(points[i - 2], points[i - 1]); ctx.lineTo(points[i], points[i + 1]); ctx.stroke();
        }
      }
      const draw = (x: number, y: number, radius: number, stretch: number, alpha: number) => {
        const wind = flow(x, y);
        // Airflow drags each drop out along its direction of travel.
        ctx.setTransform(ratio, 0, 0, ratio, x * ratio, y * ratio); ctx.rotate(Math.atan2(wind.y, wind.x) - Math.PI / 2);
        ctx.globalAlpha = alpha; ctx.drawImage(sprite, -radius, -radius * stretch, radius * 2, radius * 2 * stretch);
      };
      for (const bead of beads) draw(bead.x, bead.y, bead.radius, 1 + airflow * 0.5, Math.min(1, (now - bead.born) * 6) * light * 0.9);
      for (const runner of runners) draw(runner.x, runner.y, runner.radius, 1.25 + airflow * 1.1, light);
      ctx.globalAlpha = 1;
      if (report) { canvas.dataset.beads = String(beads.length); canvas.dataset.runners = String(runners.length); canvas.dataset.airflow = airflow.toFixed(2); canvas.dataset.wet = wet.toFixed(2); }
    });
    return () => { observer.disconnect(); removeStage(); };
  }, [scene, intensity, flightRef, clock, atmosphere]);
  return <canvas ref={canvasRef} className={styles.canopyRain} aria-hidden="true" data-canopy-rain />;
}
