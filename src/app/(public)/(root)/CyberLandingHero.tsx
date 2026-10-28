"use client";

import {
  ArrowDownRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Code2,
  Fingerprint,
  KeyRound,
  LampDesk,
  LockKeyhole,
  Network,
  ShieldCheck,
  SquareTerminal,
} from "lucide-react";
import Image from "next/image";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CSSProperties, type FormEvent, type PointerEvent as ReactPointerEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";

import styles from "./CyberLandingHero.module.css";
import { F35DeskModel } from "./F35DeskModel";
import { ReedRichardsModel } from "./ReedRichardsModel";
import { useWindowWeather, WeatherWindow, WeatherWindowStatus } from "./WeatherWindow";
import { useStudioAtmosphere } from "./studio-atmosphere";
import { ClassicStudioControls } from "./StudioSceneControls";

const WindowStudio = dynamic(() => import("./WindowStudio"));
type DesktopTheme = "classic" | "window";
const desktopThemeKey = "ifa-desktop-theme";
function readDesktopTheme(): DesktopTheme {
  const studio = new URLSearchParams(window.location.search).get("studio");
  if (studio === "panorama") return "window";
  if (studio === "classic") return "classic";
  // Cyberpunk panorama is the default; only an explicit saved choice opts out.
  try { return localStorage.getItem(desktopThemeKey) === "classic" ? "classic" : "window"; } catch { return "window"; }
}
function subscribeDesktopTheme(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(desktopThemeKey, update);
  window.addEventListener("popstate", update);
  return () => { window.removeEventListener("storage", update); window.removeEventListener(desktopThemeKey, update); window.removeEventListener("popstate", update); };
}
function saveDesktopTheme(theme: DesktopTheme) {
  const url = new URL(window.location.href);
  // The URL also provides a shareable preview when browser storage is disabled.
  url.searchParams.set("studio", theme === "window" ? "panorama" : "classic");
  window.history.replaceState(null, "", url);
  try { localStorage.setItem(desktopThemeKey, theme); } catch { /* The URL keeps the choice usable without storage. */ }
  window.dispatchEvent(new Event(desktopThemeKey));
}

type ChannelId = "cyber" | "software" | "network" | "crypto" | "research" | "insights" | "terminal";
type Channel = {
  id: ChannelId;
  title: string;
  detail: string;
  screenDetail: string;
  href: string;
  icon: typeof ShieldCheck;
};

const channelPaths: Record<ChannelId, string> = {
  cyber: "siber", software: "kode", network: "jaringan",
  crypto: "hash", research: "riset", insights: "artikel", terminal: "terminal",
};

// Deliberately curated from the public site's navigation, not from the route
// tree. Adding a route here requires an explicit review: account dashboards,
// verification links, token routes, API handlers, and dynamic IDs stay out.
const publicMenuPaths = [
  "/", "/about", "/education", "/courses", "/calendar", "/skills",
  "/projects", "/blogs", "/contact", "/experience", "/certifications",
] as const;

// These are terminal "files", not arbitrary URLs. Only currently visible
// public menu pages can be resolved and passed to the router.
const publicLinkFile = (path: string) => path === "/" ? "home" : path.slice(1);

function formatPublicLinks(paths: readonly string[], heading: string) {
  const names = paths.map(publicLinkFile);
  const rows: string[] = [];
  let row = "";
  for (const name of names) {
    const next = row ? `${row}  ${name}` : name;
    if (next.length > 29 && row) {
      rows.push(row);
      row = name;
    } else {
      row = next;
    }
  }
  if (row) rows.push(row);
  return [heading, ...rows];
}

const MAX_TERMINAL_INPUT = 96;
const MAX_DEMO_CODE_LENGTH = 512;
const terminalCommands = new Set(["help", "ls", "pwd", "cd", "clear", "video", "back", "code", "scan", "audit", "hash"]);
const svgCoordinate = (value: number) => value.toFixed(3);

// This is a presentation-only command prompt: no shell, file-system, or API
// execution. Reject shell operators and URLs, then resolve only exact commands
// and explicitly allowed public menu paths below.
function normalizeTerminalInput(value: string) {
  return value.replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, " ").slice(0, MAX_TERMINAL_INPUT);
}

