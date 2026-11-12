"use client";

import { type FormEvent, type KeyboardEvent as ReactKeyboardEvent, useContext, useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { CornerLeftUp, FileText, Folder, X } from "lucide-react";
import styles from "./WindowStudio.module.css";
import { quadProjection, StudioClockContext } from "./studio-scene-layers";
import { autoMode, paintScreen, SCREEN, SCREEN_MODES, typedCount, type ScreenMode } from "./laptop-screen";
import { emitStudioEvent } from "./studio-events";
import { setPanorama } from "./panorama-store";
import { createMachine, listing, promptPath, run, type Line } from "./mini-computer";

// Measured inside the photographed bezel: TL, TR, BR, BL in the 1672×941 plate.
const CORNERS = [[1002, 453], [1284, 459], [1279, 632], [989, 617]] as const;
type Locale = "id" | "en";
const MODE_NAMES: Record<string, [string, string]> = { auto: ["Otomatis", "Auto"], kali: ["Desktop Kali", "Kali desktop"], terminal: ["Terminal aman", "Secure terminal"], stego: ["Steganografi", "Steganography"], network: ["Lab jaringan", "Network lab"], dashboard: ["Dasbor analitik", "Analytics dashboard"], iot: ["Sensor IoT", "IoT sensors"], research: ["Visualisasi riset", "Research view"], off: ["Layar mati", "Screen off"] };
export const LAPTOP_SETTINGS = ["auto", ...SCREEN_MODES, "off"];
export const laptopLabel = (setting: string, locale: Locale) => MODE_NAMES[setting]?.[locale === "en" ? 1 : 0] ?? setting;

/**
 * Paint the display from the studio clock. The canvas is redrawn imperatively,
 * about twenty times a second, and never through a React render.
 */
function useScreen(setting: string, locale: Locale, reducedMotion: boolean, density: number, announce: boolean) {
  const clock = useContext(StudioClockContext);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = SCREEN.width * density; canvas.height = SCREEN.height * density;
    let last = -1, typed = -1;
    const paint = (elapsed: number, force: boolean) => {
      if (!force && (setting === "off" || (elapsed >= last && elapsed - last < .05))) return;
      last = elapsed;
      // Reduced motion shows one finished frame instead of a typing sequence.
      const time = reducedMotion ? 10.5 : elapsed;
      ctx.setTransform(density, 0, 0, density, 0, 0); paintScreen(ctx, setting, time, locale === "en");
      canvas.dataset.screenTime = time.toFixed(2);
      if (!announce || reducedMotion || setting === "off") return;
      const mode = setting === "auto" ? autoMode(time) : (setting as ScreenMode), count = typedCount(mode, time);
      // The desk keyboard lights up for each character the script types.
      if (typed >= 0 && count > typed) emitStudioEvent("typing", { chars: count - typed, source: "auto", channel: "terminal" });
      typed = count;
    };
    paint(clock?.elapsed ?? 0, true);
    const remove = clock?.add(1, frame => paint(frame.elapsed, frame.dt === 0));
    return () => remove?.();
  }, [clock, setting, locale, reducedMotion, density, announce]);
  return ref;
}

function ViewerScreen({ setting, locale, reducedMotion }: { setting: string; locale: Locale; reducedMotion: boolean }) {
  const canvas = useScreen(setting, locale, reducedMotion, 2, false);
  return <canvas ref={canvas} className={styles.viewerScreen} role="img" aria-label={locale === "en" ? `Laptop display: ${laptopLabel(setting, locale)}. Fictional sample data.` : `Layar laptop: ${laptopLabel(setting, locale)}. Data sampel fiktif.`} />;
}

/**
 * The mini computer: a file explorer beside a terminal, both driven by the same
 * in-memory machine (mini-computer.ts). Clicking a folder or file types the
 * matching command, so the two panes always agree.
 */
