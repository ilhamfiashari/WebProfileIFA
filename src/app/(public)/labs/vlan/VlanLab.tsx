"use client";

import { type CliSession, type PingRun, complete, execute, help, newSession, promptOf } from "@/lib/labs/net-cli";
import { SCENARIOS, type ScenarioId, solve } from "@/lib/labs/net-scenarios";
import { type DeviceId, type Network, type SimEvent, abbr } from "@/lib/labs/net-sim";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { VlanSim } from "./VlanSim";
import { type TermLine, VlanTerminal } from "./VlanTerminal";
import { VlanTopology } from "./VlanTopology";

const ANIMATED_ITERATIONS = 2;
const MAX_LINES = 1500;

type Term = { session: CliSession; lines: TermLine[]; history: string[]; cursor: number };
type Step = { events: SimEvent[]; iteration: number };
type Run = { steps: Step[]; ping: PingRun; dev: DeviceId; stageLine: number; appliedUpTo: number };

const TAB_LABEL: Record<ScenarioId, string> = {
  trunk: "VLAN & trunk (L2)",
  router: "Router, satu kabel per VLAN",
  stick: "Router-on-a-stick",
  l3switch: "Switch layer 3 (SVI)",
};

type Address = { label: string; ip: string };

/** Every address a ping can be sent to: hosts, router interfaces and SVIs. */
function addressBook(net: Network): Address[] {
  const book: Address[] = [];
  for (const d of Object.values(net.devices)) {
    if (d.kind === "pc") {
      if (d.ip) book.push({ label: `${d.hostname} (${d.ip})`, ip: d.ip });
    }
    else if (d.kind === "router") {
      for (const iface of Object.values(d.ifaces)) {
        if (iface.ip) book.push({ label: `${d.id} ${abbr(iface.name)} (${iface.ip})`, ip: iface.ip });
        for (const sub of Object.values(iface.subs)) if (sub.ip) book.push({ label: `${d.id} ${abbr(iface.name)}.${sub.vlan} (${sub.ip})`, ip: sub.ip });
      }
    } else for (const [vlan, svi] of Object.entries(d.svis)) if (svi.ip) book.push({ label: `${d.id} Vlan${vlan} (${svi.ip})`, ip: svi.ip });
  }
  return book;
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function makeTerms(net: Network): Record<DeviceId, Term> {
  return Object.fromEntries(Object.keys(net.devices).map((id) => [id, { session: newSession(id), lines: banner(net, id), history: [], cursor: 0 } as Term]));
}

function banner(net: Network, id: DeviceId): TermLine[] {
  const d = net.devices[id];
  if (d.kind === "pc") return [{ text: "PC Command Line 1.0", kind: "sys" }, { text: "Ketik ipconfig, ping <alamat>, atau arp -a. Atur alamat dengan: netsh interface ip set address name=\"FastEthernet0\" static <ip> <mask> <gateway>", kind: "sys" }];
  return [
    { text: `${d.kind === "router" ? "Router 1941" : d.layer3 ? "Multilayer switch 3560" : "Switch 2960"} · tekan Enter untuk mulai`, kind: "sys" },
    { text: "Tab melengkapi, ? menampilkan bantuan, panah atas mengulang perintah.", kind: "sys" },
  ];
}

export default function VlanLab({ embed = false }: { embed?: boolean }) {
  const [scenarioId, setScenarioId] = useState<ScenarioId>("trunk");
  const scenario = SCENARIOS[scenarioId];
  // The network and the terminals are mutated in place by the engine and the CLI; `bump` re-renders after a change.
  const [lab, setLab] = useState(() => {
    const first = SCENARIOS.trunk.build();
    return { net: first, terms: makeTerms(first) };
  });
  const labRef = useRef(lab);
  useEffect(() => {
    labRef.current = lab;
  }, [lab]);
  const [, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const [active, setActive] = useState<DeviceId>(scenario.start);
  const [inputs, setInputs] = useState<Record<DeviceId, string>>({});
  const [events, setEvents] = useState<SimEvent[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [drops, setDrops] = useState<DeviceId[]>([]);
  const [mode, setMode] = useState<"simulation" | "realtime">("simulation");
  const [speed, setSpeed] = useState(1.5);
  const [playing, setPlaying] = useState(true);
  const [run, setRun] = useState<Run | null>(null);
  const [cursor, setCursor] = useState(0);
  const [typing, setTyping] = useState(false);
  const [openTask, setOpenTask] = useState<string | null>(null);
  const [sendFrom, setSendFrom] = useState<DeviceId>(scenario.tryPings[0].from);
  const [sendTo, setSendTo] = useState<string>(scenario.tryPings[0].to);
  const [filling, setFilling] = useState(false);
  const batchToken = useRef(0);

  const runRef = useRef<Run | null>(null);
  const cursorRef = useRef(0);
  const typingToken = useRef(0);
  const speedRef = useRef(speed);
  const modeRef = useRef(mode);
  useEffect(() => {
    speedRef.current = speed;
    modeRef.current = mode;
  }, [speed, mode]);
  const inputRef = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);

  const { net } = lab;
  const term = useCallback((id: DeviceId): Term => labRef.current.terms[id], []);

  const push = useCallback(
    (id: DeviceId, lines: TermLine[]) => {
      term(id).lines.push(...lines);
      bump();
    },
    [term, bump],
  );

  // ---- loading and resetting a lab ----------------------------------------------
  const load = useCallback((id: ScenarioId) => {
    typingToken.current += 1;
    batchToken.current += 1;
    runRef.current = null;
    cursorRef.current = 0;
    setRun(null);
    setCursor(0);
    setTyping(false);
    setFilling(false);
    setSendFrom(SCENARIOS[id].tryPings[0].from);
    setSendTo(SCENARIOS[id].tryPings[0].to);
    const built = SCENARIOS[id].build();
    const next = { net: built, terms: makeTerms(built) };
    labRef.current = next;
    setLab(next);
    setScenarioId(id);
    setActive(SCENARIOS[id].start);
    setInputs({});
    setEvents([]);
    setSelectedId(null);
    setDrops([]);
  }, []);

  // ---- committing events and terminal output ----------------------------------------
  const applyStages = useCallback(
    (current: Run, upToIteration: number) => {
      const t = term(current.dev);
      const ping = current.ping;
      for (let i = current.appliedUpTo; i <= upToIteration && i < ping.stages.length; i += 1) {
        if (ping.kind === "ios") t.lines[current.stageLine] = { text: ping.stages[i], kind: "out" };
        else t.lines.push({ text: ping.stages[i], kind: "out" });
      }
      current.appliedUpTo = Math.max(current.appliedUpTo, upToIteration + 1);
    },
    [term],
  );

  const finishRun = useCallback(
    (current: Run) => {
      applyStages(current, current.ping.stages.length - 1);
      const t = term(current.dev);
      t.lines.push(...current.ping.footerLines.map((text) => ({ text, kind: "out" as const })));
      runRef.current = null;
      setRun(null);
      bump();
    },
    [applyStages, term, bump],
  );

  const commitStep = useCallback(() => {
    const current = runRef.current;
    if (!current) return;
    const index = cursorRef.current;
    const step = current.steps[index];
    if (step) {
      setEvents((all) => [...all, ...step.events]);
      setSelectedId(step.events[step.events.length - 1]?.id ?? null);
      setDrops(step.events.filter((e) => !e.ok && e.outcome === "drop").map((e) => e.at));
      const last = current.steps[index + 1]?.iteration !== step.iteration;
      if (last) {
        applyStages(current, step.iteration);
        bump();
      }
    }
    if (index + 1 >= current.steps.length) {
      cursorRef.current = 0;
      setCursor(0);
      finishRun(current);
      return;
    }
    cursorRef.current = index + 1;
    setCursor(index + 1);
  }, [applyStages, bump, finishRun]);

  // automatic playback: let the envelope travel, then commit the step and go on
  useEffect(() => {
    if (!run || !playing) return;
    const timer = window.setTimeout(commitStep, 1150 / speedRef.current);
    return () => window.clearTimeout(timer);
  }, [run, playing, cursor, commitStep]);

  const startPing = useCallback(
    (dev: DeviceId, ping: PingRun) => {
      const t = term(dev);
      const headers = ping.headerLines.map((text) => ({ text, kind: "out" as const }));
      if (modeRef.current === "realtime" || ping.iterations.length === 0) {
        t.lines.push(...headers);
        if (ping.kind === "ios") t.lines.push({ text: ping.stages[ping.stages.length - 1], kind: "out" });
        else t.lines.push(...ping.stages.map((text) => ({ text, kind: "out" as const })));
        t.lines.push(...ping.footerLines.map((text) => ({ text, kind: "out" as const })));
        const all = ping.iterations.flatMap((i) => i.events);
        setEvents((prev) => [...prev, ...all]);
        setSelectedId(all[all.length - 1]?.id ?? null);
        setDrops([]);
        bump();
        return;
      }
      t.lines.push(...headers);
      const stageLine = t.lines.length;
      if (ping.kind === "ios") t.lines.push({ text: "", kind: "out" });
      const steps: Step[] = [];
      ping.iterations.slice(0, ANIMATED_ITERATIONS).forEach((iteration) => {
        const byDepth = new Map<number, SimEvent[]>();
        for (const event of iteration.events) byDepth.set(event.depth, [...(byDepth.get(event.depth) ?? []), event]);
        for (const depth of [...byDepth.keys()].sort((a, b) => a - b)) steps.push({ events: byDepth.get(depth)!, iteration: iteration.index - 1 });
      });
      // probes beyond the animated ones just add their events to the list
      const rest = ping.iterations.slice(ANIMATED_ITERATIONS).flatMap((i) => i.events);
      if (rest.length > 0) setEvents((prev) => [...prev]);
      const current: Run = { steps, ping, dev, stageLine, appliedUpTo: 0 };
      if (steps.length === 0) {
        runRef.current = current;
        finishRun(current);
        return;
      }
      runRef.current = current;
      cursorRef.current = 0;
      setCursor(0);
      setRun(current);
      setPlaying(true);
      bump();
    },
    [term, bump, finishRun],
  );

  // ---- the terminal --------------------------------------------------------------------
  const submit = useCallback(
    (dev: DeviceId, text: string) => {
      const t = term(dev);
      // keep the scrollback bounded; never while a ping is rewriting a line by index
      if (!runRef.current && t.lines.length > MAX_LINES) t.lines.splice(0, t.lines.length - MAX_LINES / 2);
      const promptText = promptOf(labRef.current.net, t.session);
      t.lines.push({ text: `${promptText}${text}`, kind: "cmd" });
      if (text.trim()) {
        t.history.push(text);
        t.cursor = t.history.length;
      }
      const result = execute(labRef.current.net, t.session, text);
      if (result.clear) t.lines.length = 0;
      if (result.ping) startPing(dev, result.ping);
      else t.lines.push(...result.lines.map((line) => ({ text: line, kind: "out" as const })));
      bump();
    },
    [term, startPing, bump],
  );

  const onInput = (value: string) => {
    if (value.endsWith("?") && net.devices[active].kind !== "pc") {
      const t = term(active);
      const typed = value.slice(0, -1);
      t.lines.push({ text: `${promptOf(net, t.session)}${value}`, kind: "cmd" }, ...help(net, t.session, typed).map((line) => ({ text: line, kind: "out" as const })));
      setInputs((prev) => ({ ...prev, [active]: typed }));
      bump();
      return;
    }
    setInputs((prev) => ({ ...prev, [active]: value }));
  };

  const onEnter = () => {
    if (run || typing) return;
    const text = inputs[active] ?? "";
    setInputs((prev) => ({ ...prev, [active]: "" }));
    submit(active, text);
  };

  const onHistory = (direction: -1 | 1) => {
    const t = term(active);
    if (t.history.length === 0) return;
    t.cursor = Math.max(0, Math.min(t.history.length, t.cursor + direction));
    setInputs((prev) => ({ ...prev, [active]: t.history[t.cursor] ?? "" }));
  };

  const onComplete = () => {
    const t = term(active);
    const current = inputs[active] ?? "";
    const completed = complete(net, t.session, current);
    if (completed !== current) setInputs((prev) => ({ ...prev, [active]: completed }));
  };

  /** Type commands into a device as a person would, one character at a time. */
  const autoType = useCallback(
    async (dev: DeviceId, commands: string[]) => {
      const token = ++typingToken.current;
      setTyping(true);
      setActive(dev);
      const t = term(dev);
      const wanted = [...commands];
      const isPc = labRef.current.net.devices[dev].kind === "pc";
      const config = wanted.some((c) => !/^(enable|ping|show|end|exit)\b/.test(c)) && !wanted[0].startsWith("ping");
      const prefix: string[] = [];
      if (!isPc) {
        if (t.session.mode === "user") prefix.push("enable");
        if (config && !t.session.mode.startsWith("config") && !wanted.includes("configure terminal")) prefix.push("configure terminal");
        if (!config && t.session.mode.startsWith("config")) prefix.push("end");
      }
      for (const command of [...prefix, ...wanted]) {
        if (typingToken.current !== token) return;
        if (command === "enable" && t.session.mode !== "user") continue;
        if (command === "configure terminal" && t.session.mode.startsWith("config")) continue;
        for (let i = 1; i <= command.length; i += 1) {
          if (typingToken.current !== token) return;
          setInputs((prev) => ({ ...prev, [dev]: command.slice(0, i) }));
          await sleep(Math.max(6, 20 / speedRef.current));
        }
        await sleep(160 / speedRef.current);
        setInputs((prev) => ({ ...prev, [dev]: "" }));
        submit(dev, command);
        while (runRef.current) await sleep(80);
        await sleep(140 / speedRef.current);
      }
      if (typingToken.current === token) setTyping(false);
    },
    [term, submit],
  );

  /** Fill in the configuration of every unfinished task by typing it; with `demo`, then send the first suggested ping twice. */
  const autoFill = useCallback(
    async (demo: boolean) => {
      const token = ++batchToken.current;
      setFilling(true);
      for (const task of scenario.tasks) {
        if (batchToken.current !== token) return;
        if (task.done(labRef.current.net)) continue;
        await autoType(task.device, task.commands);
      }
      if (demo && batchToken.current === token) {
        const first = scenario.tryPings[0];
        labRef.current.net.clearCaches();
        setSendFrom(first.from);
        setSendTo(first.to);
        await autoType(first.from, [`ping ${first.to}`]);
        if (batchToken.current === token) await autoType(first.from, [`ping ${first.to}`]);
      }
      if (batchToken.current === token) setFilling(false);
    },
    [scenario, autoType],
  );

  const stopAuto = useCallback(() => {
    typingToken.current += 1;
    batchToken.current += 1;
    setTyping(false);
    setFilling(false);
    const current = runRef.current;
    if (current) {
      cursorRef.current = 0;
      setCursor(0);
      finishRun(current);
    }
  }, [finishRun]);

  const sendPing = useCallback(() => {
    if (runRef.current) return;
    const dev = labRef.current.net.devices[sendFrom];
    if (!dev) return;
    void autoType(sendFrom, [`ping ${sendTo}`]);
  }, [sendFrom, sendTo, autoType]);

  // ---- derived view state --------------------------------------------------------------
  const tasks = scenario.tasks.map((task) => ({ task, done: task.done(net) }));
  const doneCount = tasks.filter((t) => t.done).length;
  const book = addressBook(net);
  const senders = Object.values(net.devices).filter((d) => d.kind !== "switch" || d.layer3);
  const sendToValid = book.some((a) => a.ip === sendTo);
  const busy = Boolean(run) || typing;
  const flying = run ? (run.steps[cursor]?.events ?? []) : [];
  const flightMs = Math.max(250, Math.round(900 / speed));
  const t = lab.terms[active];
  const tabs = useMemo(
    () => Object.values(net.devices).map((d) => ({ id: d.id, label: d.kind === "pc" ? d.hostname : d.id })),
    [net],
  );

  useEffect(() => {
    if (!embed || !root.current || window.parent === window) return;
    const element = root.current;
    const report = () => window.parent.postMessage({ type: "lab-height", height: element.getBoundingClientRect().height }, window.location.origin);
    const observer = new ResizeObserver(report);
    observer.observe(element);
    report();
    return () => observer.disconnect();
  }, [embed]);

  useEffect(() => () => void (typingToken.current += 1), []);

  const btn = "h-9 rounded-md border border-border px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div ref={root} className={embed ? "p-3" : "mx-auto max-w-[1400px] p-4 md:p-6"}>
      {!embed && (
        <header className="mb-3">
          <h1 className="font-heading text-2xl text-foreground">Simulator VLAN, Trunk, dan Inter-VLAN Routing</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Konfigurasi switch dan router lewat terminal IOS, lalu lihat paket ARP dan ICMP berjalan di topologi, lengkap dengan tag 802.1Q di kabel trunk.
          </p>
        </header>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Lab" className="flex flex-wrap overflow-hidden rounded-md border border-border">
          {(Object.keys(SCENARIOS) as ScenarioId[]).map((id, i) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={scenarioId === id}
              onClick={() => load(id)}
              className={`h-9 px-3 text-sm font-medium ${scenarioId === id ? "bg-foreground text-background" : "bg-background text-foreground hover:bg-muted"}`}
            >
              {i + 1}. {TAB_LABEL[id]}
            </button>
          ))}
        </div>
        <button type="button" className={`${btn} bg-background`} onClick={() => load(scenarioId)}>
          Reset lab
        </button>
        <button
          type="button"
          className={`${btn} bg-background`}
          onClick={() => {
            solve(scenarioId, labRef.current.net);
            for (const d of Object.values(labRef.current.net.devices)) if (d.kind !== "pc") push(d.id, [{ text: "(semua tugas diterapkan otomatis; coba show running-config)", kind: "sys" }]);
            bump();
          }}
        >
          Terapkan semua tugas
        </button>
        <button type="button" className={`${btn} bg-background`} title="Kosongkan tabel ARP dan MAC supaya ping pertama kembali melewati proses ARP" onClick={() => { labRef.current.net.clearCaches(); bump(); }}>
          Kosongkan ARP &amp; MAC
        </button>
      </div>
      <p className="mt-2 max-w-4xl text-[13px] leading-relaxed text-muted-foreground">{scenario.summary}</p>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <VlanTopology net={net} scenario={scenario} flying={flying} stepKey={cursor + (run ? 1 : 0)} flightMs={flightMs} active={active} onPick={setActive} drops={drops} />
          <section aria-label="Kirim paket" className="rounded-md border-2 border-sky-500/60 bg-sky-500/5 p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[13px] font-semibold text-foreground">Kirim paket</h2>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                Dari
                <select value={sendFrom} onChange={(e) => setSendFrom(e.target.value)} disabled={busy} className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground">
                  {senders.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.kind === "pc" ? d.hostname : d.id}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                Ke
                <select value={sendToValid ? sendTo : ""} onChange={(e) => setSendTo(e.target.value)} disabled={busy} className="h-8 max-w-[15rem] rounded-md border border-border bg-background px-2 text-xs text-foreground">
                  {!sendToValid && <option value="">(belum ada alamat)</option>}
                  {book.map((a) => (
                    <option key={`${a.ip}-${a.label}`} value={a.ip}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={sendPing} disabled={busy || !sendToValid} className="h-8 rounded-md bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50">
                ▶ Kirim ping
              </button>
              {busy && (
                <button type="button" onClick={stopAuto} className="h-8 rounded-md border border-red-500/60 bg-background px-3 text-xs font-semibold text-red-600 hover:bg-red-500/10">
                  ■ Hentikan
                </button>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span>Contoh:</span>
              {scenario.tryPings.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setSendFrom(p.from);
                    setSendTo(p.to);
                    void autoType(p.from, [`ping ${p.to}`]);
                  }}
                  className="rounded-full border border-border bg-background px-2.5 py-1 text-foreground hover:bg-muted disabled:opacity-50"
                >
                  {p.label}
                </button>
              ))}
            </div>
            {run && (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-background px-2.5 py-2 text-xs" aria-live="polite">
                <span className="font-semibold text-sky-700 dark:text-sky-300">
                  Paket berjalan · langkah {cursor + 1}/{run.steps.length}
                </span>
                <span className="min-w-0 flex-1 text-muted-foreground">{flying[0]?.summary ?? ""}</span>
                <button type="button" className={`${btn} h-7 bg-background px-2 text-xs`} onClick={() => setPlaying((v) => !v)}>
                  {playing ? "Jeda" : "Lanjutkan"}
                </button>
                <button type="button" className={`${btn} h-7 bg-background px-2 text-xs`} onClick={() => { setPlaying(false); commitStep(); }}>
                  Langkah berikutnya
                </button>
              </div>
            )}
          </section>
          <VlanTerminal
            tabs={tabs}
            active={active}
            onTab={setActive}
            title={`${net.devices[active].hostname === "Switch" || net.devices[active].hostname === "Router" ? active : net.devices[active].hostname} · ${net.devices[active].kind === "pc" ? "Command Prompt" : "IOS Command Line Interface"}`}
            lines={t.lines}
            prompt={promptOf(net, t.session)}
            input={inputs[active] ?? ""}
            onInput={onInput}
            onSubmit={onEnter}
            onHistory={onHistory}
            onTab2={onComplete}
            disabled={Boolean(run) || typing}
            busyNote={run ? "Ping berjalan: perhatikan paketnya di topologi." : typing ? "Mengetik otomatis…" : undefined}
            hidePrompt={Boolean(run)}
            inputRef={inputRef}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <section className="rounded-md border border-border" aria-label="Tugas">
            <div className="flex items-center justify-between border-b border-border bg-muted px-3 py-1.5">
              <h2 className="text-xs font-semibold text-foreground">Tugas konfigurasi</h2>
              <span className="font-mono text-xs text-muted-foreground">
                {doneCount}/{tasks.length}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-sky-500/5 px-3 py-2">
              <button type="button" disabled={busy || doneCount === tasks.length} onClick={() => void autoFill(false)} className="rounded-md bg-sky-600 px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50" title="Mengetikkan semua perintah yang belum selesai, satu per satu, di terminal tiap perangkat">
                ✎ Isi otomatis (diketik)
              </button>
              <button type="button" disabled={busy} onClick={() => void autoFill(true)} className="rounded-md border border-border bg-background px-2.5 py-1 text-[12px] font-medium text-foreground hover:bg-muted disabled:opacity-50" title="Isi semua konfigurasi, lalu kirim ping pertama dua kali: ping pertama hilang karena ARP, yang kedua berhasil">
                ▶ Demo lengkap
              </button>
              {(filling || typing) && (
                <button type="button" onClick={stopAuto} className="rounded-md border border-red-500/60 bg-background px-2.5 py-1 text-[12px] font-medium text-red-600 hover:bg-red-500/10">
                  ■ Hentikan
                </button>
              )}
            </div>
            <ol className="divide-y divide-border">
              {tasks.map(({ task, done }) => (
                <li key={task.id} className="px-3 py-2">
                  <div className="flex items-start gap-2.5">
                    <span aria-hidden="true" className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] ${done ? "border-emerald-500 bg-emerald-500 text-white" : "border-border"}`}>
                      {done ? "✓" : ""}
                    </span>
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => setOpenTask(openTask === task.id ? null : task.id)} className="text-left text-[13px] font-medium text-foreground">
                        {task.title}
                      </button>
                      {openTask === task.id && (
                        <div className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                          <p>{task.detail}</p>
                          <pre className="mt-1.5 overflow-x-auto rounded bg-zinc-950 p-2 font-mono text-[11.5px] leading-5 text-zinc-200">{task.commands.join("\n")}</pre>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(run) || typing || done}
                      onClick={() => void autoType(task.device, task.commands)}
                      className="shrink-0 rounded border border-border px-2 py-0.5 text-[11px] text-foreground hover:bg-muted disabled:opacity-40"
                    >
                      Ketikkan
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-label="Simulation panel" className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/40 p-2">
              <div role="radiogroup" aria-label="Mode" className="flex overflow-hidden rounded-md border border-border text-xs">
                {(
                  [
                    ["simulation", "Simulasi"],
                    ["realtime", "Realtime"],
                  ] as const
                ).map(([id, label]) => (
                  <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => setMode(id)} className={`h-8 px-2.5 ${mode === id ? "bg-foreground text-background" : "bg-background text-foreground"}`}>
                    {label}
                  </button>
                ))}
              </div>
              <button type="button" className={`${btn} h-8 bg-background px-2.5 text-xs`} onClick={() => setPlaying((p) => !p)} disabled={!run}>
                {playing ? "Jeda" : "Lanjutkan"}
              </button>
              <button type="button" className={`${btn} h-8 bg-background px-2.5 text-xs`} onClick={() => { setPlaying(false); commitStep(); }} disabled={!run}>
                Maju satu langkah
              </button>
              <label className="ml-auto flex items-center gap-2 text-[11px] text-muted-foreground">
                Kecepatan {speed.toFixed(1)}×
                <input type="range" min={0.5} max={3} step={0.5} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-24 accent-foreground" />
              </label>
              <button type="button" className={`${btn} h-8 bg-background px-2.5 text-xs`} onClick={() => { setEvents([]); setSelectedId(null); setDrops([]); }}>
                Hapus event
              </button>
            </div>
            <VlanSim net={net} events={events} selectedId={selectedId} onSelect={setSelectedId} />
          </section>
        </div>
      </div>

      <p className="mt-3 max-w-4xl text-xs leading-relaxed text-muted-foreground">
        Perintah dan format keluaran mengikuti Cisco IOS, tetapi ini simulasi di browser, bukan perangkat sungguhan. Yang dimodelkan: tagging 802.1Q, DTP, tabel MAC per VLAN, ARP, subinterface, SVI, dan ping pertama yang hilang karena ARP. Tidak dimodelkan: spanning tree, VTP, dan CDP.
      </p>
    </div>
  );
}
