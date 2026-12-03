"use client";

import { type CSSProperties, useSyncExternalStore } from "react";
import { ShieldCheck } from "lucide-react";
import { getNetStats, subscribeNetStats } from "./studio-net";
import styles from "./StudioDesk.module.css";

export function StudioHologram({ x, y, locale }: { x: string; y: string; locale: "id" | "en" }) {
  const { load, rtt } = useSyncExternalStore(subscribeNetStats, getNetStats, getNetStats);
  const processor = Math.round(13 + load * 44);
  const latency = rtt.toLocaleString(locale, { maximumFractionDigits: 1 });
  const simulated = locale === "en" ? "Simulated desk telemetry" : "Telemetri simulasi meja";

  return (
    <section
      className={styles.hologram}
      aria-label={simulated}
      title={simulated}
      style={{ left: x, "--hologram-top": y, "--hologram-load": processor / 100 } as CSSProperties}
      data-studio-hologram
    >
      <dl className={styles.hologramReadings}>
        <div><dt>CPU</dt><dd>{processor}%</dd></div>
        <div><dt>Net</dt><dd>{latency} <small>ms</small></dd></div>
      </dl>
      <div className={styles.hologramMeter} aria-hidden="true"><span /></div>
      <div className={styles.hologramStatus}>
        <span><ShieldCheck aria-hidden="true" />Secure</span>
        <strong>Status OK</strong>
      </div>
    </section>
  );
}
