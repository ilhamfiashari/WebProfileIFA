import {
  type GraphDef,
  type GraphEdge,
  LINE,
  NETWORK,
  type NodeId,
  firstHop,
  negativeGraph,
  outgoing,
  pathTo,
} from "./path-graphs";

/**
 * Step-by-step runs of the three algorithms the lab explains:
 *  - Dijkstra, as a link-state router (OSPF, IS-IS) runs it on its own map;
 *  - Bellman-Ford, the centralised algorithm that also copes with negative links;
 *  - distance vector (RIP), Bellman-Ford spread over routers that only talk to
 *    their neighbours, including the count-to-infinity problem.
 * Every number shown on screen comes out of these functions; the page only draws it.
 */

export type Role = "idle" | "source" | "settled" | "current" | "inspect";
export type NodeView = { dist: number; prev: NodeId | null; role: Role };
export type FocusKind = "scan" | "better" | "worse" | "equal" | "cycle";
export type Focus = { edge: string; from: NodeId; to: NodeId; kind: FocusKind; candidate: number; old: number };
export type Message = { from: NodeId; to: NodeId; edge: string; label: string; poisoned: boolean };
export type PseudoLine = { id: string; text: string; indent: number };

export type DijkstraCell = { kind: "dash" } | { kind: "value"; dist: number; prev: NodeId | null; changed: boolean };
export type DijkstraRow = { nset: NodeId[]; cells: Record<NodeId, DijkstraCell | null> };
export type BfEdgeStatus = "pending" | "current" | "better" | "worse" | "cycle";
export type DvCell = { cost: number; next: NodeId | null; changed: boolean };

export type Table =
  | { type: "dijkstra"; rows: DijkstraRow[]; active: number; chosen?: { row: number; node: NodeId }; written?: { row: number; node: NodeId } }
  | {
      type: "bf";
      pass: number;
      passes: number;
      extra: boolean;
      nodes: { id: NodeId; dist: number; prev: NodeId | null; changed: boolean }[];
      edges: { id: string; label: string; status: BfEdgeStatus }[];
    }
  | { type: "dv"; routers: NodeId[]; round: number; infinity: number; poison: boolean; cells: Record<NodeId, Record<NodeId, DvCell>> };

export type Step = {
  kind: string;
  phase: string;
  title: string;
  body: string;
  formula: string;
  code: string[];
  tone: "active" | "update" | "danger";
  nodes: Record<NodeId, NodeView>;
  focus?: Focus;
  messages?: Message[];
  brokenEdges?: string[];
  path?: NodeId[];
  table: Table;
  /** The final line under the graph once the run has finished. */
  result?: string;
};

export type Algorithm = "dijkstra" | "bellman-ford" | "distance-vector";
export type Simulation = { algorithm: Algorithm; graph: GraphDef; steps: Step[]; pseudo: PseudoLine[]; destination?: NodeId };

export const INF = Number.POSITIVE_INFINITY;
export const RIP_INFINITY = 16;
export const fmt = (n: number) => (Number.isFinite(n) ? String(n).replace("-", "−") : "∞");
const clone = <T>(value: T): T => structuredClone(value);
const index = (graph: GraphDef) => new Map(graph.nodes.map((node, i) => [node.id, i]));

// ----------------------------------------------------------------------------
// Dijkstra
// ----------------------------------------------------------------------------

export const DIJKSTRA_PSEUDO: PseudoLine[] = [
  { id: "init-nset", text: "N′ = {sumber}", indent: 0 },
  { id: "init-for", text: "for all nodes v:", indent: 0 },
  { id: "init-adj", text: "if v adjacent to sumber:", indent: 1 },
  { id: "init-set", text: "D(v) = c(sumber, v);  p(v) = sumber", indent: 2 },
  { id: "init-inf", text: "else  D(v) = ∞", indent: 1 },
  { id: "find-min", text: "do  find w ∉ N′ with D(w) minimum", indent: 0 },
  { id: "add-w", text: "add w to N′", indent: 1 },
  { id: "update", text: "for each v adjacent to w, v ∉ N′:", indent: 1 },
  { id: "min", text: "D(v) = min( D(v), D(w) + c(w,v) )", indent: 2 },
  { id: "until", text: "until all nodes in N′", indent: 0 },
];

