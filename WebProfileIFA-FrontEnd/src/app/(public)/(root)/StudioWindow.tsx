"use client";

import { type RefObject, useEffect, useRef } from "react";
import type { RainIntensity, WeatherScene } from "@/lib/local-weather";
import type { FrameClock } from "./render-clock";
import styles from "./StudioWindow.module.css";
import type { WindowPlate } from "./window-geometry";
import { WindowController, windowModeFor } from "./window-renderer";

/**
 * The Bandar Lampung window as real glass: frame depth, room reflection and
 * the weather outside, drawn by {@link WindowController} on the studio clock.
 */
export function StudioWindow({
  clock,
  plates,
  plate,
  scene,
  intensity,
  cloudCover = null,
  windSpeed = null,
  reducedMotion,
}: {
  clock: FrameClock;
  /** The element that holds the plate images (each tagged with data-plate-name). */
  plates: RefObject<HTMLElement | null>;
  plate: WindowPlate;
  scene: WeatherScene;
  intensity: RainIntensity;
  /** Live readings only (null while loading, failed, stale or previewing): %, km/h. */
  cloudCover?: number | null;
  windSpeed?: number | null;
  reducedMotion: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<WindowController | null>(null);

  useEffect(() => {
    if (!canvas.current || !plates.current) return;
    let made: WindowController;
    try {
      made = new WindowController({ canvas: canvas.current, plates: plates.current, clock });
    } catch {
      return;
    }
    controller.current = made;
    return () => {
      made.dispose();
      controller.current = null;
    };
  }, [clock, plates]);

  useEffect(() => controller.current?.setMotion(!reducedMotion), [reducedMotion]);
  useEffect(
    () => controller.current?.setWeather(windowModeFor(scene), intensity),
    [scene, intensity],
  );
  useEffect(() => controller.current?.setPlate(plate), [plate]);
  useEffect(() => controller.current?.setLive(cloudCover, windSpeed), [cloudCover, windSpeed]);

  return <canvas ref={canvas} className={styles.window} aria-hidden="true" />;
}
