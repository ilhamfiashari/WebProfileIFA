"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { FrameClock, FrameInfo } from "../render-clock";
import {
  advanceAtmosphere,
  createAtmosphere,
  createAtmosphereLights,
  deriveLights,
  type Atmosphere,
  type AtmosphereLights,
  type AtmosphereTarget,
} from "./flight-atmosphere";
import { FLIGHT_STAGE } from "./use-pilot-flight";

export type FlightAtmosphere = { state: Atmosphere; lights: AtmosphereLights };

/**
 * Owns the continuous sky/weather state and advances it on the flight clock,
 * after the pilot and before every renderer. Paused and reduced-motion static
 * frames land on the target at once (no transition, no lightning).
 */
export function useFlightAtmosphere(
  clock: FrameClock,
  target: AtmosphereTarget,
  turbulenceRef?: RefObject<number>,
) {
  const [atmosphere] = useState<FlightAtmosphere>(() => ({
    state: createAtmosphere(),
    lights: createAtmosphereLights(),
  }));
  const targetRef = useRef(target);
  useEffect(() => {
    targetRef.current = target;
    clock.invalidate();
  });
  useEffect(() => {
    const advance = ({ dt }: FrameInfo) => {
      advanceAtmosphere(atmosphere.state, targetRef.current, dt, clock.isRunning && dt > 0);
      if (atmosphere.lights.version !== atmosphere.state.version)
        deriveLights(atmosphere.state, atmosphere.lights);
      if (turbulenceRef) turbulenceRef.current = atmosphere.state.look.turbulence;
    };
    return clock.add(FLIGHT_STAGE.atmosphere, advance);
  }, [clock, atmosphere, turbulenceRef]);
  return atmosphere;
}