function hasBlockedTerminalSyntax(value: string) {
  return /[;&|`$<>\\]|https?:\/\//i.test(value);
}

// Registered to the blue cable in the complete-edge 1672 × 941 photo.
const dataCablePath = "M 451 805 C 481 801 493 785 490 770 C 487 754 470 743 447 739 C 411 733 379 725 349 727 C 413 731 492 740 559 720";

// The broadcast mirrors the command-led animation of the original monitor.
// Addresses are reserved for documentation; these lines do not run a network scan.
const terminalSessions: Record<ChannelId, string[]> = {
  cyber: ["$ nmap -sV 192.0.2.10", "PORT    STATE  SERVICE", "443/tcp open   https", "tls: certificate verified", "status: review complete"],
  software: ["$ npm audit --omit=dev", "checking dependency tree...", "0 known vulnerabilities", "$ git status --short", "working tree clean"],
  network: ["$ ip route | head -1", "default via 192.168.1.1", "$ ping -c 2 192.168.1.1", "2 packets transmitted", "2 received · 0% loss"],
  crypto: ["$ printf IFA | sha256sum", "bec413694542bb60", "f9a221b16cbf2d44", "b3800479241b2003", "6369a58435649755"],
  research: ["$ git log --oneline -3", "a14f02c research prototype", "7bc91de peer review", "$ make test", "tests passed"],
  insights: ["$ ls notes/", "security-by-design.md", "network-observability.md", "$ cat notes/README.md", "ideas · research · teaching"],
  terminal: ["$ help", "ls /link", "cd /link courses", "scan · audit · hash · code", "ready for input_"],
};

const bootChecks: Record<ChannelId, [string, string]> = {
  cyber: ["firewall online", "threat feed ready"],
  software: ["source audit ready", "dependencies clean"],
  network: ["route table ready", "link encrypted"],
  crypto: ["SHA-256 ready", "keys verified"],
  research: ["research lab ready", "tests passing"],
  insights: ["archive indexed", "notes verified"],
  terminal: ["secure shell ready", "local demo only"],
};

function ChannelBoot({ active, index }: { active: Channel; index: number }) {
  return (
    <div className={styles.bootOverlay} data-boot-channel={active.id} key={active.id} aria-hidden="true">
      <span className={styles.bootIdentity}>IFA / SECURE SHELL</span>
      <span className={styles.bootCommand}>$ boot --defensive</span>
      <span className={styles.bootCheck}>[ok] {bootChecks[active.id][0]}</span>
      <span className={styles.bootCheck}>[ok] {bootChecks[active.id][1]}</span>
      <span className={styles.bootChannel}>CH {String(index + 1).padStart(2, "0")} / {active.title}</span>
    </div>
  );
}

function ConsoleSurface({
  active, available, index, locale, publicPaths, navigate, onExit, compact = false,
}: {
  active: Channel;
  available: Channel[];
  index: number;
  locale: "id" | "en";
  publicPaths: readonly string[];
  navigate: (id: ChannelId) => void;
  onExit: () => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<"terminal" | "code">("terminal");
  const [input, setInput] = useState("");
  const [lines, setLines] = useState<string[]>([
    locale === "id" ? "IFA SECURE LAB  /  DEMO LOKAL" : "IFA SECURE LAB  /  LOCAL DEMO",
    locale === "id" ? "Ketik ls, lalu cd /courses" : "Type ls, then cd /courses",
  ]);
  const [code, setCode] = useState("const minLength = 12;\nconst secure = password.length >= minLength && mfa;");
  const [codeResult, setCodeResult] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [lines]);

  const runCommand = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // A copied shell prompt such as "$ ls" is notation, not a command.
    const raw = normalizeTerminalInput(input).trim().replace(/^\$\s+/, "");
    setInput("");
    if (!raw) return;
    if (hasBlockedTerminalSyntax(raw)) {
      setLines((current) => [...current, `$ ${raw}`, locale === "id" ? "Ditolak: terminal demo hanya menjalankan simulasi lokal." : "Denied: this demo terminal only runs local simulations."].slice(-80));
      return;
    }
    const [typedCommand, ...args] = raw.split(/\s+/);
    const command = typedCommand.toLowerCase();
    const target = args.join(" ");
    if (!terminalCommands.has(command)) {
      setLines((current) => [...current, `$ ${raw}`, locale === "id" ? "Perintah tidak diizinkan. Ketik help." : "Command is not allowed. Type help."].slice(-80));
      return;
    }
    if (command === "clear") { setLines([]); return; }
    if (command === "video" || command === "back") { onExit(); return; }
    if (command === "code") { setMode("code"); return; }
    if (command === "cd") {
      if (!target) {
        setLines((current) => [...current, `$ ${raw}`, locale === "id" ? "Pakai: cd /courses atau cd /link/courses" : "Usage: cd /courses or cd /link/courses"].slice(-80));
        return;
      }
      const linkTarget = target.replace(/^\/?link(?:\/|\s+|$)/i, "").trim();
      const isLinkCommand = /^\/?link(?:\/|\s+|$)/i.test(target);
      const requestedPath = (isLinkCommand ? linkTarget : target).replace(/^\/+|\/+$/g, "").toLowerCase();
      if (isLinkCommand && !requestedPath) {
        setLines((current) => [...current, `$ ${raw}`, ...formatPublicLinks(publicPaths, locale === "id" ? "/link/ · menu publik" : "/link/ · public menu")].slice(-80));
        return;
      }
      const page = publicPaths.find((path) => requestedPath === publicLinkFile(path) || requestedPath === path.slice(1) || (requestedPath === ".." && path === "/"));
      if (page) {
        setLines((current) => [...current, `$ ${raw}`, `${locale === "id" ? "Membuka halaman" : "Opening page"} ${page}...`].slice(-80));
        router.push(page);
        return;
      }
      setLines((current) => [...current, `$ ${raw}`, locale === "id" ? "Bukan menu publik. Ketik ls /link" : "Not a public menu link. Type ls /link"].slice(-80));
      return;
    }
    let output: string[];
    switch (command) {
      case "help": output = ["ls · ls /link · cd /courses", "cd /link/courses · cd .. · pwd", "scan · audit · hash <teks> · code · video", locale === "id" ? "Hanya tautan menu publik yang bisa dibuka." : "Only public menu links can be opened."]; break;
      case "ls": output = target === "/link" || target === "link" || target === "/link/"
        ? formatPublicLinks(publicPaths, locale === "id" ? "/link/ · menu publik" : "/link/ · public menu")
        : !target || target === "/" || target === "."
          ? formatPublicLinks(publicPaths, locale === "id" ? "MENU PUBLIK" : "PUBLIC MENU")
          : [locale === "id" ? "Pakai: ls atau ls /link" : "Usage: ls or ls /link"]; break;
      case "pwd": output = ["/link/"]; break;
      case "scan": output = ["DEMO 192.0.2.10", locale === "id" ? "443/tcp open · TLS aktif" : "443/tcp open · TLS active", locale === "id" ? "Tidak ada pemindaian jaringan nyata." : "No real network scan performed."]; break;
      case "audit": output = [locale === "id" ? "SIMULASI: MFA aktif" : "DEMO: MFA enabled", locale === "id" ? "HTTPS aktif · 0 temuan kritis" : "HTTPS active · 0 critical findings"]; break;
      case "hash": {
        if (!target) { output = [locale === "id" ? "Pakai: hash <teks>" : "Usage: hash <text>"]; break; }
        const pending = locale === "id" ? "Menghitung SHA-256..." : "Calculating SHA-256...";
        setLines((current) => [...current, `$ ${raw}`, pending].slice(-80));
        void crypto.subtle.digest("SHA-256", new TextEncoder().encode(target)).then((buffer) => {
          const digest = Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
          setLines((current) => [...current.filter((line) => line !== pending), `SHA-256 ${digest.slice(0, 32)}`, digest.slice(32)].slice(-80));
        });
        return;
      }
      default: output = [locale === "id" ? "Perintah tidak dikenal. Ketik help." : "Unknown command. Type help."];
    }
    setLines((current) => [...current, `$ ${raw}`, ...output].slice(-80));
  };

  const runCode = () => {
    const match = code.match(/const\s+minLength\s*=\s*(\d+)\s*;/);
    if (!match || !code.includes("password.length >= minLength && mfa")) {
      setCodeResult(locale === "id" ? "Periksa aturan minLength dan MFA." : "Check the minLength and MFA rule.");
      return;
    }
    const threshold = Number(match[1]);
    if (threshold > 128) { setCodeResult(locale === "id" ? "Batas demo: 0–128 karakter." : "Demo limit: 0–128 characters."); return; }
    const weakRejected = "Sandi123".length < threshold;
    const strongAccepted = "SiberAman2026!".length >= threshold;
    setCodeResult(locale === "id"
      ? `Sandi pendek ${weakRejected ? "ditolak ✓" : "lolos ✕"} · sandi kuat + MFA ${strongAccepted ? "lolos ✓" : "ditolak ✕"}`
      : `Short password ${weakRejected ? "rejected ✓" : "passed ✕"} · strong + MFA ${strongAccepted ? "passed ✓" : "rejected ✕"}`);
  };

  return (
    <div className={`${styles.consoleSurface} ${compact ? styles.consoleCompact : ""}`}>
      <div className={styles.consoleTop}><span><i className={styles.liveDot} /> IFA / SECURE LAB</span><span>CH {String(index + 1).padStart(2, "0")}</span></div>
      <div className={styles.consoleToolbar}>
        <span className={styles.consoleTitle}>{compact ? active.title : active.id === "terminal" ? "CLI" : panelLabels[active.id]}</span>
        {mode === "code" && <button type="button" className={styles.consoleBack} onClick={() => setMode("terminal")}>{locale === "id" ? "Prompt" : "Prompt"}</button>}
        <button type="button" className={styles.consoleBack} onClick={onExit}>{compact ? locale === "id" ? "Siaran" : "Broadcast" : "TV"}</button>
        <button type="button" className={styles.consoleMenuToggle} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>{compact ? locale === "id" ? "Kanal" : "Channels" : "Menu"}</button>
      </div>
      {menuOpen ? (
        <div className={styles.consoleChannelMenu} aria-label={locale === "id" ? "Pilih kanal" : "Choose a channel"}>
          {available.map((channel) => <button key={channel.id} type="button" aria-current={channel.id === active.id ? "page" : undefined} onClick={() => { navigate(channel.id); setMenuOpen(false); }}><span>{channelPaths[channel.id]}</span><ArrowRight aria-hidden="true" /></button>)}
        </div>
      ) : mode === "terminal" ? (
        <div className={styles.consoleTerminal} role="tabpanel">
          <div className={styles.consoleLog} ref={logRef} aria-live="polite">{lines.map((line, lineIndex) => <span key={`${lineIndex}-${line}`} className={line.startsWith("$") ? styles.consoleCommand : undefined}>{line}</span>)}</div>
          <form className={styles.consolePrompt} onSubmit={runCommand}>
            <label htmlFor={`hero-command-${compact ? "mobile" : "desktop"}`} className={styles.srOnly}>{locale === "id" ? "Perintah terminal demo" : "Demo terminal command"}</label>
            <span aria-hidden="true">$</span>
            <input id={`hero-command-${compact ? "mobile" : "desktop"}`} autoComplete="off" autoCapitalize="none" maxLength={MAX_TERMINAL_INPUT} spellCheck={false} value={input} onChange={(event) => setInput(normalizeTerminalInput(event.target.value))} placeholder="ls  /  cd /courses" />
            <button type="submit" aria-label={locale === "id" ? "Jalankan perintah" : "Run command"}><ArrowRight aria-hidden="true" /></button>
          </form>
        </div>
      ) : (
        <div className={styles.codePractice} role="tabpanel">
          <label htmlFor={`hero-code-${compact ? "mobile" : "desktop"}`} className={styles.srOnly}>{locale === "id" ? "Ubah kode aturan keamanan" : "Edit security rule code"}</label>
          <textarea id={`hero-code-${compact ? "mobile" : "desktop"}`} maxLength={MAX_DEMO_CODE_LENGTH} spellCheck={false} value={code} onChange={(event) => setCode(event.target.value.slice(0, MAX_DEMO_CODE_LENGTH))} />
          <div className={styles.codePracticeFooter}><button type="button" onClick={runCode}>{locale === "id" ? "Jalankan uji" : "Run tests"} <ArrowRight aria-hidden="true" /></button><span aria-live="polite">{codeResult || (locale === "id" ? "Ubah angka 12 lalu uji." : "Change 12 and run.")}</span></div>
        </div>
      )}
      <div className={styles.consoleFooter}><span>IDE · RISET · PENGAJARAN</span><span>● ● ● ▰</span></div>
    </div>
  );
}

function ChannelBroadcast({
  active, index, locale, reducedMotion, onTerminal,
}: {
  active: Channel;
  index: number;
  locale: "id" | "en";
  reducedMotion: boolean;
  onTerminal?: () => void;
}) {
  const ActiveIcon = active.icon;
  const session = terminalSessions[active.id];
  const fullText = session.join("\n");
  const [typed, setTyped] = useState({ key: "", count: 0 });
  const sessionKey = `${locale}-${active.id}`;
  const count = typed.key === sessionKey ? typed.count : 0;

  useEffect(() => {
    if (reducedMotion) return;
    let position = 0;
    let timer: number;
    const typeNext = () => {
      position = Math.min(position + 2, fullText.length);
      setTyped({ key: sessionKey, count: position });
      if (position < fullText.length) {
        timer = window.setTimeout(typeNext, fullText[position - 1] === "\n" ? 165 : 35);
      }
    };
    timer = window.setTimeout(typeNext, 450);
    return () => window.clearTimeout(timer);
  }, [fullText, reducedMotion, sessionKey]);

  const visibleCount = reducedMotion ? fullText.length : count;
  return (
    <div className={styles.broadcastSurface} data-channel={active.id} key={sessionKey}>
      <div className={styles.broadcastTop}><span><i className={styles.liveDot} /> IFA / LAB · DEMO</span><span>CH / {String(index + 1).padStart(2, "0")}</span></div>
      <div className={styles.broadcastHeading}><ActiveIcon aria-hidden="true" /><strong>{active.title}</strong><span>{locale === "id" ? "SEDANG TAYANG" : "ON AIR"}</span></div>
      <div className={styles.broadcastStage} aria-label={`${active.title}: ${active.screenDetail}`}>
        <code className={styles.broadcastTerminal} aria-hidden="true">
          {session.map((line, lineIndex) => {
            const offset = session.slice(0, lineIndex).reduce((total, previous) => total + previous.length + 1, 0);
            const visibleLine = line.slice(0, Math.max(0, visibleCount - offset));
            return <span key={`${active.id}-${lineIndex}`} className={line.startsWith("$") ? styles.broadcastCommand : undefined}>{visibleLine || "\u00a0"}</span>;
          })}
          <span className={styles.broadcastCursor} />
        </code>
      </div>
      <div className={styles.broadcastFooter}>
        <span>IDE · RISET · PENGAJARAN</span>
        {onTerminal ? <button type="button" onClick={onTerminal}>Terminal <ArrowRight aria-hidden="true" /></button> : <span className={styles.broadcastBars} aria-hidden="true"><i /><i /><i /><i /></span>}
      </div>
    </div>
  );
}

function LiveDeskClock({ locale, reducedMotion, timeZone }: { locale: "id" | "en"; reducedMotion: boolean; timeZone: string }) {
  const clockRef = useRef<SVGSVGElement>(null);
  const handsRef = useRef<SVGGElement>(null);
  const hourRef = useRef<SVGGElement>(null);
  const minuteRef = useRef<SVGGElement>(null);
  const secondRef = useRef<SVGGElement>(null);

  useEffect(() => {
    let lastMinute = -1;
    const localClock = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    const updateClock = () => {
      if (document.visibilityState === "hidden") return;
      const now = new Date();
      const parts = localClock.formatToParts(now);
      const local = (type: string) => Number(parts.find(part => part.type === type)?.value ?? 0);
      const seconds = local("second") + now.getMilliseconds() / 1000;
      const minutes = local("minute") + seconds / 60;
      const hours = (local("hour") % 12) + minutes / 60;

      // The pivot matches the center of the blank enamel dial in the clock asset.
      hourRef.current?.setAttribute("transform", `rotate(${hours * 30} 120 141)`);
      minuteRef.current?.setAttribute("transform", `rotate(${minutes * 6} 120 141)`);
      secondRef.current?.setAttribute("transform", `rotate(${seconds * 6} 120 141)`);
      handsRef.current?.setAttribute("opacity", "1");

      if (now.getMinutes() !== lastMinute) {
        lastMinute = now.getMinutes();
        const formatted = new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone,
        }).format(now);
        clockRef.current?.setAttribute(
          "aria-label",
          locale === "id" ? `Jam lokal saat ini ${formatted}` : `Current local time ${formatted}`,
        );
      }
    };

    updateClock();
    const timer = window.setInterval(updateClock, reducedMotion ? 1000 : 50);
    document.addEventListener("visibilitychange", updateClock);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateClock);
    };
  }, [locale, reducedMotion, timeZone]);

  return (
    <svg
      ref={clockRef}
      className={styles.deskClock}
      viewBox="0 0 240 265"
      role="img"
      aria-label={locale === "id" ? "Jam lokal" : "Local clock"}
      focusable="false"
    >
      <image href="/images/home/vintage-alarm-clock.webp" x="0" y="16" width="240" height="233" />
      {/* The photographed dial is centered at y≈150; the original overlay was 9px high. */}
      <g transform="translate(0 8.5)">
      {Array.from({ length: 60 }, (_, index) => {
        const angle = (index * Math.PI) / 30;
        const major = index % 5 === 0;
        const outer = 63;
        const inner = major ? 58 : 61;
        return (
          <line
            key={index}
            x1={svgCoordinate(120 + Math.sin(angle) * inner)}
            y1={svgCoordinate(141 - Math.cos(angle) * inner)}
            x2={svgCoordinate(120 + Math.sin(angle) * outer)}
            y2={svgCoordinate(141 - Math.cos(angle) * outer)}
            stroke={major ? "#574b3c" : "#796d59"}
            strokeWidth={major ? 1.1 : .65}
            strokeLinecap="round"
          />
        );
      })}
      <g className={styles.clockNumerals} fill="#40382e">
        {Array.from({ length: 12 }, (_, index) => {
          const number = index + 1;
          const angle = (number * Math.PI) / 6;
          return <text key={number} x={svgCoordinate(120 + Math.sin(angle) * 49)} y={svgCoordinate(146 - Math.cos(angle) * 49)}>{number}</text>;
        })}
      </g>
      <text x="120" y="169" fill="#96836d" fontFamily="Georgia, serif" fontSize="5" letterSpacing="1.2" textAnchor="middle">WIND-UP</text>
      <g ref={handsRef} opacity="0">
        <g ref={hourRef}><path d="M118 147 117 109q0-6 3-10 3 4 3 10l-1 38Z" fill="#272725" stroke="#514b40" strokeWidth=".7" /></g>
        <g ref={minuteRef}><path d="M119 149 119 94 120 85 121 94 121 149Z" fill="#272725" stroke="#514b40" strokeWidth=".7" /></g>
        <g ref={secondRef}><path d="M120 158V81" stroke="#9e452f" strokeWidth="1.2" strokeLinecap="round" /><circle cx="120" cy="90" r="2.5" fill="none" stroke="#9e452f" strokeWidth="1" /><circle cx="120" cy="157" r="2.2" fill="#9e452f" /></g>
        <circle cx="120" cy="141" r="4.5" fill="#ae956d" stroke="#4b4037" strokeWidth="1.2" />
        <circle cx="119" cy="140" r="1" fill="#fff0c3" opacity=".7" />
      </g>
      </g>
    </svg>
  );
}

const panelLabels: Record<ChannelId, string> = {
  cyber: "SIBER",
  software: "KODE",
  network: "NET",
  crypto: "HASH",
  research: "RISET",
  insights: "ARTIKEL",
  terminal: "TERMINAL",
};

type Props = {
  locale: "id" | "en";
  visible: {
    about?: boolean;
    education: boolean;
    courses: boolean;
    calendar: boolean;
    skills: boolean;
    projects: boolean;
    blogs: boolean;
    contact: boolean;
    experience: boolean;
    certifications: boolean;
  };
};

const content = {
  id: {
    lead: "Menghubungkan Riset, Teknologi, dan Inovasi.",
    description: "Dosen Program Studi Teknik Informatika, Institut Teknologi Sumatera (ITERA), dengan fokus pada penelitian dan pengembangan di bidang Keamanan Siber, Internet of Things (IoT), Teknologi Web/Mobile, dan Kecerdasan Buatan.",
    explore: "Jelajahi kanal",
    contact: "Hubungi saya",
    channelPrompt: "PILIH KANAL UNTUK MENJELAJAHI",
    changeChannel: "Ganti kanal",
    previous: "Kanal sebelumnya",
    next: "Kanal berikutnya",
    open: "Buka materi",
    onAir: "SEDANG TAYANG",
    screenCaption: "IDE · RISET · PENGAJARAN",
    channels: [
      {
        id: "cyber",
        title: "Keamanan Siber",
        detail: "Memahami pertahanan dunia digital.",
        screenDetail: "Memahami ancaman. Membangun pertahanan.",
        href: "/courses",
        icon: ShieldCheck,
      },
      {
        id: "software",
        title: "Perangkat Lunak Aman",
        detail: "Keamanan sejak baris pertama kode.",
        screenDetail: "Keamanan dimulai dari desain dan kode.",
        href: "/courses/keamanan-dalam-perangkat-lunak",
        icon: Code2,
      },
      {
        id: "network",
        title: "Jaringan & IoT",
        detail: "Koneksi cerdas yang terlindungi.",
        screenDetail: "Menjaga setiap koneksi tetap tepercaya.",
        href: "/skills",
        icon: Network,
      },
      {
        id: "crypto",
        title: "Kriptografi",
        detail: "Melindungi data melalui prinsip enkripsi.",
        screenDetail: "Menjaga kerahasiaan dan integritas data.",
        href: "/courses",
        icon: KeyRound,
      },
      {
        id: "research",
        title: "Riset & Proyek",
        detail: "Dari ide menuju solusi nyata.",
        screenDetail: "Eksplorasi teknologi yang berdampak.",
        href: "/projects",
        icon: Fingerprint,
      },
      {
        id: "insights",
        title: "Tulisan & Wawasan",
        detail: "Gagasan tentang dunia digital.",
        screenDetail: "Berbagi pengetahuan dan perspektif.",
        href: "/blogs",
        icon: LockKeyhole,
      },
      {
        id: "terminal",
        title: "Terminal Interaktif",
        detail: "Coba perintah dan jelajahi situs.",
        screenDetail: "Jalankan perintah demo keamanan siber.",
        href: "#cyber-channels",
        icon: SquareTerminal,
      },
    ] satisfies Channel[],
  },
  en: {
    lead: "Connecting Research, Technology, and Innovation.",
    description: "Lecturer in the Informatics Engineering Program at Institut Teknologi Sumatera (ITERA), focused on research and development in Cybersecurity, the Internet of Things (IoT), Web/Mobile Technologies, and Artificial Intelligence.",
    explore: "Explore channels",
    contact: "Get in touch",
    channelPrompt: "CHOOSE A CHANNEL TO EXPLORE",
    changeChannel: "Change channel",
    previous: "Previous channel",
    next: "Next channel",
    open: "Explore topic",
    onAir: "ON AIR",
    screenCaption: "IDEAS · RESEARCH · TEACHING",
    channels: [
      {
        id: "cyber",
        title: "Cybersecurity",
        detail: "Understanding digital defense.",
        screenDetail: "Understand threats. Build defenses.",
        href: "/courses",
        icon: ShieldCheck,
      },
      {
        id: "software",
        title: "Secure Software",
        detail: "Security from the first line of code.",
        screenDetail: "Security starts in design and code.",
        href: "/courses/keamanan-dalam-perangkat-lunak",
        icon: Code2,
      },
      {
        id: "network",
        title: "Networks & IoT",
        detail: "Protecting smart connections.",
        screenDetail: "Keeping every connection trustworthy.",
        href: "/skills",
        icon: Network,
      },
      {
        id: "crypto",
        title: "Cryptography",
        detail: "Protecting data through encryption.",
        screenDetail: "Preserving data privacy and integrity.",
        href: "/courses",
        icon: KeyRound,
      },
      {
        id: "research",
        title: "Research & Projects",
        detail: "From ideas to real solutions.",
        screenDetail: "Exploring technology with impact.",
        href: "/projects",
        icon: Fingerprint,
      },
      {
        id: "insights",
        title: "Writing & Ideas",
        detail: "Perspectives on the digital world.",
        screenDetail: "Sharing knowledge and perspective.",
        href: "/blogs",
        icon: LockKeyhole,
      },
      {
        id: "terminal",
        title: "Interactive Terminal",
        detail: "Try commands and explore the site.",
        screenDetail: "Run local cybersecurity demo commands.",
        href: "#cyber-channels",
        icon: SquareTerminal,
      },
    ] satisfies Channel[],
  },
};

export function CyberLandingHero({ locale, visible }: Props) {
  const desktopTheme = useSyncExternalStore(subscribeDesktopTheme, readDesktopTheme, () => "window" as const);
  const outdoorWeather = useWindowWeather();
  const atmosphere = useStudioAtmosphere(outdoorWeather);
  const nightMode = atmosphere.phase === "night";
  const classicWeather = { ...outdoorWeather, scene: atmosphere.scene, isNight: nightMode, intensity: atmosphere.weatherMode === "auto" ? outdoorWeather.intensity : atmosphere.scene === "storm" ? "heavy" as const : atmosphere.scene === "rain" ? "moderate" as const : atmosphere.scene === "drizzle" ? "light" as const : "none" as const };
  const studioPhoto = nightMode ? "/images/home/cyber-lab-night-lit-inset.webp" : "/images/home/cyber-lab-day-lit-inset.webp";
  const copy = content[locale];
  const publicPaths = publicMenuPaths.filter((path) => {
    if (path === "/") return true;
    if (path === "/about") return visible.about !== false;
    if (path === "/education") return visible.education;
    if (path === "/courses") return visible.courses;
    if (path === "/calendar") return visible.calendar;
    if (path === "/skills") return visible.skills;
    if (path === "/projects") return visible.projects;
    if (path === "/blogs") return visible.blogs;
    if (path === "/contact") return visible.contact;
    if (path === "/experience") return visible.experience;
    return visible.certifications;
  });
  const channels = copy.channels.filter((channel) => {
    if (channel.id === "terminal") return true;
    if (channel.id === "cyber" || channel.id === "software" || channel.id === "crypto") return visible.courses;
    if (channel.id === "network") return visible.skills;
    if (channel.id === "research") return visible.projects;
    return visible.blogs;
  });
  const hasVisibleChannels = channels.some((channel) => channel.id !== "terminal");
  const availableChannels = channels.length > 0 ? channels : copy.channels.slice(0, 1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [scenePaused, setScenePaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [leadChars, setLeadChars] = useState(0);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [powerOn, setPowerOn] = useState(true);
  const [lampOn, setLampOn] = useState(true);
  const [screenTone, setScreenTone] = useState<"green" | "amber">("green");
  const artworkRef = useRef<HTMLDivElement>(null);
  const cameraHeadRef = useRef<HTMLSpanElement>(null);
  const globeSpinRef = useRef<HTMLCanvasElement>(null);
  const globeStartedAtRef = useRef(0);
  const cameraFrameRef = useRef<number | null>(null);
  const cameraTargetRef = useRef({ pan: 0, tilt: 0, shiftX: 0, shiftY: 0 });
  const active = availableChannels[activeIndex % availableChannels.length];
  const terminalChannel = active.id === "terminal";

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setLeadChars(copy.lead.length);
      return;
    }
    setLeadChars(0);
    let count = 0;
    let interval: number | undefined;
    const delay = window.setTimeout(() => {
      interval = window.setInterval(() => {
        count += 1;
        setLeadChars(count);
        if (count >= copy.lead.length) window.clearInterval(interval);
      }, 43);
    }, 560);
    return () => {
      window.clearTimeout(delay);
      window.clearInterval(interval);
    };
  }, [copy.lead, reducedMotion]);

  useEffect(() => {
    if (paused || scenePaused || terminalOpen || reducedMotion || availableChannels.length < 2) return;
    const timer = window.setInterval(() => {
      setTerminalOpen(false);
      setActiveIndex((index) => (index + 1) % availableChannels.length);
    }, 8500);
    return () => window.clearInterval(timer);
  }, [availableChannels.length, paused, scenePaused, reducedMotion, terminalOpen]);

  useEffect(() => {
    if (!paused || terminalOpen) return;
    const timer = window.setTimeout(() => setPaused(false), 16000);
    return () => window.clearTimeout(timer);
  }, [paused, terminalOpen]);

  useEffect(() => {
    if (desktopTheme !== "classic") return;
    const globe = globeSpinRef.current;
    if (!globe) return;
    const context = globe.getContext("2d");
    if (!context) return;
    const size = globe.width;
    const output = context.createImageData(size, size);
    const mapCanvas = document.createElement("canvas");
    mapCanvas.width = 485;
    mapCanvas.height = 218;
    const mapContext = mapCanvas.getContext("2d", { willReadFrequently: true });
    if (!mapContext) return;

    // Reuse the equirectangular wall map in the same artwork as the surface
    // texture. Project it onto a fixed sphere; only longitude advances. This
    // avoids the flat, clock-hand rotation of the previous circular photo.
    const image = new window.Image();
    let mapPixels: Uint8ClampedArray | null = null;
    let active = false;
    let frame = 0;
    let lastFrame = 0;
    if (!globeStartedAtRef.current) globeStartedAtRef.current = performance.now();
    const startedAt = globeStartedAtRef.current;
    const points: { offset: number; longitude: number; latitude: number; light: number; glint: number; alpha: number }[] = [];
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const nx = (x + .5 - size / 2) / (size / 2 - 1);
        const ny = (y + .5 - size / 2) / (size / 2 - 1);
        const radiusSquared = nx * nx + ny * ny;
        if (radiusSquared > 1) continue;
        const depth = Math.sqrt(1 - radiusSquared);
        points.push({
          offset: (y * size + x) * 4,
          longitude: Math.atan2(nx, depth),
          latitude: Math.asin(-ny),
          light: Math.max(.34, Math.min(1, .48 + .43 * depth + .1 * nx - .08 * ny)),
          glint: 24 * Math.pow(Math.max(0, .75 * depth + .35 * nx - .4 * ny), 16),
          alpha: Math.min(1, (1 - Math.sqrt(radiusSquared)) * size / 3),
        });
      }
    }

    const draw = (elapsed: number) => {
      if (!mapPixels) return;
      output.data.fill(0);
      const phase = reducedMotion ? 0 : elapsed * (2 * Math.PI / 32000);
      for (const point of points) {
        // Earth spins eastward: visible geography travels to the viewer's right.
        const longitude = point.longitude - phase;
        const u = ((longitude / (2 * Math.PI) + .5) % 1 + 1) % 1;
        const v = .5 - point.latitude / Math.PI;
        const mapOffset = (Math.min(217, Math.floor(v * 218)) * 485 + Math.floor(u * 485)) * 4;
        const luminance = mapPixels[mapOffset] * .3 + mapPixels[mapOffset + 1] * .59 + mapPixels[mapOffset + 2] * .11;
        const land = luminance < (nightMode ? 55 : 158);
        const grid = Math.abs(Math.sin(longitude * 6)) < .018 || Math.abs(Math.sin(point.latitude * 6)) < .018 ? 13 : 0;
        const { offset, light, glint, alpha } = point;
        output.data[offset] = Math.round((land ? 179 : 6) * light + glint);
        output.data[offset + 1] = Math.round((land ? 238 : 94) * light + glint + grid);
        output.data[offset + 2] = Math.round((land ? 255 : 230) * light + glint + grid);
        output.data[offset + 3] = Math.round(255 * alpha);
      }
      context.putImageData(output, 0, 0);
    };
    image.onload = () => {
      mapContext.drawImage(image, 370, 115, 485, 218, 0, 0, 485, 218);
      mapPixels = mapContext.getImageData(0, 0, 485, 218).data;
      draw(performance.now() - startedAt);
    };
    image.src = nightMode ? "/images/home/cyber-lab-night-lit-inset.webp" : "/images/home/cyber-lab-day-lit-inset.webp";
    const tick = (time: number) => {
      if (!active) return;
      if (time - lastFrame >= 50) { draw(time - startedAt); lastFrame = time; }
      frame = window.requestAnimationFrame(tick);
    };
    const update = () => {
      const shouldRun = !reducedMotion && !scenePaused && !document.hidden && globe.getBoundingClientRect().width > 0 && inView;
      if (shouldRun === active) return;
      active = shouldRun;
      if (active) frame = window.requestAnimationFrame(tick);
      else window.cancelAnimationFrame(frame);
    };
    let inView = false;
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    }, { threshold: 0.01 });
    observer.observe(globe);
    document.addEventListener("visibilitychange", update);
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      image.onload = null;
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [desktopTheme, nightMode, reducedMotion, scenePaused]);

  useEffect(() => () => {
    if (cameraFrameRef.current !== null) window.cancelAnimationFrame(cameraFrameRef.current);
  }, []);

  const updateCamera = () => {
    if (cameraFrameRef.current !== null) return;
    cameraFrameRef.current = window.requestAnimationFrame(() => {
      const head = cameraHeadRef.current;
      if (head) {
        const { pan, tilt, shiftX, shiftY } = cameraTargetRef.current;
        head.style.setProperty("--camera-pan", `${pan.toFixed(1)}deg`);
        head.style.setProperty("--camera-tilt", `${tilt.toFixed(1)}deg`);
        head.style.setProperty("--camera-shift-x", `${shiftX.toFixed(1)}%`);
        head.style.setProperty("--camera-shift-y", `${shiftY.toFixed(1)}%`);
      }
      cameraFrameRef.current = null;
    });
  };

  const trackCamera = (event: ReactPointerEvent<HTMLElement>) => {
    if (reducedMotion || scenePaused || event.pointerType !== "mouse") return;
    const rect = artworkRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    cameraTargetRef.current = {
      pan: (x - 0.5) * 34,
      tilt: (0.5 - y) * 24,
      shiftX: (x - 0.5) * 18,
      shiftY: (y - 0.5) * 12,
    };
    updateCamera();
  };

  const resetCamera = () => {
    cameraTargetRef.current = { pan: 0, tilt: 0, shiftX: 0, shiftY: 0 };
    updateCamera();
  };

  const change = (direction: number) => {
    setPaused(true);
    const nextIndex = (activeIndex + direction + availableChannels.length) % availableChannels.length;
    setActiveIndex(nextIndex);
    setTerminalOpen(availableChannels[nextIndex].id === "terminal");
  };

  const selectChannel = (index: number) => {
    setPaused(true);
    setTerminalOpen(availableChannels[index].id === "terminal");
    if (index === activeIndex) return;
    setActiveIndex(index);
  };

  const navigateChannel = (id: ChannelId) => {
    const index = availableChannels.findIndex((channel) => channel.id === id);
    if (index >= 0) selectChannel(index);
  };

  return (
    <>
      {desktopTheme === "window" ? <WindowStudio locale={locale} weather={outdoorWeather} onSwitchTheme={() => saveDesktopTheme("classic")} /> : <>
    <section
      className={styles.hero}
      data-studio-theme="classic"
      data-phase={atmosphere.phase}
      data-weather={atmosphere.scene}
      data-preview={atmosphere.preview}
      data-running={!scenePaused && !reducedMotion}
      data-channel={active.id}
      data-night={nightMode}
      data-lamp={lampOn ? "on" : "off"}
      data-paused={paused}
      aria-label={locale === "id" ? "Beranda keamanan siber" : "Cybersecurity homepage"}
      onFocusCapture={() => setPaused(true)}
      onPointerMove={trackCamera}
      onPointerLeave={resetCamera}
    >
      <div className={styles.ambient} aria-hidden="true" />
      <div className={styles.intro}>
        <Image className={styles.brandLogo} src="/images/logo.png" width={965} height={400} priority alt="IFA" />
        <h1 className={styles.lead}>
          <span className={styles.srOnly}>{copy.lead}</span>
          <span aria-hidden="true">{copy.lead.slice(0, leadChars)}</span>
          <span className={styles.leadCursor} aria-hidden="true" />
        </h1>
        <p className={styles.description}>{copy.description}</p>
        <div className={styles.actions}>
          <a className={styles.primaryAction} href="#cyber-channels">
            <ArrowRight size={17} aria-hidden="true" /> {copy.explore}
          </a>
          {visible.contact && (
            <Link className={styles.secondaryAction} href="/contact">
              {copy.contact} <ArrowDownRight size={17} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      <div ref={artworkRef} className={styles.artwork} style={{ "--studio-photo": `url("${studioPhoto}")` } as CSSProperties} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()}>
        <div
          role="img"
          aria-label={locale === "id" ? "Studio keamanan siber dengan komputer retro, peta jaringan, router, kamera, lampu, dan jam" : "Cybersecurity studio with retro computer, network map, router, camera, lamp, and clock"}
          className={styles.artImage}
          style={{ backgroundImage: `url(${studioPhoto})` }}
        />
        <span className={styles.artEdgeLeft} aria-hidden="true" />
        <span className={styles.artEdgeRight} aria-hidden="true" />
        <span className={styles.shelfOrbLight} aria-hidden="true" />
        <span className={styles.shelfCloudLight} aria-hidden="true" />
        <span className={styles.deskLampShadeOff} aria-hidden="true" />
        <span className={styles.deskLampRoomOff} aria-hidden="true" />
        <span className={styles.deskLampEmber} aria-hidden="true" />
        <span className={styles.deskLampHaze} aria-hidden="true" />
        <span className={styles.deskLampPool} aria-hidden="true" />
        <div className={styles.wallNoteLeft} aria-hidden="true">NETWORKING<br />IoT<br />CYBERSECURITY<br />RESEARCH<br />TEACHING</div>
        <WeatherWindow locale={locale} data={classicWeather} />
        <svg className={styles.mapNetwork} viewBox="0 0 1672 941" preserveAspectRatio="none" aria-hidden="true">
          <path d="M379 223 Q440 162 509 189 Q610 150 703 189 Q771 177 831 265" />
          <path d="M466 286 Q479 244 499 259 Q560 203 574 222 Q660 202 736 228" />
          {[[379,223],[509,189],[703,189],[736,228],[831,265],[466,286],[499,259],[574,222]].map(([cx,cy], index) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" style={{ animationDelay: `${index * .38}s` }} />)}
        </svg>
        <div className={styles.camera} role="img" aria-label={locale === "id" ? "Kamera meja berputar perlahan" : "Desk camera slowly panning"}>
          <span className={styles.cameraContact} />
          <span className={styles.cameraBase} />
          <span ref={cameraHeadRef} className={styles.cameraHead} />
        </div>
        <div className={styles.accessPointLeds} aria-hidden="true"><i /><i /><i /><i /></div>
        <span className={styles.globeGlow} aria-hidden="true" />
        <canvas ref={globeSpinRef} className={styles.globeSpin} width={160} height={160} aria-hidden="true" />
        <div className={styles.keyboardRgb} aria-hidden="true"><span className={styles.keyboardKeys} /><span className={styles.keyboardBody} /></div>
        <span className={styles.clockContact} aria-hidden="true" />
        <svg className={styles.dataCable} viewBox="0 0 1672 941" preserveAspectRatio="none" aria-hidden="true">
          <path className={styles.cableTrack} d={dataCablePath} pathLength="100" />
          <path className={styles.cablePulse} d={dataCablePath} pathLength="100" />
          <path className={styles.cablePulse} d={dataCablePath} pathLength="100" />
          <path className={styles.cablePulse} d={dataCablePath} pathLength="100" />
        </svg>
        <LiveDeskClock locale={locale} reducedMotion={reducedMotion} timeZone={outdoorWeather.timeZone} />
        <F35DeskModel locale={locale} reducedMotion={reducedMotion || scenePaused} />
        <div className={styles.screen} data-ui data-tone={screenTone} data-power={powerOn ? "on" : "off"}>
          {powerOn && <ChannelBroadcast active={active} index={activeIndex} locale={locale} reducedMotion={reducedMotion || scenePaused} onTerminal={terminalChannel ? () => setTerminalOpen(true) : undefined} />}
          {powerOn && terminalChannel && terminalOpen && <ConsoleSurface key={`desktop-${active.id}`} active={active} available={availableChannels} index={activeIndex} locale={locale} publicPaths={publicPaths} navigate={navigateChannel} onExit={() => setTerminalOpen(false)} />}
          {powerOn && !reducedMotion && <ChannelBoot key={active.id} active={active} index={activeIndex} />}
        </div>
        <button type="button" className={styles.powerButton} aria-pressed={powerOn} aria-label={locale === "id" ? powerOn ? "Matikan komputer" : "Nyalakan komputer" : powerOn ? "Turn computer off" : "Turn computer on"} title={locale === "id" ? "Daya komputer" : "Computer power"} onClick={() => setPowerOn((on) => !on)} />
        <button type="button" className={styles.indicatorButton} aria-pressed={screenTone === "amber"} aria-label={locale === "id" ? "Ganti warna layar hijau atau amber" : "Switch screen between green and amber"} title={locale === "id" ? "Warna layar: hijau / amber" : "Screen color: green / amber"} onClick={() => setScreenTone((tone) => tone === "green" ? "amber" : "green")} />
        <div className={styles.dialAssembly} role="group" aria-label={copy.changeChannel}>
          <button type="button" onClick={() => change(-1)} aria-label={copy.previous} title={copy.previous} disabled={availableChannels.length < 2}><ChevronLeft aria-hidden="true" /></button>
          <button type="button" onClick={() => change(1)} aria-label={copy.next} title={copy.next} disabled={availableChannels.length < 2}><ChevronRight aria-hidden="true" /></button>
        </div>
        <div className={styles.panelMenu} role="group" aria-label={copy.channelPrompt}>
          {availableChannels.map((channel, index) => (
            <button
              key={`panel-${channel.id}`}
              type="button"
              className={activeIndex === index ? styles.panelMenuActive : undefined}
              onClick={() => selectChannel(index)}
              aria-label={`${channel.title} · ${String(index + 1).padStart(2, "0")}`}
              aria-pressed={activeIndex === index}
              title={channel.title}
            >
              <span aria-hidden="true" />{panelLabels[channel.id]}
            </button>
          ))}
        </div>
      </div>

      <ReedRichardsModel locale={locale} reducedMotion={reducedMotion || scenePaused} anchor={artworkRef} />
      <WeatherWindowStatus locale={locale} data={outdoorWeather} />
      <ClassicStudioControls locale={locale} atmosphere={atmosphere} paused={scenePaused} onPause={() => setScenePaused(value => !value)} onTheme={() => saveDesktopTheme("window")} lampOn={lampOn} onLamp={setLampOn} powerOn={powerOn} onPower={setPowerOn} tone={screenTone} onTone={setScreenTone} channels={availableChannels} active={active.id} onChannel={id => navigateChannel(id as ChannelId)} />

      {terminalChannel && !terminalOpen && (
        <button type="button" className={styles.mobileTerminalLaunch} onClick={() => setTerminalOpen(true)}>
          {locale === "id" ? "Buka terminal interaktif" : "Open interactive terminal"} <ArrowRight aria-hidden="true" />
        </button>
      )}
      {terminalChannel && terminalOpen && (
        <section className={styles.mobileTerminal} aria-label={`${active.title} · demo terminal`}>
          <ConsoleSurface key={`mobile-${active.id}`} active={active} available={availableChannels} index={activeIndex} locale={locale} publicPaths={publicPaths} navigate={navigateChannel} onExit={() => setTerminalOpen(false)} compact />
        </section>
      )}

      <div className={styles.channelSection} id="cyber-channels">
        <div className={styles.channelHeader}>
          <span><span className={styles.headerLine} />{copy.channelPrompt}</span>
          <div className={styles.channelTools}>
            <button type="button" className={styles.lampSwitch} aria-label={locale === "id" ? "Lampu meja" : "Desk lamp"} aria-pressed={lampOn} title={locale === "id" ? lampOn ? "Matikan lampu meja" : "Nyalakan lampu meja" : lampOn ? "Turn desk lamp off" : "Turn desk lamp on"} onClick={() => setLampOn((on) => !on)}>
              <LampDesk size={20} aria-hidden="true" />
            </button>
            <div className={styles.pager}>
              <button type="button" onClick={() => change(-1)} aria-label={copy.previous} disabled={availableChannels.length < 2}>
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <span>{String(activeIndex + 1).padStart(2, "0")} / {String(availableChannels.length).padStart(2, "0")}</span>
              <button type="button" onClick={() => change(1)} aria-label={copy.next} disabled={availableChannels.length < 2}>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
        <div className={styles.channelList}>
          {availableChannels.map((channel, index) => {
            const Icon = channel.icon;
            return (
              <button
                key={channel.id}
                type="button"
                aria-pressed={activeIndex === index}
                className={`${styles.channelCard} ${activeIndex === index ? styles.channelCardActive : ""}`}
                onClick={() => selectChannel(index)}
              >
                <span className={styles.cardIcon}><Icon size={24} strokeWidth={1.8} aria-hidden="true" /></span>
                <span className={styles.cardText}>
                  <small>{String(index + 1).padStart(2, "0")} / CHANNEL</small>
                  <strong>{channel.title}</strong>
                  <span>{channel.detail}</span>
                </span>
                <ArrowRight className={styles.cardArrow} size={17} aria-hidden="true" />
              </button>
            );
          })}
        </div>
        {hasVisibleChannels && active.id !== "terminal" && (
          <Link className={styles.mobileOpen} href={active.href}>
            {copy.open}: {active.title} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>
    </section>
      </>}
    </>
  );
}
