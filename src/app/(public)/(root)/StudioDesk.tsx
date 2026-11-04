"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { DESK_REGION } from "./desk-geometry";
import type { DeskController, DeskPlate } from "./desk-renderer";
import { type DeskSettings, setDeskSettings } from "./desk-settings";
import { LampLight } from "./lamp-light";
import type { FrameClock } from "./render-clock";
import styles from "./StudioDesk.module.css";

const PLATE_W = 1774;
const PLATE_H = 887;
const pct = (value: number, total: number) => `${((value / total) * 100).toFixed(3)}%`;

/**
 * Live desk objects of the classic studio: the 3D keyboard and mouse on the
 * photographed mousepad (three.js, loaded lazily once the page is idle) and
 * the brass lamp's light, which follows the desk settings.
 */
export function StudioDesk({
  clock,
  plates,
  plate,
  settings,
  powerOn,
  amber,
  reducedMotion,
  labels,
}: {
  clock: FrameClock;
  plates: RefObject<HTMLElement | null>;
  plate: DeskPlate;
  settings: DeskSettings;
  powerOn: boolean;
  amber: boolean;
  reducedMotion: boolean;
  labels: { lampOn: string; lampOff: string };
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLCanvasElement>(null);
  const add = useRef<HTMLCanvasElement>(null);
  const desk = useRef<DeskController | null>(null);
  const lamp = useRef<LampLight | null>(null);
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const latest = useRef({ settings, plate, powerOn, amber, reducedMotion });
  useEffect(() => {
    latest.current = { settings, plate, powerOn, amber, reducedMotion };
  });

  // The lamp light layer: cheap 2D canvases, created at once.
  useEffect(() => {
    if (!dim.current || !add.current || !plates.current) return;
    const made = new LampLight({
      dim: dim.current,
      add: add.current,
      plates: plates.current,
      clock,
    });
    lamp.current = made;
    return () => {
      made.dispose();
      lamp.current = null;
    };
  }, [clock, plates]);

  // The 3D desk: lazily loaded after first paint, when the browser is idle.
  useEffect(() => {
    let cancelled = false;
    let made: DeskController | null = null;
    const start = () => {
      import("./desk-renderer")
        .then(({ DeskController: Controller }) => {
          if (cancelled || !canvas.current) return;
          try {
            made = new Controller({
              canvas: canvas.current,
              clock,
              onMouseRect: (x, y, w, h) => {
                const el = handle.current;
                if (!el) return;
                el.style.left = pct(x, PLATE_W);
                el.style.top = pct(y, PLATE_H);
                el.style.width = pct(w, PLATE_W);
                el.style.height = pct(h, PLATE_H);
              },
              onContextLost: () => setReady(false),
            });
          } catch {
            return;
          }
          desk.current = made;
          const { settings: s, plate: p, powerOn: on, amber: a, reducedMotion: r } = latest.current;
          made.setPlate(p);
          made.setRgb(s.rgbMode, s.rgbColor, s.rgbBrightness);
          made.setCrt(on, a);
          made.setMotion(!r);
          made.setLamp(lamp.current?.level ?? (s.lampOn ? s.lampLevel : 0), s.lampTone);
          setReady(true);
        })
        .catch(() => {});
    };
    const idle = "requestIdleCallback" in window;
    const id = idle
      ? window.requestIdleCallback(start, { timeout: 2500 })
      : window.setTimeout(start, 900);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
      made?.dispose();
      desk.current = null;
    };
  }, [clock]);

  useEffect(() => desk.current?.setPlate(plate), [plate, ready]);
  useEffect(() => {
    desk.current?.setRgb(settings.rgbMode, settings.rgbColor, settings.rgbBrightness);
  }, [settings.rgbMode, settings.rgbColor, settings.rgbBrightness, ready]);
  useEffect(() => desk.current?.setCrt(powerOn, amber), [powerOn, amber, ready]);
  useEffect(() => desk.current?.setMotion(!reducedMotion), [reducedMotion, ready]);
  useEffect(() => lamp.current?.setPlate(plate), [plate]);
  useEffect(() => {
    lamp.current?.setTarget(
      settings.lampOn ? settings.lampLevel : 0,
      settings.lampTone,
      !reducedMotion,
      (level) => desk.current?.setLamp(level, settings.lampTone),
    );
  }, [settings.lampOn, settings.lampLevel, settings.lampTone, reducedMotion]);

  const toPlate = (event: ReactPointerEvent) => {
    const rect = canvas.current?.getBoundingClientRect();
    if (!rect) return null;
    return [
      DESK_REGION.x + ((event.clientX - rect.left) / rect.width) * DESK_REGION.width,
      DESK_REGION.y + ((event.clientY - rect.top) / rect.height) * DESK_REGION.height,
    ] as const;
  };

  return (
    <>
      <canvas ref={dim} className={styles.lampDim} data-idle="true" aria-hidden="true" />
      <canvas ref={add} className={styles.lampAdd} data-idle="true" aria-hidden="true" />
      <button
        type="button"
        className={styles.lampSwitch}
        aria-pressed={settings.lampOn}
        aria-label={settings.lampOn ? labels.lampOff : labels.lampOn}
        title={settings.lampOn ? labels.lampOff : labels.lampOn}
        data-lamp-switch
        onClick={() => setDeskSettings({ lampOn: !settings.lampOn })}
      />
      <canvas
        ref={canvas}
        className={styles.desk}
        data-ready={ready}
        data-desk-renderer
        aria-hidden="true"
      />
      <div
        ref={handle}
        className={styles.mouseHandle}
        data-ready={ready}
        data-dragging={dragging}
        data-desk-mouse
        aria-hidden="true"
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse" || event.button !== 0) return;
          const point = toPlate(event);
          if (!point || !desk.current?.beginDrag(point[0], point[1])) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.preventDefault();
          setDragging(true);
        }}
        onPointerMove={(event) => {
          if (!dragging) return;
          const point = toPlate(event);
          if (point) desk.current?.drag(point[0], point[1]);
        }}
        onPointerUp={() => {
          desk.current?.endDrag();
          setDragging(false);
        }}
        onPointerCancel={() => {
          desk.current?.endDrag();
          setDragging(false);
        }}
      />
    </>
  );
}
