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
export type ScreenMode = "kali" | "terminal" | "stego" | "network" | "dashboard" | "iot" | "research";
export const SCREEN_MODES: ScreenMode[] = ["kali", "terminal", "stego", "network", "dashboard", "iot", "research"];
/** Seconds each screen stays up when the laptop rotates through them by itself. */
export const AUTO_HOLD = 30;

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
  const shellOpen = local < 12.4 ? (local - 1) / .5 : 1 - (local - 12.4) / .4;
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
  // File manager: the pointer opens Home, enters the stego folder and previews a note.
  const filesOpen = local < 28 ? (local - 14.6) / .5 : 1 - (local - 28) / .4, inside = local > 19.4, preview = local > 23;
  desktopWindow(ctx, 120, 52, 430, 262, inside ? "Files — /home/guest/stego" : "Files — /home/guest", filesOpen, () => {
    ctx.fillStyle = "#121b29"; ctx.fillRect(0, 26, 104, 236);
    ["Home", "Desktop", "Documents", "Downloads"].forEach((place, i) => label(ctx, place, 14, 48 + i * 24, i === 0 ? "#e3edf7" : "#8fa2b6", 12));
    label(ctx, inside ? "‹  guest / stego" : "‹  guest", 118, 44, "#9db2c7", 12);
    const items: [string, boolean][] = inside ? [["cover.png", false], ["secret.txt", false], ["howto.md", false]] : [["crypto", true], ["iot", true], ["network", true], ["research", true], ["stego", true], ["readme.md", false]];
    items.forEach(([name, folder], i) => {
      const x = 126 + (i % 3) * 98, y = 66 + Math.floor(i / 3) * 78, chosen = inside ? name === "secret.txt" && local > 21.6 : name === "stego" && local > 17.9;
      if (chosen) panel(ctx, x - 8, y - 6, 78, 68, "#2a4a6b", 5);
      if (folder) { panel(ctx, x + 12, y + 6, 38, 28, "#5b93c4", 4); ctx.fillStyle = "#7fb0da"; ctx.fillRect(x + 12, y + 2, 17, 6); }
      else { panel(ctx, x + 17, y, 28, 36, "#c9d5e2", 3); ctx.fillStyle = "#8fa2b6"; for (let row = 0; row < 3; row++) ctx.fillRect(x + 22, y + 9 + row * 7, 18, 2); }
      label(ctx, name, x + 31, y + 50, "#d6e1ec", 11, SANS, 400, "center");
    });
    if (preview) {
      const slide = ease((local - 23) / .4);
      panel(ctx, 430 - 168 * slide, 30, 164, 228, "#0f1826", 4);
      label(ctx, "secret.txt", 442 - 168 * slide, 48, "#e3edf7", 12, SANS, 600);
      [english ? "LSB demo note" : "Catatan demo LSB", "", english ? "A message can ride" : "Pesan bisa menumpang", english ? "in the last bit of" : "di bit terakhir tiap", english ? "each colour channel." : "kanal warna.", "", english ? "Sample text only." : "Hanya teks sampel."].forEach((line, i) => label(ctx, line, 442 - 168 * slide, 72 + i * 17, "#a9bccf", 11, MONO));
    }
  });
  // The pointer: it rests, crosses to an icon, and a ring marks each double-click.
  const POINTER: [number, number, number][] = [[0, 560, 330], [13.2, 560, 330], [14.3, 41, 68], [16.6, 41, 68], [17.8, 375, 216], [20.4, 375, 216], [21.5, 375, 136], [28, 375, 136], [29.2, 560, 330]];
  let step = 1; while (step < POINTER.length - 1 && POINTER[step][0] < local) step++;
  const [t0, x0, y0] = POINTER[step - 1], [t1, x1, y1] = POINTER[step], glide = ease((local - t0) / (t1 - t0)), px = x0 + (x1 - x0) * glide, py = y0 + (y1 - y0) * glide;
  for (const click of [14.4, 19.1, 22.8]) { const age = local - click; if (age > 0 && age < .5) { ctx.strokeStyle = `rgba(190,225,255,${1 - age * 2})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, 4 + age * 22, 0, Math.PI * 2); ctx.stroke(); } }
  ctx.fillStyle = "#f4f8fc"; ctx.strokeStyle = "#0b1220"; ctx.lineWidth = 1.2; ctx.beginPath();
  ctx.moveTo(px, py); ctx.lineTo(px, py + 15); ctx.lineTo(px + 4, py + 11.5); ctx.lineTo(px + 7, py + 17); ctx.lineTo(px + 9.5, py + 15.8); ctx.lineTo(px + 6.6, py + 10.4); ctx.lineTo(px + 11.5, py + 10.4); ctx.closePath(); ctx.fill(); ctx.stroke();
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

const SECRET = "IFA";
const SECRET_BITS = [...SECRET].map(letter => letter.charCodeAt(0).toString(2).padStart(8, "0")).join("");
/** LSB steganography, one colour channel at a time: hide three letters, then read them back. */
function drawStego(ctx: Ctx, time: number, english: boolean) {
  const local = time % 24, hiding = local < 14, done = hiding ? clamp(local / 12) : clamp((local - 15) / 7), index = Math.min(23, Math.floor(done * 24));
  ctx.fillStyle = "#0b1220"; ctx.fillRect(0, 0, 640, 390);
  label(ctx, english ? "IFA · Steganography" : "IFA · Steganografi", 18, 22, "#e3ecf5", 17, SANS, 600);
  label(ctx, english ? "Least significant bit · sample image" : "Bit paling tidak signifikan · gambar sampel", 18, 44, "#86a2bc", 13);
  panel(ctx, 520, 11, 102, 22, "#16323a", 11); label(ctx, hiding ? (english ? "HIDING" : "MENYISIPKAN") : (english ? "READING" : "MEMBACA"), 571, 22, "#7fd5c0", 11, SANS, 600, "center");
  // The picture: 12x8 blocks. The scan runs over the first 24 colour channels (eight pixels).
  for (const [origin, name] of [[18, english ? "Cover image" : "Gambar asli"], [226, english ? "Stego image" : "Gambar stego"]] as const) {
    panel(ctx, origin, 60, 196, 150, "#111c2b"); label(ctx, name, origin + 10, 76, "#b9c7d6", 12);
    for (let cell = 0; cell < 96; cell++) {
      const cx = cell % 12, cy = Math.floor(cell / 12), sky = cy < 4, shade = 1 - cy * .05 + sceneSeed(cell) * .08;
      ctx.fillStyle = sky ? `rgb(${Math.round(232 * shade)},${Math.round(150 * shade + cx * 3)},${Math.round(96 * shade + cx * 5)})` : `rgb(${Math.round(40 * shade + cx * 2)},${Math.round(70 * shade)},${Math.round(110 * shade)})`;
      ctx.fillRect(origin + 10 + cx * 14.6, 88 + cy * 14.6, 14, 14);
    }
    if (origin === 226 || !hiding) { const pixel = Math.floor(index / 3); ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 2; ctx.strokeRect(origin + 9 + (pixel % 12) * 14.6, 87 + Math.floor(pixel / 12) * 14.6, 16, 16); }
  }
  panel(ctx, 432, 60, 190, 150, "#111c2b"); label(ctx, english ? "Channel under the scan" : "Kanal yang dipindai", 444, 76, "#b9c7d6", 12);
  const value = 96 + Math.floor(sceneSeed(index + 7) * 150), bit = SECRET_BITS[index], after = (value & 254) | Number(bit), binary = (n: number) => n.toString(2).padStart(8, "0");
  label(ctx, `pixel ${Math.floor(index / 3)} · ${"RGB"[index % 3]}`, 444, 102, "#8ea2b8", 12, MONO);
  label(ctx, binary(value).slice(0, 7), 444, 134, "#cfdbe7", 22, MONO); label(ctx, binary(value)[7], 444 + ctx.measureText(binary(value).slice(0, 7)).width, 134, "#8ea2b8", 22, MONO);
  label(ctx, binary(after).slice(0, 7), 444, 170, "#cfdbe7", 22, MONO); label(ctx, binary(after)[7], 444 + ctx.measureText(binary(after).slice(0, 7)).width, 170, "#ffe08a", 22, MONO, 700);
  label(ctx, english ? `value ${value} → ${after}` : `nilai ${value} → ${after}`, 444, 198, "#8ea2b8", 12, MONO);
  panel(ctx, 18, 222, 604, 96, "#111c2b"); label(ctx, english ? "Message bits" : "Bit pesan", 30, 240, "#b9c7d6", 12);
  for (let i = 0; i < 24; i++) {
    const x = 30 + i * 23.6 + Math.floor(i / 8) * 12, reached = i <= index;
    panel(ctx, x, 252, 20, 26, reached ? "#22485a" : "#18263a", 3); label(ctx, SECRET_BITS[i], x + 10, 265, reached ? "#ffe08a" : "#5f7388", 15, MONO, 600, "center");
    if (i % 8 === 0) label(ctx, hiding || index >= i + 7 ? SECRET[i / 8] : "?", x + 86, 298, hiding || index >= i + 7 ? "#8fe0b0" : "#5f7388", 16, MONO, 700, "center");
  }
  ctx.fillStyle = "#1c303b"; ctx.fillRect(18, 334, 604, 3); ctx.fillStyle = "#7fd5c0"; ctx.fillRect(18, 334, 604 * done, 3);
  label(ctx, hiding ? (english ? "Each channel changes by at most 1 in 255: the eye cannot see it." : "Tiap kanal berubah paling banyak 1 dari 255: mata tidak melihatnya.") : (english ? "Reading the last bit of each channel returns the message." : "Membaca bit terakhir tiap kanal mengembalikan pesannya."), 18, 360, "#9fb1c4", 13);
}

const HOPS: [string, number, number][] = [["laptop", 74, 150], ["gateway", 212, 150], ["firewall", 350, 150], ["server", 566, 150]];
/** A TCP handshake crossing a small sample network, then the route it took. */
function drawNetwork(ctx: Ctx, time: number, english: boolean) {
  const local = time % 20;
  ctx.fillStyle = "#081420"; ctx.fillRect(0, 0, 640, 390);
  label(ctx, english ? "IFA · Network lab" : "IFA · Lab jaringan", 18, 22, "#e3ecf5", 17, SANS, 600);
  label(ctx, english ? "TCP handshake and a sample route" : "Handshake TCP dan rute sampel", 18, 44, "#86a2bc", 13);
  panel(ctx, 18, 60, 604, 180, "#0d1f31");
  ctx.strokeStyle = "#2a5672"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(HOPS[0][1], 150); ctx.lineTo(HOPS[3][1], 150); ctx.stroke();
  ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(212, 150); ctx.lineTo(212, 212); ctx.lineTo(300, 212); ctx.stroke(); ctx.setLineDash([]);
  label(ctx, "sensor-1 · sensor-2", 308, 212, "#7f9bb3", 11, MONO);
  HOPS.forEach(([name, x, y], i) => {
    panel(ctx, x - 30, y - 20, 60, 40, i === 2 ? "#3a2f4d" : "#16405a", 6);
    label(ctx, i === 2 ? "▦" : i === 3 ? "▤" : i === 1 ? "◉" : "▭", x, y - 2, "#bfe3f5", 17, SANS, 400, "center"); label(ctx, name, x, y + 34, "#9cc4dc", 12, SANS, 400, "center");
  });
  // SYN, SYN-ACK, ACK, then encrypted data: each segment travels the whole path.
  const LEGS: [number, string, number, string][] = [[1, "SYN", 1, "#7fe0f0"], [4, "SYN-ACK", -1, "#f0c36a"], [7, "ACK", 1, "#7fe0f0"], [10, "TLS data", 1, "#8fe0b0"], [12.4, "TLS data", -1, "#8fe0b0"]];
  for (const [start, name, way, color] of LEGS) {
    const progress = (local - start) / 2.4;
    if (progress <= 0 || progress >= 1) continue;
    const x = way > 0 ? 74 + 492 * ease(progress) : 566 - 492 * ease(progress);
    panel(ctx, x - 30, 100, 60, 20, color, 4); label(ctx, name, x, 110, "#07131d", 11, MONO, 700, "center");
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, 150, 4, 0, Math.PI * 2); ctx.fill();
  }
  label(ctx, local < 9.4 ? (english ? "Opening the connection…" : "Membuka koneksi…") : (english ? "Connected · data is encrypted" : "Tersambung · data terenkripsi"), 30, 78, local < 9.4 ? "#f0c36a" : "#8fe0b0", 12);
  panel(ctx, 18, 250, 604, 96, "#0d1f31"); label(ctx, "$ traceroute server", 30, 268, "#8bc3ab", 13, MONO);
  [["1", "gateway", "192.0.2.1", "1.2 ms"], ["2", "firewall", "192.0.2.254", "2.0 ms"], ["3", "server", "198.51.100.10", "12.6 ms"]].forEach(([hop, name, address, ms], i) => {
    if (local < 13 + i * 1.2) return;
    label(ctx, `${hop}  ${name.padEnd(9)} ${address.padEnd(15)} ${ms}`, 30, 290 + i * 18, "#b6c6d6", 13, MONO);
  });
  label(ctx, english ? "Documentation addresses · no packet leaves this page" : "Alamat dokumentasi · tidak ada paket yang keluar dari halaman ini", 18, 368, "#6f8ba4", 12);
}

/** A sample sensor lab: readings wander, and each one is published as an MQTT message. */
function drawIot(ctx: Ctx, time: number, english: boolean) {
  ctx.fillStyle = "#0a1512"; ctx.fillRect(0, 0, 640, 390);
  label(ctx, english ? "IFA · IoT sensor lab" : "IFA · Lab sensor IoT", 18, 22, "#e3f5ec", 17, SANS, 600);
  panel(ctx, 520, 11, 102, 22, "#163a2c", 11); label(ctx, english ? "SAMPLE DATA" : "DATA SAMPEL", 571, 22, "#7fd5a8", 11, SANS, 600, "center");
  const SENSORS: [string, string, number, number, number, string][] = [
    [english ? "Temperature" : "Suhu", "°C", 26, 3, 1, "#f0a36a"], [english ? "Humidity" : "Kelembapan", "%", 58, 12, 0, "#6ac4f0"],
    [english ? "Light" : "Cahaya", "lux", 310, 140, 0, "#f0dc6a"], [english ? "Air quality" : "Kualitas udara", "ppm", 412, 60, 0, "#8fe0b0"],
  ];
  SENSORS.forEach(([name, unit, base, swing, digits, color], i) => {
    const x = 18 + (i % 2) * 206, y = 46 + Math.floor(i / 2) * 104, reading = base + (wave(time * .35, 50 + i * 9) - .5) * swing;
    panel(ctx, x, y, 198, 96, "#10201b"); label(ctx, name, x + 12, y + 18, "#8fb3a2", 12);
    label(ctx, reading.toFixed(digits), x + 12, y + 50, color, 26, SANS, 650); label(ctx, unit, x + 16 + ctx.measureText(reading.toFixed(digits)).width, y + 54, "#8fb3a2", 13);
    ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let step = 0; step <= 84; step += 4) { const py = y + 84 - wave(time * .35 - (84 - step) / 30, 50 + i * 9) * 26; if (step) ctx.lineTo(x + 104 + step, py); else ctx.moveTo(x + 104, py); }
    ctx.stroke();
  });
  panel(ctx, 430, 46, 192, 200, "#10201b"); label(ctx, english ? "Devices" : "Perangkat", 442, 64, "#b9d6c7", 13);
  ["gateway", "sensor-1", "sensor-2", "sensor-3"].forEach((device, i) => {
    const y = 92 + i * 36, awake = i < 3 || Math.floor(time / 7) % 2 === 0;
    ctx.fillStyle = awake ? "#6fe0a0" : "#6b7f76"; ctx.beginPath(); ctx.arc(448, y, 4, 0, Math.PI * 2); ctx.fill();
    label(ctx, device, 462, y, "#d6ece0", 13, MONO); label(ctx, awake ? "online" : (english ? "asleep" : "tidur"), 610, y, awake ? "#8fe0b0" : "#8fa39a", 12, SANS, 400, "right");
    if (i) { panel(ctx, 462, y + 10, 70, 5, "#1b2f27", 2); panel(ctx, 462, y + 10, 70 * (.9 - i * .17), 5, "#6fe0a0", 2); }
  });
  panel(ctx, 18, 256, 604, 92, "#0d1a16"); label(ctx, "$ mqtt sub lab/#", 30, 272, "#8bc3ab", 13, MONO);
  ctx.save(); ctx.beginPath(); ctx.rect(18, 282, 604, 64); ctx.clip();
  const scroll = time / 1.6, first = Math.floor(scroll), offset = (scroll - first) * 18;
  for (let row = 0; row < 5; row++) {
    const id = first + row, which = id % 4, [name, unit, base, swing, digits] = SENSORS[which];
    label(ctx, `lab/sensor-${which + 1}/${String(name).toLowerCase().replace(/ /g, "-")}  ${(base + (sceneSeed(id + 3) - .5) * swing).toFixed(digits)} ${unit}`, 30, 294 + row * 18 - offset, "#9fc4b2", 12, MONO);
  }
  ctx.restore();
  label(ctx, english ? "Illustrative readings from a simulated lab" : "Bacaan ilustratif dari lab simulasi", 18, 368, "#6f9483", 12);
}

const PAINT: Record<ScreenMode, (ctx: Ctx, time: number, english: boolean) => void> = { kali: drawKali, terminal: drawTerminal, stego: drawStego, network: drawNetwork, dashboard: drawDashboard, iot: drawIot, research: drawResearch };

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
