"use client";

import {
  CODE,
  NETWORKS,
  SCENARIOS,
  type LogLine,
  type Mode,
  type SimStep,
  type WirePacket,
  buildSimulation,
} from "@/lib/labs/socket-engine";
import { hexdump } from "@/lib/labs/socket-wire";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./SocketSimulator.module.css";

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: "udp", label: "UDP", hint: "Datagram tanpa koneksi" },
  { id: "tcp", label: "TCP", hint: "Handshake, data, penutupan" },
  { id: "idle", label: "TCP + timeout", hint: "Koneksi sepi, settimeout(10)" },
];

type View = {
  executed: number;
  clientLog: LogLine[];
  serverLog: LogLine[];
  packets: WirePacket[];
  clientLine?: number;
  serverLine?: number;
  clientState: string;
  serverState: string;
  step?: SimStep;
  selected?: number;
};

const INITIAL_STATE = { client: "belum berjalan", server: "belum berjalan" };

const emptyView = (): View => ({
  executed: 0,
  clientLog: [],
  serverLog: [],
  packets: [],
  clientState: INITIAL_STATE.client,
  serverState: INITIAL_STATE.server,
});

function formatMs(ms: number) {
  if (ms >= 1000) return `${(ms / 1000).toFixed(3)} s`;
  return `${ms.toFixed(ms < 10 ? 4 : 3)} ms`;
}