function MiniComputer({ locale, onExit }: { locale: Locale; onExit: () => void }) {
  const english = locale === "en";
  const [machine] = useState(() => createMachine(english));
  const [lines, setLines] = useState<Line[]>(() => [{ kind: "out", text: english ? "IFA mini computer. Type help, or click a folder on the left." : "Mini komputer IFA. Ketik help, atau klik folder di sebelah kiri." }]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [recall, setRecall] = useState(0);
  const timers = useRef<number[]>([]);
  const alive = useRef(true);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { alive.current = true; const pending = timers.current; return () => { alive.current = false; for (const timer of pending) window.clearTimeout(timer); }; }, []);
  useEffect(() => { const box = log.current; if (box) box.scrollTop = box.scrollHeight; }, [lines]);
  const print = (added: Line[]) => setLines(current => [...current, ...added].slice(-120));
  const execute = (typed: string) => {
    if (busy) return;
    const prompt = promptPath(machine), outcome = run(machine, typed, english), known = !outcome.lines.some(line => line.kind === "warn");
    setValue(""); setRecall(0);
    if (!typed.trim()) return;
    emitStudioEvent("command", { command: typed.trim().slice(0, 96), ok: known, source: "user", channel: "terminal" });
    if (outcome.effect === "clear") { setLines([]); return; }
    print([{ kind: "in", text: `${prompt}$ ${typed.slice(0, 96)}` }, ...outcome.lines]);
    if (outcome.effect === "exit") { onExit(); return; }
    if (typeof outcome.effect === "object") setPanorama({ laptop: outcome.effect.mode });
    // Staged output and the local hash arrive a moment later; the prompt waits for them.
    if (outcome.later?.length) {
      setBusy(true);
      const last = Math.max(...outcome.later.map(step => step.after));
      for (const step of outcome.later) timers.current.push(window.setTimeout(() => { print(step.lines); if (step.after === last) { setBusy(false); field.current?.focus(); } }, step.after));
    }
    if (outcome.pending) { setBusy(true); void outcome.pending.then(result => { if (alive.current) { print(result); setBusy(false); field.current?.focus(); } }); }
  };
  const submit = (event: FormEvent) => { event.preventDefault(); execute(value); };
  const keys = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key.length === 1) emitStudioEvent("typing", { chars: 1, source: "user", channel: "terminal", key: event.key });
    // Up and down walk through earlier commands, as in a real shell.
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const next = Math.max(0, Math.min(machine.history.length, recall + (event.key === "ArrowUp" ? 1 : -1)));
    setRecall(next); setValue(next ? machine.history[machine.history.length - next] : "");
  };
  const entries = listing(machine);
  return <div className={styles.miniComputer} data-mini-computer>
    <nav className={styles.miniFiles} aria-label={english ? "Files" : "Berkas"}>
      <strong>{english ? "Files" : "Berkas"}</strong>
      <span className={styles.miniPath}>{promptPath(machine)}</span>
      <ul>
        {machine.cwd.length > 0 && <li><button type="button" disabled={busy} onClick={() => execute("cd ..")}><CornerLeftUp size={15} />..</button></li>}
        {entries.map(entry => <li key={entry.name}><button type="button" disabled={busy} data-entry={entry.folder ? "folder" : "file"} onClick={() => execute(`${entry.folder ? "cd" : "cat"} ${entry.name}`)}>{entry.folder ? <Folder size={15} /> : <FileText size={15} />}{entry.name}</button></li>)}
        {!entries.length && <li className={styles.miniEmpty}>{english ? "Empty folder" : "Folder kosong"}</li>}
      </ul>
    </nav>
    <div className={styles.demoTerminal} data-demo-terminal>
      <div ref={log} className={styles.demoLog} role="log" aria-live="polite">
        {lines.map((line, index) => <div key={index} data-kind={line.kind}>{line.text}</div>)}
      </div>
      <form onSubmit={submit} className={styles.demoPrompt}>
        <label htmlFor="ifa-demo-command">{promptPath(machine)}$</label>
        <input ref={field} id="ifa-demo-command" value={value} maxLength={96} disabled={busy} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder={english ? "type help" : "ketik help"} onChange={event => setValue(event.target.value)} onKeyDown={keys} />
      </form>
      <p className={styles.demoNote}>{english ? "Simulation: fixed commands and files kept in this page's memory. No shell, no network, no access to your device." : "Simulasi: perintah tetap dan berkas yang hanya ada di memori halaman ini. Tanpa shell, tanpa jaringan, tanpa akses ke perangkat Anda."}</p>
    </div>
  </div>;
}

