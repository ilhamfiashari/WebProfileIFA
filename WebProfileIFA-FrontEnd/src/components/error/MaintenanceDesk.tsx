"use client";

import { useEffect, useRef, useState } from "react";
import { Wrench } from "lucide-react";
import type { Locale } from "@/i18n/config";
import styles from "./MaintenanceScreen.module.css";

export function MaintenanceMonitor({ locale, paused }: { locale: Locale; paused: boolean }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => { if (!document.hidden) setTick((value) => value + 1); }, 90);
    return () => window.clearInterval(timer);
  }, [paused]);
  const commands = locale === "id"
    ? ["Menyiapkan pembaruan layanan…", "Menjaga keamanan data…", "Menyempurnakan pengalaman…", "Kami segera kembali online."]
    : ["Preparing service updates…", "Keeping your data protected…", "Refining your experience…", "We will be back online soon."];
  const step = Math.floor(tick / 64) % commands.length;
  const text = commands[step].slice(0, paused ? undefined : Math.min(commands[step].length, (tick % 64) * 2));
  return (
    <div className={styles.monitor} data-ui role="img" aria-label={locale === "id" ? "Layar komputer menampilkan animasi aktivitas pemeliharaan sistem" : "Computer screen showing an animated system maintenance activity"}>
      <div className={styles.monitorHeading}><Wrench aria-hidden="true" /><span>{locale === "id" ? "PEMELIHARAAN SISTEM" : "SYSTEM MAINTENANCE"}</span></div>
      <code className={styles.monitorCommand} aria-hidden="true">$ maintenance --safe</code>
      <div className={styles.monitorProgress} aria-hidden="true"><i /></div>
      <code className={styles.monitorLog} aria-hidden="true"><span>{text}<b>_</b></span><span>{locale === "id" ? "Mohon tunggu sebentar." : "Please stand by."}</span></code>
      <div className={styles.monitorFooter} aria-hidden="true"><span>IFA / SECURE LAB</span><i /><i /><i /></div>
    </div>
  );
}

export function MaintenanceClock({ locale, paused }: { locale: Locale; paused: boolean }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const hour = useRef<SVGGElement>(null);
  const minute = useRef<SVGGElement>(null);
  const second = useRef<SVGGElement>(null);
  useEffect(() => {
    let lastMinute = -1;
    const update = () => {
      if (document.hidden) return;
      const now = new Date();
      const seconds = now.getSeconds() + (paused ? 0 : now.getMilliseconds() / 1000);
      const minutes = now.getMinutes() + seconds / 60;
      hour.current?.setAttribute("transform", `rotate(${(now.getHours() % 12 + minutes / 60) * 30} 50 50)`);
      minute.current?.setAttribute("transform", `rotate(${minutes * 6} 50 50)`);
      second.current?.setAttribute("transform", `rotate(${seconds * 6} 50 50)`);
      if (now.getMinutes() !== lastMinute) {
        lastMinute = now.getMinutes();
        const time = new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", { hour: "2-digit", minute: "2-digit" }).format(now);
        svgRef.current?.setAttribute("aria-label", `${locale === "id" ? "Jam lokal" : "Local time"}: ${time}`);
      }
    };
    update();
    const timer = window.setInterval(update, paused ? 1000 : 100);
    return () => window.clearInterval(timer);
  }, [locale, paused]);
  return (
    <svg className={styles.clockDial} ref={svgRef} viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={locale === "id" ? "Jam lokal" : "Local time"}>
      {Array.from({ length: 60 }, (_, i) => {
        const angle = i * Math.PI / 30;
        const radius = i % 5 === 0 ? 40 : 43;
        return <line key={i} x1={(50 + Math.sin(angle) * radius).toFixed(3)} y1={(50 - Math.cos(angle) * radius).toFixed(3)} x2={(50 + Math.sin(angle) * 45).toFixed(3)} y2={(50 - Math.cos(angle) * 45).toFixed(3)} stroke="#766040" strokeWidth={i % 5 === 0 ? 1 : .45} />;
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const n = i + 1, a = n * Math.PI / 6;
        return <text key={n} x={(50 + Math.sin(a) * 33).toFixed(3)} y={(53 - Math.cos(a) * 33).toFixed(3)} textAnchor="middle" fill="#443727" fontFamily="Georgia, serif" fontWeight="700" fontSize="10">{n}</text>;
      })}
      <text x="50" y="69" textAnchor="middle" fontSize="3.2" fontFamily="Georgia, serif" fill="#8f7855">WIND-UP</text>
      <g ref={hour}><path d="M48.7 56 48.3 29 50 24 51.7 29 51.3 56Z" fill="#393529" /></g>
      <g ref={minute}><path d="M49.2 57 49.1 16 50 11 50.9 16 50.8 57Z" fill="#393529" /></g>
      <g ref={second}><path d="M50 59V10" stroke="#aa4938" strokeWidth=".7" /><circle cx="50" cy="58" r="1.4" fill="#aa4938" /></g>
      <circle cx="50" cy="50" r="2.6" fill="#b69b68" stroke="#6c5638" strokeWidth=".7" />
    </svg>
  );
}