function CodeListing({
  file,
  lines,
  current,
}: {
  file: string;
  lines: string[];
  current?: number;
}) {
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = box.current;
    if (!list || !current) return;
    const row = list.children[current - 1] as HTMLElement | undefined;
    if (!row) return;
    // Scroll the listing itself, never the page.
    const top = row.offsetTop - list.clientHeight / 2 + row.clientHeight / 2;
    list.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, [current]);
  return (
    <div className="overflow-hidden rounded-md border border-border">
      <div className="border-b border-border bg-muted px-3 py-1.5 font-mono text-xs text-muted-foreground">
        {file}
      </div>
      <ol
        ref={box}
        className="relative max-h-56 overflow-auto bg-background py-1.5 font-mono text-[12px] leading-5"
        aria-label={file}
      >
        {lines.map((text, index) => {
          const active = current === index + 1;
          return (
            <li
              // biome-ignore lint: the listing is static, so its index is a stable key
              key={index}
              aria-current={active ? "step" : undefined}
              className={`flex gap-3 whitespace-pre px-3 ${
                active
                  ? "bg-amber-100 text-foreground dark:bg-amber-400/15"
                  : "text-foreground/80"
              }`}
            >
              <span className="w-5 shrink-0 select-none text-right text-muted-foreground">
                {index + 1}
              </span>
              <span>{text}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Terminal({ title, lines }: { title: string; lines: LogLine[] }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);
  return (
    <div className="overflow-hidden rounded-md border border-border bg-zinc-950">
      <div className="border-b border-zinc-800 px-3 py-1.5 font-mono text-[11px] text-zinc-400">{title}</div>
      <div ref={box} className="h-28 overflow-auto px-3 py-2 font-mono text-[12px] leading-5" aria-live="polite">
        {lines.length === 0 && <span className="text-zinc-600">—</span>}
        {lines.map((line, index) => (
          <div
            // biome-ignore lint: an append-only log has no better key than its position
            key={index}
            className={
              line.tone === "bad"
                ? "text-red-400"
                : line.tone === "warn"
                  ? "text-amber-300"
                  : line.tone === "ok"
                    ? "text-emerald-400"
                    : line.tone === "mute"
                      ? "text-zinc-500"
                      : "text-zinc-200"
            }
          >
            {line.text}
          </div>
        ))}
      </div>
    </div>
  );
}

function StateBadge({ state }: { state: string }) {
  return (
    <span className="inline-flex max-w-full items-center rounded border border-border bg-muted px-2 py-0.5 font-mono text-[11px] text-foreground">
      <span className="truncate">{state}</span>
    </span>
  );
}

export default function SocketSimulator({ embed = false }: { embed?: boolean }) {
  const [mode, setMode] = useState<Mode>("udp");
  const [scenario, setScenario] = useState("normal");
  const [netId, setNetId] = useState("loopback");
  const [message, setMessage] = useState("belajar jaringan komputer");
  const [speed, setSpeed] = useState(1.5);
  const [seed, setSeed] = useState(20261114);

  const net = NETWORKS.find((item) => item.id === netId) ?? NETWORKS[0];
  const effectiveMessage = mode === "idle" && scenario === "idle" ? "" : message;
  const sim = useMemo(
    () => buildSimulation({ mode, scenario, message: effectiveMessage, net, seed }),
    [mode, scenario, effectiveMessage, net, seed],
  );

  const [view, setView] = useState<View>(emptyView);
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flight, setFlight] = useState<{ key: number; packet: WirePacket } | null>(null);
  const [wait, setWait] = useState<{ label: string; remaining: number; total: number } | null>(null);
  const [detail, setDetail] = useState<"fields" | "hex">("fields");

  // Inside an article the page tells its frame how tall it is.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!embed || !root.current || window.parent === window) return;
    const element = root.current;
    const report = () =>
      window.parent.postMessage({ type: "lab-height", height: element.getBoundingClientRect().height }, window.location.origin);
    const observer = new ResizeObserver(report);
    observer.observe(element);
    report();
    return () => observer.disconnect();
  }, [embed]);

  const token = useRef(0);
  const indexRef = useRef(0);
  const pausedRef = useRef(false);
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const flightKey = useRef(0);

  const stop = useCallback(() => {
    token.current += 1;
    pausedRef.current = false;
    indexRef.current = 0;
    setRunning(false);
    setBusy(false);
    setFlight(null);
    setWait(null);
  }, []);

  // Any change to the scenario starts over.
  useEffect(() => {
    stop();
    setView(emptyView());
  }, [sim, stop]);

  const sleep = (ms: number, mine: number) =>
    new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => resolve(token.current === mine), ms);
      void timer;
    });

  const execute = useCallback(
    async (mine: number): Promise<boolean> => {
      const step = sim.steps[indexRef.current];
      if (!step) return false;
      setBusy(true);
      setView((previous) => ({
        ...previous,
        step,
        clientLine: step.clientLine ?? previous.clientLine,
        serverLine: step.serverLine ?? previous.serverLine,
        clientState: step.clientState ?? previous.clientState,
        serverState: step.serverState ?? previous.serverState,
        clientLog: [...previous.clientLog, ...step.logs.filter((l) => l.side === "client")],
        serverLog: [...previous.serverLog, ...step.logs.filter((l) => l.side === "server")],
        packets: step.packet ? [...previous.packets, step.packet] : previous.packets,
        selected: step.packet ? step.packet.no : previous.selected,
      }));

      if (step.packet) {
        flightKey.current += 1;
        setFlight({ key: flightKey.current, packet: step.packet });
        if (!(await sleep(900 / speedRef.current, mine))) return false;
        setFlight(null);
      }
      if (step.waitMs) {
        const realMs = Math.min(4200, Math.max(900, 2600 / speedRef.current));
        const started = performance.now();
        const label = step.waitLabel ?? "menunggu";
        for (;;) {
          if (token.current !== mine) return false;
          const progress = Math.min(1, (performance.now() - started) / realMs);
          setWait({ label, remaining: step.waitMs * (1 - progress), total: step.waitMs });
          if (progress >= 1) break;
          await new Promise((resolve) => window.setTimeout(resolve, 50));
        }
        setWait(null);
      }
      indexRef.current += 1;
      setView((previous) => ({ ...previous, executed: indexRef.current }));
      setBusy(false);
      return true;
    },
    [sim],
  );

  const play = useCallback(async () => {
    const mine = token.current;
    pausedRef.current = false;
    setRunning(true);
    while (token.current === mine && !pausedRef.current && indexRef.current < sim.steps.length) {
      if (!(await execute(mine))) return;
      if (indexRef.current >= sim.steps.length || pausedRef.current) break;
      if (!(await sleep(480 / speedRef.current, mine))) return;
    }
    if (token.current === mine) setRunning(false);
  }, [execute, sim]);

  const stepOnce = useCallback(async () => {
    if (running || busy) return;
    await execute(token.current);
  }, [execute, running, busy]);

  const pause = () => {
    pausedRef.current = true;
    setRunning(false);
  };

  const reset = () => {
    stop();
    setView(emptyView());
    // a new run picks new ephemeral port and sequence numbers, like a real one
    setSeed((value) => (value + 7919 + Math.floor(Math.random() * 100000)) >>> 0);
  };

  useEffect(() => () => void (token.current += 1), []);

  const finished = view.executed >= sim.steps.length;
  const started = view.executed > 0 || busy;
  const code = CODE[mode];
  const selected = view.packets.find((p) => p.no === view.selected);
  const lostCount = view.packets.filter((p) => p.lost).length;
  const retransmitCount = view.packets.filter((p) => p.retransmission).length;
  const wireBytes = view.packets.reduce((sum, p) => sum + p.length, 0);

  const controlClass =
    "h-9 rounded-md border border-border bg-background px-2.5 text-sm text-foreground disabled:opacity-60";
  const buttonClass =
    "h-9 rounded-md border border-border px-3.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div ref={root} className={embed ? "p-3" : "mx-auto max-w-[1400px] p-4 md:p-6"}>
      {!embed && (
        <header className="mb-4">
          <h1 className="font-heading text-2xl text-foreground">Simulator Socket Programming</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Menjalankan program Python praktikum Jaringan Komputer (UDP, TCP, dan TCP dengan timeout) terhadap jaringan
            yang dimodelkan. Paket yang muncul di daftar bawah dibangun dari byte sungguhan, dengan checksum yang
            dihitung benar.
          </p>
        </header>
      )}

      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-md border border-border bg-muted/40 p-3">
        <div role="tablist" aria-label="Protokol" className="flex overflow-hidden rounded-md border border-border">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={mode === item.id}
              title={item.hint}
              onClick={() => {
                setMode(item.id);
                setScenario(SCENARIOS[item.id][0].id);
              }}
              className={`h-9 px-3.5 text-sm font-medium ${
                mode === item.id
                  ? "bg-foreground text-background"
                  : "bg-background text-foreground hover:bg-muted"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Skenario
          <select value={scenario} onChange={(e) => setScenario(e.target.value)} className={controlClass}>
            {SCENARIOS[mode].map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Jaringan
          <select value={netId} onChange={(e) => setNetId(e.target.value)} className={controlClass}>
            {NETWORKS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-muted-foreground">
          {mode === "idle" ? "Laporan client" : "Kalimat dari client"}
          <input
            value={mode === "idle" && scenario === "idle" ? "" : message}
            disabled={mode === "idle" && scenario === "idle"}
            placeholder={mode === "idle" && scenario === "idle" ? "(dikosongkan: client tidak mengirim)" : undefined}
            maxLength={60}
            onChange={(e) => setMessage(e.target.value)}
            className={`${controlClass} w-full font-mono`}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Kecepatan {speed.toFixed(1)}×
          <input
            type="range"
            min={0.5}
            max={4}
            step={0.5}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="h-9 w-32 accent-foreground"
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={running ? pause : () => void play()}
          disabled={finished || (busy && !running)}
          className={`${buttonClass} bg-foreground text-background`}
        >
          {running ? "Jeda" : started && !finished ? "Lanjutkan" : "Jalankan"}
        </button>
        <button type="button" onClick={() => void stepOnce()} disabled={finished || running || busy} className={`${buttonClass} bg-background`}>
          Langkah berikutnya
        </button>
        <button type="button" onClick={reset} className={`${buttonClass} bg-background`}>
          Ulangi dari awal
        </button>
        <span className="ml-auto font-mono text-xs text-muted-foreground">
          langkah {view.executed}/{sim.steps.length}
          {view.step ? ` · t = ${formatMs(view.step.at)}` : ""}
        </span>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)]">
        <section aria-label="Client" className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              Client <span className="font-mono text-xs font-normal text-muted-foreground">{sim.clientIp}:{sim.clientPort}</span>
            </h2>
            <StateBadge state={view.clientState} />
          </div>
          <CodeListing file={code.clientFile} lines={code.client} current={view.clientLine} />
          <Terminal title="client $" lines={view.clientLog} />
        </section>

        <section aria-label="Jaringan" className="flex min-w-0 flex-col gap-2 lg:order-none">
          <h2 className="text-sm font-semibold text-foreground">
            Jalur <span className="font-mono text-xs font-normal text-muted-foreground">RTT ±{net.rttMs} ms · MSS {net.mss}</span>
          </h2>
          <div className="relative h-16 overflow-hidden rounded-md border border-border bg-muted/40">
            <div className="absolute inset-x-3 top-1/2 h-px bg-border" />
            <div className="absolute inset-x-3 top-0 bottom-0">
              {flight && (
                <span
                  key={flight.key}
                  className={`${styles.packet} ${flight.packet.dir === "c2s" ? styles.toRight : styles.toLeft} ${
                    flight.packet.lost ? styles.lost : ""
                  } rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                    flight.packet.lost
                      ? "border-red-400 bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
                      : flight.packet.dir === "c2s"
                        ? "border-sky-400 bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100"
                        : "border-emerald-400 bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
                  }`}
                  style={{ animationDuration: `${900 / speed}ms` }}
                >
                  {flight.packet.tag}
                </span>
              )}
            </div>
          </div>
          <div className="min-h-36 rounded-md border border-border p-3" aria-live="polite">
            {view.step ? (
              <>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  {view.step.phase} · langkah {Math.min(view.executed + (busy ? 1 : 0), sim.steps.length)}
                </p>
                <h3 className="mt-0.5 text-sm font-semibold text-foreground">{view.step.head}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{view.step.desc}</p>
              </>
            ) : (
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                Tekan <b>Jalankan</b> untuk memutar otomatis, atau <b>Langkah berikutnya</b> untuk maju satu peristiwa.
                Baris kode yang sedang dikerjakan program akan ditandai, dan setiap paket yang lewat dicatat di tabel
                bawah.
              </p>
            )}
          </div>
          {wait && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-400/10 dark:text-amber-200">
              <div className="flex justify-between font-mono">
                <span>{wait.label}</span>
                <span>sisa {(wait.remaining / 1000).toFixed(2)} s</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-amber-200 dark:bg-amber-400/20">
                <div
                  className="h-full bg-amber-500"
                  style={{ width: `${(wait.remaining / wait.total) * 100}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] opacity-80">Waktu sebenarnya dipercepat; jam virtual tetap mencatat durasi aslinya.</p>
            </div>
          )}
          <dl className="grid grid-cols-4 gap-2 text-center">
            {[
              ["Paket", view.packets.length],
              ["Hilang", lostCount],
              ["Retransmit", retransmitCount],
              ["Byte", wireBytes],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-md border border-border py-1.5">
                <dd className="font-mono text-base text-foreground">{value}</dd>
                <dt className="text-[10px] text-muted-foreground">{label}</dt>
              </div>
            ))}
          </dl>
        </section>

        <section aria-label="Server" className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              Server <span className="font-mono text-xs font-normal text-muted-foreground">{sim.serverIp}:{sim.serverPort}</span>
            </h2>
            <StateBadge state={view.serverState} />
          </div>
          <CodeListing file={code.serverFile} lines={code.server} current={view.serverLine} />
          <Terminal title="server $" lines={view.serverLog} />
        </section>
      </div>

      <section aria-label="Daftar paket" className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0 overflow-hidden rounded-md border border-border">
          <div className="border-b border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground">
            Packet capture <span className="font-normal text-muted-foreground">· klik baris untuk melihat isinya</span>
          </div>
          <div className="max-h-72 overflow-auto">
            <table className="w-full min-w-[640px] border-collapse text-left font-mono text-[12px]">
              <thead className="sticky top-0 bg-background text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-2 py-1.5 font-normal">No.</th>
                  <th className="px-2 py-1.5 font-normal">Waktu</th>
                  <th className="px-2 py-1.5 font-normal">Sumber</th>
                  <th className="px-2 py-1.5 font-normal">Tujuan</th>
                  <th className="px-2 py-1.5 font-normal">Proto</th>
                  <th className="px-2 py-1.5 font-normal">Len</th>
                  <th className="px-2 py-1.5 font-normal">Info</th>
                </tr>
              </thead>
              <tbody>
                {view.packets.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-2 py-6 text-center text-muted-foreground">
                      Belum ada paket yang lewat.
                    </td>
                  </tr>
                )}
                {view.packets.map((packet) => (
                  <tr
                    key={packet.no}
                    onClick={() => setView((v) => ({ ...v, selected: packet.no }))}
                    className={`cursor-pointer border-b border-border/60 align-top ${
                      packet.no === view.selected ? "bg-sky-100 dark:bg-sky-400/15" : "hover:bg-muted/60"
                    } ${packet.lost ? "text-red-700 dark:text-red-300" : packet.retransmission ? "text-amber-700 dark:text-amber-300" : "text-foreground"}`}
                  >
                    <td className="px-2 py-1">
                      <button
                        type="button"
                        onClick={() => setView((v) => ({ ...v, selected: packet.no }))}
                        className="underline-offset-2 hover:underline"
                        aria-label={`Paket ${packet.no}`}
                      >
                        {packet.no}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-2 py-1">{(packet.time / 1000).toFixed(6)}</td>
                    <td className="whitespace-nowrap px-2 py-1">{packet.src}</td>
                    <td className="whitespace-nowrap px-2 py-1">{packet.dst}</td>
                    <td className="px-2 py-1">{packet.proto}</td>
                    <td className="px-2 py-1">{packet.length}</td>
                    <td className="px-2 py-1">
                      {packet.lost ? <span className="font-sans font-semibold">[hilang di jaringan] </span> : null}
                      {packet.info}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="min-w-0 overflow-hidden rounded-md border border-border">
          <div className="flex items-center justify-between border-b border-border bg-muted px-3 py-1.5">
            <span className="text-xs font-semibold text-foreground">
              {selected ? `Paket ${selected.no} · ${selected.length} byte` : "Detail paket"}
            </span>
            <div role="tablist" aria-label="Tampilan detail" className="flex overflow-hidden rounded border border-border text-xs">
              {(
                [
                  ["fields", "Header"],
                  ["hex", "Hex"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={detail === id}
                  onClick={() => setDetail(id)}
                  className={`px-2.5 py-1 ${detail === id ? "bg-foreground text-background" : "bg-background text-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="max-h-72 overflow-auto p-3">
            {!selected && <p className="text-[13px] text-muted-foreground">Pilih satu paket pada tabel.</p>}
            {selected && detail === "fields" && (
              <div className="flex flex-col gap-3">
                {selected.fields.map((group) => (
                  <div key={group.title}>
                    <h4 className="text-xs font-semibold text-foreground">{group.title}</h4>
                    <dl className="mt-1 grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-3 gap-y-0.5 font-mono text-[12px]">
                      {group.rows.map((row) => (
                        <div key={row.name} className="contents">
                          <dt className="text-muted-foreground">{row.name}</dt>
                          <dd className="break-words text-foreground">
                            {row.value}
                            {row.note && <span className="font-sans text-muted-foreground"> · {row.note}</span>}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            )}
            {selected && detail === "hex" && (
              <pre className="font-mono text-[11px] leading-5 text-foreground">{hexdump(selected.bytes).join("\n")}</pre>
            )}
          </div>
        </div>
      </section>

      <p className="mt-3 max-w-4xl text-xs leading-relaxed text-muted-foreground">
        Yang dimodelkan dengan benar: susunan header IPv4/TCP/UDP/ICMP beserta checksum-nya, nomor urut dan ACK, state
        TCP di kedua ujung, timer retransmisi (RTO awal 1 detik, minimum 200 ms), RST dari port tertutup, ICMP port
        unreachable, dan TIME_WAIT 60 detik. Yang tidak dimodelkan: congestion control, delayed ACK, dan lapisan di
        bawah IP. Tidak ada koneksi jaringan sungguhan yang dibuat; port dan nomor urut awal diacak setiap kali
        diulang.
      </p>
    </div>
  );
}
