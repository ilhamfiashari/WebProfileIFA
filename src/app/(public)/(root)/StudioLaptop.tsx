"use client";

import { type FormEvent, useContext, useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { X } from "lucide-react";
import styles from "./WindowStudio.module.css";
import { quadProjection, StudioClockContext } from "./studio-scene-layers";
import { autoMode, paintScreen, SCREEN, SCREEN_MODES, typedCount, type ScreenMode } from "./laptop-screen";
import { emitStudioEvent } from "./studio-events";
import { setPanorama } from "./panorama-store";

// Measured inside the photographed bezel: TL, TR, BR, BL in the 1672×941 plate.
const CORNERS = [[1002, 453], [1284, 459], [1279, 632], [989, 617]] as const;
type Locale = "id" | "en";
const MODE_NAMES: Record<string, [string, string]> = { auto: ["Otomatis", "Auto"], kali: ["Desktop Kali", "Kali desktop"], terminal: ["Terminal aman", "Secure terminal"], dashboard: ["Dasbor analitik", "Analytics dashboard"], research: ["Visualisasi riset", "Research view"], off: ["Layar mati", "Screen off"] };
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

type Line = { kind: "in" | "out" | "ok" | "warn"; text: string };
// The complete command set of the demo terminal. Input is trimmed, lower-cased
// and looked up in this table; nothing is evaluated, executed or sent anywhere.
const REPLIES: Record<string, (english: boolean) => string[]> = {
  help: english => english
    ? ["Available demo commands:", "  help · whoami · date · ls · status", "  cat readme.md · cat contact.txt", "  scan --demo · mode <auto|kali|terminal|dashboard|research>", "  clear · exit"]
    : ["Perintah demo yang tersedia:", "  help · whoami · date · ls · status", "  cat readme.md · cat contact.txt", "  scan --demo · mode <auto|kali|terminal|dashboard|research>", "  clear · exit"],
  whoami: english => [english ? "guest (demo visitor, no account)" : "guest (pengunjung demo, tanpa akun)"],
  ls: () => ["readme.md   contact.txt   research/   teaching/"],
  status: english => english
    ? ["workspace   IFA panorama demo", "mode        simulation only", "network     not used by this terminal", "system      no access to your device"]
    : ["workspace   demo panorama IFA", "mode        simulasi saja", "jaringan    tidak dipakai terminal ini", "sistem      tanpa akses ke perangkat Anda"],
  "cat readme.md": english => english
    ? ["# IFA demo terminal", "A safe simulation on Ilham Firman Ashari's profile site.", "Every answer is prepared text. Nothing here runs on a real shell."]
    : ["# Terminal demo IFA", "Simulasi aman di situs profil Ilham Firman Ashari.", "Semua jawaban adalah teks yang sudah disiapkan. Tidak ada shell sungguhan."],
  "cat contact.txt": english => [english ? "Use the Contact page of this site to get in touch." : "Gunakan halaman Kontak di situs ini untuk menghubungi."],
};
const SCAN = ["[demo] sample TLS configuration", "[demo] sample security headers", "[demo] sample cookie flags", "[demo] sample login policy"];

/** A terminal the visitor can type in. It answers from a fixed table and nothing else. */
function DemoTerminal({ locale, onExit }: { locale: Locale; onExit: () => void }) {
  const english = locale === "en";
  const [lines, setLines] = useState<Line[]>(() => [{ kind: "out", text: english ? "IFA demo terminal. Type help to see what it can do." : "Terminal demo IFA. Ketik help untuk melihat perintahnya." }]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const timers = useRef<number[]>([]);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => () => { for (const timer of timers.current) window.clearTimeout(timer); }, []);
  useEffect(() => { const box = log.current; if (box) box.scrollTop = box.scrollHeight; }, [lines]);
  const print = (added: Line[]) => setLines(current => [...current, ...added].slice(-80));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const typed = value.slice(0, 64), command = typed.trim().replace(/\s+/g, " ").toLowerCase();
    setValue("");
    if (!command) return;
    if (command === "clear") { setLines([]); return; }
    print([{ kind: "in", text: typed }]);
    // Own keys only: "constructor" or "__proto__" must not match an inherited property.
    const known = Object.hasOwn(REPLIES, command) || command === "date" || command === "exit" || command === "scan --demo" || /^mode (auto|kali|terminal|dashboard|research)$/.test(command);
    emitStudioEvent("command", { command, ok: known, source: "user", channel: "terminal" });
    if (!known) { print([{ kind: "warn", text: english ? "That command is not part of this demo. Type help." : "Perintah itu tidak tersedia di demo ini. Ketik help." }]); return; }
    if (command === "exit") { onExit(); return; }
    if (command === "date") { print([{ kind: "out", text: new Date().toLocaleString(english ? "en-GB" : "id-ID") }]); return; }
    if (command.startsWith("mode ")) {
      const mode = command.slice(5); setPanorama({ laptop: mode });
      print([{ kind: "ok", text: english ? `Laptop display set to ${laptopLabel(mode, locale)}.` : `Layar laptop diatur ke ${laptopLabel(mode, locale)}.` }]); return;
    }
    if (command === "scan --demo") {
      // A staged progress read-out over prepared sample checks; no host is contacted.
      setBusy(true);
      SCAN.forEach((step, index) => timers.current.push(window.setTimeout(() => print([{ kind: "out", text: `[${"#".repeat((index + 1) * 5).padEnd(20, ".")}] ${(index + 1) * 25}%  ${step}` }]), 450 * (index + 1))));
      timers.current.push(window.setTimeout(() => { print([{ kind: "ok", text: english ? "Demo scan complete: 4 sample checks, nothing contacted." : "Scan demo selesai: 4 pemeriksaan sampel, tidak ada yang dihubungi." }]); setBusy(false); }, 450 * (SCAN.length + 1)));
      return;
    }
    print(REPLIES[command](english).map(text => ({ kind: "out" as const, text })));
  };
  return <div className={styles.demoTerminal} data-demo-terminal>
    <div ref={log} className={styles.demoLog} role="log" aria-live="polite">
      {lines.map((line, index) => <div key={index} data-kind={line.kind}>{line.kind === "in" && <span>guest@ifa-demo:~$ </span>}{line.text}</div>)}
    </div>
    <form onSubmit={submit} className={styles.demoPrompt}>
      <label htmlFor="ifa-demo-command">guest@ifa-demo:~$</label>
      <input id="ifa-demo-command" value={value} maxLength={64} disabled={busy} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder={english ? "type help" : "ketik help"}
        onChange={event => setValue(event.target.value)}
        onKeyDown={event => { if (event.key.length === 1) emitStudioEvent("typing", { chars: 1, source: "user", channel: "terminal", key: event.key }); }} />
    </form>
    <p className={styles.demoNote}>{english ? "Simulation: a fixed list of commands with prepared answers. No shell, no network, no access to your device." : "Simulasi: daftar perintah tetap dengan jawaban yang sudah disiapkan. Tanpa shell, tanpa jaringan, tanpa akses ke perangkat Anda."}</p>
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
          <button type="button" role="tab" data-try-terminal aria-selected={trying} onClick={() => setTrying(true)}>{english ? "Try the terminal" : "Coba terminal"}</button>
        </div>
        <button type="button" className={styles.viewerClose} onClick={hide} aria-label={english ? "Close" : "Tutup"}><X size={18} /></button>
      </div>
      <div className={styles.laptopViewerContent}>
        {open && (trying ? <DemoTerminal locale={locale} onExit={hide} /> : <ViewerScreen setting={setting} locale={locale} reducedMotion={reducedMotion} />)}
      </div>
    </dialog></>
  );
}
