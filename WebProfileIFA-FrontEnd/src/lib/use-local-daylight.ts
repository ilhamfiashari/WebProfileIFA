"use client";

import { useEffect, useState } from "react";

/** Shared scene clock: daytime is 06:00–17:59 in the weather location's zone.
 * Weather observations and colour themes must not freeze or override this clock.
 */
export function useLocalDaylight(timezone = "Asia/Jakarta") {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setNow(Date.now());
    const onVisible = () => { if (!document.hidden) update(); };
    update();
    const timer = window.setInterval(update, 30_000);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", update);
    };
  }, []);

  let timeZone = timezone;
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" });
  } catch {
    timeZone = "Asia/Jakarta";
    formatter = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" });
  }
  // A fixed initial snapshot keeps server HTML and the first client render equal.
  const hour = now === null ? 12 : Number(formatter.format(now));
  return { now, hour, timeZone, isNight: hour < 6 || hour >= 18 };
}
