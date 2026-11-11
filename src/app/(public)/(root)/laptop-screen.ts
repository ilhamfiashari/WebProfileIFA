import { sceneSeed } from "./studio-scene-layers";

/**
 * The laptop's display, painted on a 640x390 canvas. Every screen is a pure
 * function of time, so pausing, resuming or opening the large viewer shows the
 * same instant without any stored animation state.
 *
 * All content is fictional presentation data. Nothing here reads input, opens
 * a connection or touches the visitor's system.
 */
export const SCREEN = { width: 640, height: 390 };
export type ScreenMode = "kali" | "terminal" | "dashboard" | "research";
export const SCREEN_MODES: ScreenMode[] = ["kali", "terminal", "dashboard", "research"];
/** Seconds each screen stays up when the laptop rotates through them by itself. */
export const AUTO_HOLD = 40;

const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
type Ctx = CanvasRenderingContext2D;
const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const ease = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };
/** Smooth, repeatable noise for chart lines: the same `x` always gives the same height. */
const wave = (x: number, seed: number) => { const i = Math.floor(x), f = ease(x - i); return sceneSeed(i + seed) * (1 - f) + sceneSeed(i + 1 + seed) * f; };
function label(ctx: Ctx, text: string, x: number, y: number, color: string, size: number, font = SANS, weight = 400, align: CanvasTextAlign = "left") {
  ctx.font = `${weight} ${size}px ${font}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(text, x, y);
}
function panel(ctx: Ctx, x: number, y: number, width: number, height: number, fill: string, radius = 6) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, width, height, radius); ctx.fill();
}
const caret = (time: number) => Math.floor(time * 1.8) % 2 === 0;

type Session = { command: string; heading: string; lines: string[] };
const SESSIONS: Session[] = [
  { command: "demo audit --sample", heading: "Security example", lines: ["[demo] TLS sample · verified", "[demo] CSP example · present", "[demo] Cookie example · secure", "[demo] MFA example · enabled", "[demo] Sample manifest checked", "Demo: 5 sample checks complete"] },
  { command: "demo network --sample", heading: "Sample telemetry", lines: ["Fictional interface · demo0", "192.0.2.10 → 192.0.2.24  HTTPS", "192.0.2.24 → 192.0.2.10  ACK", "Sample transport: TLS 1.3", "Demo packets: 128 · Dropped: 0", "Demo complete · no live capture"] },
  { command: "demo analyze --sample", heading: "Analysis example", lines: ["Displaying fictional records...", "Demo DNS and TLS records", "Example signature comparison", "Sample outbound flows: none", "Demo queue: 0 pending samples", "Demo report · no files written"] },
];
const TYPE_RATE = 20, SESSION = 14;

/** How many characters the scripted screens have typed by `time`; the keyboard lights follow it. */
export function typedCount(mode: ScreenMode, time: number) {
  if (mode === "terminal") {
    const index = Math.floor(time / SESSION), local = time - index * SESSION;
    return index * 40 + Math.min(SESSIONS[index % SESSIONS.length].command.length, Math.floor(local * TYPE_RATE));
  }
  if (mode === "kali") {
    const cycle = Math.floor(time / KALI_CYCLE), local = time - cycle * KALI_CYCLE;
    return cycle * 60 + KALI_SHELL.reduce((sum, step) => sum + clamp(Math.floor((local - step.at) * TYPE_RATE), 0, step.command.length), 0);
  }
  return 0;
}

function drawTerminal(ctx: Ctx, time: number, english: boolean) {
  const index = Math.floor(time / SESSION) % SESSIONS.length, session = SESSIONS[index], local = time % SESSION;
  const typed = Math.min(session.command.length, Math.floor(local * TYPE_RATE));
  const outputTime = Math.max(0, local - session.command.length / TYPE_RATE - .4);
  const shown = Math.min(session.lines.length, Math.floor(outputTime / .65)), progress = clamp(outputTime / (session.lines.length * .65));
  ctx.fillStyle = "#0b141c"; ctx.fillRect(0, 0, 640, 390);
  ctx.fillStyle = "#202d39"; ctx.fillRect(0, 0, 640, 34);
  ["#c57670", "#d0b06b", "#7ab493"].forEach((color, i) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(22 + i * 16, 17, 4, 0, Math.PI * 2); ctx.fill(); });
  label(ctx, "guest@ifa-demo — terminal", 320, 17, "#c0cbd3", 16, SANS, 400, "center");
  ctx.fillStyle = "#13212b"; ctx.fillRect(0, 34, 640, 38);
  label(ctx, "Terminal", 20, 53, "#d9e6ec", 17); label(ctx, session.heading, 110, 53, "#a6bac9", 17);
  ctx.fillStyle = "#7ec8a6"; ctx.beginPath(); ctx.arc(566, 53, 2.5, 0, Math.PI * 2); ctx.fill(); label(ctx, "DEMO", 576, 53, "#7dc4a6", 14, SANS, 500);
  label(ctx, "IFA / SECURITY OPERATIONS", 22, 92, "#a7c9d6", 15);
  label(ctx, "demo@lab:~ $", 22, 124, "#8bc3ab", 21, MONO);
  label(ctx, session.command.slice(0, typed), 190, 124, "#e0e7e9", 21, MONO);
  if (typed < session.command.length && caret(time)) { ctx.fillStyle = "#b8dac8"; ctx.fillRect(192 + ctx.measureText(session.command.slice(0, typed)).width, 113, 10, 22); }
  // The newest three lines stay readable at the laptop's real size.
  for (let row = Math.max(0, shown - 3); row < shown; row++) {
    const y = 164 + (row - Math.max(0, shown - 3)) * 32, line = session.lines[row];
    label(ctx, String(row + 1), 22, y, "#849da9", 15, MONO); label(ctx, line, 50, y, line.startsWith("[demo]") ? "#8ac9ab" : "#cee0e7", 21, MONO);
  }
  ctx.fillStyle = "#1c303b"; ctx.fillRect(22, 268, 596, 2); ctx.fillStyle = "#77b9aa"; ctx.fillRect(22, 268, 596 * progress, 2);
  label(ctx, "demo@lab:~ $", 22, 336, "#8bc3ab", 21, MONO);
  if (typed >= session.command.length && caret(time)) { ctx.fillStyle = "#b8dac8"; ctx.fillRect(190, 325, 10, 22); }
  ctx.fillStyle = "#152b37"; ctx.fillRect(0, 362, 640, 28);
  ctx.fillStyle = "#7ec8a6"; ctx.beginPath(); ctx.arc(21, 376, 2.5, 0, Math.PI * 2); ctx.fill();
  label(ctx, progress === 1 ? "DEMO COMPLETE" : "PLAYING SAMPLE DATA", 32, 376, "#b1cad5", 13);
  label(ctx, english ? "SIMULATION · NO SYSTEM ACCESS" : "SIMULASI · TANPA AKSES SISTEM", 622, 376, "#b1cad5", 13, SANS, 400, "right");
}

const KALI_CYCLE = 30;
const KALI_SHELL = [
  { at: 2.2, command: "demo sysinfo", lines: ["OS      Kali GNU/Linux (demo image)", "Kernel  6.x sample build", "Shell   zsh · guest session"] },
  { at: 6.4, command: "demo interfaces", lines: ["lo     UNKNOWN  127.0.0.1/8", "demo0  UP       192.0.2.10/24"] },
];
let dragon: Path2D | null = null;
/** A window that grows from its title bar when it opens and folds back when it closes. */
function desktopWindow(ctx: Ctx, x: number, y: number, width: number, height: number, title: string, open: number, body: () => void) {
  if (open <= 0) return;
  const k = ease(open);
  ctx.save(); ctx.globalAlpha = k; ctx.translate(x + width / 2, y + height / 2); ctx.scale(.9 + k * .1, .82 + k * .18); ctx.translate(-width / 2, -height / 2);
  ctx.shadowColor = "#000a"; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8; panel(ctx, 0, 0, width, height, "#0d1420", 7); ctx.shadowColor = "transparent";
  ctx.fillStyle = "#2a3444"; ctx.beginPath(); ctx.roundRect(0, 0, width, 26, [7, 7, 0, 0]); ctx.fill();
  label(ctx, title, 12, 13, "#cfd8e3", 13);
  ["#7ab493", "#d0b06b", "#c57670"].forEach((color, i) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(width - 16 - i * 16, 13, 4, 0, Math.PI * 2); ctx.fill(); });
  ctx.beginPath(); ctx.rect(0, 26, width, height - 26); ctx.clip(); body(); ctx.restore();
}
function drawKali(ctx: Ctx, time: number, english: boolean) {
  const local = time % KALI_CYCLE;
  const wallpaper = ctx.createRadialGradient(450, 120, 20, 450, 120, 520);
  wallpaper.addColorStop(0, "#1b4470"); wallpaper.addColorStop(.75, "#0a172b"); wallpaper.addColorStop(1, "#070f1d");
  ctx.fillStyle = wallpaper; ctx.fillRect(0, 0, 640, 390);
  ctx.save(); ctx.translate(372, 150); ctx.scale(1.35, 1.35); ctx.strokeStyle = "#8bbedf2e"; ctx.lineWidth = 4; ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke(dragon ??= new Path2D("M13 62 C44 11 92 14 143 35 L158 30 L171 37 L154 43 L139 40 C103 26 67 27 46 43 C85 21 128 49 144 65 C120 48 86 39 63 49 C88 42 111 55 119 69 C92 54 70 56 50 66 L24 71")); ctx.restore();
  label(ctx, "KALI LINUX", 498, 276, "#8bbedf55", 22, SANS, 650, "center");
  ctx.fillStyle = "#171f2be6"; ctx.fillRect(0, 0, 640, 26);
  label(ctx, "Applications    Places    Terminal", 12, 13, "#c8d3df", 13);
  label(ctx, new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }), 628, 13, "#c8d3df", 13, SANS, 500, "right");
  label(ctx, english ? "Guest demo" : "Demo tamu", 560, 13, "#8fa6bb", 12, SANS, 400, "right");
  for (const [row, name] of [[0, "Home"], [1, "File System"]] as const) {
    const y = 56 + row * 66;
    panel(ctx, 24, y, 34, 26, "#5b93c4", 4); ctx.fillStyle = "#7fb0da"; ctx.fillRect(24, y - 4, 15, 6); label(ctx, name, 41, y + 40, "#d6e1ec", 11, SANS, 400, "center");
  }
  // Terminal: opens, runs two sample commands, closes.
  const shellOpen = local < 13 ? (local - 1) / .5 : 1 - (local - 13) / .4;
  desktopWindow(ctx, 96, 44, 420, 250, "guest@ifa-demo: ~", shellOpen, () => {
    let y = 46;
    for (const step of KALI_SHELL) {
      if (local < step.at) break;
      const typed = clamp(Math.floor((local - step.at) * TYPE_RATE), 0, step.command.length);
      label(ctx, "┌──(guest㉿ifa-demo)-[~]", 12, y, "#5f9fe0", 14, MONO); y += 19;
      label(ctx, "└─$", 12, y, "#5f9fe0", 14, MONO); label(ctx, step.command.slice(0, typed), 44, y, "#e6edf3", 14, MONO);
      if (typed < step.command.length) { if (caret(time)) { ctx.fillStyle = "#cfe0ee"; ctx.fillRect(46 + ctx.measureText(step.command.slice(0, typed)).width, y - 8, 7, 15); } break; }
      y += 21;
      const after = local - step.at - step.command.length / TYPE_RATE - .3;
      for (let i = 0; i < step.lines.length && after > i * .28; i++) { label(ctx, step.lines[i], 12, y, "#b6c6d6", 14, MONO); y += 19; }
      y += 8;
    }
  });
  // System monitor: opens after the terminal closes; its meters wander like real load.
  const monitorOpen = local < 26.5 ? (local - 15) / .5 : 1 - (local - 26.5) / .4;
  desktopWindow(ctx, 150, 70, 400, 236, english ? "System monitor · sample" : "Monitor sistem · sampel", monitorOpen, () => {
    [["CPU", 3], ["Memory", 41], ["Swap", 77]].forEach(([name, seed], i) => {
      const y = 50 + i * 30, value = .18 + wave(time * .5, seed as number) * (i ? .35 : .62);
      label(ctx, name as string, 16, y, "#b6c6d6", 13); panel(ctx, 86, y - 6, 240, 12, "#1b2635", 3); panel(ctx, 86, y - 6, 240 * value, 12, i ? "#5f9fe0" : "#63c59a", 3);
      label(ctx, `${Math.round(value * 100)}%`, 384, y, "#dbe6f0", 13, MONO, 400, "right");
    });
    panel(ctx, 16, 138, 368, 80, "#111b29", 4);
    ctx.strokeStyle = "#63c59a"; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let x = 0; x <= 360; x += 6) { const y = 208 - wave(time * 1.2 + x / 22, 3) * 58; if (x) ctx.lineTo(20 + x, y); else ctx.moveTo(20 + x, y); }
    ctx.stroke();
  });
}

function drawDashboard(ctx: Ctx, time: number, english: boolean) {
  ctx.fillStyle = "#0a121e"; ctx.fillRect(0, 0, 640, 390);
  label(ctx, "IFA · Security analytics", 18, 22, "#e3ecf5", 17, SANS, 600);
  panel(ctx, 520, 11, 102, 22, "#16323a", 11); label(ctx, english ? "SAMPLE DATA" : "DATA SAMPEL", 571, 22, "#7fd5c0", 11, SANS, 600, "center");
  const tiles: [string, string, string][] = [
    [english ? "Events / min" : "Kejadian / mnt", Math.round(1240 + wave(time * .4, 11) * 180).toLocaleString("en-US"), "#7fd5c0"],
    [english ? "Blocked" : "Diblokir", Math.round(312 + time * .7 % 600).toLocaleString("en-US"), "#f08fb4"],
    [english ? "Open alerts" : "Peringatan", String(2 + Math.floor(wave(time * .08, 23) * 3)), "#f0c36a"],
    [english ? "Sample uptime" : "Uptime sampel", "99.98%", "#8fb8f0"],
  ];
  tiles.forEach(([name, value, color], i) => {
    const x = 18 + i * 152;
    panel(ctx, x, 44, 144, 62, "#111c2b"); label(ctx, name, x + 12, 62, "#8ea2b8", 12); label(ctx, value, x + 12, 87, color, 23, SANS, 650);
  });
  panel(ctx, 18, 116, 396, 190, "#111c2b"); label(ctx, english ? "Traffic · requests per second" : "Lalu lintas · permintaan per detik", 30, 134, "#b9c7d6", 13);
  ctx.strokeStyle = "#1e2c3e"; ctx.lineWidth = 1;
  for (let row = 0; row < 4; row++) { ctx.beginPath(); ctx.moveTo(30, 160 + row * 40); ctx.lineTo(402, 160 + row * 40); ctx.stroke(); }
  // The series scrolls left at a steady rate; new values enter at the right edge.
  for (const [seed, color, height, base] of [[5, "#59c9d6", 110, 290], [61, "#e86fa5", 46, 292]] as const) {
    ctx.beginPath();
    for (let x = 0; x <= 372; x += 4) { const y = base - (wave(time * .9 + x / 26, seed) * .72 + wave(time * 2.3 + x / 9, seed + 9) * .28) * height; if (x) ctx.lineTo(30 + x, y); else ctx.moveTo(30, y); }
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    ctx.lineTo(402, 296); ctx.lineTo(30, 296); ctx.closePath(); ctx.fillStyle = `${color}1c`; ctx.fill();
  }
  panel(ctx, 424, 116, 198, 190, "#111c2b"); label(ctx, english ? "Sample categories" : "Kategori sampel", 436, 134, "#b9c7d6", 13);
  ["Phishing", "Malware", "Brute force", "Port scan", "Other"].forEach((name, i) => {
    const y = 160 + i * 28, value = .25 + wave(time * .22 + i * 3.1, 40 + i) * .7;
    label(ctx, name, 436, y, "#9fb1c4", 12); panel(ctx, 510, y - 5, 100, 10, "#1b2a3b", 3); panel(ctx, 510, y - 5, 100 * value, 10, i === 0 ? "#e86fa5" : "#59c9d6", 3);
  });
  panel(ctx, 18, 316, 604, 60, "#0e1826");
  ctx.save(); ctx.beginPath(); ctx.rect(18, 318, 604, 56); ctx.clip();
  const scroll = time / 2.4, first = Math.floor(scroll), offset = (scroll - first) * 18;
  for (let row = 0; row < 4; row++) {
    const id = first + row, stamp = new Date(1767225600000 + id * 2400).toISOString().slice(11, 19);
    label(ctx, `[${stamp}] sample rule ${100 + Math.floor(sceneSeed(id) * 40)} · ${["allowed", "blocked", "allowed", "flagged"][id % 4]} · 192.0.2.${10 + Math.floor(sceneSeed(id + 3) * 90)}`, 30, 330 + row * 18 - offset, id % 4 === 1 ? "#e9a2c2" : "#8fa6bb", 12, MONO);
  }
  ctx.restore();
}

const NODES = Array.from({ length: 11 }, (_, i) => i === 0 ? [176, 204] : [176 + Math.cos(i * .628 + .3) * (78 + sceneSeed(i + 5) * 62), 204 + Math.sin(i * .628 + .3) * (56 + sceneSeed(i + 19) * 48)]);
function drawResearch(ctx: Ctx, time: number, english: boolean) {
  ctx.fillStyle = "#071523"; ctx.fillRect(0, 0, 640, 390);
  label(ctx, english ? "IFA · Research visualisation" : "IFA · Visualisasi riset", 18, 22, "#e3ecf5", 17, SANS, 600);
  label(ctx, english ? "IoT anomaly detection · illustrative sample" : "Deteksi anomali IoT · sampel ilustratif", 18, 44, "#86a2bc", 13);
  panel(ctx, 18, 60, 320, 286, "#0c2033");
  const flagged = 1 + Math.floor(time / 9) % 10, alarm = .5 + .5 * Math.sin(time * 4);
  for (let i = 1; i < NODES.length; i++) {
    const [x, y] = NODES[i], [gx, gy] = NODES[0];
    ctx.strokeStyle = "#24506e"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(x, y); ctx.stroke();
    // A reading travels from each sensor to the gateway on its own period.
    const trip = (time * (.22 + sceneSeed(i) * .2) + sceneSeed(i + 40)) % 1;
    ctx.fillStyle = i === flagged ? "#f0b35a" : "#7fe0f0"; ctx.beginPath(); ctx.arc(x + (gx - x) * trip, y + (gy - y) * trip, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  NODES.forEach(([x, y], i) => {
    if (i === flagged) { ctx.strokeStyle = `rgba(240,179,90,${.25 + alarm * .6})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 12 + alarm * 4, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = i === 0 ? "#3fb6d8" : i === flagged ? "#f0b35a" : "#2f7ea6"; ctx.beginPath(); ctx.arc(x, y, i === 0 ? 11 : 6.5, 0, Math.PI * 2); ctx.fill();
  });
  label(ctx, "gateway", NODES[0][0], NODES[0][1] + 24, "#9cc4dc", 11, SANS, 400, "center");
  label(ctx, english ? `sensor ${flagged}: unusual reading` : `sensor ${flagged}: bacaan tak biasa`, 30, 330, "#f0c98a", 12);
  panel(ctx, 348, 60, 274, 180, "#0c2033"); label(ctx, english ? "Training loss · sample run" : "Loss pelatihan · sampel", 360, 78, "#b9c7d6", 13);
  // The curve draws itself over twelve seconds, holds, then the sample run restarts.
  const run = time % 16, drawn = clamp(run / 12);
  ctx.strokeStyle = "#1c3a52"; ctx.lineWidth = 1; for (let row = 0; row < 3; row++) { ctx.beginPath(); ctx.moveTo(360, 110 + row * 44); ctx.lineTo(610, 110 + row * 44); ctx.stroke(); }
  ctx.strokeStyle = "#7fe0f0"; ctx.lineWidth = 2; ctx.beginPath();
  for (let step = 0; step <= 250 * drawn; step += 3) { const p = step / 250, y = 222 - (Math.exp(-p * 4.2) * .86 + sceneSeed(step + Math.floor(time / 16) * 7) * .05 * (1 - p)) * 122; if (step) ctx.lineTo(360 + step, y); else ctx.moveTo(360, y); }
  ctx.stroke();
  panel(ctx, 348, 250, 132, 96, "#0c2033"); label(ctx, english ? "Epoch" : "Epoch", 360, 270, "#86a2bc", 12); label(ctx, `${Math.round(drawn * 40)} / 40`, 360, 304, "#e3ecf5", 24, SANS, 650);
  panel(ctx, 490, 250, 132, 96, "#0c2033"); label(ctx, english ? "Sample accuracy" : "Akurasi sampel", 502, 270, "#86a2bc", 12); label(ctx, `${(71 + (1 - Math.exp(-drawn * 4)) * 25.6).toFixed(1)}%`, 502, 304, "#8fe0b0", 24, SANS, 650);
  label(ctx, english ? "Illustrative figures, not measured results" : "Angka ilustratif, bukan hasil pengukuran", 18, 368, "#6f8ba4", 12);
}

const PAINT: Record<ScreenMode, (ctx: Ctx, time: number, english: boolean) => void> = { kali: drawKali, terminal: drawTerminal, dashboard: drawDashboard, research: drawResearch };

/** Which screen is up when the laptop rotates on its own. */
export const autoMode = (time: number): ScreenMode => SCREEN_MODES[Math.floor(time / AUTO_HOLD) % SCREEN_MODES.length];

/** Paint one frame. `ctx` is already scaled so the display is 640x390 units. */
export function paintScreen(ctx: Ctx, setting: string, time: number, english: boolean) {
  if (setting === "off") { ctx.fillStyle = "#04060a"; ctx.fillRect(0, 0, 640, 390); return; }
  const rotating = setting === "auto", mode = rotating ? autoMode(time) : (setting as ScreenMode);
  (PAINT[mode] ?? drawTerminal)(ctx, time, english);
  if (rotating) {
    // Each screen dims out and the next dims in, as when a session is switched.
    const local = time % AUTO_HOLD, veil = Math.max(1 - local / .5, (local - (AUTO_HOLD - .5)) / .5);
    if (veil > 0) { ctx.fillStyle = `rgba(4,6,10,${clamp(veil)})`; ctx.fillRect(0, 0, 640, 390); }
  }
}
