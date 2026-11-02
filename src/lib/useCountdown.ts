"use client";

import { useCallback, useEffect, useState } from "react";

type Clock = { deadline: number | null; now: number };

const IDLE: Clock = { deadline: null, now: 0 };

function startedAt(seconds: number | null): Clock {
  if (seconds === null) return IDLE;
  const now = Date.now();
  return { deadline: now + Math.max(0, seconds) * 1000, now };
}

/**
 * A whole-second countdown (e.g. how long an emailed code stays valid).
 * `null` means idle: nothing is running and it is not "expired". It counts
 * against a deadline rather than decrementing, so a throttled background tab
 * catches up the moment it wakes instead of drifting. `restart` begins a new
 * run, e.g. after a fresh code has been sent.
 */
export function useCountdown(seconds: number | null): {
  remaining: number;
  label: string;
  expired: boolean;
  restart: (seconds: number) => void;
} {
  const [clock, setClock] = useState<Clock>(() => startedAt(seconds));

  const restart = useCallback((next: number) => setClock(startedAt(next)), []);

  const { deadline } = clock;
  useEffect(() => {
    if (deadline === null) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setClock((current) => (current.deadline === deadline ? { deadline, now } : current));
      if (now >= deadline) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [deadline]);

  const remaining =
    clock.deadline === null ? 0 : Math.max(0, Math.ceil((clock.deadline - clock.now) / 1000));
  const label = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  return { remaining, label, expired: clock.deadline !== null && remaining === 0, restart };
}