export default function StudioLaptop({ setting, reducedMotion, locale }: { setting: string; reducedMotion: boolean; locale: Locale }) {
  const english = locale === "en";
  const screen = useRef<HTMLButtonElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const flight = useRef<gsap.core.Tween | null>(null);
  const [open, setOpen] = useState(false);
  const [trying, setTrying] = useState(false);
  const desk = useScreen(setting, locale, reducedMotion, 1, true);
  useEffect(() => {
    const element = screen.current, scene = element?.parentElement;
    if (!element || !scene) return;
    // Project the fixed-size display onto the four photographed corners of the panel.
    const resize = () => { element.style.transform = `matrix3d(${quadProjection(CORNERS, SCREEN.width, SCREEN.height, scene.clientWidth / 1672).join(",")})`; element.dataset.mapped = "true"; };
    const observer = new ResizeObserver(resize); observer.observe(scene); resize();
    return () => observer.disconnect();
  }, []);
  useEffect(() => () => { flight.current?.kill(); }, []);
  /** The viewer grows out of the laptop's own screen and folds back into it. */
  const fly = (opening: boolean, done: () => void) => {
    const dialog = viewer.current, from = screen.current?.getBoundingClientRect();
    flight.current?.kill();
    if (!dialog || !from || reducedMotion) { done(); return; }
    gsap.set(dialog, { clearProps: "transform,opacity" });
    const to = dialog.getBoundingClientRect();
    const folded = { x: from.left - to.left, y: from.top - to.top, scaleX: from.width / to.width, scaleY: from.height / to.height, rotateY: -6, rotateX: 2, opacity: .3, transformOrigin: "0 0", transformPerspective: 1100 };
    flight.current = opening
      ? gsap.fromTo(dialog, folded, { x: 0, y: 0, scaleX: 1, scaleY: 1, rotateY: 0, rotateX: 0, opacity: 1, duration: .52, ease: "power3.out", clearProps: "transform,opacity", onComplete: done })
      : gsap.to(dialog, { ...folded, opacity: 0, duration: .32, ease: "power2.in", onComplete: () => { gsap.set(dialog, { clearProps: "transform,opacity" }); done(); } });
  };
  const show = () => { const dialog = viewer.current; if (!dialog || dialog.open) return; dialog.showModal(); setOpen(true); fly(true, () => {}); };
  const hide = () => fly(false, () => viewer.current?.close());
  return (
    <><button ref={screen} type="button" className={styles.laptop} data-ui data-laptop-screen data-screen={setting} onClick={show} aria-haspopup="dialog"
      aria-label={english ? `Laptop showing ${laptopLabel(setting, locale)}. Open the large view.` : `Laptop menampilkan ${laptopLabel(setting, locale)}. Buka tampilan besar.`}>
      <canvas ref={desk} aria-hidden="true" />
    </button>
    <dialog ref={viewer} className={styles.laptopDialog} data-ui data-laptop-viewer aria-label={english ? "Laptop display" : "Layar laptop"}
      onCancel={event => { event.preventDefault(); hide(); }} onClose={() => { setOpen(false); setTrying(false); screen.current?.focus(); }} onClick={event => { if (event.target === event.currentTarget) hide(); }}>
      <div className={styles.laptopViewerHeader}>
        <div role="tablist" aria-label={english ? "Laptop display" : "Tampilan laptop"}>
          {LAPTOP_SETTINGS.map(option => <button key={option} type="button" role="tab" aria-selected={!trying && setting === option} onClick={() => { setTrying(false); setPanorama({ laptop: option }); }}>{laptopLabel(option, locale)}</button>)}
          <button type="button" role="tab" data-try-terminal aria-selected={trying} onClick={() => setTrying(true)}>{english ? "Mini computer" : "Mini komputer"}</button>
        </div>
        <button type="button" className={styles.viewerClose} onClick={hide} aria-label={english ? "Close" : "Tutup"}><X size={18} /></button>
      </div>
      <div className={styles.laptopViewerContent}>
        {open && (trying ? <MiniComputer locale={locale} onExit={hide} /> : <ViewerScreen setting={setting} locale={locale} reducedMotion={reducedMotion} />)}
      </div>
    </dialog></>
  );
}
