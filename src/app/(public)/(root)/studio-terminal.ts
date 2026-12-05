/**
 * The CRT's terminal "programs": one scripted, looping demo session per
 * channel plus a small interactive command set. Pure TypeScript, no React and
 * no DOM: the CRT renderer and the large terminal dialog both read the same
 * buffer, and the shared frame clock advances it.
 *
 * Safety: this is a presentation-only prompt. Nothing is executed, evaluated
 * or fetched. Input is normalised, shell syntax and URLs are rejected, and the
 * only side effect a command can have is opening a curated public menu page.
 */
import type { StudioCopy } from "@/i18n/dictionary/studio";
import { emitStudioEvent, type StudioChannelId, type StudioNode } from "./studio-events";

export type LineKind = "cmd" | "out" | "ok" | "warn" | "dim";
export type TermLine = { text: string; kind: LineKind };
export type TerminalView = {
  lines: readonly TermLine[];
  /** The line being typed (with the cursor after it), or null while output prints. */
  live: string | null;
  status: string;
};
export type CommandEffect = {
  navigate?: string;
  close?: boolean;
  channel?: number;
  code?: boolean;
};

type Item = { text: string; kind?: LineKind; delay?: number; fx?: () => void; status?: string };
type Step = { cmd: string; out: () => Item[] };
type ChannelState = {
  lines: TermLine[];
  step: number;
  phase: "wait" | "typing" | "output";
  typed: number;
  cmd: string;
  queue: Item[];
  timer: number;
  status: string;
};

// Deliberately curated from the public site's navigation, not from the route
// tree. Adding a route here requires an explicit review: account dashboards,
// verification links, token routes, API handlers, and dynamic IDs stay out.
export const publicMenuPaths = [
  "/",
  "/about",
  "/education",
  "/courses",
  "/calendar",
  "/skills",
  "/projects",
  "/blogs",
  "/contact",
  "/experience",
  "/certifications",
] as const;

export const MAX_TERMINAL_INPUT = 96;
const MAX_LINES = 160;
const MAX_HISTORY = 40;
const commandNames = [
  "help",
  "ls",
  "pwd",
  "cd",
  "clear",
  "ch",
  "channel",
  "ping",
  "scan",
  "audit",
  "tls",
  "dnssec",
  "pq",
  "netstat",
  "hash",
  "whoami",
  "date",
  "echo",
  "history",
  "status",
  "code",
  "exit",
  "sudo",
] as const;

// These are terminal "files", not arbitrary URLs. Only currently visible
// public menu pages can be resolved and passed to the router.
const publicLinkFile = (path: string) => (path === "/" ? "home" : path.slice(1));

function formatPublicLinks(paths: readonly string[], heading: string) {
  const rows: string[] = [];
  let row = "";
  for (const name of paths.map(publicLinkFile)) {
    const next = row ? `${row}  ${name}` : name;
    if (next.length > 38 && row) {
      rows.push(row);
      row = name;
    } else row = next;
  }
  if (row) rows.push(row);
  return [heading, ...rows];
}

/** Strip control and bidi characters, cap the length. */
export function normalizeTerminalInput(value: string) {
  return value.replace(/[\u0000-\u001F\u007F​-‏‪-‮⁦-⁩]/g, " ").slice(0, MAX_TERMINAL_INPUT);
}