export function buildDijkstra(graph: GraphDef): Simulation {
  const order = index(graph);
  const ids = graph.nodes.map((n) => n.id);
  const source = graph.source;
  const dist: Record<NodeId, number> = Object.fromEntries(ids.map((id) => [id, id === source ? 0 : INF]));
  const prev: Record<NodeId, NodeId | null> = Object.fromEntries(ids.map((id) => [id, null]));
  const settled = new Set<NodeId>([source]);
  const rows: DijkstraRow[] = [{ nset: [source], cells: Object.fromEntries(ids.map((id) => [id, null])) }];
  const steps: Step[] = [];

  const views = (current?: NodeId, inspect?: NodeId): Record<NodeId, NodeView> =>
    Object.fromEntries(
      ids.map((id) => {
        const role: Role = id === inspect ? "inspect" : id === current ? "current" : id === source ? "source" : settled.has(id) ? "settled" : "idle";
        return [id, { dist: dist[id], prev: prev[id], role }];
      }),
    );

  const push = (step: Omit<Step, "nodes" | "table" | "tone"> & { tone?: Step["tone"]; current?: NodeId; inspect?: NodeId; table?: Partial<Extract<Table, { type: "dijkstra" }>> }) => {
    const { current, inspect, table, ...rest } = step;
    steps.push(
      clone({
        tone: "active" as const,
        ...rest,
        nodes: views(current, inspect),
        table: { type: "dijkstra" as const, rows, active: rows.length - 1, ...table },
      }),
    );
  };

  const cell = (row: number, id: NodeId, value: DijkstraCell) => {
    rows[row].cells[id] = value;
  };
  const neighbours = (id: NodeId) => outgoing(graph, id).sort((a, b) => order.get(a.to)! - order.get(b.to)!);

  push({
    kind: "init",
    phase: "Inisialisasi",
    title: `Mulai dari ${source}`,
    body: `${source} adalah router yang sedang menghitung. Ia sudah punya peta seluruh jaringan (hasil flooding LSA), tetapi belum tahu rute terbaik ke siapa pun. N′ berisi ${source}, jaraknya ke dirinya sendiri 0.`,
    formula: `N′ = {${source}},  D(${source}) = 0`,
    code: ["init-nset"],
    current: source,
  });

  // Row 0: the source's direct links, one by one.
  const direct = neighbours(source);
  for (const { edge, to } of direct) {
    push({
      kind: "scan",
      phase: "Inisialisasi",
      title: `Periksa link ${source} → ${to}`,
      body: `${to} bertetangga langsung dengan ${source}. Biaya link ini ${edge.w}.`,
      formula: `c(${source},${to}) = ${edge.w}`,
      code: ["init-for", "init-adj"],
      current: source,
      inspect: to,
      focus: { edge: edge.id, from: source, to, kind: "scan", candidate: edge.w, old: INF },
    });
    dist[to] = edge.w;
    prev[to] = source;
    cell(0, to, { kind: "value", dist: edge.w, prev: source, changed: true });
    push({
      kind: "write",
      phase: "Inisialisasi",
      title: `D(${to}) = ${edge.w}`,
      body: `Nilai ${to} dicatat di baris 0: jarak ${edge.w}, lewat ${source}.`,
      formula: `D(${to}) = ${edge.w},  p(${to}) = ${source}`,
      code: ["init-set"],
      tone: "update",
      current: source,
      inspect: to,
      focus: { edge: edge.id, from: source, to, kind: "better", candidate: edge.w, old: INF },
      table: { written: { row: 0, node: to } },
    });
  }
  const unreachableNow = ids.filter((id) => id !== source && rows[0].cells[id] === null);
  if (unreachableNow.length > 0) {
    for (const id of unreachableNow) cell(0, id, { kind: "value", dist: INF, prev: null, changed: true });
    push({
      kind: "write",
      phase: "Inisialisasi",
      title: `${unreachableNow.join(", ")} belum terjangkau`,
      body: `Tidak ada link langsung dari ${source} ke ${unreachableNow.join(", ")}, jadi jaraknya sementara tak hingga.`,
      formula: unreachableNow.map((id) => `D(${id}) = ∞`).join(",  "),
      code: ["init-inf"],
      tone: "update",
      current: source,
    });
  }

  let loop = 0;
  for (;;) {
    const candidates = ids.filter((id) => !settled.has(id) && Number.isFinite(dist[id]));
    if (candidates.length === 0) break;
    loop += 1;
    const w = candidates.reduce((best, id) => (dist[id] < dist[best] ? id : best), candidates[0]);
    const active = rows.length - 1;
    push({
      kind: "choose",
      phase: `Putaran ${loop}`,
      title: `Pilih ${w}: jarak terkecil`,
      body: `Di antara router yang belum final, ${w} punya D paling kecil (${fmt(dist[w])}). Tidak mungkin ada rute lain yang lebih pendek ke ${w}, karena semua biaya link positif.`,
      formula: `min{ ${candidates.map((id) => `D(${id})=${fmt(dist[id])}`).join(", ")} } = ${fmt(dist[w])}  →  ${w}`,
      code: ["find-min"],
      current: w,
      table: { chosen: { row: active, node: w } },
    });

    settled.add(w);
    const previousRow = rows[rows.length - 1];
    const next: DijkstraRow = { nset: [...previousRow.nset, w], cells: {} };
    for (const id of ids) {
      if (next.nset.includes(id)) next.cells[id] = { kind: "dash" };
      else {
        const old = previousRow.cells[id];
        next.cells[id] = old && old.kind === "value" ? { ...old, changed: false } : old;
      }
    }
    rows.push(next);
    push({
      kind: "settle",
      phase: `Putaran ${loop}`,
      title: `${w} masuk N′`,
      body: `Jarak ke ${w} kini final. Baris baru dibuat dan nilai kandidat lain disalin dulu; hanya yang berubah yang akan ditulis ulang.`,
      formula: `N′ = {${next.nset.join(", ")}}`,
      code: ["add-w"],
      tone: "update",
      current: w,
    });

    for (const { edge, to } of neighbours(w)) {
      if (settled.has(to)) continue;
      const candidate = dist[w] + edge.w;
      const old = dist[to];
      const kind: FocusKind = candidate < old ? "better" : candidate === old ? "equal" : "worse";
      push({
        kind: "scan",
        phase: `Putaran ${loop}`,
        title: `Periksa ${w} → ${to}`,
        body: `Kalau paket ke ${to} lewat ${w}, jaraknya D(${w}) + c(${w},${to}) = ${fmt(dist[w])} + ${edge.w} = ${fmt(candidate)}. Bandingkan dengan nilai ${to} yang sekarang: ${fmt(old)}.`,
        formula: `${fmt(dist[w])} + ${edge.w} = ${fmt(candidate)}   vs   D(${to}) = ${fmt(old)}`,
        code: ["update", "min"],
        current: w,
        inspect: to,
        focus: { edge: edge.id, from: w, to, kind: "scan", candidate, old },
      });
      if (kind === "better") {
        dist[to] = candidate;
        prev[to] = w;
        cell(rows.length - 1, to, { kind: "value", dist: candidate, prev: w, changed: true });
      }
      push({
        kind: kind === "better" ? "write" : "keep",
        phase: `Putaran ${loop}`,
        title:
          kind === "better"
            ? `D(${to}) turun menjadi ${fmt(candidate)}`
            : kind === "equal"
              ? `${to} tetap ${fmt(old)}: jalur lama sama bagusnya`
              : `${to} tetap ${fmt(old)}: jalur ini lebih panjang`,
        body:
          kind === "better"
            ? `${fmt(candidate)} < ${fmt(old)}, jadi rute ke ${to} sekarang lewat ${w}. Router ${to} mencatat ${w} sebagai predecessor.`
            : kind === "equal"
              ? `Hasilnya sama (${fmt(candidate)}). Router tidak berpindah rute tanpa alasan, jadi predecessor lama (${prev[to]}) dipertahankan. Di jaringan nyata inilah titik ECMP: kedua jalur bisa dipakai bersamaan.`
              : `${fmt(candidate)} tidak lebih kecil dari ${fmt(old)}. Nilai lama dipertahankan.`,
        formula:
          kind === "better"
            ? `D(${to}) = min(${fmt(old)}, ${fmt(candidate)}) = ${fmt(candidate)},  p(${to}) = ${w}`
            : `D(${to}) = min(${fmt(old)}, ${fmt(candidate)}) = ${fmt(old)}`,
        code: kind === "better" ? ["min"] : ["update", "min"],
        tone: kind === "better" ? "update" : "active",
        current: w,
        inspect: to,
        focus: { edge: edge.id, from: w, to, kind, candidate, old },
        table: kind === "better" ? { written: { row: rows.length - 1, node: to } } : {},
      });
    }
  }

  const path = pathTo(prev, source, graph.target);
  push({
    kind: "final",
    phase: "Selesai",
    title: `Jalur terpendek ${source} → ${graph.target}`,
    body: `Semua router sudah di N′. Ikuti predecessor dari ${graph.target} mundur sampai ${source}, lalu balik urutannya. Router ${source} hanya perlu mengingat router pertama di jalur itu: itulah yang masuk ke tabel forwarding-nya.`,
    formula: path ? `${path.join(" → ")}  =  ${fmt(dist[graph.target])}` : `${graph.target} tidak terjangkau`,
    code: ["until"],
    tone: "update",
  });
  steps[steps.length - 1].path = path ?? undefined;
  steps[steps.length - 1].result = path
    ? `Jalur ${path.join(" → ")}, biaya ${fmt(dist[graph.target])}. Router ${source} meneruskan paket tujuan ${graph.target} lewat ${firstHop(prev, source, graph.target)}.`
    : undefined;
  return { algorithm: "dijkstra", graph, steps, pseudo: DIJKSTRA_PSEUDO };
}

