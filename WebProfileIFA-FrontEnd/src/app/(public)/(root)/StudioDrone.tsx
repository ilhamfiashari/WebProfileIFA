"use client";

import { Lightbulb, ScanLine, Volume2, VolumeX, X } from "lucide-react";
import { type KeyboardEvent, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { SolarPhase } from "@/lib/solar-phase";
import { tierPixelRatio, type FrameClock } from "./render-clock";
import { studioAudio } from "./studio-audio";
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
  const [lights, setLights] = useState(false);
  const [aiming, setAiming] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [controller] = useState(() => createDroneFlight(HOMES[variant]));
  const soundEnabled = useSyncExternalStore(
    studioAudio.subscribe,
    studioAudio.getDroneEnabled,
    () => false,
  );
  const layer = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const beam = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const body = useRef<HTMLButtonElement>(null);
  const bounds = useRef<FlightBounds>({ left: 0, right: 1, top: 0, bottom: 1 });
  const settings = useRef({ phase, lights, aiming, selected });
  const controlsId = useId();
  const instructionsId = useId();
  const en = locale === "en";

  useEffect(() => {
    studioAudio.ensureGestureUnlock();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    settings.current = { phase, lights, aiming, selected };
    clock.invalidate();
  }, [aiming, clock, lights, phase, selected]);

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
      const { point, speed, accel, ...pose } = controller.step(dt, bounds.current, settings.current.aiming);
      const scale = .94 + point.y * .27;
      const dx = point.x * width + pose.hoverX;
      const dy = point.y * height + pose.hoverY;
      graphic.style.transform = `translate3d(${dx}px, ${dy}px, 0) translate(-50%, -50%) scale(${scale})`;
      const beamEl = beam.current;
      if (beamEl) {
        const gimbalOffsetY = graphic.clientHeight * 0.25 * scale;
        const beamAngleDeg = -((pose.yaw + pose.cameraPan) * 44 + pose.roll * 26);
        const reachScale = Math.max(0.75, Math.min(1.38, 1 + (pose.cameraTilt + pose.pitch) * 0.65));
        beamEl.style.transform = `translate3d(${dx}px, ${dy + gimbalOffsetY}px, 0) translate(-50%, 0) rotate(${beamAngleDeg.toFixed(2)}deg) scale(${(scale * 0.96).toFixed(3)}, ${(scale * reachScale).toFixed(3)})`;
      }
      studioAudio.updateDrone({
        active: clock.isRunning && dt > 0,
        speed,
        accel,
        panX: point.x * 2 - 1,
        selected: settings.current.selected,
      });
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
      studioAudio.silenceDrone();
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
      studioAudio.unlock();
      if (aiming) {
        controller.aim(point);
        studioAudio.playDroneServo(point.x * 2 - 1);
      } else {
        controller.flyTo(point, bounds.current, !clock.isRunning);
      }
      body.current?.focus({ preventScroll: true });
      clock.invalidate();
    };
    room.addEventListener("click", navigate);
    return () => room.removeEventListener("click", navigate);
  }, [aiming, clock, controller, selected]);

  const release = useCallback(() => {
    controller.stop();
    controller.releaseCamera();
    setAiming(false);
    setSelected(false);
    studioAudio.playDroneSelect(false);
    body.current?.focus({ preventScroll: true });
    clock.invalidate();
  }, [clock, controller]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        release();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [release, selected]);

  const flyWithKeys = (event: KeyboardEvent<HTMLButtonElement>) => {
    const direction = ARROWS[event.key];
    if (!selected || !direction) return;
    event.preventDefault();
    const [x, y] = direction;
    if (aiming) {
      controller.nudgeCamera(x, y);
      studioAudio.playDroneServo();
    } else controller.nudge(x, y, bounds.current, !clock.isRunning);
    clock.invalidate();
  };

  const dronePanel = selected ? (
    <div
      className={isMobile ? `${styles.controls} ${styles.controlsMobile}` : styles.controls}
      id={controlsId}
      data-drone-controls
      role="group"
      aria-label={en ? "Drone controls" : "Kontrol drone"}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className={styles.actions}>
        <button type="button" aria-pressed={lights} onClick={() => setLights(on => {
          const next = !on;
          studioAudio.playDroneLight(next);
          return next;
        })}>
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
        <button
          type="button"
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? (en ? "Mute drone sound" : "Bisukan suara drone") : (en ? "Enable drone sound" : "Nyalakan suara drone")}
          title={soundEnabled ? (en ? "Drone sound on" : "Suara drone aktif") : (en ? "Drone sound muted" : "Suara drone mati")}
          onClick={() => studioAudio.toggleDrone()}
        >
          {soundEnabled ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
          {en ? "Sound" : "Suara"}
        </button>
        <button type="button" className={styles.close} onClick={release} aria-label={en ? "Release drone controls" : "Lepas kendali drone"}>
          <X size={17} aria-hidden="true" />
        </button>
      </div>
      <p id={instructionsId} role="status">
        {aiming
          ? en ? "Tap studio or use arrow keys to aim the lens." : "Ketuk area studio atau pakai tombol panah untuk bidik kamera."
          : en ? "Tap studio or use arrow keys to fly." : "Ketuk area studio atau pakai tombol panah untuk terbang."}
      </p>
    </div>
  ) : null;

  return (
    <div ref={layer} className={styles.layer} data-variant={variant} data-phase={phase} data-lights={lights} data-selected={selected} data-studio-drone onKeyDown={event => {
      if (selected && event.key === "Escape") {
        event.stopPropagation();
        release();
      }
    }}>
      <div ref={beam} className={styles.searchlight} aria-hidden="true">
        <span className={styles.beamScatter} />
        <span className={styles.beamCore} />
        <span className={styles.beamPool} />
        <span className={styles.beamOrigin} />
      </div>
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
          onClick={() => {
            if (selected) release();
            else {
              studioAudio.playDroneSelect(true);
              setSelected(true);
            }
          }}
        />
      </div>
      {dronePanel &&
        (isMobile && typeof document !== "undefined"
          ? createPortal(dronePanel, document.body)
          : dronePanel)}
    </div>
  );
}
