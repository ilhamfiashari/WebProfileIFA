"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./WindowStudio.module.css";

export default function StudioRobot({ mode, running, locale, onWave }: { mode: string; running: boolean; locale: "id" | "en"; onWave: () => void }) {
  const robotRef = useRef<HTMLButtonElement>(null);
  const headRef = useRef<HTMLSpanElement>(null);
  const [speaking, setSpeaking] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const voiceTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (voiceTimer.current) window.clearTimeout(voiceTimer.current);
    if (utteranceRef.current) {
      utteranceRef.current.onend = null; utteranceRef.current.onerror = null;
      window.speechSynthesis?.cancel();
    }
  }, []);
  useEffect(() => {
    const robot = robotRef.current, head = headRef.current;
    const scene = robot?.closest<HTMLElement>("[data-studio-theme]");
    if (!robot || !head || !scene || !running || mode === "off") return;
    let frame = 0, previous = 0;
    const target = { x: 0, y: 0 }, look = { x: 0, y: 0 };
    const tick = (now: number) => {
      const dt = previous ? Math.min(.06, (now - previous) / 1000) : 1 / 60; previous = now;
      const blend = 1 - Math.exp(-10 * dt);
      look.x += (target.x - look.x) * blend; look.y += (target.y - look.y) * blend;
      head.style.setProperty("--robot-yaw", `${(look.x * 18).toFixed(2)}deg`);
      head.style.setProperty("--robot-pitch", `${(-look.y * 11).toFixed(2)}deg`);
      head.style.setProperty("--robot-roll", `${(look.x * 5).toFixed(2)}deg`);
      head.style.setProperty("--robot-shift", `${(look.x * .11).toFixed(3)}cqw`);
      head.dataset.lookX = look.x.toFixed(3); head.dataset.lookY = look.y.toFixed(3);
      if (Math.abs(target.x - look.x) + Math.abs(target.y - look.y) > .0015) frame = requestAnimationFrame(tick);
      else { frame = 0; previous = 0; if (!target.x && !target.y) robot.dataset.tracking = "false"; }
    };
    const animate = () => { if (!frame) frame = requestAnimationFrame(tick); };
    const reset = () => { target.x = target.y = 0; animate(); };
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (!(event.target instanceof Node) || !scene.contains(event.target)) { if (robot.dataset.tracking === "true") reset(); return; }
      const bounds = scene.getBoundingClientRect(), position = robot.getBoundingClientRect();
      const cx = position.left + position.width * .53, cy = position.top + position.height * .19;
      target.x = Math.max(-1, Math.min(1, (event.clientX - cx) / (bounds.width * .4)));
      target.y = Math.max(-1, Math.min(1, (event.clientY - cy) / (bounds.height * .62)));
      robot.dataset.tracking = "true"; animate();
    };
    window.addEventListener("pointermove", follow, { passive: true }); window.addEventListener("blur", reset);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("pointermove", follow); window.removeEventListener("blur", reset); };
  }, [running, mode]);
  const greet = () => {
    onWave(); setSpeaking(true);
    if (voiceTimer.current) window.clearTimeout(voiceTimer.current);
    voiceTimer.current = window.setTimeout(() => setSpeaking(false), 7000);
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
    if (utteranceRef.current) { utteranceRef.current.onend = null; utteranceRef.current.onerror = null; }
    window.speechSynthesis.cancel();
    const message = new SpeechSynthesisUtterance(locale === "en" ? "Hello! I am the IFA robot. Welcome to Ilham Firman Ashari's workspace. Let's explore technology together." : "Halo! Saya robot IFA. Selamat datang di ruang kerja Ilham Firman Ashari. Mari menjelajahi teknologi bersama.");
    message.lang = locale === "en" ? "en-US" : "id-ID"; message.rate = 1.03; message.pitch = 1.15; message.volume = .7;
    const voice = window.speechSynthesis.getVoices().find(item => item.lang.startsWith(locale === "en" ? "en" : "id")); if (voice) message.voice = voice;
    message.onend = message.onerror = () => { setSpeaking(false); utteranceRef.current = null; };
    utteranceRef.current = message; window.speechSynthesis.speak(message);
  };
  return <button ref={robotRef} type="button" className={styles.robot} onClick={greet} data-studio-robot data-speaking={speaking} aria-label={locale === "en" ? "Robot: wave and say hello" : "Robot: melambaikan tangan dan menyapa"} aria-pressed={mode === "wave"}>
    <span className={styles.robotBody} /><span ref={headRef} className={styles.robotHead} data-robot-head /><span className={styles.robotArm} />
    {speaking && <span className={styles.robotSpeech}>{locale === "en" ? "Hello from IFA!" : "Halo dari IFA!"}</span>}
  </button>;
}
