"use client";

import {
  type Algorithm,
  type DvScenario,
  type NodeView,
  type Simulation,
  type Step,
  buildSimulation,
  fmt,
  forwardingTable,
} from "@/lib/labs/path-engine";
import {
  type GraphDef,
  type NodeId,
  NODE_RADIUS,
  edgeGeometry,
  edgePath,
} from "@/lib/labs/path-graphs";
import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./ShortestPathLab.module.css";
import { startMotion } from "@/lib/labs/svg-motion";

const ALGORITHMS: { id: Algorithm; label: string; hint: string }[] = [
  { id: "dijkstra", label: "Dijkstra", hint: "Link-state: OSPF, IS-IS" },
  { id: "bellman-ford", label: "Bellman-Ford", hint: "Bobot negatif dan negative cycle" },
  { id: "distance-vector", label: "Distance vector", hint: "Bellman-Ford terdistribusi: RIP" },
];

const DV_SCENARIOS: { id: DvScenario; label: string }[] = [
  { id: "converge", label: "Konvergensi dari awal" },
  { id: "failure", label: "Satu link putus (R2–R5)" },
  { id: "count", label: "Count-to-infinity (R1–R2 putus)" },
];

const CONTEXT: Record<Algorithm, { title: string; body: string[] }> = {
  dijkstra: {
    title: "Di jaringan: OSPF dan IS-IS",
    body: [
      "Router link-state saling mengirim LSA berisi daftar link miliknya dan biayanya. Hasil flooding itu membuat setiap router punya peta yang sama, lalu setiap router menjalankan Dijkstra sendiri dengan dirinya sebagai sumber.",
      "Hasil akhirnya bukan seluruh jalur, melainkan next hop: router hanya menyimpan 'ke tujuan X, keluar lewat tetangga Y'. Tabel di sebelah kanan adalah tabel forwarding milik R1.",
      "Biaya link di OSPF diturunkan dari bandwidth (referensi dibagi kapasitas link), karena itu selalu positif. Syarat itulah yang membuat Dijkstra benar.",
    ],
  },
  "bellman-ford": {
    title: "Bobot negatif tidak ada di jaringan, lalu untuk apa?",
    body: [
      "Biaya link di jaringan nyata tidak pernah negatif, jadi algoritma ini jarang dijalankan utuh seperti di sini. Kegunaannya ada di dua tempat: persamaan Bellman-Ford adalah dasar protokol distance vector (tab berikutnya), dan versi terpusatnya dipakai untuk masalah dengan bobot negatif, misalnya mencari peluang arbitrase kurs.",
      "Dua hal yang tidak bisa dilakukan Dijkstra: menerima link bernegatif, dan memberi tahu bila ada siklus negatif. Coba nyalakan opsi negative cycle dan lihat pass tambahan menangkapnya.",
    ],
  },
  "distance-vector": {
    title: "Di jaringan: RIP",
    body: [
      "Pada distance vector tidak ada router yang melihat seluruh peta. Setiap router hanya menukar tabel jaraknya dengan tetangga, dan persamaan Bellman-Ford dijalankan serentak di semua router. RIP memakai jumlah hop sebagai metrik dan menganggap 16 sebagai tak hingga.",
      "Kelemahannya muncul saat link putus: kabar buruk merambat pelan. Pada skenario count-to-infinity, dua router saling menyangka bisa mencapai R1 lewat satu sama lain, dan jaraknya naik sedikit demi sedikit sampai 16. Poisoned reverse (centang di atas) mencegahnya dengan mengiklankan ∞ ke router yang justru menjadi next hop.",
    ],
  },
};

type Tone = Step["tone"];

