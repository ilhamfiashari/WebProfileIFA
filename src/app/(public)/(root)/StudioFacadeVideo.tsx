"use client";

import { useEffect, useRef, useState } from "react";
import type { SolarPhase } from "@/lib/solar-phase";
import { quadProjection } from "./studio-scene-layers";
import styles from "./WindowStudio.module.css";

// TL, TR, BR, BL of the photographed tower's LED wall in the 1672×941 plate.
const CORNERS = [[887, 210], [900.5, 210], [900, 286.5], [886.5, 285.5]] as const;
const WIDTH = 128, HEIGHT = 640;

/**
 * A real local video loop, mapped into the photographed tower's LED wall. The
 * browser decodes and presents the frames on the compositor at the clip's own
 * cadence; the text and LED rows are a static CSS overlay in the same box.
 */
export default function StudioFacadeVideo({ phase, active }: { phase: SolarPhase; active: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const box = boxRef.current, scene = box?.parentElement;
    if (!box || !scene) return;
    const resize = () => { box.style.transform = `matrix3d(${quadProjection(CORNERS, WIDTH, HEIGHT, scene.clientWidth / 1672).join(",")})`; };
    const observer = new ResizeObserver(resize); observer.observe(scene); resize();
    return () => observer.disconnect();
  }, [failed]);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    // Autoplay can be refused; the poster frame then stays on the wall.
    if (active) void video.play().catch(() => { /* Keep the poster frame. */ });
    else video.pause();
  }, [active, failed]);
  // Without a playable source the photographed LED wall remains visible.
  if (failed) return null;
  return <div ref={boxRef} className={`${styles.outdoorObject} ${styles.facadeVideo}`} style={{ opacity: phase === "day" || phase === "morning" ? .8 : .96 }} data-scene-object="facade-video" aria-hidden="true">
    <video ref={videoRef} src="/images/home/facade-loop.mp4" muted loop playsInline preload="auto" poster="/images/home/facade-poster.webp"
      onLoadedData={event => { event.currentTarget.parentElement!.dataset.videoReady = "true"; }} onError={() => setFailed(true)} />
    <span className={styles.facadeOverlay}><b>IFA</b><i>CONNECTED<br />CITY</i></span>
  </div>;
}
