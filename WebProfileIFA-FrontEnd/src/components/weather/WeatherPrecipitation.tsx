"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import type { RainIntensity, WeatherScene } from "@/lib/local-weather";
import styles from "./WeatherPrecipitation.module.css";

type Props = { scene: WeatherScene; intensity: RainIntensity; windSpeed?: number | null; paused?: boolean; className?: string };

/** Deterministic near/far drops keep hydration stable and give rain depth.
 * Tracks are as tall as the actual scene, including tall phone layouts.
 */
export function WeatherPrecipitation({ scene, intensity, windSpeed, paused = false, className = "" }: Props) {
  const root = useRef<HTMLSpanElement>(null);
  const wet = ["drizzle", "rain", "storm", "snow"].includes(scene);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let visible = true;
    const update = () => { element.dataset.paused = String(paused || document.hidden || !visible); };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
    observer.observe(element);
    document.addEventListener("visibilitychange", update);
    update();
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", update); };
  }, [wet, paused]);
  if (!wet) return null;
  const snow = scene === "snow";
  const drizzle = scene === "drizzle";
  const count = snow ? 40 : drizzle ? 72 : intensity === "heavy" ? 152 : intensity === "moderate" ? 100 : 64;
  const duration = snow ? 6 : drizzle ? 1.65 : intensity === "heavy" ? .48 : .78;
  const drift = Math.min(drizzle ? 7 : 18, 2 + (windSpeed ?? 8) * .35);
  return (
    <span ref={root} className={`${styles.precipitation} ${className}`} data-precipitation={scene} data-intensity={intensity} aria-hidden="true" style={{ "--rain-drift": `${-drift}cqw`, "--rain-angle": `${drift * .6}deg` } as CSSProperties}>
      {Array.from({ length: count }, (_, i) => <i key={i} className={styles.track} data-depth={i % 3 === 0 ? "near" : "far"} style={{
        left: `${((i * 61.803 + 7) % 112) - 2}%`,
        "--drop-duration": `${(duration * (1 + (i % 7) * .12)).toFixed(3)}s`,
        "--drop-delay": `${(-((i * .379) % 7)).toFixed(3)}s`,
        "--drop-length": drizzle ? `${.45 + i % 5 * .16}` : `${1.1 + i % 7 * .4}`,
        "--drop-opacity": (drizzle ? .4 : .32) + i % 5 * .1,
        "--still-y": `${(i * 43.7) % 95}%`,
      } as CSSProperties}><b /></i>)}
      {intensity === "heavy" && <span className={styles.rainMist} />}
    </span>
  );
}