function hasBlockedTerminalSyntax(value: string) {
  return /[;&|`$<>\\]|https?:\/\//i.test(value);
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
const jitter = (base: number, spread: number) => base + (Math.random() - 0.5) * spread;
const demoHex = (len: number) =>
  Array.from({ length: len }, () => Math.floor(Math.random() * 16).toString(16)).join("");
const progressBar = (pct: number, width = 10) => {
  const filled = Math.round((Math.max(0, Math.min(100, pct)) / 100) * width);
  return `[${"█".repeat(filled)}${"░".repeat(width - filled)}] ${String(pct).padStart(3, " ")}%`;
};
const clockTime = () =>
  new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function packet(
  channel: StudioChannelId,
  from: StudioNode,
  to: StudioNode,
  protocol: "icmp" | "tcp" | "udp" | "mqtt" | "tls" | "http",
  bytes = 64,
) {
  emitStudioEvent("packet", { from, to, bytes, protocol, channel });
}

function transfer(
  channel: StudioChannelId,
  from: StudioNode,
  to: StudioNode,
  label: string,
  progress: number,
) {
  emitStudioEvent("transfer", { from, to, label, progress, done: progress >= 1, channel });
}

/** The looping demo session of each channel, composed from the locale copy. */
function buildScripts(copy: StudioCopy): Record<StudioChannelId, Step[]> {
  const c = copy.channels;
  const cy = c.cyber;
  const sw = c.software;
  const nw = c.network;
  const cr = c.crypto;
  const rs = c.research;
  const ins = c.insights;
  let packets = 128;
  let lastRtt = 3.8;
  const ping = (host: string): Item[] =>
    [0, 1, 2].map((index) => {
      const ms = Math.max(1.2, jitter(3.9, 2.6));
      return {
        text: fill(nw.pingReply, { ms: ms.toFixed(1) }),
        delay: index === 0 ? 260 : 620,
        fx: () => {
          packets += 2;
          lastRtt = ms;
          packet("network", "terminal", "router", "icmp");
          emitStudioEvent("ping", { host, ms, ok: true, channel: "network" });
        },
        status: fill(nw.statusIdle, { rtt: ms.toFixed(1), packets: packets + 2 }),
      };
    });
  const netStatus = () => fill(nw.statusIdle, { rtt: lastRtt.toFixed(1), packets });
  return {
    cyber: [
      {
        cmd: "ids-monitor --demo --iface lab0",
        out: () => [
          { text: cy.monitor, kind: "dim" },
          {
            text: cy.sensorGateway,
            kind: "ok",
            fx: () => packet("cyber", "router", "terminal", "tls"),
          },
          {
            text: cy.sensorIot,
            kind: "ok",
            fx: () => packet("cyber", "iot-board", "router", "mqtt"),
          },
        ],
      },
      {
        cmd: "tail -n 3 /var/log/auth.demo",
        out: () => [
          { text: fill(cy.logOk, { time: clockTime() }) },
          {
            text: fill(cy.logFail, { time: clockTime() }),
            kind: "warn",
            fx: () => packet("cyber", "internet", "router", "tcp"),
          },
          {
            text: fill(cy.logBlock, { time: clockTime() }),
            kind: "ok",
            fx: () =>
              emitStudioEvent("alert", { level: "info", label: "fail2ban", channel: "cyber" }),
          },
        ],
      },
      {
        cmd: "ss -tn state established",
        out: () => [
          { text: cy.connTls, fx: () => packet("cyber", "terminal", "cloud", "tls", 1420) },
          { text: cy.connSummary, kind: "ok" },
        ],
      },
      {
        cmd: "anomaly --analyze --window 5m",
        out: () => [
          { text: cy.anomalyBase, delay: 520 },
          {
            text: cy.anomalyScore,
            kind: "warn",
            status: cy.statusAlert,
            fx: () =>
              emitStudioEvent("alert", { level: "warn", label: "anomaly", channel: "cyber" }),
          },
          { text: cy.anomalyAction },
        ],
      },
      {
        cmd: "status --threat",
        out: () => [{ text: cy.threat, kind: "ok", status: cy.statusIdle }],
      },
      {
        cmd: "dig +dnssec +short lab.example A",
        out: () => [
          {
            text: `RRSIG ECDSAP256SHA256 tag=${18400 + Math.floor(Math.random() * 90)}`,
            kind: "dim",
            delay: 240,
            fx: () => packet("cyber", "terminal", "internet", "udp", 128),
          },
          { text: `DS chain  ${progressBar(55)} · NSEC3 ok`, kind: "out", delay: 260 },
          {
            text: `AD=1 VALIDATED ✓ · 192.0.2.10 (demo)`,
            kind: "ok",
            delay: 260,
            status: "DNSSEC AD=1 · RRSIG OK · NO SPOOF",
          },
        ],
      },
      {
        cmd: "openssl s_client -tls1_3 -brief lab0",
        out: () => [
          {
            text: `ECDHE-X25519 · AES_256_GCM_SHA384`,
            kind: "out",
            delay: 260,
            fx: () => packet("cyber", "terminal", "cloud", "tls", 768),
          },
          { text: `ALPN h2 · OCSP stapled · HSTS preload`, kind: "dim", delay: 240 },
          { text: `nonce-csp strict · 0 unsafe-inline ✓`, kind: "ok", delay: 240 },
        ],
      },
      {
        cmd: "cert-rotator --mtls --ed25519",
        out: () => [
          { text: `rotasi cert ${progressBar(35)}`, kind: "dim", delay: 240 },
          {
            text: `rotasi cert ${progressBar(78)}`,
            kind: "out",
            delay: 260,
            fx: () => transfer("cyber", "terminal", "router", "mtls-cert", 0.78),
          },
          {
            text: `rotasi cert ${progressBar(100)} · fp ${demoHex(8)} ✓`,
            kind: "ok",
            delay: 280,
            status: cy.statusIdle,
            fx: () => transfer("cyber", "terminal", "router", "mtls-cert", 1),
          },
        ],
      },
    ],
    software: [
      {
        cmd: "git diff --stat main",
        out: () => [{ text: sw.diff }, { text: sw.diffSummary, kind: "dim" }],
      },
      {
        cmd: "semgrep --config p/owasp-top-ten",
        out: () => [
          { text: sw.scanning, kind: "dim", status: sw.statusBusy },
          { text: sw.finding, kind: "warn", delay: 700 },
          { text: sw.advice },
        ],
      },
      {
        cmd: "npm test -- --coverage",
        out: () => [
          { text: sw.testAuth, kind: "ok", delay: 420 },
          { text: sw.testSession, kind: "ok", delay: 380 },
          { text: sw.testSummary, kind: "ok", status: sw.statusIdle },
        ],
      },
      {
        cmd: "npm audit --omit=dev",
        out: () => [
          {
            text: sw.audit,
            kind: "ok",
            delay: 520,
            fx: () => {
              transfer("software", "terminal", "cloud", "npm audit", 0);
              transfer("software", "cloud", "terminal", "npm audit", 1);
            },
          },
        ],
      },
      { cmd: "review --summary", out: () => [{ text: sw.review, kind: "ok" }] },
      {
        cmd: "fuzz-runner --corpus auth --runs 50k",
        out: () => [
          { text: `corpus 142 seeds · ${progressBar(40)}`, kind: "dim", delay: 240, status: sw.statusBusy },
          { text: `edge cov 91.4%   · ${progressBar(82)}`, kind: "out", delay: 260 },
          {
            text: `50.000 runs · ${progressBar(100)} · 0 crash ✓`,
            kind: "ok",
            delay: 260,
            status: "FUZZ 50K · COV 94% · 0 CRASH",
          },
        ],
      },
      {
        cmd: "sbom-verify --slsa --spdx app.json",
        out: () => [
          {
            text: `attestation sha256:${demoHex(12)}…`,
            kind: "dim",
            delay: 240,
            fx: () => transfer("software", "cloud", "terminal", "sbom", 1),
          },
          { text: `SLSA L3 provenance · non-root UID 1001 ✓`, kind: "ok", delay: 260, status: sw.statusIdle },
        ],
      },
    ],
    network: [
      {
        cmd: "ip route | head -2",
        out: () => [{ text: nw.routeDefault }, { text: nw.routeIot }],
      },
      {
        cmd: "ping -c 3 192.168.1.1",
        out: () => [...ping("192.168.1.1"), { text: nw.pingSummary, kind: "ok" }],
      },
      {
        cmd: "router status",
        out: () => [
          {
            text: nw.routerWan,
            kind: "ok",
            fx: () => packet("network", "terminal", "router", "http", 512),
          },
          { text: nw.routerClients, status: netStatus() },
        ],
      },
      {
        cmd: "mqtt sub lab/#",
        out: () => [
          {
            text: fill(nw.mqttTemp, { temp: jitter(27.4, 1.2).toFixed(1) }),
            fx: () => packet("network", "iot-board", "router", "mqtt", 96),
          },
          {
            text: fill(nw.mqttHumidity, { humidity: Math.round(jitter(68, 6)) }),
            fx: () => packet("network", "iot-board", "router", "mqtt", 96),
          },
          {
            text: nw.mqttCamera,
            kind: "ok",
            fx: () => packet("network", "camera", "router", "mqtt", 128),
          },
        ],
      },
      {
        cmd: "traceroute -n 203.0.113.5",
        out: () =>
          [
            ["1", "192.168.1.1 ", jitter(2.1, 0.6), "terminal", "router"],
            ["2", "10.0.0.1    ", jitter(8.4, 2), "router", "internet"],
            ["3", "198.51.100.7", jitter(14.2, 3), "internet", "city:jakarta"],
            ["4", "203.0.113.5 ", jitter(21.7, 4), "city:jakarta", "city:singapore"],
          ].map(([hop, host, ms, from, to]) => ({
            text: fill(nw.trace, { hop, host, ms: (ms as number).toFixed(1) }),
            delay: 480,
            fx: () => {
              packets += 1;
              packet("network", from as StudioNode, to as StudioNode, "udp");
            },
          })),
      },
      {
        cmd: "iw dev wlan0 station dump --brief",
        out: () => [
          {
            text: `BSS 02:00:5e:10:a4:01 · ch 36 (5GHz)`,
            kind: "dim",
            delay: 240,
            fx: () => packet("network", "router", "terminal", "tcp", 512),
          },
          {
            text: `RSSI -${Math.round(jitter(47, 5))} dBm · MCS 9 · RTS/CTS 0.1%`,
            kind: "out",
            delay: 260,
          },
          { text: `WPA3-SAE · PMF required · roam OK ✓`, kind: "ok", delay: 260, status: netStatus() },
        ],
      },
      {
        cmd: "ble-mesh --scan --aes-ccm",
        out: () => [
          {
            text: `piconet 3 nodes · RSSI -${Math.round(jitter(54, 6))} dBm`,
            kind: "out",
            delay: 240,
            fx: () => packet("network", "iot-board", "router", "mqtt", 112),
          },
          { text: `gNB-01 → gNB-02 HO ${jitter(11.4, 2.2).toFixed(1)} ms · 0 drop ✓`, kind: "ok", delay: 260 },
        ],
      },
    ],
    crypto: [
      {
        cmd: "printf IFA | sha256sum",
        out: () => [
          { text: cr.hashA, delay: 420, status: fill(cr.statusBusy, { block: 9 }) },
          { text: cr.hashB, status: cr.statusIdle },
        ],
      },
      {
        cmd: "keygen --ed25519 --demo",
        out: () => [
          { text: cr.keygen, kind: "dim" },
          { text: cr.keyPublic, delay: 640 },
          { text: cr.keyPrivate, kind: "ok" },
        ],
      },
      {
        cmd: "encrypt --aes-256-gcm pesan.txt",
        out: () => [
          { text: cr.encryptNonce, kind: "dim" },
          {
            text: cr.encryptCipher,
            delay: 420,
            fx: () => transfer("crypto", "terminal", "cloud", "pesan.txt.enc", 1),
          },
        ],
      },
      { cmd: "decrypt pesan.txt.enc", out: () => [{ text: cr.decrypt, kind: "ok", delay: 480 }] },
      {
        cmd: "verify --sha256 --sig dokumen.pdf",
        out: () => [
          { text: cr.verify, kind: "ok", delay: 520 },
          { text: cr.verifySig, kind: "ok" },
        ],
      },
      {
        cmd: "ecdh --curve x25519 --hkdf sha256",
        out: () => [
          {
            text: `ephemeral pub ${demoHex(8)}…${demoHex(6)}`,
            kind: "dim",
            delay: 240,
            fx: () => packet("crypto", "terminal", "cloud", "tls", 256),
          },
          { text: `HKDF-Expand ${progressBar(64)}`, kind: "out", delay: 240, status: fill(cr.statusBusy, { block: 12 }) },
          {
            text: `session key ${progressBar(100)} · PFS OK ✓`,
            kind: "ok",
            delay: 260,
            status: "X25519 · HKDF-SHA256 · PFS OK",
          },
        ],
      },
      {
        cmd: "pq-kem --alg ML-KEM-768 --hybrid",
        out: () => [
          { text: `encaps 1088 B · ct ${demoHex(10)}…`, kind: "dim", delay: 250 },
          {
            text: `X25519+ML-KEM-768 shared secret OK ✓`,
            kind: "ok",
            delay: 270,
            fx: () => transfer("crypto", "terminal", "cloud", "ml-kem-768", 1),
          },
        ],
      },
      {
        cmd: "merkle --prove block#4096 --audit",
        out: () => [
          { text: `root ${demoHex(8)}..${demoHex(6)} · depth 12`, kind: "out", delay: 240 },
          { text: `Argon2id 64MiB · proof VALID ✓`, kind: "ok", delay: 260, status: cr.statusIdle },
        ],
      },
    ],
    research: [
      {
        cmd: "git log --oneline -3",
        out: () => [{ text: rs.log1 }, { text: rs.log2 }, { text: rs.log3 }],
      },
      { cmd: "make test", out: () => [{ text: rs.test, kind: "ok", delay: 480 }] },
      {
        cmd: "bench --latency --runs 1000",
        out: () => [
          { text: `sampling ${progressBar(48)} · p50 2.1 ms`, kind: "dim", delay: 250 },
          { text: `sampling ${progressBar(100)} · p99 4.8 ms ✓`, kind: "ok", delay: 260 },
        ],
      },
      {
        cmd: "experiment --status",
        out: () => [{ text: rs.experiment, kind: "ok", status: rs.statusIdle }],
      },
    ],
    insights: [
      {
        cmd: "draft open naskah/contoh.md",
        out: () => [{ text: ins.draft }, { text: ins.draftSaved, kind: "dim" }],
      },
      {
        cmd: "cite add --doi 10.5555/demo",
        out: () => [
          {
            text: ins.cite,
            kind: "ok",
            delay: 520,
            fx: () => transfer("insights", "cloud", "terminal", "citation", 1),
          },
        ],
      },
      { cmd: "pipeline status", out: () => [{ text: ins.pipeline }] },
      {
        cmd: "progress --riset",
        out: () => [
          { text: ins.progress, kind: "ok" },
          { text: ins.progressNote, kind: "dim" },
        ],
      },
      { cmd: "wc -w naskah/*.md", out: () => [{ text: ins.words }] },
    ],
    terminal: [],
  };
}

function freshState(copy: StudioCopy, id: StudioChannelId): ChannelState {
  const channel = copy.channels[id];
  const lines: TermLine[] =
    id === "terminal"
      ? [
          { text: copy.term.motd, kind: "ok" },
          { text: copy.term.motdHint, kind: "dim" },
          { text: copy.term.motdClick, kind: "dim" },
        ]
      : [{ text: channel.boot, kind: "dim" }];
  return {
    lines,
    step: 0,
    phase: "wait",
    typed: 0,
    cmd: "",
    queue: [],
    timer: 420,
    // Before the first reading (e.g. the network RTT), show a dash, not the template.
    status: channel.statusIdle.replace(/\{\w+\}/g, "—"),
  };
}

export class StudioTerminal {
  channel: StudioChannelId = "cyber";
  /** Bumped on every visible change; renderers redraw when it moves. */
  version = 0;
  private copy: StudioCopy;
  private scripts: Record<StudioChannelId, Step[]>;
  private states = new Map<StudioChannelId, ChannelState>();
  private publicPaths: readonly string[] = ["/"];
  private channels: { id: StudioChannelId; title: string }[] = [];
  private listeners = new Set<() => void>();
  private history: string[] = [];
  private historyCursor = -1;
  private draftText = "";
  private now = 0;
  private userUntil = 0;

  constructor(copy: StudioCopy) {
    this.copy = copy;
    this.scripts = buildScripts(copy);
  }

  configure(
    copy: StudioCopy,
    publicPaths: readonly string[],
    channels: { id: StudioChannelId; title: string }[],
  ) {
    this.publicPaths = publicPaths;
    this.channels = channels;
    if (copy === this.copy) return;
    this.copy = copy;
    this.scripts = buildScripts(copy);
    this.states.clear();
    this.changed();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private changed() {
    this.version++;
    for (const listener of this.listeners) listener();
  }

  private state(id = this.channel) {
    let state = this.states.get(id);
    if (!state) {
      state = freshState(this.copy, id);
      this.states.set(id, state);
    }
    return state;
  }

  /**
   * Switch the programme. A broadcast channel restarts its session; the
   * interactive channel keeps the visitor's history. Without animation (Pause,
   * reduced motion) a few steps are printed at once so the screen is complete.
   */
  setChannel(id: StudioChannelId, animate: boolean) {
    if (id === this.channel && this.states.has(id)) return;
    this.channel = id;
    // A visitor's pause of the demo belongs to the channel they typed in.
    this.userUntil = 0;
    if (id !== "terminal") this.states.set(id, freshState(this.copy, id));
    if (!animate) this.prefill();
    this.changed();
  }

  /** Power-on: a broadcast channel starts its session again. */
  reboot(animate: boolean) {
    if (this.channel !== "terminal")
      this.states.set(this.channel, freshState(this.copy, this.channel));
    if (!animate) this.prefill();
    this.changed();
  }

  /** Print the first steps of the session instantly, without side effects. */
  prefill(steps = 3) {
    const state = this.state();
    const script = this.scripts[this.channel];
    if (!script.length || state.lines.length > 2) return;
    for (let index = 0; index < steps && index < script.length; index++) {
      const step = script[(state.step + index) % script.length];
      this.push(state, `$ ${step.cmd}`, "cmd");
      for (const item of step.out()) {
        this.push(state, item.text, item.kind ?? "out");
        if (item.status) state.status = item.status;
      }
    }
    state.step = (state.step + steps) % script.length;
    state.phase = "wait";
    state.timer = 900;
    this.version++;
  }

  private push(state: ChannelState, text: string, kind: LineKind) {
    state.lines.push({ text, kind });
    if (state.lines.length > MAX_LINES) state.lines.splice(0, state.lines.length - MAX_LINES);
  }

  /** Advance the active session by `dt` milliseconds. Returns true when the view changed. */
  tick(dt: number) {
    this.now += dt;
    const script = this.scripts[this.channel];
    if (!script.length || this.now < this.userUntil) return false;
    const state = this.state();
    const before = this.version;
    state.timer -= dt;
    let guard = 0;
    while (state.timer <= 0 && guard++ < 12) {
      if (state.phase === "wait") {
        state.cmd = script[state.step % script.length].cmd;
        state.typed = 0;
        state.phase = "typing";
        state.timer += 140;
        this.version++;
      } else if (state.phase === "typing") {
        const char = state.cmd[state.typed];
        state.typed++;
        emitStudioEvent("typing", { chars: 1, source: "auto", channel: this.channel, key: char });
        if (state.typed >= state.cmd.length) {
          this.push(state, `$ ${state.cmd}`, "cmd");
          emitStudioEvent("command", {
            command: state.cmd,
            ok: true,
            source: "auto",
            channel: this.channel,
          });
          state.queue = script[state.step % script.length].out();
          state.phase = "output";
          state.timer += state.queue[0]?.delay ?? 260;
        } else state.timer += char === " " ? jitter(72, 42) : jitter(34, 24);
        this.version++;
      } else {
        const item = state.queue.shift();
        if (item) {
          this.push(state, item.text, item.kind ?? "out");
          if (item.status) state.status = item.status;
          item.fx?.();
          this.version++;
        }
        if (state.queue.length) state.timer += state.queue[0].delay ?? jitter(150, 90);
        else {
          state.phase = "wait";
          state.step = (state.step + 1) % script.length;
          state.timer += jitter(980, 360);
        }
      }
    }
    return this.version !== before;
  }

  view(): TerminalView {
    const state = this.state();
    const userActive = this.channel === "terminal" || this.now < this.userUntil || this.draftText;
    let live: string | null = null;
    if (userActive) live = `$ ${this.draftText}`;
    else if (state.phase === "typing") live = `$ ${state.cmd.slice(0, state.typed)}`;
    else if (state.phase === "wait") live = "$ ";
    return { lines: state.lines, live, status: state.status };
  }

  get draft() {
    return this.draftText;
  }

  /** Mirror the dialog's input on the CRT prompt line. */
  setDraft(value: string) {
    const next = normalizeTerminalInput(value);
    if (next === this.draftText) return;
    if (next.length > this.draftText.length)
      emitStudioEvent("typing", {
        chars: next.length - this.draftText.length,
        source: "user",
        channel: this.channel,
        key: next.slice(this.draftText.length).slice(-4),
      });
    this.draftText = next;
    if (next) this.userUntil = this.now + 20000;
    this.changed();
  }

  historyStep(direction: -1 | 1) {
    if (!this.history.length) return null;
    if (this.historyCursor === -1) this.historyCursor = this.history.length;
    this.historyCursor = Math.min(this.history.length, Math.max(0, this.historyCursor + direction));
    return this.historyCursor === this.history.length ? "" : this.history[this.historyCursor];
  }

  /** Complete the first word to a known command (Tab). */
  complete(value: string) {
    const trimmed = value.trimStart();
    if (!trimmed || /\s/.test(trimmed)) return value;
    const matches = commandNames.filter((name) => name.startsWith(trimmed.toLowerCase()));
    return matches.length === 1 ? `${matches[0]} ` : value;
  }

  /** Run one visitor command. Never executes anything; returns UI effects only. */
  submit(input: string): CommandEffect {
    const t = this.copy.term;
    const state = this.state();
    const channel = this.channel;
    // A copied shell prompt such as "$ ls" is notation, not a command.
    const raw = normalizeTerminalInput(input)
      .trim()
      .replace(/^\$\s+/, "");
    this.draftText = "";
    this.historyCursor = -1;
    this.userUntil = this.now + 20000;
    if (state.phase === "typing") state.phase = "wait";
    if (!raw) {
      this.push(state, "$", "cmd");
      this.changed();
      return {};
    }
    if (this.history[this.history.length - 1] !== raw) {
      this.history.push(raw);
      if (this.history.length > MAX_HISTORY) this.history.shift();
    }
    const print = (lines: string[], kind: LineKind = "out") => {
      for (const line of lines) this.push(state, line, kind);
    };
    this.push(state, `$ ${raw}`, "cmd");
    const done = (ok: boolean, effect: CommandEffect = {}) => {
      emitStudioEvent("command", { command: raw, ok, source: "user", channel });
      this.changed();
      return effect;
    };
    if (hasBlockedTerminalSyntax(raw)) {
      print([t.denied], "warn");
      return done(false);
    }
    const [typed, ...args] = raw.split(/\s+/);
    const command = typed.toLowerCase();
    const target = args.join(" ");
    switch (command) {
      case "help":
        print(t.help);
        print([t.helpNote], "dim");
        return done(true);
      case "clear":
        state.lines = [];
        return done(true);
      case "pwd":
        print(["/link/"]);
        return done(true);
      case "whoami":
        print([t.whoami]);
        return done(true);
      case "date":
        print([new Date().toString().replace(/\s*\(.*\)$/, "")]);
        return done(true);
      case "echo":
        print([target || t.echoUsage]);
        return done(true);
      case "history":
        print(
          this.history.length
            ? this.history.slice(-8).map((entry, index, list) => {
                const number = this.history.length - list.length + index + 1;
                return `${String(number).padStart(3, " ")}  ${entry}`;
              })
            : [t.historyEmpty],
        );
        return done(true);
      case "status":
        print([t.status], "ok");
        print([state.status], "dim");
        return done(true);
      case "scan":
        print(t.scan);
        packet(channel, "terminal", "router", "tcp");
        return done(true);
      case "audit":
        print(t.audit, "ok");
        return done(true);
      case "tls":
        print([
          "TLS 1.3 · ECDHE-X25519 · AES-256-GCM-SHA384 (demo)",
          "HSTS preload · OCSP stapled · CSP nonce enforced ✓",
        ], "ok");
        packet(channel, "terminal", "cloud", "tls", 512);
        return done(true);
      case "dnssec":
        print([
          "DNSSEC chain: DS → DNSKEY → RRSIG (ECDSAP256SHA256)",
          "AD=1 VALIDATED · integritas zona aman (simulasi) ✓",
        ], "ok");
        packet(channel, "terminal", "internet", "udp", 128);
        return done(true);
      case "pq":
        print([
          "Hybrid KEM: X25519 + ML-KEM-768 (FIPS 203 demo)",
          `shared key fp: ${demoHex(12)} · quantum-safe ✓`,
        ], "ok");
        return done(true);
      case "netstat":
        print([
          "tcp  192.168.1.20:443   ESTABLISHED  TLS 1.3",
          "udp  10.10.0.12:8883    ESTABLISHED  MQTT-TLS",
          "0 port tidak sah · firewall aktif (simulasi) ✓",
        ], "ok");
        packet(channel, "terminal", "router", "tcp", 256);
        return done(true);
      case "sudo":
        print([t.sudo], "warn");
        return done(false);
      case "exit":
      case "video":
      case "back":
        print([t.closing], "dim");
        return done(true, { close: true });
      case "code":
        print([t.codeOpen], "dim");
        return done(true, { code: true });
      case "ls": {
        const link = /^\/?link\/?$/i.test(target);
        if (link || !target || target === "/" || target === ".")
          print(formatPublicLinks(this.publicPaths, link ? t.linkMenu : t.publicMenu));
        else print([t.lsUsage]);
        return done(true);
      }
      case "cd": {
        if (!target) {
          print([t.cdUsage]);
          return done(false);
        }
        const isLink = /^\/?link(?:\/|\s+|$)/i.test(target);
        const requested = (isLink ? target.replace(/^\/?link(?:\/|\s+|$)/i, "") : target)
          .trim()
          .replace(/^\/+|\/+$/g, "")
          .toLowerCase();
        if (isLink && !requested) {
          print(formatPublicLinks(this.publicPaths, t.linkMenu));
          return done(true);
        }
        const page = this.publicPaths.find(
          (path) =>
            requested === publicLinkFile(path) ||
            requested === path.slice(1) ||
            (requested === ".." && path === "/"),
        );
        if (!page) {
          print([t.notPublic], "warn");
          return done(false);
        }
        print([fill(t.opening, { page })], "dim");
        return done(true, { navigate: page });
      }
      case "ch":
      case "channel": {
        const number = Number(target);
        const count = this.channels.length;
        if (!Number.isInteger(number) || number < 1 || number > count) {
          print([fill(t.channelUsage, { count })]);
          return done(false);
        }
        print([fill(t.channelSwitch, { number, title: this.channels[number - 1].title })], "dim");
        return done(true, { channel: number - 1 });
      }
      case "ping": {
        const host = target.split(/\s+/).pop() ?? "";
        if (!/^[a-z0-9][a-z0-9.-]{0,62}$/i.test(host)) {
          print([t.pingUsage]);
          return done(false);
        }
        const replies = [0, 1, 2].map(() => Math.max(0.8, jitter(4.2, 3)));
        print(replies.map((ms) => fill(t.pingReply, { host, ms: ms.toFixed(1) })));
        print([t.pingSummary], "ok");
        replies.forEach((ms, index) => {
          window.setTimeout(() => {
            packet(channel, "terminal", "router", "icmp");
            emitStudioEvent("ping", { host, ms, ok: true, channel });
          }, index * 380);
        });
        return done(true);
      }
      case "hash": {
        if (!target) {
          print([t.hashUsage]);
          return done(false);
        }
        print([t.hashing], "dim");
        // Local, in-browser digest of the visitor's own text: nothing is sent.
        void crypto.subtle.digest("SHA-256", new TextEncoder().encode(target)).then((buffer) => {
          const digest = Array.from(new Uint8Array(buffer), (byte) =>
            byte.toString(16).padStart(2, "0"),
          ).join("");
          this.push(state, `SHA-256 ${digest.slice(0, 32)}`, "ok");
          this.push(state, `        ${digest.slice(32)}`, "ok");
          this.changed();
        });
        return done(true);
      }
      default:
        print([fill(t.notAllowed, { command: command.slice(0, 24) })], "warn");
        return done(false);
    }
  }
}
