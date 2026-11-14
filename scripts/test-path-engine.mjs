#!/usr/bin/env node
// Checks the routing lab engine against independent implementations: every
// distance Dijkstra, Bellman-Ford and the distance-vector run produce is
// compared with Floyd-Warshall / plain Bellman-Ford written here, and the
// count-to-infinity behaviour is checked against the known RIP outcome.
// Run: node scripts/test-path-engine.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  cache.set(file, mod);
  const localRequire = (spec) => load(join(dirname(file), `${spec.replace(/^\.\//, "")}.ts`));
  new Function("exports", "require", "module", outputText)(mod.exports, localRequire, mod);
  return mod.exports;
}
const graphs = load(join(root, "src/lib/labs/path-graphs.ts"));
const engine = load(join(root, "src/lib/labs/path-engine.ts"));

let passed = 0;
const test = (name, fn) => {
  try {
    fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (error) {
    console.error(`FAIL  ${name}\n${error.stack}`);
    process.exitCode = 1;
  }
};

const INF = Infinity;
/** All-pairs shortest distances by Floyd-Warshall, honouring direction and a removed edge. */
function floyd(graph, without) {
  const ids = graph.nodes.map((n) => n.id);
  const d = Object.fromEntries(ids.map((a) => [a, Object.fromEntries(ids.map((b) => [b, a === b ? 0 : INF]))]));
  for (const e of graph.edges) {
    if (e.id === without) continue;
    d[e.u][e.v] = Math.min(d[e.u][e.v], e.w);
    if (!graph.directed) d[e.v][e.u] = Math.min(d[e.v][e.u], e.w);
  }
  for (const k of ids) for (const i of ids) for (const j of ids) if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
  return d;
}
const last = (sim) => sim.steps[sim.steps.length - 1];

test("Dijkstra's final distances equal Floyd-Warshall from the source", () => {
  const sim = engine.buildDijkstra(graphs.NETWORK);
  const truth = floyd(graphs.NETWORK)[graphs.NETWORK.source];
  for (const n of graphs.NETWORK.nodes) assert.equal(last(sim).nodes[n.id].dist, truth[n.id], n.id);
});

test("Dijkstra finds R1 → R3 → R5 → R6 = 8 and keeps the first route on the tie at R5", () => {
  const sim = engine.buildDijkstra(graphs.NETWORK);
  assert.deepEqual(last(sim).path, ["R1", "R3", "R5", "R6"]);
  assert.equal(last(sim).nodes.R6.dist, 8);
  assert.equal(last(sim).nodes.R5.prev, "R3");
  const equal = sim.steps.find((s) => s.focus?.kind === "equal");
  assert.ok(equal, "a tie must show up in the run");
});

test("Dijkstra settles routers in non-decreasing distance order", () => {
  const sim = engine.buildDijkstra(graphs.NETWORK);
  const chosen = sim.steps.filter((s) => s.kind === "choose").map((s) => s.formula.match(/= (\d+)\s+→/)[1]).map(Number);
  assert.deepEqual(chosen, [...chosen].sort((a, b) => a - b));
  assert.equal(chosen.length, 5);
});

test("Dijkstra only ever lowers a distance, and a settled router never changes", () => {
  const sim = engine.buildDijkstra(graphs.NETWORK);
  const seen = {};
  for (const step of sim.steps) {
    for (const [id, view] of Object.entries(step.nodes)) {
      if (seen[id] !== undefined) assert.ok(view.dist <= seen[id] + 1e-9, `${id} rose from ${seen[id]} to ${view.dist}`);
      seen[id] = view.dist;
    }
  }
  const settledAt = {};
  for (const step of sim.steps) for (const [id, view] of Object.entries(step.nodes)) {
    if (view.role === "settled" || view.role === "source") settledAt[id] ??= view.dist;
    else if (view.role === "current" && settledAt[id] !== undefined) assert.equal(view.dist, settledAt[id]);
  }
});

test("Dijkstra's table grows one row per router and ends with every cell dashed", () => {
  const table = last(engine.buildDijkstra(graphs.NETWORK)).table;
  assert.equal(table.rows.length, 6);
  assert.deepEqual(table.rows.at(-1).nset.length, 6);
  for (const cell of Object.values(table.rows.at(-1).cells)) assert.equal(cell.kind, "dash");
});

test("Bellman-Ford matches Floyd-Warshall on the negative-edge graph and finds A → C → D → B → E = −2", () => {
  const graph = graphs.negativeGraph(false);
  const sim = engine.buildBellmanFord(graph);
  const truth = floyd(graph)[graph.source];
  for (const n of graph.nodes) assert.equal(last(sim).nodes[n.id].dist, truth[n.id], n.id);
  assert.deepEqual(last(sim).path, ["A", "C", "D", "B", "E"]);
  assert.equal(last(sim).nodes.E.dist, -2);
  assert.equal(last(sim).kind, "final");
});

test("Bellman-Ford stops early once a whole pass changes nothing", () => {
  const sim = engine.buildBellmanFord(graphs.negativeGraph(false));
  assert.ok(sim.steps.some((s) => s.kind === "early"));
  const passes = sim.steps.filter((s) => s.kind === "pass").length;
  assert.ok(passes < 4, `ran ${passes} passes`);
});

test("Bellman-Ford reports the negative cycle when B → C is −10, and stops", () => {
  const sim = engine.buildBellmanFord(graphs.negativeGraph(true));
  assert.ok(sim.steps.some((s) => s.kind === "cycle"));
  assert.match(last(sim).result, /Negative cycle/);
  assert.equal(last(sim).path, undefined);
  assert.equal(sim.steps.filter((s) => s.kind === "pass").length, 4, "all V − 1 passes still run");
});

test("Bellman-Ford marks no negative cycle in the normal graph", () => {
  assert.ok(!engine.buildBellmanFord(graphs.negativeGraph(false)).steps.some((s) => s.kind === "cycle"));
});

const cellsOf = (sim) => last(sim).table.cells;
const followNextHops = (cells, from, to) => {
  let node = from;
  let total = 0;
  for (let hops = 0; hops < 20 && node !== to; hops += 1) {
    const route = cells[node][to];
    if (!route.next) return null;
    total += graphs.NETWORK.edges.find((e) => (e.u === node && e.v === route.next) || (e.v === node && e.u === route.next)).w;
    node = route.next;
  }
  return node === to ? total : null;
};

test("distance vector converges to the all-pairs shortest distances", () => {
  const sim = engine.buildDistanceVector("converge", false);
  const truth = floyd(graphs.NETWORK);
  const cells = cellsOf(sim);
  for (const x of graphs.NETWORK.nodes) for (const y of graphs.NETWORK.nodes) assert.equal(cells[x.id][y.id].cost, truth[x.id][y.id], `${x.id}→${y.id}`);
});

test("distance vector: following next hops reaches every destination at exactly the advertised cost", () => {
  const cells = cellsOf(engine.buildDistanceVector("converge", false));
  for (const x of graphs.NETWORK.nodes) for (const y of graphs.NETWORK.nodes) {
    if (x.id === y.id) continue;
    assert.equal(followNextHops(cells, x.id, y.id), cells[x.id][y.id].cost, `${x.id}→${y.id}`);
  }
});

test("distance vector needs rounds, not just one, and ends with a round that changes nothing", () => {
  const sim = engine.buildDistanceVector("converge", false);
  const updates = sim.steps.filter((s) => s.kind === "dv-update").length;
  assert.ok(updates >= 2);
  assert.equal(last(sim).kind, "dv-converged");
});

test("after R2–R5 fails, tables converge to the shortest paths of the remaining network", () => {
  const sim = engine.buildDistanceVector("failure", false);
  const truth = floyd(graphs.NETWORK, "R2-R5");
  const cells = cellsOf(sim);
  for (const x of graphs.NETWORK.nodes) for (const y of graphs.NETWORK.nodes) assert.equal(cells[x.id][y.id].cost, truth[x.id][y.id], `${x.id}→${y.id}`);
  assert.deepEqual(last(sim).brokenEdges, ["R2-R5"]);
});

test("count-to-infinity: without poisoned reverse R2's distance to R1 climbs by 2 every two rounds up to 16", () => {
  const sim = engine.buildDistanceVector("count", false);
  const series = sim.steps.filter((s) => s.kind === "dv-update" || s.kind === "dv-fail").map((s) => s.table.cells.R2.R1.cost);
  assert.equal(series[0], 3, "R2 first believes R1 is 3 away, through R3");
  for (let i = 1; i < series.length; i += 1) assert.ok(series[i] >= series[i - 1], "never decreases while counting up");
  assert.ok(sim.steps.some((s) => s.table.cells?.R2?.R1?.cost === 15 || s.table.cells?.R3?.R1?.cost === 15));
  assert.equal(last(sim).table.cells.R2.R1.cost, INF);
  assert.equal(last(sim).table.cells.R3.R1.cost, INF);
  assert.ok(sim.steps.filter((s) => s.kind === "dv-send").length >= 12, "takes many rounds");
});

test("count-to-infinity: with poisoned reverse R2 learns R1 is unreachable immediately", () => {
  const sim = engine.buildDistanceVector("count", true);
  const fail = sim.steps.find((s) => s.kind === "dv-fail");
  assert.equal(fail.table.cells.R2.R1.cost, INF);
  assert.ok(sim.steps.filter((s) => s.kind === "dv-send").length <= 3);
  assert.equal(last(sim).table.cells.R3.R1.cost, INF);
});

test("no finite cost ever reaches RIP's infinity of 16", () => {
  for (const scenario of ["converge", "failure", "count"]) for (const poison of [false, true]) {
    for (const step of engine.buildDistanceVector(scenario, poison).steps) {
      for (const row of Object.values(step.table.cells)) for (const c of Object.values(row)) assert.ok(!Number.isFinite(c.cost) || c.cost < 16);
    }
  }
});

test("forwardingTable names the router a packet leaves through", () => {
  const sim = engine.buildDijkstra(graphs.NETWORK);
  const table = engine.forwardingTable(graphs.NETWORK, last(sim));
  const entry = Object.fromEntries(table.map((r) => [r.dest, r]));
  assert.equal(entry.R6.nextHop, "R3");
  assert.equal(entry.R2.nextHop, "R2");
  assert.equal(entry.R5.cost, 6);
});

test("link geometry keeps lines clear of the node circles", () => {
  for (const g of [graphs.NETWORK, graphs.negativeGraph(false), graphs.LINE]) for (const e of g.edges) {
    const geo = graphs.edgeGeometry(g, e);
    const u = graphs.nodeOf(g, e.u);
    assert.ok(Math.hypot(geo.a.x - u.x, geo.a.y - u.y) >= graphs.NODE_RADIUS);
  }
});

console.log(`\n${passed} checks passed${process.exitCode ? ", some FAILED" : ""}`);
