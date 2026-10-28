"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./WindowStudio.module.css";

// Measured inside the photographed bezel: TL, TR, BR, BL in the 1672×941 plate.
const SCREEN = [[1002, 453], [1284, 459], [1279, 632], [989, 617]] as const;
const WIDTH = 640;
const HEIGHT = 390;

/** Project a complete, fixed-resolution display into all four physical corners. */
function screenProjection(scale: number) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = SCREEN.map(([x, y]) => [x * scale, y * scale]);
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const divisor = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / divisor;
  const h = (dx1 * dy3 - dx3 * dy1) / divisor;
  return [
    (x1 - x0 + g * x1) / WIDTH, (y1 - y0 + g * y1) / WIDTH, 0, g / WIDTH,
    (x3 - x0 + h * x3) / HEIGHT, (y3 - y0 + h * y3) / HEIGHT, 0, h / HEIGHT,
    0, 0, 1, 0, x0, y0, 0, 1,
  ];
}

// Static presentation fixtures only. This component has no command input,
// network requests, shell bridge, environment/file access or authentication.
const SESSIONS = [
  { command: "demo audit --sample", heading: "Security example", lines: [
    "[demo] TLS sample · verified", "[demo] CSP example · present", "[demo] Cookie example · secure", "[demo] MFA example · enabled", "[demo] Sample manifest checked", "Demo: 5 sample checks complete",
  ] },
  { command: "demo network --sample", heading: "Sample telemetry", lines: [
    "Fictional interface · demo0", "192.0.2.10 → 192.0.2.24  HTTPS", "192.0.2.24 → 192.0.2.10  ACK", "Sample transport: TLS 1.3", "Demo packets: 128 · Dropped: 0", "Demo complete · no live capture",
  ] },
  { command: "demo analyze --sample", heading: "Analysis example", lines: [
    "Displaying fictional records...", "Demo DNS and TLS records", "Example signature comparison", "Sample outbound flows: none", "Demo queue: 0 pending samples", "Demo report · no files written",
  ] },
] as const;

function SecurityTerminal({ running, reducedMotion, locale, skipLogin, initialElapsed = 0 }: { running: boolean; reducedMotion: boolean; locale: "id" | "en"; skipLogin: boolean; initialElapsed?: number }) {
  const [elapsed, setElapsed] = useState(initialElapsed);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!running) return;
    let visible = true;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    if (host.current) observer.observe(host.current);
    const timer = window.setInterval(() => {
      if (visible && !document.hidden) setElapsed(value => value + .08);
    }, 80);
    return () => { clearInterval(timer); observer.disconnect(); };
  }, [running]);
  const displayTime = reducedMotion ? 10 : skipLogin ? elapsed : Math.max(0, elapsed - 5.6);
  const sessionIndex = Math.floor(displayTime / 14) % SESSIONS.length;
  const session = SESSIONS[sessionIndex];
  const time = displayTime % 14;
  const typed = Math.min(session.command.length, Math.floor(time * 20));
  const outputTime = Math.max(0, time - session.command.length / 20 - .4);
  const count = Math.min(session.lines.length, Math.floor(outputTime / .65));
  const progress = Math.min(1, outputTime / (session.lines.length * .65));
  if (!skipLogin && elapsed < 5.6) return (
    <div ref={host} className={styles.kaliLogin} data-security-terminal data-kali-login data-screen-stage="login" data-terminal-time={elapsed.toFixed(2)}>
      <div className={styles.kaliTop}><span>IFA · Linux desktop</span><span>{locale === "en" ? "Guest preview" : "Pratinjau tamu"}</span></div>
      <div className={styles.kaliIdentity}>
        <svg viewBox="0 0 180 80" fill="none" aria-hidden="true"><path d="M13 62 C44 11 92 14 143 35 L158 30 L171 37 L154 43 L139 40 C103 26 67 27 46 43 C85 21 128 49 144 65 C120 48 86 39 63 49 C88 42 111 55 119 69 C92 54 70 56 50 66 L24 71" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <strong>KALI LINUX</strong><span>{locale === "en" ? "Visual demo workspace" : "Ruang kerja demo visual"}</span>
      </div>
      <div className={styles.kaliGuest}><span>guest · IFA demo</span><span aria-hidden="true">••••••••</span><span className={styles.kaliEnter}>{locale === "en" ? "Entering guest demo…" : "Memulai demo tamu…"} →</span></div>
      <div className={styles.kaliProgress}><span style={{ transform: `scaleX(${Math.min(1, elapsed / 5.6)})` }} /></div>
      <small>{locale === "en" ? "Visual simulation · no real sign-in" : "Simulasi visual · tanpa login nyata"}</small>
    </div>
  );
  return (
    <div ref={host} className={styles.terminal} data-security-terminal data-screen-stage="terminal" data-terminal-time={elapsed.toFixed(2)}>
      <div className={styles.terminalToolbar}><span className={styles.windowDots}><i /><i /><i /></span><span>guest@ifa-demo — terminal</span><span>⌘ 1</span></div>
      <div className={styles.terminalTabs}><span>Terminal</span><span>{session.heading}</span><b><i />DEMO</b></div>
      <div className={styles.terminalBody}>
        <div className={styles.terminalIdentity}><span>IFA / SECURITY OPERATIONS</span><span>Isolated demonstration workspace</span></div>
        <code className={styles.terminalCommand}><span>demo@lab:~ $</span><span>{session.command.slice(0, typed)}</span>{typed < session.command.length && <i className={styles.terminalCursor} />}</code>
        <pre className={styles.terminalOutput} aria-hidden="true">
          {session.lines.slice(Math.max(0, count - 3), count).map((line, index) => <span key={`${sessionIndex}-${count}-${index}`} className={line.startsWith("[demo]") ? styles.terminalPass : undefined}><span>{Math.max(0, count - 3) + index + 1}</span>{line}</span>)}
        </pre>
        <div className={styles.terminalProgress}><span style={{ transform: `scaleX(${progress})` }} /></div>
        <code className={styles.terminalPrompt}><span>demo@lab:~ $</span><i className={styles.terminalCursor} /></code>
      </div>
      <div className={styles.terminalFooter}><span><i />{progress === 1 ? "DEMO COMPLETE" : "PLAYING SAMPLE DATA"}</span><span>{locale === "en" ? "SIMULATION · NO SYSTEM ACCESS" : "SIMULASI · TANPA AKSES SISTEM"}</span></div>
    </div>
  );
}