export function MaintenanceGlobe({ paused }: { paused: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rotationTime = useRef(0);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const size = canvas.width;
    const map = document.createElement("canvas");
    map.width = 485; map.height = 218;
    const source = map.getContext("2d", { willReadFrequently: true });
    if (!source) return;
    let pixels: Uint8ClampedArray | null = null;
    const output = context.createImageData(size, size);
    const points: { offset: number; longitude: number; latitude: number; light: number; glint: number; alpha: number }[] = [];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const nx = (x + .5 - size / 2) / (size / 2 - 1), ny = (y + .5 - size / 2) / (size / 2 - 1);
      const r = nx * nx + ny * ny;
      if (r > 1) continue;
      const depth = Math.sqrt(1 - r);
      points.push({ offset: (y * size + x) * 4, longitude: Math.atan2(nx, depth), latitude: Math.asin(-ny), light: Math.max(.3, .43 + .48 * depth - .12 * nx - .12 * ny), glint: 58 * Math.pow(Math.max(0, .8 * depth - .3 * nx - .4 * ny), 22), alpha: Math.min(1, (1 - Math.sqrt(r)) * size / 3) });
    }
    const draw = () => {
      if (!pixels) return;
      const phase = rotationTime.current * Math.PI * 2 / 65000;
      for (const p of points) {
        const longitude = p.longitude - phase;
        const u = ((longitude / (2 * Math.PI) + .5) % 1 + 1) % 1;
        const v = .5 - p.latitude / Math.PI;
        const i = (Math.min(217, Math.floor(v * 218)) * 485 + Math.floor(u * 485)) * 4;
        const luminance = pixels[i] * .3 + pixels[i + 1] * .59 + pixels[i + 2] * .11;
        const land = Math.max(0, Math.min(1, (158 - luminance) / 20));
        const grid = Math.abs(Math.sin(longitude * 6)) < .025 || Math.abs(Math.sin(p.latitude * 6)) < .025 ? 15 : 0;
        output.data[p.offset] = Math.round((12 + land * 189) * p.light + p.glint);
        output.data[p.offset + 1] = Math.round((72 + land * 118) * p.light + p.glint + grid);
        output.data[p.offset + 2] = Math.round((125 + land * 12) * p.light + p.glint + grid);
        output.data[p.offset + 3] = Math.round(p.alpha * 255);
      }
      context.putImageData(output, 0, 0);
    };
    const image = new Image();
    let frame = 0, last = 0, previous = performance.now(), disposed = false;
    image.onload = () => {
      if (disposed) return;
      source.filter = "blur(1px)";
      source.drawImage(image, 370, 115, 485, 218, 0, 0, 485, 218);
      pixels = source.getImageData(0, 0, 485, 218).data;
      draw();
    };
    image.src = "/images/home/cyber-lab-day-lit-inset.webp";
    const tick = (time: number) => {
      const delta = Math.min(time - previous, 150);
      previous = time;
      if (!document.hidden) {
        rotationTime.current += delta;
        if (time - last > 80) { draw(); last = time; }
      }
      frame = requestAnimationFrame(tick);
    };
    if (!paused) frame = requestAnimationFrame(tick);
    return () => { disposed = true; cancelAnimationFrame(frame); image.onload = null; };
  }, [paused]);
  return <canvas ref={canvasRef} width="192" height="192" className={styles.globe} aria-hidden="true" />;
}
