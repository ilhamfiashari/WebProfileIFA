"use client";

import { ScanLine, Lightbulb, X } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import type { SolarPhase } from "@/lib/solar-phase";
import { tierPixelRatio, type FrameClock } from "./render-clock";
import { createDroneFlight, type FlightBounds } from "./studio-drone-flight";
import type { createDroneView } from "./studio-drone-model";
import styles from "./StudioDrone.module.css";

const HOMES = { classic: { x: .318, y: .18 }, panorama: { x: .638, y: .25 } };
const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};
const INTERACTIVE = "button, a, input, textarea, select, label, summary, [contenteditable], [role='button'], [role='link'], [data-drone-controls]";

type Props = {
  clock: FrameClock;
  phase: SolarPhase;
  variant: keyof typeof HOMES;
  locale: "id" | "en";
};

export function StudioDrone({ clock, phase, variant, locale }: Props) {
  const [selected, setSelected] = useState(false);
  const [lights, setLights] = useState(true);
  const [aiming, setAiming] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [controller] = useState(() => createDroneFlight(HOMES[variant]));
  const layer = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const body = useRef<HTMLButtonElement>(null);
  const bounds = useRef<FlightBounds>({ left: 0, right: 1, top: 0, bottom: 1 });
  const settings = useRef({ phase, lights, aiming });
  const controlsId = useId();
  const instructionsId = useId();
  const en = locale === "en";

  useEffect(() => {
    settings.current = { phase, lights, aiming };
    clock.invalidate();
  }, [aiming, clock, lights, phase]);

  useEffect(() => {
    const stage = layer.current;
    const graphic = art.current;
    const surface = canvas.current;
    if (!stage || !graphic || !surface) return;
    let disposed = false;
    let view: ReturnType<typeof createDroneView> = null;
    let width = 0, height = 0;
    let lost = false;
    const viewport = stage.closest<HTMLElement>("[data-studio-viewport]");

    const resize = () => {
      width = stage.clientWidth;
      height = stage.clientHeight;
      if (!width || !height) return;
      const padX = graphic.clientWidth / width * .49;
      const padY = graphic.clientHeight / height * .48;
      const leftCrop = viewport ? (viewport.getBoundingClientRect().left - stage.getBoundingClientRect().left) / width : 0;
      bounds.current = { left: leftCrop + padX, right: 1 - padX, top: padY, bottom: 1 - padY };
      controller.resize(bounds.current);
      view?.resize(surface.clientWidth, surface.clientHeight, tierPixelRatio(clock.tier));
      clock.invalidate();
    };

    const remove = clock.add(20, ({ dt }) => {
      if (!width || !height) return;
      const { point, ...pose } = controller.step(dt, bounds.current, settings.current.aiming);
      const scale = .94 + point.y * .27;
      graphic.style.transform = `translate3d(${point.x * width + pose.hoverX}px, ${point.y * height + pose.hoverY}px, 0) translate(-50%, -50%) scale(${scale})`;
      if (view && !lost) {
        view.render({ ...pose, phase: settings.current.phase, lights: settings.current.lights, motorsRunning: clock.isRunning });
      } else {
        graphic.style.setProperty("--fallback-roll", `${pose.roll}rad`);
        graphic.style.setProperty("--lens-x", `${pose.cameraPan * 30}%`);
        graphic.style.setProperty("--lens-y", `${pose.cameraTilt * 35}%`);
      }
    });

    const onLost = (event: Event) => {
      event.preventDefault();
      lost = true;
      setModelReady(false);
      clock.invalidate();
    };
    const onRestored = () => {
      lost = false;
      setModelReady(true);
      resize();
    };
    surface.addEventListener("webglcontextlost", onLost);
    surface.addEventListener("webglcontextrestored", onRestored);

    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    observer.observe(graphic);
    const removeTier = clock.onTier(resize);
    resize();
    void import("./studio-drone-model").then(({ createDroneView }) => {
      if (disposed) return;
      view = createDroneView(surface);
      if (!view) return;
      resize();
      setModelReady(true);
    }).catch(() => { /* The rendered sprite also works without WebGL. */ });

    return () => {
      disposed = true;
      observer.disconnect();
      removeTier();
      remove();
      surface.removeEventListener("webglcontextlost", onLost);
      surface.removeEventListener("webglcontextrestored", onRestored);
      view?.dispose();
    };
  }, [clock, controller]);

  useEffect(() => {
    const room = layer.current?.parentElement;
    if (!selected || !room) return;
    const navigate = (event: MouseEvent) => {
      if (event.button !== 0 || event.detail === 0 || !(event.target instanceof Element) || event.target.closest(INTERACTIVE)) return;
      const rect = room.getBoundingClientRect();
      const point = { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
      if (aiming) controller.aim(point);
      else controller.flyTo(point, bounds.current, !clock.isRunning);
      body.current?.focus({ preventScroll: true });
      clock.invalidate();
    };
    room.addEventListener("click", navigate);
    return () => room.removeEventListener("click", navigate);
  }, [aiming, clock, controller, selected]);

  const release = () => {
    controller.stop();
    controller.releaseCamera();
    setAiming(false);
    setSelected(false);
    body.current?.focus({ preventScroll: true });
    clock.invalidate();
  };

  const flyWithKeys = (event: KeyboardEvent<HTMLButtonElement>) => {
    const direction = ARROWS[event.key];
    if (!selected || !direction) return;
    event.preventDefault();
    const [x, y] = direction;
    if (aiming) controller.nudgeCamera(x, y);
    else controller.nudge(x, y, bounds.current, !clock.isRunning);
    clock.invalidate();
  };

  return (
    <div ref={layer} className={styles.layer} data-variant={variant} data-phase={phase} data-lights={lights} data-selected={selected} data-studio-drone onKeyDown={event => {
      if (selected && event.key === "Escape") {
        event.stopPropagation();
        release();
      }
    }}>
      <div ref={art} className={styles.aircraft} data-model-ready={modelReady}>
        <span className={styles.sprite} aria-hidden="true">
          <span className={styles.fallbackLens} />
          <span className={styles.fallbackLights} />
        </span>
        <canvas ref={canvas} className={styles.model} aria-hidden="true" />
        <button
          ref={body}
          type="button"
          className={styles.body}
          aria-label={en ? "Pilot the drone" : "Kendalikan drone"}
          aria-expanded={selected}
          aria-controls={selected ? controlsId : undefined}
          aria-describedby={selected ? instructionsId : undefined}
          title={en ? "Pilot the drone" : "Kendalikan drone"}
          onKeyDown={flyWithKeys}
          onClick={() => selected ? release() : setSelected(true)}
        />
      </div>
      {selected && (
        <div className={styles.controls} id={controlsId} data-drone-controls role="group" aria-label={en ? "Drone controls" : "Kontrol drone"}>
          <div className={styles.actions}>
            <button type="button" aria-pressed={lights} onClick={() => setLights(on => !on)}>
              <Lightbulb size={15} aria-hidden="true" />{en ? "Lights" : "Lampu"}
            </button>
            <button type="button" aria-pressed={aiming} onClick={() => {
              if (!aiming) controller.stop();
              controller.releaseCamera();
              setAiming(!aiming);
              body.current?.focus({ preventScroll: true });
            }}>
              <ScanLine size={15} aria-hidden="true" />{en ? "Camera" : "Kamera"}
            </button>
            <button type="button" className={styles.close} onClick={release} aria-label={en ? "Release drone controls" : "Lepas kendali drone"}>
              <X size={17} aria-hidden="true" />
            </button>
          </div>
          <p id={instructionsId} role="status">
            {aiming
              ? en ? "Click a spot or use the arrow keys to aim the lens." : "Klik area studio atau pakai tombol panah untuk bidik kamera."
              : en ? "Click a spot or use the arrow keys to fly." : "Klik area studio atau pakai tombol panah untuk terbang."}
          </p>
        </div>
      )}
    </div>
  );
}