const NODE_STYLE: Record<NodeView["role"], string> = {
  idle: "fill-background stroke-muted-foreground/60",
  source: "fill-violet-100 stroke-violet-500 dark:fill-violet-950",
  settled: "fill-emerald-100 stroke-emerald-500 dark:fill-emerald-950",
  current: "fill-amber-100 stroke-amber-500 dark:fill-amber-950",
  inspect: "fill-sky-100 stroke-sky-500 dark:fill-sky-950",
};

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function GraphView({
  graph,
  step,
  index,
  speed,
  dest,
}: {
  graph: GraphDef;
  step: Step;
  index: number;
  speed: number;
  dest?: NodeId;
}) {
  const flightMs = reducedMotion() ? 10 : Math.round(900 / speed);
  const broken = new Set(step.brokenEdges ?? []);
  // Links of the final path, in walking order, and whether each is walked against its drawn direction.
  const onPath = new Map<string, { order: number; reversed: boolean }>();
  if (step.path) {
    for (let i = 0; i + 1 < step.path.length; i += 1) {
      const a = step.path[i];
      const b = step.path[i + 1];
      const edge = graph.edges.find((e) => (e.u === a && e.v === b) || (!graph.directed && e.u === b && e.v === a));
      if (edge) onPath.set(edge.id, { order: i, reversed: edge.u !== a });
    }
  }

  // The whole final path as one line for a packet to ride along.
  let pathD = "";
  if (step.path && step.path.length > 1) {
    step.path.forEach((id, i) => {
      if (i === 0) return;
      const from = step.path![i - 1];
      const edge = graph.edges.find((e) => (e.u === from && e.v === id) || (e.u === id && e.v === from))!;
      const geo = edgeGeometry(graph, edge);
      const reversed = edge.u !== from;
      const d = edgePath(geo, reversed);
      pathD += i === 1 ? d : d.replace(/^M/, "L");
    });
  }

  return (
    <svg
      viewBox={`0 0 ${graph.width} ${graph.height}`}
      role="img"
      aria-label="Graf jaringan"
      className="block h-auto w-full rounded-md border border-border bg-muted/30"
    >
      <defs>
        <marker id="arrow" markerWidth="9" markerHeight="9" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M0 0L8 4L0 8Z" className="fill-muted-foreground" />
        </marker>
        <marker id="arrow-hot" markerWidth="9" markerHeight="9" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M0 0L8 4L0 8Z" className="fill-amber-500" />
        </marker>
      </defs>

      {graph.edges.map((edge) => {
        const geo = edgeGeometry(graph, edge);
        const focus = step.focus?.edge === edge.id ? step.focus : undefined;
        const isBroken = broken.has(edge.id);
        const final = onPath.get(edge.id);
        let stroke = "stroke-muted-foreground/50";
        let width = 3;
        let animated = false;
        if (focus?.kind === "scan") {
          stroke = "stroke-amber-500";
          width = 5;
          animated = true;
        } else if (focus?.kind === "better") {
          stroke = "stroke-emerald-500";
          width = 5;
        } else if (focus?.kind === "worse" || focus?.kind === "equal") {
          stroke = "stroke-rose-400";
          width = 4;
        } else if (focus?.kind === "cycle") {
          stroke = "stroke-red-600";
          width = 6;
          animated = true;
        }
        if (isBroken) stroke = "stroke-red-500/70";
        const label = `${fmt(edge.w)}`;
        const labelWidth = label.length > 1 ? 40 : 32;
        return (
          <g key={edge.id}>
            <path
              d={edgePath(geo)}
              fill="none"
              className={`${stroke} ${animated ? styles.scan : ""}`}
              strokeWidth={width}
              strokeLinecap="round"
              strokeDasharray={isBroken ? "3 9" : undefined}
              markerEnd={graph.directed ? (animated ? "url(#arrow-hot)" : "url(#arrow)") : undefined}
            />
            {final && (
              <path
                key={`final-${index}-${edge.id}`}
                d={edgePath(geo, final.reversed)}
                fill="none"
                pathLength={1}
                strokeWidth={9}
                strokeLinecap="round"
                className={`${styles.draw} stroke-yellow-400`}
                style={{ animationDelay: `${final.order * 160}ms` }}
              />
            )}
            <g transform={`translate(${geo.label.x} ${geo.label.y})`}>
              <rect
                x={-labelWidth / 2}
                y={-13}
                width={labelWidth}
                height={26}
                rx={7}
                className={`fill-background ${edge.w < 0 ? "stroke-rose-400" : "stroke-border"}`}
              />
              <text
                textAnchor="middle"
                y={5}
                fontSize={15}
                fontWeight={700}
                className={edge.w < 0 ? "fill-rose-600 dark:fill-rose-300" : "fill-foreground"}
              >
                {label}
              </text>
              {isBroken && (
                <text textAnchor="middle" y={-20} fontSize={22} fontWeight={800} className="fill-red-600">
                  ✕
                </text>
              )}
            </g>
          </g>
        );
      })}

      {/* the packet that carries the comparison along the link being examined */}
      {step.focus && step.focus.kind === "scan" && (() => {
        const edge = graph.edges.find((e) => e.id === step.focus!.edge)!;
        const geo = edgeGeometry(graph, edge);
        const reversed = step.focus!.from !== edge.u;
        return (
          <g key={`probe-${index}`}>
            <circle r={9} className="fill-amber-500 stroke-background" strokeWidth={2}>
              <animateMotion ref={startMotion} begin="indefinite" dur={`${flightMs}ms`} fill="freeze" path={edgePath(geo, reversed)} />
            </circle>
          </g>
        );
      })()}

      {(step.messages ?? []).map((message, i) => {
        const edge = graph.edges.find((e) => e.id === message.edge)!;
        const geo = edgeGeometry(graph, edge);
        const reversed = message.from !== edge.u;
        return (
          <circle
            key={`msg-${index}-${message.from}-${message.to}`}
            r={7}
            className={`${message.poisoned ? "fill-rose-500" : "fill-sky-500"} stroke-background`}
            strokeWidth={2}
          >
            <animateMotion ref={startMotion} begin="indefinite" dur={`${flightMs + i * 12}ms`} fill="freeze" path={edgePath(geo, reversed)} />
          </circle>
        );
      })}

      {pathD && (
        <circle key={`ride-${index}`} r={9} className="fill-yellow-400 stroke-background" strokeWidth={2}>
          <animateMotion dur="2.4s" begin="0.9s" repeatCount="indefinite" path={pathD} />
        </circle>
      )}

      {graph.nodes.map((node) => {
        const view = step.nodes[node.id];
        const role = view.role;
        const isDest = dest === node.id;
        return (
          <g key={node.id} transform={`translate(${node.x} ${node.y})`}>
            {role === "current" && <circle r={NODE_RADIUS} className={`${styles.ring} fill-none stroke-amber-500`} strokeWidth={3} />}
            {role === "inspect" && <circle r={NODE_RADIUS} className={`${styles.ring} fill-none stroke-sky-500`} strokeWidth={3} />}
            <circle
              key={`${node.id}-${role}`}
              r={NODE_RADIUS}
              strokeWidth={role === "idle" ? 3 : 5}
              className={`${styles.node} ${role === "settled" || role === "source" ? styles.settle : ""} ${NODE_STYLE[role]} ${
                onPath.size > 0 && step.path?.includes(node.id) ? "!stroke-yellow-400" : ""
              }`}
            />
            <text textAnchor="middle" y={6} fontSize={17} fontWeight={800} className="fill-foreground">
              {node.id}
            </text>
            <text
              key={`${node.id}-${fmt(view.dist)}-${view.prev}`}
              textAnchor="middle"
              y={NODE_RADIUS + 22}
              fontSize={17}
              fontWeight={800}
              className={`${styles.pop} ${Number.isFinite(view.dist) ? "fill-emerald-700 dark:fill-emerald-300" : "fill-muted-foreground"}`}
            >
              {isDest ? "0" : fmt(view.dist)}
            </text>
            {view.prev && Number.isFinite(view.dist) && !isDest && (
              <text textAnchor="middle" y={NODE_RADIUS + 38} fontSize={12} className="fill-muted-foreground">
                via {view.prev}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function DijkstraTable({ step, graph }: { step: Step; graph: GraphDef }) {
  const table = step.table;
  if (table.type !== "dijkstra") return null;
  const columns = graph.nodes.filter((n) => n.id !== graph.source);
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full border-collapse text-center font-mono text-[12px]">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <th className="px-2 py-1.5 font-normal">Langkah</th>
            <th className="px-2 py-1.5 text-left font-normal">N′</th>
            {columns.map((n) => (
              <th key={n.id} className="px-2 py-1.5 font-normal">
                D({n.id}), p({n.id})
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={row.nset.join("-")} className={`border-t border-border ${i === table.active ? "bg-sky-50 dark:bg-sky-400/10" : ""}`}>
              <td className="px-2 py-1.5">{i}</td>
              <td className="px-2 py-1.5 text-left">{`{${row.nset.join(",")}}`}</td>
              {columns.map((n) => {
                const cell = row.cells[n.id];
                const chosen = table.chosen?.row === i && table.chosen.node === n.id;
                const written = table.written?.row === i && table.written.node === n.id;
                return (
                  <td
                    key={n.id}
                    className={`px-2 py-1.5 ${chosen ? "bg-emerald-100 font-bold text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200" : ""} ${
                      written ? styles.flash : ""
                    } ${cell?.kind === "dash" ? "text-muted-foreground" : cell?.kind === "value" && cell.changed ? "font-bold text-emerald-700 dark:text-emerald-300" : ""}`}
                  >
                    {cell === null ? "" : cell.kind === "dash" ? "—" : `${fmt(cell.dist)}${cell.prev ? `, ${cell.prev}` : ""}`}
                    {chosen && " ✓"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const STATUS_ICON: Record<string, string> = { pending: "○", current: "▶", better: "✓", worse: "·", cycle: "!" };

function BellmanFordTable({ step }: { step: Step }) {
  const table = step.table;
  if (table.type !== "bf") return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="overflow-hidden rounded-md border border-border">
        <table className="w-full border-collapse text-center font-mono text-[12px]">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="px-2 py-1.5 font-normal">Node</th>
              <th className="px-2 py-1.5 font-normal">dist</th>
              <th className="px-2 py-1.5 font-normal">prev</th>
            </tr>
          </thead>
          <tbody>
            {table.nodes.map((n) => (
              <tr key={n.id} className="border-t border-border">
                <td className="px-2 py-1.5 font-bold">{n.id}</td>
                <td
                  key={`${n.id}-${n.dist}`}
                  className={`px-2 py-1.5 ${n.changed ? `${styles.flash} font-bold text-emerald-700 dark:text-emerald-300` : ""}`}
                >
                  {fmt(n.dist)}
                </td>
                <td className="px-2 py-1.5">{n.prev ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="overflow-hidden rounded-md border border-border">
        <div className="border-b border-border bg-muted px-2 py-1.5 text-xs text-muted-foreground">
          {table.extra ? "Pass tambahan (cek negative cycle)" : table.pass ? `Link pada pass ${table.pass} dari ${table.passes}` : "Daftar link"}
        </div>
        <ul className="font-mono text-[12px]">
          {table.edges.map((edge) => (
            <li
              key={edge.id}
              className={`flex items-center gap-2 border-b border-border/60 px-2 py-1 last:border-0 ${
                edge.status === "current"
                  ? "bg-amber-50 dark:bg-amber-400/10"
                  : edge.status === "better"
                    ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-200"
                    : edge.status === "cycle"
                      ? "bg-red-100 text-red-800 dark:bg-red-400/15 dark:text-red-200"
                      : edge.status === "worse"
                        ? "text-muted-foreground"
                        : ""
              }`}
            >
              <span className="w-3 text-center">{STATUS_ICON[edge.status]}</span>
              {edge.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function DistanceVectorTable({ step }: { step: Step }) {
  const table = step.table;
  if (table.type !== "dv") return null;
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full border-collapse text-center font-mono text-[12px]">
        <caption className="border-b border-border bg-muted px-2 py-1.5 text-left font-sans text-xs text-muted-foreground">
          Tabel tiap router: biaya ke tujuan (lewat next hop). Putaran {table.round}.
        </caption>
        <thead>
          <tr className="text-muted-foreground">
            <th className="px-2 py-1.5 text-left font-normal">dari ↓ ke →</th>
            {table.routers.map((id) => (
              <th key={id} className="px-2 py-1.5 font-normal">{id}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.routers.map((x) => (
            <tr key={x} className="border-t border-border">
              <th className="px-2 py-1.5 text-left font-bold">{x}</th>
              {table.routers.map((y) => {
                const cell = table.cells[x][y];
                return (
                  <td
                    key={`${y}-${fmt(cell.cost)}-${cell.next}`}
                    className={`px-2 py-1.5 ${x === y ? "text-muted-foreground" : ""} ${cell.changed ? `${styles.flash} font-bold text-emerald-700 dark:text-emerald-300` : ""} ${
                      !Number.isFinite(cell.cost) && x !== y ? "text-muted-foreground" : ""
                    }`}
                  >
                    {x === y ? "0" : Number.isFinite(cell.cost) ? `${cell.cost}` : "∞"}
                    {cell.next && x !== y ? <span className="text-muted-foreground"> ({cell.next})</span> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ForwardingTable({ sim, step }: { sim: Simulation; step: Step }) {
  const rows = forwardingTable(sim.graph, step);
  return (
    <div className="overflow-hidden rounded-md border border-border">
      <div className="border-b border-border bg-muted px-2 py-1.5 text-xs text-muted-foreground">
        Tabel forwarding {sim.graph.source} (terbentuk dari hasil di atas)
      </div>
      <table className="w-full border-collapse text-center font-mono text-[12px]">
        <thead className="text-muted-foreground">
          <tr>
            <th className="px-2 py-1 text-left font-normal">Tujuan</th>
            <th className="px-2 py-1 font-normal">Biaya</th>
            <th className="px-2 py-1 font-normal">Next hop</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.dest}-${fmt(row.cost)}-${row.nextHop}`} className="border-t border-border">
              <td className="px-2 py-1 text-left font-bold">{row.dest}</td>
              <td className={`px-2 py-1 ${styles.pop}`}>{fmt(row.cost)}</td>
              <td className="px-2 py-1">{row.nextHop ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const TONE_CLASS: Record<Tone, string> = {
  active: "border-sky-500 bg-sky-50 text-foreground dark:bg-sky-400/10",
  update: "border-emerald-500 bg-emerald-50 text-foreground dark:bg-emerald-400/10",
  danger: "border-red-500 bg-red-50 text-foreground dark:bg-red-400/10",
};

export default function ShortestPathLab({ embed = false }: { embed?: boolean }) {
  const [algorithm, setAlgorithm] = useState<Algorithm>("dijkstra");
  const [negativeCycle, setNegativeCycle] = useState(false);
  const [dvScenario, setDvScenario] = useState<DvScenario>("converge");
  const [poison, setPoison] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);

  const sim = useMemo(
    () => buildSimulation({ algorithm, negativeCycle, dvScenario, poison }),
    [algorithm, negativeCycle, dvScenario, poison],
  );
  const lastIndex = sim.steps.length - 1;
  const step = sim.steps[Math.min(cursor, lastIndex)];

  useEffect(() => {
    setCursor(0);
    setPlaying(false);
  }, [sim]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setCursor((c) => {
        if (c >= lastIndex) {
          setPlaying(false);
          return c;
        }
        return c + 1;
      });
    }, 2300 / speed);
    return () => window.clearInterval(id);
  }, [playing, speed, lastIndex]);

  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!embed || !root.current || window.parent === window) return;
    const element = root.current;
    const report = () => window.parent.postMessage({ type: "lab-height", height: element.getBoundingClientRect().height }, window.location.origin);
    const observer = new ResizeObserver(report);
    observer.observe(element);
    report();
    return () => observer.disconnect();
  }, [embed]);

  const buttonClass = "h-9 rounded-md border border-border px-3.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";
  const context = CONTEXT[algorithm];
  const destination = sim.destination;

  return (
    <div ref={root} className={embed ? "p-3" : "mx-auto max-w-[1300px] p-4 md:p-6"}>
      {!embed && (
        <header className="mb-4">
          <h1 className="font-heading text-2xl text-foreground">Simulator Rute Terpendek: Dijkstra, Bellman-Ford, Distance Vector</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Tiga algoritma yang dipakai router untuk memilih jalur. Jalankan otomatis atau maju satu langkah; setiap angka di tabel muncul dari perhitungan di graf.
          </p>
        </header>
      )}

      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-md border border-border bg-muted/40 p-3">
        <div role="tablist" aria-label="Algoritma" className="flex overflow-hidden rounded-md border border-border">
          {ALGORITHMS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={algorithm === item.id}
              title={item.hint}
              onClick={() => setAlgorithm(item.id)}
              className={`h-9 px-3.5 text-sm font-medium ${algorithm === item.id ? "bg-foreground text-background" : "bg-background text-foreground hover:bg-muted"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {algorithm === "bellman-ford" && (
          <label className="flex h-9 cursor-pointer items-center gap-2 text-sm text-foreground">
            <input type="checkbox" checked={negativeCycle} onChange={(e) => setNegativeCycle(e.target.checked)} className="h-4 w-4 accent-foreground" />
            Aktifkan negative cycle (B→C = −10)
          </label>
        )}
        {algorithm === "distance-vector" && (
          <>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Skenario
              <select value={dvScenario} onChange={(e) => setDvScenario(e.target.value as DvScenario)} className="h-9 rounded-md border border-border bg-background px-2.5 text-sm text-foreground">
                {DV_SCENARIOS.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="flex h-9 cursor-pointer items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={poison} onChange={(e) => setPoison(e.target.checked)} className="h-4 w-4 accent-foreground" />
              Poisoned reverse
            </label>
          </>
        )}
        <label className="ml-auto flex flex-col gap-1 text-xs text-muted-foreground">
          Kecepatan {speed.toFixed(1)}×
          <input type="range" min={0.5} max={3} step={0.5} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="h-9 w-32 accent-foreground" />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => (cursor >= lastIndex ? (setCursor(0), setPlaying(true)) : setPlaying((p) => !p))} className={`${buttonClass} bg-foreground text-background`}>
          {playing ? "Jeda" : cursor >= lastIndex ? "Putar ulang" : cursor > 0 ? "Lanjutkan" : "Jalankan"}
        </button>
        <button type="button" onClick={() => { setPlaying(false); setCursor((c) => Math.max(0, c - 1)); }} disabled={cursor === 0} className={`${buttonClass} bg-background`}>
          Mundur
        </button>
        <button type="button" onClick={() => { setPlaying(false); setCursor((c) => Math.min(lastIndex, c + 1)); }} disabled={cursor >= lastIndex} className={`${buttonClass} bg-background`}>
          Maju
        </button>
        <button type="button" onClick={() => { setPlaying(false); setCursor(0); }} className={`${buttonClass} bg-background`}>
          Ulangi dari awal
        </button>
        <input
          type="range"
          min={0}
          max={lastIndex}
          value={Math.min(cursor, lastIndex)}
          onChange={(e) => { setPlaying(false); setCursor(Number(e.target.value)); }}
          aria-label="Posisi langkah"
          className="mx-2 h-9 min-w-32 flex-1 accent-foreground"
        />
        <span className="font-mono text-xs text-muted-foreground">langkah {cursor + 1}/{sim.steps.length}</span>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <GraphView graph={sim.graph} step={step} index={cursor} speed={speed} dest={destination} />
          <p className="-mt-1 text-xs text-muted-foreground">
            {destination
              ? `Angka di bawah simpul: jarak router itu menuju ${destination}, menurut tabelnya sendiri. Titik biru adalah vektor yang dikirim antar router.`
              : "Angka di bawah simpul: D(v) saat ini. Titik oranye membawa perbandingan sepanjang link yang sedang diperiksa."}
          </p>
          <div className={`rounded-md border-l-4 p-3 ${TONE_CLASS[step.tone]}`} aria-live="polite">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{step.phase}</p>
            <h2 className="mt-0.5 text-base font-semibold text-foreground">{step.title}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-foreground/90">{step.body}</p>
            <p className="mt-2 break-words rounded border border-border bg-background/70 px-2.5 py-1.5 font-mono text-[12px] text-foreground">{step.formula}</p>
            {step.result && <p className="mt-2 text-sm font-semibold text-foreground">{step.result}</p>}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          {algorithm === "dijkstra" && <DijkstraTable step={step} graph={sim.graph} />}
          {algorithm === "bellman-ford" && <BellmanFordTable step={step} />}
          {algorithm === "distance-vector" && <DistanceVectorTable step={step} />}
          {algorithm !== "distance-vector" && !(step.table.type === "bf" && step.table.edges.some((e) => e.status === "cycle")) && (
            <ForwardingTable sim={sim} step={step} />
          )}

          <div className="overflow-hidden rounded-md border border-border">
            <div className="border-b border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground">Pseudocode</div>
            <div className="py-1.5 font-mono text-[12px] leading-5">
              {sim.pseudo.map((line) => {
                const active = step.code.includes(line.id);
                return (
                  <div
                    key={line.id}
                    style={{ paddingLeft: 12 + line.indent * 18 }}
                    className={`border-l-4 py-0.5 pr-3 ${
                      active
                        ? step.tone === "danger"
                          ? "border-red-500 bg-red-50 dark:bg-red-400/10"
                          : step.tone === "update"
                            ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-400/10"
                            : "border-sky-500 bg-sky-50 dark:bg-sky-400/10"
                        : "border-transparent text-muted-foreground"
                    }`}
                  >
                    {line.text}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <section className="mt-4 rounded-md border border-border p-4">
        <h2 className="text-sm font-semibold text-foreground">{context.title}</h2>
        <div className="mt-1.5 max-w-4xl space-y-2 text-[13px] leading-relaxed text-muted-foreground">
          {context.body.map((paragraph) => (
            <p key={paragraph.slice(0, 24)}>{paragraph}</p>
          ))}
        </div>
      </section>

      <p className="mt-3 max-w-4xl text-xs leading-relaxed text-muted-foreground">
        Semua nilai dihitung oleh program yang diuji terhadap Floyd-Warshall, jadi hasilnya dapat dipercaya. Yang disederhanakan: pertukaran vektor dibuat serentak per putaran (jaringan nyata mengirim berkala dan tidak serentak), dan RIP di sini memakai biaya link, bukan hanya jumlah hop.
      </p>
    </div>
  );
}
