"use client";

import { X } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import art from "./WindowStudio.module.css";
import styles from "./StudioIot.module.css";

// Repeatable demo readings let the monitor run entirely in the browser.
const READINGS = [
  [26.4, 64], [26.5, 64], [26.7, 65], [26.6, 66],
  [26.8, 65], [26.9, 64], [26.7, 63], [26.5, 64],
] as const;

export function StudioIot({ locale, active }: { locale: "id" | "en"; active: boolean }) {
  const english = locale === "en";
  const titleId = useId();
  const dialogId = useId();
  const monitor = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [stream, setStream] = useState(true);
  const [sample, setSample] = useState(0);
  const [motion, setMotion] = useState(false);
  const streaming = open && active && stream;
  const [temperature, humidity] = READINGS[sample % READINGS.length];

  useEffect(() => {
    if (!streaming) return;
    const timer = window.setInterval(() => setSample((previous) => previous + 1), 3500);
    return () => window.clearInterval(timer);
  }, [streaming]);

  const show = () => {
    const dialog = monitor.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    setOpen(true);
  };

  const close = () => monitor.current?.close();
  const temperatureText = temperature.toLocaleString(english ? "en" : "id", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const motionText = motion
    ? english ? "Detected" : "Terdeteksi"
    : english ? "Clear" : "Tidak ada";

  return (
    <>
      <div className={art.iotNode} data-studio-iot data-active={active} data-monitor-open={open}>
        <Image src="/images/home/panorama-iot-node.webp" width={576} height={399} unoptimized alt="" />
        <span className={art.iotScreenGlow} aria-hidden="true" />
        <span className={art.iotActivity} aria-hidden="true" />
        <button
          ref={trigger}
          type="button"
          className={art.iotHit}
          aria-label={english ? "Open IoT sensor monitor" : "Buka monitor sensor IoT"}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={dialogId}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => { event.stopPropagation(); show(); }}
        />
      </div>
      <dialog
        ref={monitor}
        id={dialogId}
        className={styles.monitor}
        aria-labelledby={titleId}
        data-ui
        data-iot-monitor
        onClose={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }); }}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      >
        <div className={styles.shell}>
          <header className={styles.header}>
            <div>
              <h2 id={titleId}>{english ? "IoT sensor monitor" : "Monitor sensor IoT"}</h2>
              <p>{english ? "Simulated workspace readings" : "Simulasi pembacaan sensor ruang kerja"}</p>
            </div>
            <button type="button" className={styles.close} onClick={close} aria-label={english ? "Close monitor" : "Tutup monitor"}><X size={20} aria-hidden="true" /></button>
          </header>
          <div className={styles.screen}>
            <div className={styles.screenHeader}>
              <strong>IoT Node</strong>
              <span className={styles.link} data-streaming={streaming}>
                {streaming ? english ? "Sampling" : "Membaca sensor" : english ? "Auto sampling paused" : "Pembacaan otomatis dijeda"}
              </span>
            </div>
            <dl className={styles.readings}>
              <div><dt>{english ? "Temperature" : "Suhu"}</dt><dd>{temperatureText} <small>°C</small></dd></div>
              <div><dt>{english ? "Humidity" : "Kelembapan"}</dt><dd>{humidity}<small>%</small></dd></div>
              <div><dt>{english ? "Motion" : "Gerak"}</dt><dd data-motion={motion}>{motionText}</dd></div>
            </dl>
            <div className={styles.sample} data-iot-sample={sample + 1}>
              <span key={sample} className={styles.samplePing} aria-hidden="true" />
              {english ? "Sample" : "Sampel"} {sample + 1}
            </div>
          </div>
          <div className={styles.controls}>
            <button type="button" onClick={() => setSample((previous) => previous + 1)}>{english ? "Read sensors" : "Baca sensor"}</button>
            <button type="button" aria-pressed={motion} onClick={() => { setMotion(!motion); setSample((previous) => previous + 1); }}>{english ? "Simulate motion" : "Simulasikan gerak"}</button>
            <button type="button" aria-pressed={active && stream} disabled={!active} onClick={() => setStream(!stream)}>{english ? "Auto sampling" : "Baca otomatis"}</button>
          </div>
          <p className="sr-only" role="status">{english ? "Motion" : "Gerak"}: {motionText}</p>
        </div>
      </dialog>
    </>
  );
}
