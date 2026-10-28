"use client";

import { useEffect, useRef } from "react";
import { layerStyle, useStudioLayer, type LayerProps } from "./studio-scene-layers";
import styles from "./WindowStudio.module.css";

const VIEW = { x: 882, y: 204, width: 25, height: 88 };
const CORNERS = [[887, 210], [900.5, 210], [900, 286.5], [886.5, 285.5]];
const WIDTH = 128, HEIGHT = 640;

function projectFrame(ctx: CanvasRenderingContext2D, source: HTMLCanvasElement) {
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = CORNERS;
  ctx.save(); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(dx, dy); ctx.closePath(); ctx.clip();
  ctx.transform((bx - ax) / WIDTH, (by - ay) / WIDTH, (dx - ax) / HEIGHT, (dy - ay) / HEIGHT, ax, ay);
  ctx.drawImage(source, 0, 0); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(cx, cy); ctx.lineTo(dx, dy); ctx.closePath(); ctx.clip();
  const a = (cx - dx) / WIDTH, b = (cy - dy) / WIDTH, c = (cx - bx) / HEIGHT, d = (cy - by) / HEIGHT;
  ctx.transform(a, b, c, d, bx - a * WIDTH, by - b * WIDTH); ctx.drawImage(source, 0, 0); ctx.restore();
}

/** A real local video loop, mapped into the photographed tower's LED wall. */
export default function StudioFacadeVideo({ phase, running }: LayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameRef = useRef<HTMLCanvasElement | null>(null);
  const { canvasRef, redraw } = useStudioLayer(VIEW, running, (ctx, elapsed, canvas) => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    if (!frameRef.current) { frameRef.current = document.createElement("canvas"); frameRef.current.width = WIDTH; frameRef.current.height = HEIGHT; }
    const frame = frameRef.current, output = frame.getContext("2d")!;
    output.fillStyle = "#082436"; output.fillRect(0, 0, WIDTH, HEIGHT);
    const scale = Math.max(WIDTH / video.videoWidth, (HEIGHT * .72) / video.videoHeight);
    const width = video.videoWidth * scale, height = video.videoHeight * scale;
    output.drawImage(video, (WIDTH - width) / 2, 55, width, height);
    output.globalCompositeOperation = "screen"; output.fillStyle = "#64246555"; output.fillRect(0, 0, WIDTH, HEIGHT);
    output.globalCompositeOperation = "source-over";
    output.fillStyle = "#bbf6f9"; output.textAlign = "center"; output.font = "600 24px sans-serif";
    output.fillText("IFA", WIDTH / 2, 38); output.font = "14px sans-serif"; output.fillText("CONNECTED", WIDTH / 2, 570); output.fillText("CITY", WIDTH / 2, 591);
    // Fine LED rows integrate the moving picture with the architectural surface.
    output.fillStyle = "#07112228"; for (let y = 0; y < HEIGHT; y += 5) output.fillRect(0, y, WIDTH, 1);
    ctx.globalAlpha = phase === "day" || phase === "morning" ? .8 : .96;
    projectFrame(ctx, frame);
    canvas.dataset.videoTime = video.currentTime.toFixed(3); canvas.dataset.videoReady = "true";
    canvas.dataset.mediaElapsed = elapsed.toFixed(2);
  });
  useEffect(() => {
    const video = document.createElement("video");
    video.muted = true; video.loop = true; video.playsInline = true; video.preload = "auto";
    video.src = "/images/home/cyber-map-loop.mp4"; videoRef.current = video;
    const ready = () => redraw.current?.(); video.addEventListener("loadeddata", ready); video.load();
    return () => { video.pause(); video.removeEventListener("loadeddata", ready); video.removeAttribute("src"); video.load(); videoRef.current = null; };
  }, [redraw]);
  useEffect(() => {
    const video = videoRef.current, canvas = canvasRef.current;
    if (!video || !canvas) return;
    let visible = true;
    const update = () => {
      if (running && visible && !document.hidden) void video.play().catch(() => { /* Keep the existing photographic LED wall if autoplay is unavailable. */ });
      else video.pause();
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }); observer.observe(canvas);
    document.addEventListener("visibilitychange", update); update();
    return () => { video.pause(); observer.disconnect(); document.removeEventListener("visibilitychange", update); };
  }, [running, canvasRef]);
  return <canvas ref={canvasRef} className={styles.outdoorObject} style={layerStyle(VIEW)} data-scene-object="facade-video" aria-hidden="true" />;
}