export default function StudioLaptop({ mode, running, reducedMotion, locale, onChange }: { mode: string; running: boolean; reducedMotion: boolean; locale: "id" | "en"; onChange: () => void }) {
  const screen = useRef<HTMLButtonElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [viewerElapsed, setViewerElapsed] = useState(0);
  const [skipLogin, setSkipLogin] = useState(false);
  useEffect(() => {
    const element = screen.current;
    const scene = element?.parentElement;
    if (!element || !scene) return;
    const resize = () => {
      element.style.transform = `matrix3d(${screenProjection(scene.clientWidth / 1672).join(",")})`;
      element.dataset.mapped = "true";
    };
    const observer = new ResizeObserver(resize); observer.observe(scene); resize();
    return () => observer.disconnect();
  }, []);
  return (
    <><button ref={screen} type="button" className={styles.laptop} data-ui data-laptop-screen data-virtual-width={WIDTH} data-virtual-height={HEIGHT} aria-label={locale === "en" ? "MacBook Pro: open readable screen" : "MacBook Pro: perbesar tampilan layar"} onClick={() => { setViewerElapsed(Number(screen.current?.querySelector<HTMLElement>("[data-security-terminal]")?.dataset.terminalTime ?? 0)); viewer.current?.showModal(); setExpanded(true); }}>
      {mode === "code" && <SecurityTerminal running={running} reducedMotion={reducedMotion} locale={locale} skipLogin={skipLogin} />}
      {mode === "globe" && <div className={styles.globeScreen}><span className={styles.globe} /><span>IFA · Connected ideas</span></div>}
    </button>
    <dialog ref={viewer} className={styles.laptopDialog} data-ui data-laptop-viewer aria-label={locale === "en" ? "MacBook display" : "Layar MacBook"} onClose={() => setExpanded(false)} onClick={event => { if (event.target === event.currentTarget) viewer.current?.close(); }}>
      <div className={styles.laptopViewerHeader}><span>MacBook Pro · IFA workspace</span><div>{mode === "code" && !skipLogin && <button type="button" data-start-demo onClick={() => setSkipLogin(true)}>{locale === "en" ? "Start demo" : "Mulai demo"}</button>}<button type="button" onClick={onChange}>{locale === "en" ? "Change display" : "Ganti tampilan"}</button><button type="button" onClick={() => viewer.current?.close()}>{locale === "en" ? "Close" : "Tutup"} ×</button></div></div>
      <div className={styles.laptopViewerContent}>
        {expanded && mode === "code" && <SecurityTerminal running={running} reducedMotion={reducedMotion} initialElapsed={viewerElapsed} locale={locale} skipLogin={skipLogin} />}
        {expanded && mode === "globe" && <div className={styles.globeScreen}><span className={styles.globe} /><span>IFA · Connected ideas</span></div>}
      </div>
    </dialog></>
  );
}
