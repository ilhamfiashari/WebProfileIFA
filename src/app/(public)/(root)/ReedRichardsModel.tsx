"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import styles from "./ReedRichardsModel.module.css";

export function ReedRichardsModel({ locale, reducedMotion, anchor }: { locale: string; reducedMotion: boolean; anchor: RefObject<HTMLDivElement | null> }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof import("./reed-richards-scene").createReedScene> | null>(null);
  const [visible, setVisible] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [optIn, setOptIn] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const active = enabled && (!reducedMotion || optIn);
  const shouldRun = useRef(false);

  useEffect(() => {
    const element = root.current;
    const artwork = anchor.current;
    const hero = element?.parentElement;
    if (!element || !artwork || !hero) return;
    const place = () => {
      const art = artwork.getBoundingClientRect();
      const frame = hero.getBoundingClientRect();
      const width = art.width * .29;
      const height = width / 1.16;
      // Use the hero as the clipping frame, allowing the canvas to straddle
      // the studio's left edge without cutting off an extended hand.
      element.style.left = `${Math.max(0, art.left - frame.left - hero.clientLeft - art.width * .05)}px`;
      element.style.top = `${art.bottom - frame.top - hero.clientTop - art.height * .006 - height}px`;
      element.style.width = `${width}px`;
      element.style.visibility = "visible";
    };
    const observer = new ResizeObserver(place);
    observer.observe(artwork); observer.observe(hero); place();
    return () => observer.disconnect();
  }, [anchor]);

  useEffect(() => {
    let cancelled = false;
    let inView = false;
    let loading = false;
    const load = async () => {
      if (loading || engine.current) return;
      loading = true;
      try {
        const { createReedScene } = await import("./reed-richards-scene");
        if (cancelled || !canvas.current) return;
        engine.current = createReedScene(canvas.current);
        engine.current.setRunning(shouldRun.current);
      } catch {
        if (!cancelled) setUnavailable(true);
      }
    };
    const update = () => {
      setVisible(inView && !document.hidden);
      if (inView) void load();
    };
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; update(); });
    if (root.current) observer.observe(root.current);
    const region = root.current?.closest("section");
    const track = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !shouldRun.current || !canvas.current) return;
      const rect = canvas.current.getBoundingClientRect();
      engine.current?.setLookTarget(
        (event.clientX - rect.left - rect.width / 2) / Math.max(250, rect.width * 1.5),
        (event.clientY - rect.top - rect.height * .27) / Math.max(250, rect.height * 1.5),
      );
    };
    const reset = () => engine.current?.setLookTarget(0, 0);
    region?.addEventListener("pointermove", track, { passive: true });
    region?.addEventListener("pointerleave", reset);
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", update);
    return () => {
      cancelled = true; observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      region?.removeEventListener("pointermove", track);
      region?.removeEventListener("pointerleave", reset);
      window.removeEventListener("blur", reset);
      engine.current?.dispose(); engine.current = null;
    };
  }, []);

  useEffect(() => {
    shouldRun.current = active && visible;
    engine.current?.setRunning(active && visible);
  }, [active, visible]);
  const label = locale === "id"
    ? `${active ? "Jeda" : "Putar"} animasi lengan elastis Reed Richards`
    : `${active ? "Pause" : "Play"} Reed Richards elastic arms animation`;

  return (
    <div ref={root} className={styles.model} data-running={active && visible} hidden={unavailable}>
      <canvas ref={canvas} className={styles.canvas} role="img" aria-label={locale === "id" ? "Miniatur 3D Reed Richards dengan lengan yang memanjang dan melentur" : "3D Reed Richards collectible with stretching elastic arms"} />
      <button type="button" className={styles.toggle} aria-label={label} title={label} aria-pressed={active} onClick={() => {
        if (active) setEnabled(false);
        else { setEnabled(true); setOptIn(true); }
      }}>
        <span className={styles.plate} aria-hidden="true">REED RICHARDS <span>{active ? "Ⅱ" : "▶"}</span></span>
      </button>
    </div>
  );
}
