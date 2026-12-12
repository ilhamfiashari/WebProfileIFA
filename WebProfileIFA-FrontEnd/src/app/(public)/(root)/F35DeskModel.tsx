"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./F35DeskModel.module.css";

/** The plane and its fixed display mount use separate layers, so only the
 * aircraft responds to the air stream. Coordinates follow the cutout asset. */
export function F35DeskModel({ locale, reducedMotion }: { locale: string; reducedMotion: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(true);
  const [motionOptIn, setMotionOptIn] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let inView = false;
    const update = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  const motionEnabled = enabled && (!reducedMotion || motionOptIn);
  const running = motionEnabled && visible;
  const label = locale === "id"
    ? `${motionEnabled ? "Jeda" : "Putar"} animasi miniatur F-35 Lightning II`
    : `${motionEnabled ? "Pause" : "Play"} F-35 Lightning II model animation`;

  const toggleMotion = () => {
    if (motionEnabled) setEnabled(false);
    else {
      setEnabled(true);
      // An explicit play request can opt this model into motion even when the
      // device preference disables automatic animations elsewhere on the page.
      setMotionOptIn(true);
    }
  };

  return (
    <div ref={root} className={styles.display} data-running={running} data-motion={motionOptIn ? "full" : "system"}>
      <span className={styles.contactShadow} aria-hidden="true" />
      <span className={styles.mount} aria-hidden="true" />
      <span className={styles.pedestal} aria-hidden="true" />
      <svg className={styles.wind} viewBox="0 0 300 200" fill="none" aria-hidden="true">
        <path d="M5 103 C48 73 78 74 124 84 S226 108 293 87" />
        <path d="M8 132 C57 108 97 106 143 119 S234 142 296 115" />
        <path d="M18 67 C71 47 119 48 165 61 S245 72 293 48" />
      </svg>
      <div className={styles.aircraft}>
        <Image
          src="/images/home/f35-lightning-ii-cutout.webp"
          alt={locale === "id" ? "Miniatur tiga dimensi F-35 Lightning II di atas alas pajang" : "Three-dimensional F-35 Lightning II scale model on a display stand"}
          width={1536}
          height={1024}
          sizes="(max-width: 999px) 23vw, 16vw"
          draggable={false}
        />
        <span className={styles.portLight} aria-hidden="true" />
        <span className={styles.tailLight} aria-hidden="true" />
        <span className={styles.beacon} aria-hidden="true" />
      </div>
      <button className={styles.toggle} type="button" aria-label={label} title={label} aria-pressed={motionEnabled} onClick={toggleMotion}>
        <span className={styles.plate} aria-hidden="true"><span className={styles.status} /> F-35 LIGHTNING II</span>
        <span className={styles.playState} aria-hidden="true">
          <svg viewBox="0 0 16 16" fill="currentColor">{motionEnabled ? <path d="M4 3h3v10H4zM9 3h3v10H9z" /> : <path d="m5 2 9 6-9 6z" />}</svg>
        </span>
      </button>
    </div>
  );
}