// ----------------------------------------------------------------------------
// Bellman-Ford
// ----------------------------------------------------------------------------

export const BF_PSEUDO: PseudoLine[] = [
  { id: "init-source", text: "dist[sumber] = 0", indent: 0 },
  { id: "init-others", text: "dist[lainnya] = ∞", indent: 0 },
  { id: "for-pass", text: "for i = 1 to V − 1:", indent: 0 },
  { id: "for-edge", text: "for each edge (u, v, w):", indent: 1 },
  { id: "if-relax", text: "if dist[u] + w < dist[v]:", indent: 2 },
  { id: "update-dist", text: "dist[v] = dist[u] + w", indent: 3 },
  { id: "update-prev", text: "prev[v] = u", indent: 3 },
  { id: "early", text: "if tidak ada yang berubah: break", indent: 1 },
  { id: "extra-for", text: "for each edge (u, v, w):   # pass tambahan", indent: 0 },
  { id: "extra-if", text: "if dist[u] + w < dist[v]:", indent: 1 },
  { id: "neg-cycle", text: "return NEGATIVE CYCLE", indent: 2 },
];

export function buildBellmanFord(graph: GraphDef): Simulation {
  const ids = graph.nodes.map((n) => n.id);
  const source = graph.source;
  const dist: Record<NodeId, number> = Object.fromEntries(ids.map((id) => [id, id === source ? 0 : INF]));
  const prev: Record<NodeId, NodeId | null> = Object.fromEntries(ids.map((id) => [id, null]));
  const edges = graph.edges;
  const passes = ids.length - 1;
  const steps: Step[] = [];
  let status: Record<string, BfEdgeStatus> = {};
  let changedNodes = new Set<NodeId>();
  let currentPass = 0;
  let extra = false;

  const push = (step: Omit<Step, "nodes" | "table" | "tone"> & { tone?: Step["tone"]; inspect?: NodeId; current?: NodeId }) => {
    const { inspect, current, ...rest } = step;
    steps.push(
      clone({
        tone: "active" as const,
        ...rest,
        nodes: Object.fromEntries(
          ids.map((id) => [id, { dist: dist[id], prev: prev[id], role: (id === inspect ? "inspect" : id === current ? "current" : id === source ? "source" : "idle") as Role }]),
        ),
        table: {
          type: "bf" as const,
          pass: currentPass,
          passes,
          extra,
          nodes: ids.map((id) => ({ id, dist: dist[id], prev: prev[id], changed: changedNodes.has(id) })),
          edges: edges.map((edge) => ({ id: edge.id, label: `${edge.u} → ${edge.v}  (${fmt(edge.w)})`, status: status[edge.id] ?? "pending" })),
        },
      }),
    );
  };

  push({
    kind: "init",
    phase: "Inisialisasi",
    title: "Semua jarak ∞ kecuali sumber",
    body: `${source} adalah sumber: jaraknya 0. Router lain belum diketahui. Bellman-Ford tidak memilih router tertentu; ia akan memeriksa semua ${edges.length} link berulang kali.`,
    formula: `dist[${source}] = 0,  dist[lainnya] = ∞`,
    code: ["init-source", "init-others"],
    current: source,
  });

  let negativeCycle = false;
  let finishedEarly = false;
  for (let pass = 1; pass <= passes; pass += 1) {
    currentPass = pass;
    status = {};
    changedNodes = new Set();
    push({
      kind: "pass",
      phase: `Pass ${pass}`,
      title: `Pass ${pass} dari ${passes}`,
      body: `Kali ini semua link diperiksa satu per satu, dengan urutan tetap. Hasil perbaikan di tengah pass langsung dipakai link berikutnya.`,
      formula: `V − 1 = ${passes} pass paling banyak`,
      code: ["for-pass"],
    });
    let updates = 0;
    for (const edge of edges) {
      const candidate = Number.isFinite(dist[edge.u]) ? dist[edge.u] + edge.w : INF;
      const old = dist[edge.v];
      const better = Number.isFinite(candidate) && candidate < old;
      status[edge.id] = "current";
      push({
        kind: "relax-scan",
        phase: `Pass ${pass}`,
        title: `Relax ${edge.u} → ${edge.v}`,
        body: Number.isFinite(dist[edge.u])
          ? `Jarak lewat ${edge.u}: dist[${edge.u}] + w = ${fmt(dist[edge.u])} + (${fmt(edge.w)}) = ${fmt(candidate)}. Nilai ${edge.v} sekarang ${fmt(old)}.`
          : `${edge.u} belum terjangkau (jaraknya ∞), jadi link ini belum bisa memperbaiki apa pun.`,
        formula: `${fmt(dist[edge.u])} + (${fmt(edge.w)}) = ${fmt(candidate)}   vs   dist[${edge.v}] = ${fmt(old)}`,
        code: ["for-edge", "if-relax"],
        current: edge.u,
        inspect: edge.v,
        focus: { edge: edge.id, from: edge.u, to: edge.v, kind: "scan", candidate, old },
      });
      if (better) {
        dist[edge.v] = candidate;
        prev[edge.v] = edge.u;
        changedNodes.add(edge.v);
        updates += 1;
      }
      status[edge.id] = better ? "better" : "worse";
      push({
        kind: better ? "relax-update" : "relax-keep",
        phase: `Pass ${pass}`,
        title: better ? `dist[${edge.v}] turun menjadi ${fmt(candidate)}` : `${edge.v} tidak berubah`,
        body: better
          ? `${fmt(candidate)} < ${fmt(old)}. Rute terbaik ke ${edge.v} sekarang lewat ${edge.u}.`
          : `${fmt(candidate)} tidak lebih kecil dari ${fmt(old)}, atau ${edge.u} belum terjangkau.`,
        formula: better ? `dist[${edge.v}] = ${fmt(candidate)},  prev[${edge.v}] = ${edge.u}` : `dist[${edge.v}] tetap ${fmt(old)}`,
        code: better ? ["if-relax", "update-dist", "update-prev"] : ["for-edge", "if-relax"],
        tone: better ? "update" : "active",
        current: edge.u,
        inspect: edge.v,
        focus: { edge: edge.id, from: edge.u, to: edge.v, kind: better ? "better" : "worse", candidate, old },
      });
    }
    if (updates === 0) {
      push({
        kind: "early",
        phase: `Pass ${pass}`,
        title: `Pass ${pass} tidak mengubah apa pun: berhenti lebih awal`,
        body: `Kalau satu pass penuh tidak memperbaiki satu nilai pun, pass berikutnya juga tidak akan. Tidak perlu menyelesaikan ${passes} pass. Inilah optimasi yang dipakai implementasi nyata.`,
        formula: `0 perubahan pada pass ${pass}`,
        code: ["early"],
        tone: "update",
      });
      finishedEarly = true;
      break;
    }
    push({
      kind: "pass-end",
      phase: `Pass ${pass}`,
      title: `Pass ${pass} selesai: ${updates} nilai membaik`,
      body: `Setelah pass ke-${pass}, semua rute dengan paling banyak ${pass} link sudah pasti benar.`,
      formula: `rute ≤ ${pass} link: final`,
      code: ["for-pass"],
    });
  }

  extra = true;
  status = {};
  changedNodes = new Set();
  push({
    kind: "check",
    phase: "Cek negative cycle",
    title: "Satu pass tambahan: cari negative cycle",
    body: finishedEarly
      ? "Pass terakhir tadi sudah tidak mengubah apa-apa, jadi tidak ada negative cycle yang terjangkau. Satu pemeriksaan tambahan tetap dijalankan sebagai pembuktian."
      : `Setelah V − 1 pass, semua rute sederhana sudah final. Kalau masih ada link yang bisa diperbaiki, berarti ada siklus bobot negatif yang membuat jarak bisa turun tanpa batas.`,
    formula: "masih ada edge yang bisa direlaksasi?",
    code: ["extra-for"],
  });
  for (const edge of edges) {
    const candidate = Number.isFinite(dist[edge.u]) ? dist[edge.u] + edge.w : INF;
    const can = Number.isFinite(candidate) && candidate < dist[edge.v];
    if (can) negativeCycle = true;
    status[edge.id] = can ? "cycle" : "worse";
    push({
      kind: can ? "cycle" : "check-ok",
      phase: "Cek negative cycle",
      title: can ? `${edge.u} → ${edge.v} MASIH bisa diperbaiki` : `${edge.u} → ${edge.v} aman`,
      body: can
        ? `${fmt(dist[edge.u])} + (${fmt(edge.w)}) = ${fmt(candidate)} < ${fmt(dist[edge.v])}. Setelah V − 1 pass hal ini tidak boleh terjadi: ada negative cycle.`
        : `Link ${edge.u} → ${edge.v} tidak bisa memperbaiki nilai lagi.`,
      formula: `${fmt(dist[edge.u])} + (${fmt(edge.w)}) = ${fmt(candidate)}  ${can ? "<" : "≥"}  dist[${edge.v}] = ${fmt(dist[edge.v])}`,
      code: can ? ["extra-for", "extra-if", "neg-cycle"] : ["extra-for", "extra-if"],
      tone: can ? "danger" : "active",
      current: edge.u,
      inspect: edge.v,
      focus: { edge: edge.id, from: edge.u, to: edge.v, kind: can ? "cycle" : "worse", candidate, old: dist[edge.v] },
    });
    if (can) break;
  }

  if (negativeCycle) {
    push({
      kind: "final",
      phase: "Selesai",
      title: "Negative cycle terdeteksi",
      body: "Jarak terpendek tidak terdefinisi: setiap putaran mengelilingi siklus itu menurunkan biaya. Algoritma berhenti dan melaporkannya. Dijkstra tidak punya cara mendeteksi ini; ia akan memberi jawaban yang salah tanpa memberi tanda.",
      formula: "dist[·] masih bisa turun setelah V − 1 pass",
      code: ["neg-cycle"],
      tone: "danger",
    });
    steps[steps.length - 1].result = "Negative cycle terjangkau dari sumber: jarak terpendek tidak ada.";
  } else {
    const path = pathTo(prev, source, graph.target);
    push({
      kind: "final",
      phase: "Selesai",
      title: `Jalur terpendek ${source} → ${graph.target}`,
      body: `Tidak ada negative cycle, jadi dist[] adalah jarak terpendek sesungguhnya. Ikuti prev[] dari ${graph.target} mundur ke ${source}, lalu balik urutannya.`,
      formula: path ? `${path.join(" → ")}  =  ${fmt(dist[graph.target])}` : `${graph.target} tidak terjangkau`,
      code: [],
      tone: "update",
    });
    steps[steps.length - 1].path = path ?? undefined;
    steps[steps.length - 1].result = path ? `Jalur ${path.join(" → ")}, total ${fmt(dist[graph.target])}.` : undefined;
  }
  return { algorithm: "bellman-ford", graph, steps, pseudo: BF_PSEUDO };
}

