"use client";

import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { advancePilot, createPilotState, flightScenery, flightExhaust, leadFromPilot, FLIGHT_DEFAULTS } from "./cockpit-flight";

/** One ownship model feeds FPS scenery, TPS airframe, every instrument and radar. */
export function usePilotFlight(
  running: boolean,
  latitude: number,
  longitude: number,
  targetSpeed: number,
  targetAltitude: number | null,
  initialFlight?: { speed: number; altitude: number },
  altitudeLimits?: { min: number; max: number },
) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    commandsRef.current = { targetSpeed, targetAltitude };
  }, [targetSpeed, targetAltitude]);

  useEffect(() => {
    flightRef.current = { ...flightRef.current, latitude, longitude };
  }, [latitude, longitude]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const values = [
      ...(viewport.closest("[data-view]") ?? viewport).querySelectorAll<HTMLElement>(
        "[data-flight-value]",
      ),
    ];
    let frame = 0,
      previous = 0,
      lastReadout = -1,
      seen = -5,
      vanish = 0.68,
      aspect = 2.5;
    const draw = (dt: number) => {
      const pilot = advancePilot(
        flightRef.current,
        { ...inputRef.current, ...commandsRef.current, altitudeLimits },
        dt,
      );
      flightRef.current = pilot;
      const scenery = flightScenery(pilot);
      const lead = leadFromPilot(pilot);
      if (lead.detected) seen = pilot.elapsed;
      // The pilot's instrument panel stays rigid/level. Only the outside horizon
      // moves opposite OUR bank/pitch, as seen through a fixed cockpit camera.
      if (worldRef.current) {
        const cover = Math.max(
          1.22,
          1.1 +
            Math.abs(Math.sin((pilot.bank * 0.45 * Math.PI) / 180)) * aspect +
            Math.abs(pilot.pitch) * 0.015,
        );
        worldRef.current.style.transform = `translateY(${pilot.pitch * 0.55}%) rotate(${-pilot.bank * 0.35}deg) scale(${cover * scenery.lensScale})`;
      }
      if (landscapeRef.current) {
        landscapeRef.current.style.transform = `translateY(${scenery.groundDrop * 0.35}%) scale(${1.08 + (scenery.groundScale - 1) * 0.25})`;
        // The source photograph contains distant clouds too: clear those with
        // the live deck below its base, rather than leaving static clouds behind.
        landscapeRef.current.style.opacity = scenery.cloudPresence.toFixed(4);
      }
      if (terrainRef.current) {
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
        plane.dataset.bearing = lead.bearing.toFixed(2);
        plane.dataset.range = lead.range.toFixed(2);
        plane.dataset.relativeHeight = lead.relativeHeight.toFixed(2);
      }
      if (contactRef.current) {
        contactRef.current.style.left = `${lead.radarX}%`;
        contactRef.current.style.top = `${lead.radarY}%`;
        contactRef.current.style.opacity = `${0.55 + 0.45 * Math.exp(-(pilot.elapsed - seen) * 1.7)}`;
        contactRef.current.dataset.detected = String(lead.detected);
        contactRef.current.dataset.bearing = lead.bearing.toFixed(2);
      }
      if (sweepRef.current) sweepRef.current.style.transform = `rotate(${lead.sweep}deg)`;
      if (readoutRef.current) readoutRef.current.textContent = `01 · ${lead.range.toFixed(1)} KM · ${lead.relativeHeight >= 0 ? "+" : ""}${Math.round(lead.relativeHeight)} M`;
      ladderRef.current?.setAttribute(
        "transform",
        `translate(180 102) rotate(${-pilot.bank}) translate(-180 ${-102 + pilot.pitch * 2})`,
      );
      bankRef.current?.setAttribute("transform", `rotate(${-pilot.bank} 180 102)`);
      viewport.dataset.bank = pilot.bank.toFixed(2);
      viewport.dataset.pitch = pilot.pitch.toFixed(2);
      viewport.dataset.flightTime = pilot.elapsed.toFixed(2);
      viewport.dataset.speed = pilot.speed.toFixed(2);
      viewport.dataset.opticalDistance = pilot.opticalDistance.toFixed(2);
      viewport.dataset.altitude = pilot.altitude.toFixed(2);
      viewport.dataset.altitudeHold = String(pilot.altitudeHold);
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
      for (const value of values) {
        const next = text[value.dataset.flightValue!];
        if (next !== undefined && value.textContent !== next) value.textContent = next;
      }
    };
    const resize = () => {
      aspect = viewport.clientWidth / Math.max(1, viewport.clientHeight);
      vanish = parseFloat(getComputedStyle(viewport).getPropertyValue("--flight-vanish-x")) || 0.73;
      draw(0);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(viewport);
    resize();
    const update = (now: number) => {
      if (!previous || now - previous >= 30) {
        draw(previous ? Math.min(0.08, (now - previous) / 1000) : 0);
        previous = now;
      }
      frame = requestAnimationFrame(update);
    };
    if (running) frame = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [running, altitudeLimits]);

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
    landscapeRef,
    terrainRef,
    leadRef,
    contactRef,
    sweepRef,
    readoutRef,
    ladderRef,
    bankRef,
    flightRef,
    resetFlight,
    onPointerMove,
    resetInput,
    onKeyDown,
  };
}
