"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import type { StudioCopy } from "@/i18n/dictionary/studio";
import type { FrameClock } from "./render-clock";
import { type ShelfMode, setDeskSettings } from "./desk-settings";
import { ShelfLight } from "./shelf-light";
import styles from "./StudioShelf.module.css";

/**
 * The left shelf's amber wire globe and blue cloud neon as switchable lights
 * (click to toggle; brightness and Steady / Blink / Pulse / Flicker in
 * "Atur studio"). See {@link ShelfLight}.
 */
export function StudioShelf({
  clock,
  plates,
  plate,
  amber,
  cloud,
  speed,
  reducedMotion,
  copy,
}: {
  clock: FrameClock;
  plates: RefObject<HTMLElement | null>;
  plate: string;
  amber: { on: boolean; level: number; mode: ShelfMode };
  cloud: { on: boolean; level: number; mode: ShelfMode };
  /** Speed of the light modes, 0.5..1.5. */
  speed: number;
  reducedMotion: boolean;
  copy: StudioCopy["net"];
}) {
  const dim = useRef<HTMLCanvasElement>(null);
  const add = useRef<HTMLCanvasElement>(null);
  const amberMod = useRef<HTMLCanvasElement>(null);
  const cloudMod = useRef<HTMLCanvasElement>(null);
  const breath = useRef<HTMLCanvasElement>(null);
  const symbol = useRef<HTMLCanvasElement>(null);
  const hover = useRef<HTMLCanvasElement>(null);
  const light = useRef<ShelfLight | null>(null);
  const [hovered, setHovered] = useState<"amber" | "cloud" | null>(null);

  useEffect(() => {
    if (
      !dim.current ||
      !add.current ||
      !amberMod.current ||
      !cloudMod.current ||
      !breath.current ||
      !symbol.current ||
      !hover.current ||
      !plates.current
    )
      return;
    const made = new ShelfLight({
      dim: dim.current,
      add: add.current,
      amberMod: amberMod.current,
      cloudMod: cloudMod.current,
      breath: breath.current,
      symbol: symbol.current,
      hover: hover.current,
      plates: plates.current,
      clock,
    });
    light.current = made;
    return () => {
      made.dispose();
      light.current = null;
    };
  }, [clock, plates]);
  useEffect(() => light.current?.setPlate(plate), [plate]);
  useEffect(() => light.current?.setMotion(!reducedMotion), [reducedMotion]);
  useEffect(() => {
    light.current?.setTargets(amber.on ? amber.level : 0, cloud.on ? cloud.level : 0);
  }, [amber.on, amber.level, cloud.on, cloud.level]);
  useEffect(
    () => light.current?.setModes(amber.mode, cloud.mode, speed),
    [amber.mode, cloud.mode, speed],
  );

  return (
    <>
      <canvas ref={dim} className={styles.dim} data-idle="true" aria-hidden="true" />
      <canvas ref={add} className={styles.add} data-idle="true" aria-hidden="true" />
      <canvas
        ref={amberMod}
        className={styles.mod}
        data-idle="true"
        data-shelf-mod="amber"
        aria-hidden="true"
      />
      <canvas
        ref={cloudMod}
        className={styles.mod}
        data-idle="true"
        data-shelf-mod="cloud"
        aria-hidden="true"
      />
      <canvas
        ref={breath}
        className={styles.glow}
        data-idle="true"
        data-hover={hovered === "cloud" && cloud.on}
        aria-hidden="true"
      />
      <canvas
        ref={symbol}
        className={styles.glow}
        data-idle="true"
        data-shelf-symbol
        aria-hidden="true"
      />
      <canvas
        ref={hover}
        className={styles.hover}
        data-idle="true"
        data-active={hovered === "amber" && amber.on}
        aria-hidden="true"
      />
      <button
        type="button"
        className={styles.amber}
        aria-pressed={amber.on}
        aria-label={amber.on ? copy.amberOff : copy.amberOn}
        title={copy.amber}
        data-shelf-amber
        onPointerEnter={() => setHovered("amber")}
        onPointerLeave={() => setHovered(null)}
        onClick={() => setDeskSettings({ amberOn: !amber.on })}
      />
      <button
        type="button"
        className={styles.cloud}
        aria-pressed={cloud.on}
        aria-label={cloud.on ? copy.cloudOff : copy.cloudOn}
        title={copy.cloud}
        data-shelf-cloud
        onPointerEnter={() => setHovered("cloud")}
        onPointerLeave={() => setHovered(null)}
        onClick={() => setDeskSettings({ cloudOn: !cloud.on })}
      />
    </>
  );
}
