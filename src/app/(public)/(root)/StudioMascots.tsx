"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import type { StudioCopy } from "@/i18n/dictionary/studio";
import type { DeskPlate } from "./desk-renderer";
import type { DeskSettings } from "./desk-settings";
import type { RobotController } from "./mascot-robot";
import type { FrameClock } from "./render-clock";
import styles from "./StudioMascots.module.css";

const PLATE_W = 1774;
const PLATE_H = 887;
const pct = (value: number, total: number) => `${((value / total) * 100).toFixed(3)}%`;

/**
 * The flying IFA robot of the classic studio: its own small three.js canvas
 * over the wall above the CRT (loaded lazily once the page is idle), and a
 * focusable click target that follows it.
 *
 * Double-clicking in the scene (mouse or pen; not touch, where a double tap
 * would also fire the tap targets twice) sends the robot there; it follows
 * the pointer for a few seconds and Esc sends it back. The second click of a
 * double-click is swallowed, so toggles (lamp, shelf lights, popovers) fire
 * once, and the double-click selects no text.
 */
export function StudioMascots({
  clock,
  plates,
  plate,
  settings,
  powerOn,
  amber,
  reducedMotion,
  copy,
}: {
  clock: FrameClock;
  plates: RefObject<HTMLElement | null>;
  plate: DeskPlate;
  settings: DeskSettings;
  powerOn: boolean;
  amber: boolean;
  reducedMotion: boolean;
  copy: StudioCopy["mascots"];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hit = useRef<HTMLButtonElement>(null);
  const robot = useRef<RobotController | null>(null);
  const [ready, setReady] = useState(false);
  const motion = settings.robotMotion && !reducedMotion;
  const latest = useRef({ plate, settings, powerOn, amber, motion });
  useEffect(() => {
    latest.current = { plate, settings, powerOn, amber, motion };
  });

  useEffect(() => {
    let cancelled = false;
    let made: RobotController | null = null;
    const start = () => {
      import("./mascot-robot")
        .then(({ RobotController: Controller }) => {
          if (cancelled || !canvas.current) return;
          try {
            made = new Controller({
              canvas: canvas.current,
              clock,
              onRect: (x0, y0, x1, y1) => {
                const el = hit.current;
                if (!el) return;
                el.style.left = pct(x0, PLATE_W);
                el.style.top = pct(y0, PLATE_H);
                el.style.width = pct(x1 - x0, PLATE_W);
                el.style.height = pct(y1 - y0, PLATE_H);
              },
              onContextLost: () => setReady(false),
            });
          } catch {
            return;
          }
          robot.current = made;
          const { plate: p, settings: s, powerOn: on, amber: a, motion: m } = latest.current;
          made.setPlate(p);
          made.setLamp(s.lampOn ? s.lampLevel : 0, s.lampTone);
          made.setCrt(on, a);
          made.setPatrol(s.robotPatrol);
          made.setFollowEnabled(s.robotFollow);
          made.setMotion(m);
          setReady(true);
        })
        .catch(() => {});
    };
    const idle = "requestIdleCallback" in window;
    const id = idle
      ? window.requestIdleCallback(start, { timeout: 3000 })
      : window.setTimeout(start, 1200);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
      made?.dispose();
      robot.current = null;
    };
  }, [clock]);

  useEffect(() => robot.current?.setPlate(plate), [plate, ready]);
  useEffect(
    () => robot.current?.setLamp(settings.lampOn ? settings.lampLevel : 0, settings.lampTone),
    [settings.lampOn, settings.lampLevel, settings.lampTone, ready],
  );
  useEffect(() => robot.current?.setCrt(powerOn, amber), [powerOn, amber, ready]);
  useEffect(() => robot.current?.setPatrol(settings.robotPatrol), [settings.robotPatrol, ready]);
  useEffect(() => robot.current?.setMotion(motion), [motion, ready]);
  useEffect(
    () => robot.current?.setFollowEnabled(settings.robotFollow),
    [settings.robotFollow, ready],
  );

  // The robot turns its head toward a mouse or pen pointer near it.
  useEffect(() => {
    const root = plates.current;
    if (!root || !ready) return;
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = root.getBoundingClientRect();
      const u = ((event.clientX - rect.left) / rect.width) * PLATE_W;
      const v = ((event.clientY - rect.top) / rect.height) * PLATE_H;
      robot.current?.lookAt(u, v);
      robot.current?.followPointer(u, v);
    };
    const leave = () => robot.current?.lookAt(null);
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    return () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
    };
  }, [plates, ready]);

  // Double-click to call the robot (see the component note above).
  const follow = settings.robotFollow && motion;
  useEffect(() => {
    const root = plates.current;
    if (!root || !ready || !follow) return;
    let touch = false;
    // Text fields, dialogs (the terminal, popovers) and the CRT's channel
    // buttons keep the browser's own double-click behaviour.
    const exempt = (target: EventTarget | null) =>
      !(target instanceof Element) ||
      !!target.closest("dialog, [role=dialog], [data-studio-channels], input, textarea, select");
    const down = (event: PointerEvent) => {
      touch = event.pointerType === "touch";
    };
    const mouseDown = (event: MouseEvent) => {
      if (event.detail > 1 && !exempt(event.target)) event.preventDefault();
    };
    const click = (event: MouseEvent) => {
      if (event.detail > 1 && !touch && !exempt(event.target)) event.stopPropagation();
    };
    const dblclick = (event: MouseEvent) => {
      if (touch || exempt(event.target)) return;
      if ((event.target as Element).closest("[data-robot]")) return;
      event.preventDefault();
      const rect = root.getBoundingClientRect();
      robot.current?.followTo(
        ((event.clientX - rect.left) / rect.width) * PLATE_W,
        ((event.clientY - rect.top) / rect.height) * PLATE_H,
      );
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && robot.current?.following) robot.current.stopFollow();
    };
    root.addEventListener("pointerdown", down, { passive: true });
    root.addEventListener("mousedown", mouseDown);
    root.addEventListener("click", click, true);
    root.addEventListener("dblclick", dblclick);
    window.addEventListener("keydown", key);
    return () => {
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("mousedown", mouseDown);
      root.removeEventListener("click", click, true);
      root.removeEventListener("dblclick", dblclick);
      window.removeEventListener("keydown", key);
    };
  }, [plates, ready, follow]);

  return (
    <>
      <canvas
        ref={canvas}
        className={styles.robot}
        data-ready={ready}
        data-robot-renderer
        aria-hidden="true"
      />
      <button
        ref={hit}
        type="button"
        className={styles.robotHit}
        data-ready={ready}
        data-robot
        aria-label={copy.robotLabel}
        title={copy.robotTitle}
        onPointerEnter={(event) => {
          if (event.pointerType !== "touch") robot.current?.hover(true);
        }}
        onPointerLeave={() => robot.current?.hover(false)}
        onClick={() => robot.current?.poke()}
      />
    </>
  );
}
