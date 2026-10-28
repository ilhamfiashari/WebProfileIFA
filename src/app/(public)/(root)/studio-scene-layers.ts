"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import type { SolarPhase } from "@/lib/solar-phase";
import type { WeatherScene } from "@/lib/local-weather";

export type LayerProps = { phase: SolarPhase; scene: WeatherScene; running: boolean };
export type PlateName = "day" | "sunset" | "night";
export type PlateSet = Record<PlateName, HTMLImageElement>;
export type LayerView = { x: number; y: number; width: number; height: number };
const imageCache: Partial<Record<PlateName, Promise<HTMLImageElement>>> = {};
export const phasePlate = (phase: SolarPhase): PlateName => phase === "night" ? "night" : phase === "dusk" ? "sunset" : "day";
export const sceneSeed = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export function loadStudioPlates(): Promise<PlateSet> {
  return Promise.all((["day", "sunset", "night"] as const).map(name => {
    imageCache[name] ??= new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new window.Image();
      image.onload = () => resolve(image);
      image.onerror = () => { delete imageCache[name]; reject(new Error("Studio plate unavailable")); };
      image.src = `/images/home/panorama-studio-${name}.webp`;
    });
    return imageCache[name]!.then(image => [name, image] as const);
  })).then(entries => Object.fromEntries(entries) as PlateSet);
}

export function useStudioPlates(ready: (plates: PlateSet) => void) {
  const refresh = useRef(ready);
  useEffect(() => { refresh.current = ready; }, [ready]);
  useEffect(() => {
    let active = true;
    void loadStudioPlates().then(value => { if (active) refresh.current(value); }).catch(() => { /* Preserve the photographic fallback. */ });
    return () => { active = false; };
  }, []);
}

export function layerStyle(view: LayerView): CSSProperties {
  return { left: `${view.x / 1672 * 100}%`, top: `${view.y / 941 * 100}%`, width: `${view.width / 1672 * 100}%`, height: `${view.height / 941 * 100}%` };
}

/** Each object owns its canvas and lifetime, with identical pause/visibility rules. */
export function useStudioLayer(
  view: LayerView,
  running: boolean,
  draw: (ctx: CanvasRenderingContext2D, elapsed: number, canvas: HTMLCanvasElement) => void,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const current = useRef({ running, draw });
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => { current.current = { running, draw }; redraw.current?.(); }, [running, draw]);
  const { x, y, width, height } = view;
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let elapsed = 0, frame = 0, previous = 0, sampled = 0, visible = true;
    const paint = () => {
      const scale = canvas.width / width;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
      ctx.save(); current.current.draw(ctx, elapsed, canvas); ctx.restore();
      canvas.dataset.objectTime = elapsed.toFixed(2);
    };
    const tick = (now: number) => {
      frame = 0;
      if (previous) elapsed += Math.min(.1, (now - previous) / 1000);
      previous = now;
      if (now - sampled >= 1000 / 30) { paint(); sampled = now; }
      if (current.current.running && visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const update = () => {
      cancelAnimationFrame(frame); previous = 0; paint();
      if (current.current.running && visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    redraw.current = update;
    const resize = () => {
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 1.5)));
      canvas.height = Math.max(1, Math.round(canvas.width * height / width)); update();
    };
    const sizeObserver = new ResizeObserver(resize); sizeObserver.observe(canvas);
    const visibilityObserver = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }); visibilityObserver.observe(canvas);
    document.addEventListener("visibilitychange", update); resize();
    return () => { cancelAnimationFrame(frame); sizeObserver.disconnect(); visibilityObserver.disconnect(); document.removeEventListener("visibilitychange", update); redraw.current = null; };
  }, [x, y, width, height]);
  return { canvasRef, redraw };
}

/** River contour follows the banks; foreground buildings and the laptop are excluded. */
export function riverContour() {
  return new Path2D("M650 343 L728 340 L804 344 L880 355 L960 366 L1040 383 L1120 397 L1200 414 L1285 432 L1340 449 L1340 480 L1294 478 L1292 449 L995 442 L983 523 L957 516 L918 499 L871 480 L825 462 L793 445 L766 430 L758 400 L739 395 L715 392 L692 386 L650 369 Z");
}
