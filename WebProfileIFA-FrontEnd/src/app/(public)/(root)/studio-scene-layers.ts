"use client";

import { createContext, useContext, useEffect, useRef, type CSSProperties } from "react";
import type { SolarPhase } from "@/lib/solar-phase";
import type { WeatherScene } from "@/lib/local-weather";
import type { FrameClock, RenderTier } from "./render-clock";

export type LayerProps = { phase: SolarPhase; scene: WeatherScene };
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

/** The window opening on the plate, minus the plant and the laptop standing in front of it. */
export const WINDOW_OPENING = "M382 0 L1340 0 L1340 550 L1292 550 L1292 447 L996 442 L982 547 L756 538 L699 435 L490 426 L405 496 L382 496 Z";

export const StudioClockContext = createContext<FrameClock | null>(null);
/** 2D layers keep their established sharpness on High/Medium and drop to 1x on Low. */
const studioPixelRatio = (tier: RenderTier) => Math.min(devicePixelRatio || 1, tier === "low" ? 1 : 1.5);
type LayerOptions = { animated?: boolean; maxWidth?: number; everyVsync?: boolean };
type LayerDraw = (ctx: CanvasRenderingContext2D, elapsed: number, canvas: HTMLCanvasElement, report: boolean) => void;

/**
 * Each object owns its canvas; the studio's shared clock decides when animated
 * layers paint, so every layer presents the same instant on the same vsync.
 * `redrawKey` lists the inputs that require a fresh static frame while paused.
 */
export function useStudioLayer(view: LayerView, draw: LayerDraw, redrawKey: string, { animated = true, maxWidth, everyVsync = false }: LayerOptions = {}) {
  const clock = useContext(StudioClockContext);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  const redraw = useRef<(() => void) | null>(null);
  // A new draw closure is picked up by the next paint; it never restarts timing.
  useEffect(() => { drawRef.current = draw; });
  useEffect(() => { redraw.current?.(); }, [redrawKey]);
  const { x, y, width, height } = view;
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let elapsed = clock?.elapsed ?? 0;
    const paint = (report: boolean) => {
      const scale = canvas.width / width;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
      ctx.save(); drawRef.current(ctx, elapsed, canvas, report); ctx.restore();
      if (report) canvas.dataset.objectTime = elapsed.toFixed(2);
    };
    redraw.current = () => { elapsed = clock?.elapsed ?? elapsed; paint(true); };
    const resize = () => {
      const ratio = studioPixelRatio(clock?.tier ?? "medium");
      canvas.width = Math.max(1, Math.min(maxWidth ?? Infinity, Math.round(canvas.clientWidth * ratio)));
      canvas.height = Math.max(1, Math.round(canvas.width * height / width)); redraw.current?.();
    };
    const sizeObserver = new ResizeObserver(resize); sizeObserver.observe(canvas); resize();
    const removeTier = clock?.onTier(resize);
    const removeStage = animated ? clock?.add(0, frame => { elapsed = frame.elapsed; paint(frame.report); }, { everyVsync }) : undefined;
    return () => { sizeObserver.disconnect(); removeTier?.(); removeStage?.(); redraw.current = null; };
  }, [x, y, width, height, clock, animated, maxWidth, everyVsync]);
  return { canvasRef, redraw };
}

/** Project a fixed-size element onto four plate corners (TL, TR, BR, BL) with one matrix3d. */
export function quadProjection(corners: readonly (readonly [number, number])[], width: number, height: number, scale: number) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = corners.map(([x, y]) => [x * scale, y * scale]);
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const divisor = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / divisor;
  const h = (dx1 * dy3 - dx3 * dy1) / divisor;
  return [
    (x1 - x0 + g * x1) / width, (y1 - y0 + g * y1) / width, 0, g / width,
    (x3 - x0 + h * x3) / height, (y3 - y0 + h * y3) / height, 0, h / height,
    0, 0, 1, 0, x0, y0, 0, 1,
  ];
}

let river: Path2D | null = null;
/** River contour follows the banks; foreground buildings and the laptop are excluded. Built once. */
export function riverContour() {
  // Leave the near bank in the photograph, including both tower roofs
  // (x 658–681 and 750–804) and the piers projecting from the far bank.
  return river ??= new Path2D([
    "M640 339 H763 L813 362 L875 375 L937 388 L1005 401 L1080 415",
    "L1156 427 L1164 437 L1286 452 L1339 462 V476 L1296 472 V445",
    "L993 438 L982 510 L955 499 L922 493 L884 490 L843 474 L806 462",
    "L805 405 L793 404 L791 395 L770 392 L765 400 L748 403 L747 439",
    "L731 432 L726 421 L696 409 L683 407 L682 369 L666 365 L655 370",
    "L646 369 L640 365 Z",
  ].join(" "));
}

/** Fade inside the bank only. The unmodified plate supplies the last few pixels. */
export function riverMask(view: LayerView) {
  const mask = document.createElement("canvas");
  mask.width = view.width;
  mask.height = view.height;
  const ctx = mask.getContext("2d")!;
  ctx.translate(-view.x, -view.y);
  ctx.fillStyle = "#fff";
  ctx.fill(riverContour());
  ctx.globalCompositeOperation = "destination-out";
  ctx.lineJoin = "round";
  for (let radius = 10; radius >= 1; radius--) {
    ctx.lineWidth = radius * 2;
    ctx.globalAlpha = 1 / radius;
    ctx.stroke(riverContour());
  }
  return mask;
}