// ----------------------------------------------------------------------------
// Distance vector (RIP)
// ----------------------------------------------------------------------------

export const DV_PSEUDO: PseudoLine[] = [
  { id: "init", text: "D(x,y) = c(x,y) untuk tetangga langsung, lainnya ∞", indent: 0 },
  { id: "send", text: "tiap router mengirim vektor D(x,·) ke tetangganya", indent: 0 },
  { id: "recv", text: "router x menerima vektor D(v,·) dari tetangga v", indent: 0 },
  { id: "bf", text: "D(x,y) = min over v { c(x,v) + D(v,y) }", indent: 1 },
  { id: "changed", text: "if D(x,·) berubah: kirim vektor baru", indent: 1 },
  { id: "poison", text: "poisoned reverse: iklankan ∞ ke tetangga next-hop", indent: 1 },
  { id: "fail", text: "link putus: rute lewat link itu → ∞, hitung ulang", indent: 0 },
];

export type DvScenario = "converge" | "failure" | "count";

type DvRoute = { cost: number; next: NodeId | null };
type DvVector = Record<NodeId, number>;

function runDistanceVector(graph: GraphDef, scenario: DvScenario, poison: boolean): Simulation {
  const ids = graph.nodes.map((n) => n.id);
  const dest = graph.source;
  const steps: Step[] = [];
  const failedEdgeId = scenario === "failure" ? "R2-R5" : scenario === "count" ? "R1-R2" : null;
  const failed = new Set<string>();

  const linkCost = (x: NodeId, y: NodeId): number => {
    const edge = graph.edges.find((e) => (e.u === x && e.v === y) || (e.u === y && e.v === x));
    return !edge || failed.has(edge.id) ? INF : edge.w;
  };
  const neighbours = (x: NodeId) => ids.filter((y) => y !== x && Number.isFinite(linkCost(x, y)));

  const table: Record<NodeId, Record<NodeId, DvRoute>> = {};
  const heard: Record<NodeId, Record<NodeId, DvVector | null>> = {};
  for (const x of ids) {
    table[x] = {};
    heard[x] = {};
    for (const y of ids) {
      const c = x === y ? 0 : linkCost(x, y);
      table[x][y] = { cost: c, next: x === y ? null : Number.isFinite(c) ? y : null };
      if (x !== y) heard[x][y] = null;
    }
  }

  /** Bellman-Ford equation for one router, from what it has heard. Ties keep the route it already has. */
  const recompute = (x: NodeId) => {
    for (const y of ids) {
      if (y === x) continue;
      let best: DvRoute = { cost: INF, next: null };
      const current = table[x][y];
      for (const v of neighbours(x)) {
        const known = v === y ? 0 : heard[x][v]?.[y];
        if (known === undefined || known === null || !Number.isFinite(known)) continue;
        const total = linkCost(x, v) + known;
        const keepsCurrent = current.next === v && total === best.cost;
        if (total < best.cost || (keepsCurrent && best.next !== current.next)) best = { cost: total, next: v };
      }
      // On a tie the existing route wins.
      if (best.next !== current.next && current.next && Number.isFinite(linkCost(x, current.next))) {
        const v = current.next;
        const known = v === y ? 0 : heard[x][v]?.[y];
        if (known !== undefined && known !== null && Number.isFinite(known) && linkCost(x, v) + known === best.cost) {
          best = { cost: best.cost, next: v };
        }
      }
      if (best.cost >= RIP_INFINITY) best = { cost: INF, next: null };
      table[x][y] = best;
    }
  };

  const snapshotCells = (changed: Set<string>) => {
    const cells: Record<NodeId, Record<NodeId, DvCell>> = {};
    for (const x of ids) {
      cells[x] = {};
      for (const y of ids) cells[x][y] = { cost: table[x][y].cost, next: table[x][y].next, changed: changed.has(`${x}|${y}`) };
    }
    return cells;
  };
  const same = (a: DvRoute, b: DvRoute) => a.cost === b.cost && a.next === b.next;
  const advertise = (x: NodeId, to: NodeId): DvVector => {
    const vector: DvVector = {};
    for (const y of ids) {
      vector[y] = poison && y !== to && table[x][y].next === to ? INF : table[x][y].cost;
    }
    return vector;
  };

  let round = 0;
  const push = (step: Omit<Step, "nodes" | "table" | "tone"> & { tone?: Step["tone"]; changed?: Set<string> }) => {
    const { changed, ...rest } = step;
    steps.push(
      clone({
        tone: "active" as const,
        ...rest,
        brokenEdges: [...failed],
        nodes: Object.fromEntries(
          ids.map((id) => {
            const route = table[id][dest];
            return [id, { dist: id === dest ? 0 : route.cost, prev: route.next, role: (id === dest ? "source" : "idle") as Role }];
          }),
        ),
        table: { type: "dv" as const, routers: ids, round, infinity: RIP_INFINITY, poison, cells: snapshotCells(changed ?? new Set()) },
      }),
    );
  };

  /** One synchronous exchange. Returns the cells that changed, or null when nothing did. */
  const exchange = (): { changed: Set<string>; messages: Message[] } => {
    round += 1;
    const messages: Message[] = [];
    const delivered: { to: NodeId; from: NodeId; vector: DvVector }[] = [];
    for (const x of ids) {
      for (const v of neighbours(x)) {
        const vector = advertise(x, v);
        const edge = graph.edges.find((e) => (e.u === x && e.v === v) || (e.u === v && e.v === x))!;
        messages.push({ from: x, to: v, edge: edge.id, label: "vektor", poisoned: Object.values(vector).some((c, i) => !Number.isFinite(c) && Number.isFinite(table[x][ids[i]].cost)) });
        delivered.push({ to: v, from: x, vector });
      }
    }
    const before = Object.fromEntries(ids.map((x) => [x, { ...table[x] }]));
    for (const d of delivered) heard[d.to][d.from] = d.vector;
    const changed = new Set<string>();
    for (const x of ids) {
      recompute(x);
      for (const y of ids) if (!same(before[x][y], table[x][y])) changed.add(`${x}|${y}`);
    }
    return { changed, messages };
  };

  const converge = (limit: number, narrate: boolean) => {
    for (let i = 0; i < limit; i += 1) {
      const { changed, messages } = exchange();
      if (narrate) {
        push({
          kind: "dv-send",
          phase: `Putaran ${round}`,
          title: `Putaran ${round}: semua router saling kirim vektor`,
          body: poison
            ? "Setiap router mengirim isi tabelnya ke semua tetangga, serentak. Untuk rute yang justru lewat tetangga itu, ia mengiklankan ∞ (poisoned reverse)."
            : "Setiap router mengirim isi tabelnya (jarak ke semua tujuan) ke semua tetangga, serentak. Tidak ada router yang melihat peta penuh; hanya ringkasan dari tetangga.",
          formula: "D(x,·) dikirim ke tiap tetangga v",
          code: poison ? ["send", "poison"] : ["send"],
          messages,
          changed: new Set(),
        });
        const count = changed.size;
        push({
          kind: count ? "dv-update" : "dv-converged",
          phase: `Putaran ${round}`,
          title: count ? `Putaran ${round}: ${count} entri berubah` : `Putaran ${round}: tidak ada yang berubah`,
          body: count
            ? "Tiap router menghitung ulang dengan persamaan Bellman-Ford memakai vektor tetangganya. Sel yang berubah ditandai hijau."
            : "Tidak ada satu entri pun yang berubah, jadi tidak ada vektor baru untuk dikirim. Jaringan sudah konvergen.",
          formula: "D(x,y) = min over v { c(x,v) + D(v,y) }",
          code: count ? ["recv", "bf", "changed"] : ["bf"],
          tone: count ? "update" : "active",
          changed,
        });
      }
      if (changed.size === 0) return true;
    }
    return false;
  };

  if (scenario === "converge") {
    push({
      kind: "init",
      phase: "Inisialisasi",
      title: "Tiap router hanya tahu tetangga langsungnya",
      body: "Tidak ada router yang punya peta jaringan. Masing-masing hanya tahu biaya link ke tetangganya sendiri; tujuan lain bernilai ∞. Angka di atas simpul adalah jarak masing-masing router menuju R1, menurut tabel router itu sendiri.",
      formula: "D(x,y) = c(x,y) bila bertetangga, selain itu ∞",
      code: ["init"],
    });
    const done = converge(30, true);
    steps[steps.length - 1].result = done ? `Konvergen setelah ${round - 1} putaran yang mengubah tabel.` : "Belum konvergen.";
  } else {
    // Start from a converged network, silently, then break a link.
    converge(30, false);
    round = 0;
    push({
      kind: "init",
      phase: "Kondisi awal",
      title: "Jaringan sudah konvergen",
      body: `Semua router punya rute benar ke semua tujuan. Angka di atas simpul adalah jarak tiap router menuju ${dest}. Sebentar lagi satu link akan putus.`,
      formula: "semua tabel stabil",
      code: ["init"],
    });
    const edge = graph.edges.find((e) => e.id === failedEdgeId)!;
    failed.add(edge.id);
    for (const x of [edge.u, edge.v]) {
      const other = x === edge.u ? edge.v : edge.u;
      heard[x][other] = null;
    }
    const before = Object.fromEntries(ids.map((x) => [x, { ...table[x] }]));
    for (const x of [edge.u, edge.v]) {
      for (const y of ids) if (y !== x && table[x][y].next === (x === edge.u ? edge.v : edge.u)) table[x][y] = { cost: INF, next: null };
      recompute(x);
    }
    const changed = new Set<string>();
    for (const x of ids) for (const y of ids) if (!same(before[x][y], table[x][y])) changed.add(`${x}|${y}`);
    push({
      kind: "dv-fail",
      phase: "Link putus",
      title: `Link ${edge.u}–${edge.v} putus`,
      body: `Hanya ${edge.u} dan ${edge.v} yang tahu, karena mereka kehilangan tetangga. Keduanya membuang rute lewat link itu, lalu langsung menghitung ulang dari vektor tetangga lain yang pernah mereka terima. Vektor itu bisa saja sudah basi.`,
      formula: `c(${edge.u},${edge.v}) = ∞`,
      code: ["fail", "bf"],
      tone: "danger",
      changed,
    });
    const done = converge(scenario === "count" ? 40 : 30, true);
    const final = steps[steps.length - 1];
    if (scenario === "count") {
      const route = table.R2[dest];
      final.result = done
        ? poison
          ? `Dengan poisoned reverse, R2 langsung tahu ${dest} tidak terjangkau: ${round - 1} putaran saja.`
          : `Baru konvergen setelah ${round - 1} putaran. Nilai ke ${dest} naik 2 setiap dua putaran sampai mencapai ${RIP_INFINITY}, yaitu batas "tak hingga" pada RIP.`
        : `Belum konvergen; R2 masih menganggap ${dest} berjarak ${fmt(route.cost)}.`;
    } else {
      final.result = done ? `Jaringan konvergen kembali setelah ${round - 1} putaran yang mengubah tabel.` : "Belum konvergen.";
    }
  }
  return { algorithm: "distance-vector", graph, steps, pseudo: DV_PSEUDO, destination: dest };
}

export function buildDistanceVector(scenario: DvScenario, poison: boolean): Simulation {
  return runDistanceVector(scenario === "count" ? LINE : NETWORK, scenario, poison);
}

/** What the source router would install: destination, cost, next hop. */
export function forwardingTable(graph: GraphDef, step: Step) {
  const prev = Object.fromEntries(graph.nodes.map((n) => [n.id, step.nodes[n.id].prev]));
  return graph.nodes
    .filter((n) => n.id !== graph.source)
    .map((n) => ({
      dest: n.id,
      cost: step.nodes[n.id].dist,
      nextHop: Number.isFinite(step.nodes[n.id].dist) ? firstHop(prev, graph.source, n.id) : null,
    }));
}

export function buildSimulation(options: { algorithm: Algorithm; negativeCycle?: boolean; dvScenario?: DvScenario; poison?: boolean }): Simulation {
  if (options.algorithm === "dijkstra") return buildDijkstra(NETWORK);
  if (options.algorithm === "bellman-ford") return buildBellmanFord(negativeGraph(Boolean(options.negativeCycle)));
  return buildDistanceVector(options.dvScenario ?? "converge", Boolean(options.poison));
}

export type { GraphEdge };
