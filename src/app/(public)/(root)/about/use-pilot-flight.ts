"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { FrameClock, type FrameInfo } from "../render-clock";
import {
  advanceCameraRig, advancePilot, createCameraRig, createPilotState, flightScenery, flightExhaust,
  leadFromPilot, FLIGHT_CAMERA_FOLLOW, FLIGHT_DEFAULTS, type FlightView,
} from "./cockpit-flight";
import { celestialOverscanScale } from "./flight-cloud-motion";
import { bindHudInstruments } from "./hud-instruments";

/** Stage order on the shared flight clock: pilot, then scenery, jet and HUD. */
export const FLIGHT_STAGE = { pilot: 0, atmosphere: 5, city: 10, ocean: 15, jet: 20, hud: 100 } as const;

/**
 * One ownship model feeds FPS scenery, TPS airframe, every instrument and radar.
 * A single frame clock advances the pilot with the real frame dt and then lets
 * the city, the jet and the HUD present that same state on the same vsync.
 */
export function usePilotFlight(
  running: boolean,
  latitude: number,
  longitude: number,
  targetSpeed: number,
  targetAltitude: number | null,
  initialFlight?: { speed: number; altitude: number },
  altitudeLimits?: { min: number; max: number },
  view: FlightView = "tps",
  /** Weather turbulence 0..1 (from the atmosphere): gentle gusts in bank and pitch. */
  turbulenceRef?: RefObject<number>,
  /**
   * City mode rolls and zooms its own three camera, so the world layer stays
   * untransformed (no CSS upscale of the canvas); only the 2D overlay (moon,
   * formation aircraft) gets the transform. Ocean mode is 2D: the whole world.
   */
  environment: "city" | "ocean" = "ocean",
) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const celestialRef = useRef<HTMLDivElement>(null);
  const environmentRef = useRef(environment);
  const leadRef = useRef<HTMLDivElement>(null);
  const contactRef = useRef<HTMLElement>(null);
  const sweepRef = useRef<HTMLElement>(null);
  const readoutRef = useRef<HTMLElement>(null);
  const ladderRef = useRef<SVGGElement>(null);
  const bankRef = useRef<SVGGElement>(null);
  const flightRef = useRef({
    ...createPilotState(latitude, longitude),
    ...initialFlight,
    mach: (initialFlight?.speed ?? FLIGHT_DEFAULTS.speed) / 592.6,
  });
  const inputRef = useRef({ x: 0, y: 0 });
  const commandsRef = useRef({ targetSpeed, targetAltitude });
  const terrainRef = useRef<HTMLDivElement>(null);
  const landscapeRef = useRef<HTMLDivElement>(null);
  const valuesRef = useRef<HTMLElement[]>([]);
  // Rolling HUD tapes and odometers, moved every frame (hud-instruments.ts).
  const instrumentsRef = useRef<ReturnType<typeof bindHudInstruments> | null>(null);
  const limitsRef = useRef(altitudeLimits);
  // Camera rig shared by the world transform, the city, the ocean and the chase jet.
  const viewRef = useRef(view);
  const [cameraRef] = useState(() => ({ current: createCameraRig(view) }));
  // High/Medium present every vsync; Low renders every 2nd vsync (exact 30 fps at 60 Hz).
  const [clock] = useState(() => new FrameClock({ cadence: { high: 1, medium: 1, low: 2 } }));

  useEffect(() => {
    commandsRef.current = { targetSpeed, targetAltitude };
  }, [targetSpeed, targetAltitude]);

  useEffect(() => {
    flightRef.current = { ...flightRef.current, latitude, longitude };
  }, [latitude, longitude]);

  useEffect(() => {
    limitsRef.current = altitudeLimits;
    const viewport = viewportRef.current;
    if (!viewport) return;
    const root = viewport.closest("[data-view]") ?? viewport;
    valuesRef.current = [...root.querySelectorAll<HTMLElement>("[data-flight-value]")];
    instrumentsRef.current = bindHudInstruments(root);
    clock.invalidate();
  }, [running, altitudeLimits, clock]);

  useEffect(() => {
    clock.setRunning(running);
  }, [running, clock]);

  useEffect(() => {
    viewRef.current = view;
    clock.invalidate();
  }, [view, clock]);

  useEffect(() => {
    environmentRef.current = environment;
    clock.invalidate();
  }, [environment, clock]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    let lastReadout = -1,
      seen = -5,
      vanish = 0.68,
      aspect = 2.5;
    // Reused every frame instead of spreading a new controls object.
    const controls = { x: 0, y: 0, targetSpeed: 0, targetAltitude: null as number | null, altitudeLimits: limitsRef.current, turbulence: 0 };
    const advance = ({ dt }: FrameInfo) => {
      controls.x = inputRef.current.x;
      controls.y = inputRef.current.y;
      controls.targetSpeed = commandsRef.current.targetSpeed;
      controls.targetAltitude = commandsRef.current.targetAltitude;
      controls.altitudeLimits = limitsRef.current;
      controls.turbulence = turbulenceRef?.current ?? 0;
      flightRef.current = advancePilot(flightRef.current, controls, dt);
      // Paused or reduced-motion static frames land on the chosen view at once.
      advanceCameraRig(cameraRef.current, flightRef.current, viewRef.current, dt, clock.isRunning);
    };
    const draw = ({ report }: FrameInfo) => {
      const pilot = flightRef.current;
      const scenery = flightScenery(pilot);
      const lead = leadFromPilot(pilot);
      const rig = cameraRef.current;
      if (lead.detected) seen = pilot.elapsed;
      // The pilot's instrument panel stays rigid/level. Only the outside horizon
      // moves opposite OUR bank/pitch, by the share the camera follows: rigidly
      // from the cockpit, on a soft spring from the chase camera.
      if (worldRef.current) {
        const cover = Math.max(
          1.22,
          1.1 +
            Math.abs(Math.sin((rig.bank * 0.45 * Math.PI) / 180)) * aspect +
            Math.abs(rig.pitch) * 0.015,
        );
        // 0.55 % of the frame per degree is the camera pitching by FLIGHT_CAMERA_FOLLOW.pitch.
        const transform = `translateY(${(rig.pitch * 0.55).toFixed(3)}%) rotate(${(-rig.bank * FLIGHT_CAMERA_FOLLOW.roll).toFixed(3)}deg) scale(${(cover * scenery.lensScale).toFixed(4)})`;
        const city = environmentRef.current === "city";
        worldRef.current.style.transform = city ? "none" : transform;
        if (overlayRef.current) overlayRef.current.style.transform = city ? transform : "none";
        // Overscan hides rotated frame corners; it is not an actual lens zoom.
        if (celestialRef.current) celestialRef.current.style.transform = `scale(${celestialOverscanScale(cover).toFixed(6)})`;
      }
      if (landscapeRef.current) {
        landscapeRef.current.style.transform = `translateY(${scenery.groundDrop * 0.35}%) scale(${1.08 + (scenery.groundScale - 1) * 0.25})`;
        // The source photograph contains distant clouds too: clear those with
        // the live deck below its base, rather than leaving static clouds behind.
        landscapeRef.current.style.opacity = scenery.cloudPresence.toFixed(4);
      }
      if (terrainRef.current && report) {
        // Ocean uses perspective waves, never crossfaded duplicate photos.
        terrainRef.current.dataset.distance = pilot.distance.toFixed(1);
        terrainRef.current.dataset.opticalDistance = scenery.travel.toFixed(2);
        terrainRef.current.dataset.groundScale = scenery.groundScale.toFixed(4);
        terrainRef.current.dataset.groundDrop = scenery.groundDrop.toFixed(3);
      }
      if (leadRef.current) {
        const plane = leadRef.current;
        plane.style.left = `${(vanish + 0.018 + lead.offsetX) * 100}%`;
        plane.style.top = `${(0.32 + lead.offsetY) * 100}%`;
        plane.style.transform = `translate(-50%, -50%) rotate(${lead.bank.toFixed(3)}deg) scale(${(2.4 / lead.range).toFixed(4)})`;
        const airframe = plane.firstElementChild as HTMLElement | null;
        if (airframe) airframe.style.transform = `perspective(600px) rotateX(${lead.pitch.toFixed(3)}deg)`;
        const jet = plane.querySelector<HTMLElement>("[data-lead-exhaust]");
        const exhaust = flightExhaust(pilot.speed);
        if (jet) jet.style.transform = `scale(${exhaust.width.toFixed(4)}, ${(0.45 + exhaust.length * 0.4).toFixed(4)})`;
        if (report) {
          plane.dataset.bearing = lead.bearing.toFixed(2);
          plane.dataset.range = lead.range.toFixed(2);
          plane.dataset.relativeHeight = lead.relativeHeight.toFixed(2);
        }
      }
      if (contactRef.current) {
        contactRef.current.style.left = `${lead.radarX}%`;
        contactRef.current.style.top = `${lead.radarY}%`;
        contactRef.current.style.opacity = `${0.55 + 0.45 * Math.exp(-(pilot.elapsed - seen) * 1.7)}`;
        if (report) {
          contactRef.current.dataset.detected = String(lead.detected);
          contactRef.current.dataset.bearing = lead.bearing.toFixed(2);
        }
      }
      if (sweepRef.current) sweepRef.current.style.transform = `rotate(${lead.sweep}deg)`;
      if (readoutRef.current) readoutRef.current.textContent = `01 · ${lead.range.toFixed(1)} KM · ${lead.relativeHeight >= 0 ? "+" : ""}${Math.round(lead.relativeHeight)} M`;
      ladderRef.current?.setAttribute(
        "transform",
        `translate(180 102) rotate(${-pilot.bank}) translate(-180 ${-102 + pilot.pitch * 2})`,
      );
      bankRef.current?.setAttribute("transform", `rotate(${-pilot.bank} 180 102)`);
      instrumentsRef.current?.(pilot.speed, pilot.altitude, ((pilot.heading % 360) + 360) % 360);
      // Diagnostics only, at most four times per second.
      if (report) {
        viewport.dataset.bank = pilot.bank.toFixed(2);
        viewport.dataset.pitch = pilot.pitch.toFixed(2);
        viewport.dataset.flightTime = pilot.elapsed.toFixed(2);
        viewport.dataset.speed = pilot.speed.toFixed(2);
        viewport.dataset.opticalDistance = pilot.opticalDistance.toFixed(2);
        viewport.dataset.altitude = pilot.altitude.toFixed(2);
        viewport.dataset.altitudeHold = String(pilot.altitudeHold);
        viewport.dataset.cameraBlend = rig.blend.toFixed(3);
        viewport.dataset.cameraRoll = (rig.bank * FLIGHT_CAMERA_FOLLOW.roll).toFixed(2);
      }
      if (Math.floor(pilot.elapsed * 10) === lastReadout) return;
      lastReadout = Math.floor(pilot.elapsed * 10);
      const text: Record<string, string> = {
        speed: pilot.speed.toFixed(0),
        altitude: Math.round(pilot.altitude).toLocaleString("en-US"),
        heading: pilot.heading.toFixed(1).padStart(5, "0"),
        mach: pilot.mach.toFixed(2),
        g: pilot.g.toFixed(2),
        bank: pilot.bank.toFixed(1),
        pitch: pilot.pitch.toFixed(1),
        aoa: pilot.aoa.toFixed(1),
        latitude: pilot.latitude.toFixed(5),
        longitude: pilot.longitude.toFixed(5),
        verticalSpeed: (pilot.verticalSpeed >= 0 ? "+" : "") + Math.round(pilot.verticalSpeed),
        fuel: pilot.fuel.toFixed(1),
        targetSpeed: commandsRef.current.targetSpeed.toFixed(0),
        targetAltitude: commandsRef.current.targetAltitude?.toLocaleString("en-US") ?? "—",
      };
      for (const value of valuesRef.current) {
        const next = text[value.dataset.flightValue!];
        if (next !== undefined && value.textContent !== next) value.textContent = next;
      }
    };
    const resize = () => {
      aspect = viewport.clientWidth / Math.max(1, viewport.clientHeight);
      vanish = parseFloat(getComputedStyle(viewport).getPropertyValue("--flight-vanish-x")) || 0.73;
      clock.invalidate();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(viewport);
    resize();
    const showTier = () => { viewport.dataset.renderTier = clock.tier; };
    showTier();
    const removeTier = clock.onTier(showTier);
    const removeAdvance = clock.add(FLIGHT_STAGE.pilot, advance);
    const removeHud = clock.add(FLIGHT_STAGE.hud, draw);
    return () => {
      observer.disconnect();
      removeTier();
      removeAdvance();
      removeHud();
      clock.dispose();
    };
  }, [clock, flightRef, cameraRef, turbulenceRef]);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!running || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const center =
      parseFloat(getComputedStyle(event.currentTarget).getPropertyValue("--flight-vanish-x")) ||
      0.73;
    inputRef.current = {
      x: Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - center) / 0.22)),
      y: Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.36) / 0.3)),
    };
  };
  const resetInput = () => {
    inputRef.current = { x: 0, y: 0 };
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!running || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key))
      return;
    event.preventDefault();
    inputRef.current = {
      x: event.key === "ArrowLeft" ? -0.7 : event.key === "ArrowRight" ? 0.7 : 0,
      y: event.key === "ArrowUp" ? -0.7 : event.key === "ArrowDown" ? 0.7 : 0,
    };
  };
  const resetFlight = (initial: { speed: number; altitude: number }) => {
    flightRef.current = {
      ...createPilotState(flightRef.current.latitude, flightRef.current.longitude),
      ...initial,
      mach: initial.speed / 592.6,
    };
    inputRef.current = { x: 0, y: 0 };
  };
  return {
    viewportRef,
    worldRef,
    overlayRef,
    celestialRef,
    landscapeRef,
    terrainRef,
    leadRef,
    contactRef,
    sweepRef,
    readoutRef,
    ladderRef,
    bankRef,
    flightRef,
    cameraRef,
    clock,
    resetFlight,
    onPointerMove,
    resetInput,
    onKeyDown,
  };
}
