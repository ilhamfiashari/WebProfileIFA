"use client";

import { type CliSession, type PingRun, complete, execute, help, newSession, promptOf } from "@/lib/labs/net-cli";
import { type DeviceId, type Network, type SimEvent, abbr } from "@/lib/labs/net-sim";
import { type ProtoMessage, type Trace, reconverge } from "@/lib/labs/route-sim";
import { ROUTING, type RoutingId, solveRouting } from "@/lib/labs/routing-scenarios";
import { useCallback, useEffect, useRef, useState } from "react";
import { VlanSim } from "../vlan/VlanSim";
import { type TermLine, VlanTerminal } from "../vlan/VlanTerminal";
import { VlanTopology } from "../vlan/VlanTopology";
import { ProtoPanel, RibPanel } from "./RoutingPanels";

const ANIMATED_ITERATIONS = 2;
const MAX_LINES = 1500;

type Term = { session: CliSession; lines: TermLine[]; history: string[]; cursor: number };
type Step = { events: SimEvent[]; iteration: number };
type Run = { steps: Step[]; ping: PingRun; dev: DeviceId; stageLine: number; appliedUpTo: number };
type ProtoRun = { phases: ProtoMessage[][]; logs: Trace["logs"]; id: number };

const TAB_LABEL: Record<RoutingId, string> = { static: "Static route", rip: "RIP", ospf: "OSPF", bgp: "BGP" };
const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

type Address = { label: string; ip: string };
/** Every address a ping can be sent to: hosts and router interfaces. */
function addressBook(net: Network): Address[] {
  const book: Address[] = [];
  for (const d of Object.values(net.devices)) {
    if (d.kind === "pc") {
      if (d.ip) book.push({ label: `${d.hostname} (${d.ip})`, ip: d.ip });
    }
    else if (d.kind === "router") for (const iface of Object.values(d.ifaces)) if (iface.ip) book.push({ label: `${d.id} ${abbr(iface.name)} (${iface.ip})`, ip: iface.ip });
  }
  return book;
}

function makeTerms(net: Network): Record<DeviceId, Term> {
  return Object.fromEntries(Object.keys(net.devices).map((id) => [id, { session: newSession(id), lines: banner(net, id), history: [], cursor: 0 } as Term]));
}

function banner(net: Network, id: DeviceId): TermLine[] {
  const d = net.devices[id];
  if (d.kind === "pc") return [{ text: "PC Command Line 1.0", kind: "sys" }, { text: "Ketik ipconfig, ping <alamat>, tracert <alamat>, atau arp -a. Atur alamat dengan: netsh interface ip set address name=\"FastEthernet0\" static <ip> <mask> <gateway>", kind: "sys" }];
  return [
    { text: `${d.kind === "router" ? "Router 1941" : "Switch 2960"} · tekan Enter untuk mulai`, kind: "sys" },
    { text: "Tab melengkapi, ? menampilkan bantuan, panah atas mengulang perintah.", kind: "sys" },
  ];
}

const clockStamp = () => {
  const t = Math.floor(performance.now() / 1000) + 20;
  return `*Mar  1 00:${String(Math.floor(t / 60) % 60).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}.${String(Math.floor(performance.now() % 1000)).padStart(3, "0")}`;
};

export default function RoutingLab({ embed = false }: { embed?: boolean }) {
  const [scenarioId, setScenarioId] = useState<RoutingId>("static");
  const scenario = ROUTING[scenarioId];
  const [lab, setLab] = useState(() => {
    const first = ROUTING.static.build();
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
  const [speed, setSpeed] = useState(2);
  const [playing, setPlaying] = useState(true);
  const [run, setRun] = useState<Run | null>(null);
  const [cursor, setCursor] = useState(0);
  const [typing, setTyping] = useState(false);
  const [filling, setFilling] = useState(false);
  const [openTask, setOpenTask] = useState<string | null>(null);
  const [sendFrom, setSendFrom] = useState<DeviceId>(scenario.tryPings[0].from);
  const [sendTo, setSendTo] = useState<string>(scenario.tryPings[0].to);
  const [protoRun, setProtoRun] = useState<ProtoRun | null>(null);
  const [protoCursor, setProtoCursor] = useState(0);
  const [protoLog, setProtoLog] = useState<ProtoMessage[]>([]);
  const [protoSel, setProtoSel] = useState<number | null>(null);

  const runRef = useRef<Run | null>(null);
  const cursorRef = useRef(0);
  const protoRunRef = useRef<ProtoRun | null>(null);
  const protoCursorRef = useRef(0);
  const protoSeq = useRef(0);
  const protoRunId = useRef(0);
  const typingToken = useRef(0);
  const batchToken = useRef(0);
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

  // ---- loading and resetting a lab --------------------------------------------------
  const load = useCallback((id: RoutingId) => {
    typingToken.current += 1;
    batchToken.current += 1;
    runRef.current = null;
    protoRunRef.current = null;
    cursorRef.current = 0;
    protoCursorRef.current = 0;
    setRun(null);
    setProtoRun(null);
    setCursor(0);
    setProtoCursor(0);
    setTyping(false);
    setFilling(false);
    const built = ROUTING[id].build();
    const next = { net: built, terms: makeTerms(built) };
    labRef.current = next;
    setLab(next);
    setScenarioId(id);
    setActive(ROUTING[id].start);
    setSendFrom(ROUTING[id].tryPings[0].from);
    setSendTo(ROUTING[id].tryPings[0].to);
    setInputs({});
    setEvents([]);
    setSelectedId(null);
    setDrops([]);
    setProtoLog([]);
    setProtoSel(null);
  }, []);

  // ---- routing messages ----------------------------------------------------------------
  const flushLogs = useCallback(
    (logs: Trace["logs"]) => {
      for (const l of logs) {
        const t = labRef.current.terms[l.dev];
        if (t) t.lines.push(...l.lines.map((text) => ({ text, kind: "out" as const })));
      }
      bump();
    },
    [bump],
  );

  const playTrace = useCallback(
    (trace: Trace) => {
      const messages = trace.messages.map((m) => ({ ...m, id: ++protoSeq.current }));
      if (messages.length === 0) return flushLogs(trace.logs);
      if (modeRef.current === "realtime") {
        setProtoLog((prev) => [...prev, ...messages]);
        setProtoSel(messages[messages.length - 1].id);
        return flushLogs(trace.logs);
      }
      const phases: ProtoMessage[][] = [];
      for (const m of messages) {
        const last = phases[phases.length - 1];
        if (last && last[0].phase === m.phase) last.push(m);
        else phases.push([m]);
      }
      const next: ProtoRun = { phases, logs: trace.logs, id: ++protoRunId.current };
      protoRunRef.current = next;
      protoCursorRef.current = 0;
      setProtoRun(next);
      setProtoCursor(0);
      setPlaying(true);
      bump();
    },
    [flushLogs, bump],
  );

  const commitProto = useCallback(() => {
    const current = protoRunRef.current;
    if (!current) return;
    const index = protoCursorRef.current;
    const messages = current.phases[index];
    if (messages) {
      setProtoLog((prev) => [...prev, ...messages]);
      setProtoSel(messages[messages.length - 1].id);
    }
    if (index + 1 >= current.phases.length) {
      protoRunRef.current = null;
      protoCursorRef.current = 0;
      setProtoRun(null);
      setProtoCursor(0);
      flushLogs(current.logs);
      return;
    }
    protoCursorRef.current = index + 1;
    setProtoCursor(index + 1);
  }, [flushLogs]);

  useEffect(() => {
    if (!protoRun || !playing) return;
    const timer = window.setTimeout(commitProto, 1250 / speedRef.current);
    return () => window.clearTimeout(timer);
  }, [protoRun, playing, protoCursor, commitProto]);

  // ---- committing ping events and terminal output ---------------------------------------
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
      const current: Run = { steps, ping, dev, stageLine, appliedUpTo: 0 };
      runRef.current = current;
      if (steps.length === 0) {
        finishRun(current);
        return;
      }
      cursorRef.current = 0;
      setCursor(0);
      setRun(current);
      setPlaying(true);
      bump();
    },
    [term, bump, finishRun],
  );

  // ---- the terminal ------------------------------------------------------------------------
  const submit = useCallback(
    (dev: DeviceId, text: string) => {
      const t = term(dev);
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
      if (result.proto) playTrace(result.proto);
      bump();
    },
    [term, startPing, playTrace, bump],
  );

  const busy = Boolean(run) || typing || Boolean(protoRun);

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
    if (busy) return;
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
      const isPc = labRef.current.net.devices[dev].kind === "pc";
      const config = commands.some((c) => !/^(enable|ping|show|end|exit|tracert|traceroute)\b/.test(c));
      const prefix: string[] = [];
      if (!isPc) {
        if (t.session.mode === "user") prefix.push("enable");
        if (config && !t.session.mode.startsWith("config") && !commands.includes("configure terminal")) prefix.push("configure terminal");
        if (!config && t.session.mode.startsWith("config")) prefix.push("end");
      }
      for (const command of [...prefix, ...commands]) {
        if (typingToken.current !== token) return;
        if (command === "enable" && t.session.mode !== "user") continue;
        if (command === "configure terminal" && t.session.mode.startsWith("config")) continue;
        for (let i = 1; i <= command.length; i += 1) {
          if (typingToken.current !== token) return;
          setInputs((prev) => ({ ...prev, [dev]: command.slice(0, i) }));
          await sleep(Math.max(5, 16 / speedRef.current));
        }
        await sleep(140 / speedRef.current);
        setInputs((prev) => ({ ...prev, [dev]: "" }));
        submit(dev, command);
        while (runRef.current || protoRunRef.current) await sleep(80);
        await sleep(110 / speedRef.current);
      }
      if (typingToken.current === token) setTyping(false);
    },
    [term, submit],
  );

  const autoFill = useCallback(
    async (demo: boolean) => {
      const token = ++batchToken.current;
      setFilling(true);
      for (const task of scenario.tasks) {
        if (batchToken.current !== token) return;
        if (task.optional || task.done(labRef.current.net)) continue;
        await autoType(task.device, task.commands);
      }
      if (demo && batchToken.current === token) {
        const first = scenario.tryPings[0];
        labRef.current.net.clearCaches();
        setSendFrom(first.from);
        setSendTo(first.to);
        await autoType(first.from, [`ping ${first.to}`]);
        if (batchToken.current === token) await autoType(first.from, [`tracert ${first.to}`]);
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
    const pingRun = runRef.current;
    if (pingRun) {
      cursorRef.current = 0;
      setCursor(0);
      finishRun(pingRun);
    }
    const proto = protoRunRef.current;
    if (proto) {
      const remaining = proto.phases.slice(protoCursorRef.current).flat();
      protoRunRef.current = null;
      protoCursorRef.current = 0;
      setProtoRun(null);
      setProtoCursor(0);
      setProtoLog((prev) => [...prev, ...remaining]);
      flushLogs(proto.logs);
    }
  }, [finishRun, flushLogs]);

  const sendPing = useCallback(() => {
    if (runRef.current || protoRunRef.current) return;
    if (!labRef.current.net.devices[sendFrom]) return;
    void autoType(sendFrom, [`ping ${sendTo}`]);
  }, [sendFrom, sendTo, autoType]);

  // ---- cables --------------------------------------------------------------------------------------
  const toggleLink = useCallback(
    (id: string) => {
      if (runRef.current || protoRunRef.current) return;
      const n = labRef.current.net;
      const link = n.links.find((l) => l.id === id);
      if (!link) return;
      link.cut = !link.cut;
      const state = link.cut ? "down" : "up";
      for (const end of [link.a, link.b]) {
        const d = n.devices[end.dev];
        if (d.kind === "router") {
          term(end.dev).lines.push(
            { text: `${clockStamp()}: %LINK-3-UPDOWN: Interface ${end.port}, changed state to ${state}`, kind: "out" },
            { text: `${clockStamp()}: %LINEPROTO-5-UPDOWN: Line protocol on Interface ${end.port}, changed state to ${state}`, kind: "out" },
          );
        }
      }
      n.clearCaches();
      playTrace(reconverge(n));
      bump();
    },
    [term, playTrace, bump],
  );

  // ---- derived view state ------------------------------------------------------------------------------
  const tasks = scenario.tasks.map((task) => ({ task, done: task.done(net) }));
  const required = tasks.filter((t) => !t.task.optional);
  const doneCount = required.filter((t) => t.done).length;
  const book = addressBook(net);
  const senders = Object.values(net.devices).filter((d) => d.kind !== "switch");
  const sendToValid = book.some((a) => a.ip === sendTo);
  const flying = run ? (run.steps[cursor]?.events ?? []) : [];
  const flyingProto = protoRun ? (protoRun.phases[protoCursor] ?? []) : [];
  const flightMs = Math.max(250, Math.round(900 / speed));
  const t = lab.terms[active];
  const tabs = Object.values(net.devices).map((d) => ({ id: d.id, label: d.id }));
  const routerLinks = net.links.filter((l) => net.devices[l.a.dev].kind === "router" && net.devices[l.b.dev].kind === "router");
  const stepKey = (run ? cursor + 1 : 0) + (protoRun ? protoCursor + 1 + protoRun.id * 100 : 0);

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
          <h1 className="font-heading text-2xl text-foreground">Simulator Routing: Static, RIP, OSPF, dan BGP</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Tiga router, tiga switch, dan enam PC (tab BGP menambah router keempat untuk iBGP). Konfigurasikan routing lewat terminal IOS, lihat pesan protokol berjalan di kabel, lalu cabut sebuah kabel untuk melihat jaringan menyesuaikan diri.
          </p>
        </header>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Lab" className="flex flex-wrap overflow-hidden rounded-md border border-border">
          {(Object.keys(ROUTING) as RoutingId[]).map((id, i) => (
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
          disabled={busy}
          onClick={() => {
            solveRouting(scenarioId, labRef.current.net, false);
            for (const d of Object.values(labRef.current.net.devices)) if (d.kind !== "pc") push(d.id, [{ text: "(tugas wajib diterapkan otomatis; coba show ip route)", kind: "sys" }]);
            bump();
          }}
        >
          Terapkan tugas wajib
        </button>
        <button type="button" className={`${btn} bg-background`} title="Kosongkan tabel ARP supaya ping pertama kembali melewati proses ARP" disabled={busy} onClick={() => { labRef.current.net.clearCaches(); bump(); }}>
          Kosongkan ARP
        </button>
      </div>
      <p className="mt-2 max-w-4xl text-[13px] leading-relaxed text-muted-foreground">{scenario.summary}</p>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <VlanTopology
            net={net}
            scenario={scenario}
            flying={flying}
            stepKey={stepKey}
            flightMs={flightMs}
            active={active}
            onPick={setActive}
            drops={drops}
            variant="routing"
            proto={flyingProto}
            onToggleLink={toggleLink}
          />
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span>Kabel antar-router (klik untuk mencabut):</span>
            {routerLinks.map((l) => (
              <button
                key={l.id}
                type="button"
                disabled={busy}
                onClick={() => toggleLink(l.id)}
                className={`rounded-full border px-2.5 py-1 font-medium disabled:opacity-50 ${l.cut ? "border-red-500/60 bg-red-500/10 text-red-700 dark:text-red-300" : "border-border bg-background text-foreground hover:bg-muted"}`}
              >
                {l.a.dev}–{l.b.dev} {l.cut ? "✖ terputus" : "✓"}
              </button>
            ))}
          </div>

          <section aria-label="Kirim paket" className="rounded-md border-2 border-sky-500/60 bg-sky-500/5 p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[13px] font-semibold text-foreground">Kirim paket</h2>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                Dari
                <select value={sendFrom} onChange={(e) => setSendFrom(e.target.value)} disabled={busy} className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground">
                  {senders.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.id}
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
              <button type="button" disabled={busy} onClick={() => void autoType(sendFrom.startsWith("PC") ? sendFrom : "PC1", [`tracert ${sendTo}`])} className="rounded-full border border-border bg-background px-2.5 py-1 text-foreground hover:bg-muted disabled:opacity-50" title="Tampilkan router-router yang dilewati paket">
                tracert ke tujuan
              </button>
            </div>
            {(run || protoRun) && (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-background px-2.5 py-2 text-xs" aria-live="polite">
                <span className="font-semibold text-sky-700 dark:text-sky-300">
                  {protoRun ? `Protokol berjalan · langkah ${protoCursor + 1}/${protoRun.phases.length}` : `Paket berjalan · langkah ${cursor + 1}/${run?.steps.length ?? 0}`}
                </span>
                <span className="min-w-0 flex-1 text-muted-foreground">{protoRun ? (flyingProto[0]?.phaseTitle ?? "") : (flying[0]?.summary ?? "")}</span>
                <button type="button" className={`${btn} h-7 bg-background px-2 text-xs`} onClick={() => setPlaying((v) => !v)}>
                  {playing ? "Jeda" : "Lanjutkan"}
                </button>
                <button type="button" className={`${btn} h-7 bg-background px-2 text-xs`} onClick={() => { setPlaying(false); if (protoRun) commitProto(); else commitStep(); }}>
                  Langkah berikutnya
                </button>
              </div>
            )}
          </section>

          <VlanTerminal
            tabs={tabs}
            active={active}
            onTab={setActive}
            title={`${net.devices[active].hostname} · ${net.devices[active].kind === "pc" ? "Command Prompt" : "IOS Command Line Interface"}`}
            lines={t.lines}
            prompt={promptOf(net, t.session)}
            input={inputs[active] ?? ""}
            onInput={onInput}
            onSubmit={onEnter}
            onHistory={onHistory}
            onTab2={onComplete}
            disabled={busy}
            busyNote={run ? "Ping berjalan: perhatikan paketnya di topologi." : protoRun ? "Router sedang bertukar pesan protokol…" : typing ? "Mengetik otomatis…" : undefined}
            hidePrompt={Boolean(run) || Boolean(protoRun)}
            inputRef={inputRef}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <section className="rounded-md border border-border" aria-label="Tugas">
            <div className="flex items-center justify-between border-b border-border bg-muted px-3 py-1.5">
              <h2 className="text-xs font-semibold text-foreground">Tugas konfigurasi</h2>
              <span className="font-mono text-xs text-muted-foreground">
                {doneCount}/{required.length}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-sky-500/5 px-3 py-2">
              <button type="button" disabled={busy || doneCount === required.length} onClick={() => void autoFill(false)} className="rounded-md bg-sky-600 px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50" title="Mengetikkan semua perintah wajib yang belum selesai, satu per satu, di terminal tiap router">
                ✎ Isi otomatis (diketik)
              </button>
              <button type="button" disabled={busy} onClick={() => void autoFill(true)} className="rounded-md border border-border bg-background px-2.5 py-1 text-[12px] font-medium text-foreground hover:bg-muted disabled:opacity-50" title="Isi semua konfigurasi wajib, lalu kirim ping pertama dan tampilkan jalurnya dengan tracert">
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
                    <span aria-hidden="true" className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] ${done ? "border-emerald-500 bg-emerald-500 text-white" : task.optional ? "border-dashed border-border" : "border-border"}`}>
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
                    <button type="button" disabled={busy || done} onClick={() => void autoType(task.device, task.commands)} className="shrink-0 rounded border border-border px-2 py-0.5 text-[11px] text-foreground hover:bg-muted disabled:opacity-40">
                      Ketikkan
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <RibPanel net={net} device={active} />
          <ProtoPanel messages={protoLog} selectedId={protoSel} onSelect={setProtoSel} onClear={() => { setProtoLog([]); setProtoSel(null); }} />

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
              <label className="ml-auto flex items-center gap-2 text-[11px] text-muted-foreground">
                Kecepatan {speed.toFixed(1)}×
                <input type="range" min={0.5} max={4} step={0.5} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-24 accent-foreground" />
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
        Perintah dan format keluaran mengikuti Cisco IOS, tetapi ini simulasi di browser, bukan perangkat sungguhan, dan tidak ada yang keluar dari halaman ini. Waktu (timer Hello, update RIP, hold-down) disingkat menjadi seketika. OSPF dimodelkan satu area dengan tetangga yang berbagi satu kabel, dan BGP hanya eBGP. Tidak dimodelkan: redistribusi, autentikasi, EIGRP, dan kebijakan BGP.
      </p>
    </div>
  );
}
