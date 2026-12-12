#!/usr/bin/env node
// Checks the routing lab: static routes, RIP, OSPF and BGP, the CLI that
// configures them, and the control-plane messages they produce.
// Run: node scripts/test-routing.mjs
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
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const mod = { exports: {} };
  cache.set(file, mod);
  const localRequire = (spec) => load(join(dirname(file), `${spec.replace(/^\.\//, "")}.ts`));
  new Function("exports", "require", "module", outputText)(mod.exports, localRequire, mod);
  return mod.exports;
}
const cli = load(join(root, "src/lib/labs/net-cli.ts"));
const rs = load(join(root, "src/lib/labs/routing-scenarios.ts"));
const route = load(join(root, "src/lib/labs/route-sim.ts"));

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

const term = (net, dev) => {
  const session = cli.newSession(dev);
  return { session, run: (line) => cli.execute(net, session, line), out: (line) => cli.execute(net, session, line).lines };
};
const fresh = (id) => {
  const net = rs.ROUTING[id].build();
  rs.configureHosts(id, net);
  return net;
};
const task = (lab, id) => rs.ROUTING[lab].tasks.find((t) => t.id === id);
const solved = (id, optional = true) => {
  const net = fresh(id);
  rs.solveRouting(id, net, optional);
  return net;
};
const oks = (net, from, to, n = 4) => net.ping(from, to, n).iterations.map((i) => i.ok);
const rib = (net, id) => net.devices[id].rib;
const find = (net, id, prefix, proto) => rib(net, id).filter((e) => `${e.net}/${e.prefix}` === prefix && (!proto || e.proto === proto));
const cut = (net, a, b) => {
  const link = net.links.find((l) => [l.a.dev, l.b.dev].includes(a) && [l.a.dev, l.b.dev].includes(b));
  link.cut = !link.cut;
  return route.reconverge(net);
};

// ---- the topology --------------------------------------------------------------------

test("topology: 3 routers, 3 switches, 6 PCs and a triangle of /30 links", () => {
  const net = fresh("static");
  const kinds = Object.values(net.devices).reduce((m, d) => ({ ...m, [d.kind]: (m[d.kind] ?? 0) + 1 }), {});
  assert.deepEqual(kinds, { router: 3, switch: 3, pc: 6 });
  assert.equal(net.links.filter((l) => net.devices[l.a.dev].kind === "router" && net.devices[l.b.dev].kind === "router").length, 3);
});

test("with no routing, a router knows only its connected networks and LAN1 cannot reach LAN3", () => {
  const net = fresh("static");
  assert.deepEqual(rib(net, "R1").map((e) => `${e.proto} ${e.net}/${e.prefix}`), ["C 10.0.12.0/30", "C 10.0.13.0/30", "C 172.16.1.0/24"]);
  assert.equal(oks(net, "PC1", "172.16.3.11").some(Boolean), false);
  const first = net.ping("PC1", "172.16.3.11", 1).iterations[0];
  assert.equal(first.failure, "unreachable");
  assert.equal(first.from, "172.16.1.1");
});

test("a LAN host can reach its own gateway and its LAN neighbour before any routing", () => {
  const net = fresh("static");
  assert.equal(oks(net, "PC1", "172.16.1.1", 2).every(Boolean), true);
  assert.equal(oks(net, "PC1", "172.16.1.12", 2).every(Boolean), true);
});

// ---- static --------------------------------------------------------------------------

test("static: with routes on all three routers every PC reaches every PC, with TTL 126 on the direct R1-R3 path", () => {
  const net = solved("static");
  for (const [from, to] of [["PC1", "172.16.3.11"], ["PC3", "172.16.1.11"], ["PC6", "172.16.2.12"], ["PC2", "172.16.3.12"]]) {
    assert.equal(oks(net, from, to, 4).every(Boolean), true, `${from} -> ${to}`);
  }
  assert.equal(net.ping("PC1", "172.16.3.11", 1).iterations[0].ttl, 126);
});

test("static: a transit router holds the first packet for ARP, so the first ping already works", () => {
  const net = fresh("static");
  rs.solveRouting("static", net);
  net.clearCaches();
  assert.deepEqual(oks(net, "PC1", "172.16.3.11", 3), [true, true, true]);
});

test("static: show ip route prints S routes with [1/0] and the next hop", () => {
  const net = solved("static");
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("show ip route");
  assert.ok(out.includes("S        172.16.2.0/24 [1/0] via 10.0.12.2"));
  assert.ok(out.includes("S        172.16.3.0/24 [1/0] via 10.0.13.2"));
  assert.ok(out.includes("C        172.16.1.0/24 is directly connected, GigabitEthernet0/0"));
  assert.ok(out.some((l) => l.includes("172.16.0.0/16 is variably subnetted, 4 subnets, 2 masks")));
});

test("static: a missing return route breaks the ping even though the request arrives", () => {
  const net = fresh("static");
  const t1 = term(net, "R1");
  for (const l of ["enable", "configure terminal", "ip route 172.16.3.0 255.255.255.0 10.0.13.2", "end"]) t1.out(l);
  assert.equal(oks(net, "PC1", "172.16.3.11", 3).some(Boolean), false);
  const r3 = term(net, "R3");
  for (const l of ["enable", "configure terminal", "ip route 172.16.1.0 255.255.255.0 10.0.13.1", "end"]) r3.out(l);
  assert.equal(oks(net, "PC1", "172.16.3.11", 3).every(Boolean), true);
});

test("static: cutting R1-R3 blackholes traffic without a backup, and the floating route takes over when it exists", () => {
  const plain = fresh("static");
  for (const task of rs.ROUTING.static.tasks.filter((t) => !t.optional)) {
    const t = term(plain, task.device);
    for (const c of task.commands) t.out(c);
  }
  cut(plain, "R1", "R3");
  assert.equal(oks(plain, "PC1", "172.16.3.11", 3).some(Boolean), false);
  const net = solved("static");
  cut(net, "R1", "R3");
  assert.equal(find(net, "R1", "172.16.3.0/24")[0].nextHop, "10.0.12.2");
  assert.equal(find(net, "R1", "172.16.3.0/24")[0].ad, 200);
  assert.equal(oks(net, "PC1", "172.16.3.11", 3).every(Boolean), true);
  assert.equal(net.ping("PC1", "172.16.3.11", 1).iterations[0].ttl, 125);
});

test("static: a floating route stays out of the table while the better route exists", () => {
  const net = solved("static");
  assert.equal(find(net, "R1", "172.16.3.0/24").length, 1);
  assert.equal(find(net, "R1", "172.16.3.0/24")[0].ad, 1);
});

test("static: a route to a next hop nobody can reach is not installed", () => {
  const net = fresh("static");
  const t = term(net, "R1");
  for (const l of ["enable", "configure terminal", "ip route 172.16.3.0 255.255.255.0 10.9.9.9", "end"]) t.out(l);
  assert.equal(find(net, "R1", "172.16.3.0/24").length, 0);
});

test("static: longest prefix wins, so a /24 beats a default route", () => {
  const net = solved("static");
  const t = term(net, "R1");
  for (const l of ["enable", "configure terminal", "ip route 0.0.0.0 0.0.0.0 10.0.12.2", "end"]) t.out(l);
  assert.equal(find(net, "R1", "0.0.0.0/0")[0].nextHop, "10.0.12.2");
  assert.equal(net.ping("PC1", "172.16.3.11", 1).iterations[0].ttl, 126);
  assert.ok(t.out("show ip route").includes("Gateway of last resort is 10.0.12.2 to network 0.0.0.0"));
});

test("static: ip route rejects a network address with host bits", () => {
  const net = fresh("static");
  const t = term(net, "R1");
  for (const l of ["enable", "configure terminal"]) t.out(l);
  assert.deepEqual(t.out("ip route 172.16.3.5 255.255.255.0 10.0.13.2"), ["%Inconsistent address and mask"]);
});

test("traceroute from a PC lists each router's incoming address", () => {
  const net = solved("static");
  const out = term(net, "PC1").out("tracert 172.16.3.11");
  assert.ok(out.some((l) => l.includes("1") && l.endsWith("172.16.1.1")));
  assert.ok(out.some((l) => l.endsWith("10.0.13.2")));
  assert.ok(out.some((l) => l.endsWith("172.16.3.11")));
  assert.ok(out.includes("Trace complete."));
});

// ---- RIP -------------------------------------------------------------------------------

test("RIP: after RIPv2 on all three, the LANs reach each other with metrics 1 and 2", () => {
  const net = solved("rip");
  assert.equal(oks(net, "PC1", "172.16.3.11", 4).every(Boolean), true);
  assert.equal(oks(net, "PC3", "172.16.1.11", 4).every(Boolean), true);
  const e = find(net, "R1", "172.16.3.0/24", "R");
  assert.equal(e[0].ad, 120);
  assert.equal(e[0].metric, 1);
  assert.equal(e[0].nextHop, "10.0.13.2");
  assert.equal(find(net, "R1", "172.16.2.0/24", "R")[0].metric, 1);
});

test("RIP: show ip route shows R routes with [120/1] and an age", () => {
  const net = solved("rip");
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("show ip route");
  assert.ok(out.some((l) => /^R {8}172\.16\.3\.0\/24 \[120\/1\] via 10\.0\.13\.2, \d\d:\d\d:\d\d, GigabitEthernet0\/2$/.test(l)));
  assert.ok(t.out("show ip route rip").every((l) => !l.startsWith("C ")));
});

test("RIP: update messages go out in rounds, split horizon keeps routes from going back", () => {
  const net = fresh("rip");
  const msgs = [];
  for (const id of ["R1", "R2", "R3"]) {
    const t = term(net, id);
    for (const c of task("rip", id).commands) {
      const r = t.run(c);
      if (r.proto) msgs.push(...r.proto.messages);
    }
  }
  assert.ok(msgs.length > 0);
  assert.ok(msgs.every((m) => m.proto === "RIP" && m.label === "RIPv2 update"));
  assert.ok(msgs.some((m) => m.detail.some((d) => d.includes("172.16.3.0/24  metric 1"))));
  const echoBack = msgs.filter((m) => m.from === "R2" && m.to === "R1" && m.detail.some((d) => d.includes("172.16.1.0/24")));
  assert.equal(echoBack.length, 0, "R2 must not advertise R1's LAN back to R1");
});

test("RIP: nothing happens until a neighbour also runs RIP", () => {
  const net = fresh("rip");
  const t = term(net, "R1");
  let sent = 0;
  for (const c of task("rip", "R1").commands) sent += t.run(c).proto?.messages.length ?? 0;
  assert.equal(sent, 0);
  assert.equal(find(net, "R1", "172.16.3.0/24").length, 0);
});

test("RIP v1 / auto-summary breaks the discontiguous LANs: summaries of 172.16.0.0/16 appear and some pings fail", () => {
  const net = fresh("rip");
  for (const id of ["R1", "R2", "R3"]) {
    const t = term(net, id);
    for (const c of ["enable", "configure terminal", "router rip", "version 2", "network 172.16.0.0", "network 10.0.0.0", "passive-interface gigabitethernet0/0", "end"]) t.out(c);
  }
  assert.ok(find(net, "R1", "172.16.0.0/16", "R").length > 0, "summary route installed");
  const results = ["172.16.2.11", "172.16.3.11", "172.16.2.12", "172.16.3.12"].map((to) => oks(net, "PC1", to, 3).every(Boolean));
  assert.ok(results.includes(false), "auto-summary must break at least one LAN");
  // the fix
  for (const id of ["R1", "R2", "R3"]) {
    const t = term(net, id);
    for (const c of ["enable", "configure terminal", "router rip", "no auto-summary", "end"]) t.out(c);
  }
  assert.equal(find(net, "R1", "172.16.0.0/16", "R").length, 0);
  assert.equal(["172.16.2.11", "172.16.3.11"].every((to) => oks(net, "PC1", to, 3).every(Boolean)), true);
});

test("RIP: cutting a cable makes the routes reconverge through the other router", () => {
  const net = solved("rip");
  const trace = cut(net, "R1", "R3");
  assert.ok(trace.messages.length > 0);
  const e = find(net, "R1", "172.16.3.0/24", "R");
  assert.equal(e[0].nextHop, "10.0.12.2");
  assert.equal(e[0].metric, 2);
  assert.equal(oks(net, "PC1", "172.16.3.11", 3).every(Boolean), true);
  const back = cut(net, "R1", "R3");
  assert.ok(back.messages.length > 0);
  assert.equal(find(net, "R1", "172.16.3.0/24", "R")[0].metric, 1);
});

test("RIP: show ip protocols names the version, the networks and the passive interface", () => {
  const net = solved("rip");
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("show ip protocols");
  assert.ok(out.includes('Routing Protocol is "rip"'));
  assert.ok(out.includes("  Automatic network summarization is not in effect"));
  assert.ok(out.includes("    172.16.0.0") && out.includes("    10.0.0.0"));
  assert.ok(out.includes("    GigabitEthernet0/0"));
});

// ---- OSPF ------------------------------------------------------------------------------

test("OSPF: adjacencies come up, every LAN is reachable, routes carry AD 110 and cost 2", () => {
  const net = solved("ospf", false);
  assert.equal(oks(net, "PC1", "172.16.3.11", 4).every(Boolean), true);
  assert.equal(oks(net, "PC4", "172.16.1.12", 4).every(Boolean), true);
  const e = find(net, "R1", "172.16.3.0/24", "O");
  assert.equal(e.length, 1);
  assert.equal(e[0].ad, 110);
  assert.equal(e[0].metric, 2);
  assert.equal(e[0].nextHop, "10.0.13.2");
});

test("OSPF: Hello, DBD and LSR/LSU messages appear in order when the second router joins", () => {
  const net = fresh("ospf");
  const t1 = term(net, "R1");
  for (const c of task("ospf", "R1").commands) t1.out(c);
  const t2 = term(net, "R2");
  const trace = { messages: [], logs: [] };
  const each = [];
  for (const c of task("ospf", "R2").commands) {
    const r = t2.run(c);
    if (r.proto) {
      each.push(r.proto);
      trace.messages.push(...r.proto.messages);
      trace.logs.push(...r.proto.logs);
    }
  }
  const titles = [...new Set(trace.messages.map((m) => m.phaseTitle))];
  assert.deepEqual(titles.slice(0, 3), ["OSPF · Hello", "OSPF · Database Description", "OSPF · LSR dan LSU"]);
  assert.ok(titles.some((x) => x.startsWith("OSPF · LSU banjir")));
  for (const one of each) {
    const phases = one.messages.map((m) => m.phase);
    assert.deepEqual(phases, [...phases].sort((a, b) => a - b));
  }
  const logs = trace.logs.flatMap((l) => l.lines).join("\n");
  assert.match(logs, /%OSPF-5-ADJCHG: Process 1, Nbr 1\.1\.1\.1 on GigabitEthernet0\/1 from LOADING to FULL, Loading Done/);
  assert.match(logs, /Nbr 2\.2\.2\.2 on GigabitEthernet0\/1 from LOADING to FULL/);
});

test("OSPF: show ip ospf neighbor lists FULL neighbours with the higher router-id as DR", () => {
  const net = solved("ospf", false);
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("show ip ospf neighbor");
  assert.equal(out[0], "Neighbor ID     Pri   State           Dead Time   Address         Interface");
  assert.ok(out.some((l) => l.startsWith("2.2.2.2") && l.includes("FULL/DR") && l.includes("10.0.12.2") && l.endsWith("GigabitEthernet0/1")));
  assert.ok(out.some((l) => l.startsWith("3.3.3.3") && l.includes("FULL/DR") && l.endsWith("GigabitEthernet0/2")));
  assert.ok(term(net, "R1").out("show ip ospf neighbor").includes("% Invalid input detected at '^' marker."), "privileged commands need enable");
});

test("OSPF: the passive LAN interface forms no adjacency but its network is still advertised", () => {
  const net = solved("ospf", false);
  assert.equal(net.devices.R1.state.ospfNbrs.every((n) => n.iface !== "GigabitEthernet0/0"), true);
  assert.equal(find(net, "R2", "172.16.1.0/24", "O").length >= 1, true);
});

test("OSPF: raising the cost of the direct R1-R3 link steers traffic through R2 (TTL 125)", () => {
  const net = solved("ospf", false);
  assert.equal(net.ping("PC1", "172.16.3.11", 1).iterations[0].ttl, 126);
  for (const id of ["R1", "R3"]) {
    const t = term(net, id);
    for (const c of ["enable", "configure terminal", "interface gigabitethernet0/2", "ip ospf cost 10", "end"]) t.out(c);
  }
  const e = find(net, "R1", "172.16.3.0/24", "O");
  assert.equal(e.length, 1);
  assert.equal(e[0].nextHop, "10.0.12.2");
  assert.equal(e[0].metric, 3);
  assert.equal(net.ping("PC1", "172.16.3.11", 1).iterations[0].ttl, 125);
});

test("OSPF: equal-cost paths are both installed (ECMP)", () => {
  const net = solved("ospf", false);
  for (const id of ["R1", "R3"]) {
    const t = term(net, id);
    for (const c of ["enable", "configure terminal", "interface gigabitethernet0/2", "ip ospf cost 2", "end"]) t.out(c);
  }
  assert.equal(find(net, "R1", "172.16.3.0/24", "O").length, 2);
  const out = (() => {
    const t = term(net, "R1");
    t.out("enable");
    return t.out("show ip route ospf");
  })();
  assert.ok(out.some((l) => /^O {8}172\.16\.3\.0\/24 \[110\/3\] via 10\.0\.1[23]\.[12], /.test(l)));
  assert.ok(out.some((l) => /^ {23}\[110\/3\] via 10\.0\.1[23]\.[12], /.test(l)));
});

test("OSPF: cutting a cable drops the adjacency, floods an LSU and reroutes", () => {
  const net = solved("ospf", false);
  const trace = cut(net, "R1", "R3");
  assert.ok(trace.messages.some((m) => m.label === "LSU"));
  const logs = trace.logs.flatMap((l) => l.lines).join("\n");
  assert.match(logs, /from FULL to DOWN, Neighbor Down: Interface down or detached/);
  assert.equal(find(net, "R1", "172.16.3.0/24", "O")[0].nextHop, "10.0.12.2");
  assert.equal(oks(net, "PC1", "172.16.3.11", 3).every(Boolean), true);
  const back = cut(net, "R1", "R3");
  assert.ok(back.messages.some((m) => m.label === "Hello"));
  assert.equal(find(net, "R1", "172.16.3.0/24", "O")[0].nextHop, "10.0.13.2");
});

test("OSPF: a router-id mismatch between the network statement and the area keeps routers apart", () => {
  const net = fresh("ospf");
  const t1 = term(net, "R1");
  for (const c of ["enable", "configure terminal", "router ospf 1", "network 10.0.12.0 0.0.0.3 area 0", "end"]) t1.out(c);
  const t2 = term(net, "R2");
  for (const c of ["enable", "configure terminal", "router ospf 1", "network 10.0.12.0 0.0.0.3 area 1", "end"]) t2.out(c);
  assert.equal(net.devices.R1.state.ospfNbrs.length, 0);
});

test("OSPF: show ip protocols and show ip ospf database print what IOS prints", () => {
  const net = solved("ospf", false);
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("show ip protocols");
  assert.ok(out.includes('Routing Protocol is "ospf 1"'));
  assert.ok(out.includes("  Router ID 1.1.1.1"));
  assert.ok(out.includes("    10.0.12.0 0.0.0.3 area 0"));
  const db = t.out("show ip ospf database");
  assert.ok(db.some((l) => l.startsWith("1.1.1.1") && l.includes("1.1.1.1")));
  assert.equal(db.filter((l) => /^\d+\.\d+\.\d+\.\d+ {9}\d+\.\d+\.\d+\.\d+/.test(l)).length, 3);
});

// ---- BGP -------------------------------------------------------------------------------

test("BGP: sessions establish, LANs are reachable, routes have AD 20 and a one-AS path", () => {
  const net = solved("bgp");
  assert.equal(oks(net, "PC1", "172.16.3.11", 4).every(Boolean), true);
  assert.equal(oks(net, "PC5", "172.16.2.11", 4).every(Boolean), true);
  const e = find(net, "R1", "172.16.3.0/24", "B");
  assert.equal(e.length, 1);
  assert.equal(e[0].ad, 20);
  assert.equal(e[0].nextHop, "10.0.13.2");
});

test("BGP: TCP, OPEN, KEEPALIVE and UPDATE messages come in that order", () => {
  const net = fresh("bgp");
  const trace = { messages: [], logs: [] };
  for (const id of ["R1", "R2"]) {
    const t = term(net, id);
    for (const c of task("bgp", id).commands) {
      const r = t.run(c);
      if (r.proto) {
        trace.messages.push(...r.proto.messages);
        trace.logs.push(...r.proto.logs);
      }
    }
  }
  const titles = [...new Set(trace.messages.map((m) => m.phaseTitle))];
  assert.deepEqual(titles.slice(0, 3), ["BGP · TCP port 179", "BGP · OPEN", "BGP · KEEPALIVE"]);
  assert.ok(titles.some((x) => x.startsWith("BGP · UPDATE")));
  const update = trace.messages.find((m) => m.label === "UPDATE");
  assert.ok(update.detail.some((d) => d.includes("NLRI 172.16.")));
  assert.match(trace.logs.flatMap((l) => l.lines).join("\n"), /%BGP-5-ADJCHANGE: neighbor 10\.0\.12\.[12] Up/);
});

test("BGP: show ip bgp lists the best path with *> and the longer AS path as a second row", () => {
  const net = solved("bgp");
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("show ip bgp");
  assert.ok(out[0].startsWith("BGP table version is"));
  assert.ok(out.some((l) => l.startsWith(" *>  172.16.1.0/24") && l.includes("0.0.0.0") && l.includes("32768") && l.endsWith("i")));
  assert.ok(out.some((l) => l.startsWith(" *>  172.16.3.0/24") && l.includes("10.0.13.2") && l.includes("65003 i")));
  assert.ok(out.some((l) => l.startsWith(" *   ") && l.includes("10.0.12.2") && l.includes("65002 65003 i")));
});

test("BGP: show ip bgp summary lists both neighbours Established with prefixes received", () => {
  const net = solved("bgp");
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("show ip bgp summary");
  assert.ok(out[0].startsWith("BGP router identifier 1.1.1.1, local AS number 65001"));
  const rows = out.filter((l) => /^10\.0\.1[23]\.2/.test(l));
  assert.equal(rows.length, 2);
  assert.ok(rows.every((l) => l.trimEnd().endsWith("2")), rows.join("\n"));
});

test("BGP: cutting R1-R3 moves R3's best path to the longer route through R2", () => {
  const net = solved("bgp");
  const trace = cut(net, "R1", "R3");
  assert.match(trace.logs.flatMap((l) => l.lines).join("\n"), /%BGP-5-ADJCHANGE: neighbor 10\.0\.13\.[12] Down Interface flap/);
  const e = find(net, "R3", "172.16.1.0/24", "B");
  assert.equal(e[0].nextHop, "10.0.23.1");
  const best = net.devices.R3.state.bgpTable.find((p) => p.net === "172.16.1.0" && p.best);
  assert.deepEqual(best.asPath, [65002, 65001]);
  assert.equal(oks(net, "PC5", "172.16.1.11", 3).every(Boolean), true);
  cut(net, "R1", "R3");
  assert.deepEqual(net.devices.R3.state.bgpTable.find((p) => p.net === "172.16.1.0" && p.best).asPath, [65001]);
});

test("BGP: a neighbour with the wrong remote-as stays in Active and no routes cross", () => {
  const net = fresh("bgp");
  const t1 = term(net, "R1");
  for (const c of ["enable", "configure terminal", "router bgp 65001", "neighbor 10.0.12.2 remote-as 65099", "network 172.16.1.0 mask 255.255.255.0", "end"]) t1.out(c);
  const t2 = term(net, "R2");
  for (const c of ["enable", "configure terminal", "router bgp 65002", "neighbor 10.0.12.1 remote-as 65001", "network 172.16.2.0 mask 255.255.255.0", "end"]) t2.out(c);
  assert.equal(net.devices.R1.state.bgpPeers[0].state, "Active");
  assert.equal(find(net, "R1", "172.16.2.0/24", "B").length, 0);
  t1.out("enable");
  const summary = t1.out("show ip bgp summary");
  assert.ok(summary.some((l) => l.startsWith("10.0.12.2") && l.trimEnd().endsWith("Active")));
});

test("BGP: network statement without a matching route announces nothing", () => {
  const net = fresh("bgp");
  const t1 = term(net, "R1");
  for (const c of ["enable", "configure terminal", "router bgp 65001", "neighbor 10.0.12.2 remote-as 65002", "network 172.16.0.0 mask 255.255.0.0", "end"]) t1.out(c);
  const t2 = term(net, "R2");
  for (const c of ["enable", "configure terminal", "router bgp 65002", "neighbor 10.0.12.1 remote-as 65001", "end"]) t2.out(c);
  assert.equal(find(net, "R2", "172.16.0.0/16", "B").length, 0);
});

test("BGP: a lower AD wins over a worse protocol for the same prefix (static beats BGP? no: eBGP 20 beats OSPF 110)", () => {
  const net = solved("bgp");
  for (const id of ["R1", "R2", "R3"]) {
    const t = term(net, id);
    for (const c of task("ospf", id).commands) t.out(c);
  }
  const e = find(net, "R1", "172.16.3.0/24");
  assert.equal(e.length, 1);
  assert.equal(e[0].proto, "B");
});

// ---- the CLI itself ---------------------------------------------------------------------

test("CLI: router config modes, prompt and exit behave like IOS", () => {
  const net = fresh("rip");
  const t = term(net, "R1");
  t.out("enable");
  t.out("configure terminal");
  t.out("router rip");
  assert.equal(cli.promptOf(net, t.session), "R1(config-router)#");
  t.out("exit");
  assert.equal(cli.promptOf(net, t.session), "R1(config)#");
  t.out("router ospf 1");
  assert.equal(cli.promptOf(net, t.session), "R1(config-router)#");
  t.out("end");
  assert.equal(cli.promptOf(net, t.session), "R1#");
});

test("CLI: abbreviations and caret errors work in router config mode", () => {
  const net = fresh("rip");
  const t = term(net, "R1");
  for (const c of ["en", "conf t", "router rip"]) t.out(c);
  t.out("ver 2");
  assert.equal(net.devices.R1.rip.version, 2);
  t.out("net 172.16.1.5");
  assert.deepEqual(net.devices.R1.rip.networks, ["172.16.0.0"]);
  const bad = t.out("netwrk 10.0.0.0");
  assert.equal(bad[bad.length - 1], "% Invalid input detected at '^' marker.");
  assert.deepEqual(t.out("network"), ["% Incomplete command."]);
});

test("CLI: OSPF-only commands are refused inside RIP and the other way round", () => {
  const net = fresh("rip");
  const t = term(net, "R1");
  for (const c of ["enable", "configure terminal", "router rip"]) t.out(c);
  assert.deepEqual(t.out("router-id 1.1.1.1"), ["% Invalid input detected at '^' marker."]);
  assert.deepEqual(t.out("network 10.0.12.0 0.0.0.3 area 0"), ["% Invalid input detected at '^' marker."]);
  assert.deepEqual(t.out("neighbor 10.0.12.2 remote-as 65002"), ["% Invalid input detected at '^' marker."]);
});

test("CLI: BGP refuses a second AS number", () => {
  const net = fresh("bgp");
  const t = term(net, "R1");
  for (const c of ["enable", "configure terminal", "router bgp 65001"]) t.out(c);
  t.out("exit");
  assert.deepEqual(t.out("router bgp 65002"), ["BGP is already running; AS is 65001"]);
});

test("CLI: show running-config includes the routing configuration", () => {
  const net = solved("ospf");
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("show running-config").join("\n");
  assert.match(out, /router ospf 1\n router-id 1\.1\.1\.1\n passive-interface GigabitEthernet0\/0\n network 172\.16\.1\.0 0\.0\.0\.255 area 0/);
  const stat = solved("static");
  const t2 = term(stat, "R1");
  t2.out("enable");
  assert.match(t2.out("show running-config").join("\n"), /ip route 172\.16\.2\.0 255\.255\.255\.0 10\.0\.12\.2\nip route 172\.16\.3\.0 255\.255\.255\.0 10\.0\.13\.2/);
});

test("CLI: no ip route and no router remove the configuration", () => {
  const net = solved("static");
  const t = term(net, "R1");
  for (const c of ["enable", "configure terminal", "no ip route 172.16.3.0 255.255.255.0 10.0.13.2"]) t.out(c);
  assert.equal(find(net, "R1", "172.16.3.0/24", "S").length, 0);
  const ospf = solved("ospf");
  const t2 = term(ospf, "R1");
  for (const c of ["enable", "configure terminal", "no router ospf 1"]) t2.out(c);
  assert.equal(find(ospf, "R1", "172.16.3.0/24").length, 0);
});

test("CLI: clear ip bgp * replays the session setup", () => {
  const net = solved("bgp");
  const t = term(net, "R1");
  t.out("enable");
  const r = t.run("clear ip bgp *");
  assert.ok(r.proto && r.proto.messages.some((m) => m.label === "OPEN"));
});

test("CLI: traceroute on a router follows the table, and ping from a router uses it too", () => {
  const net = solved("ospf");
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("traceroute 172.16.2.11");
  assert.ok(out.some((l) => l.includes("10.0.12.2")));
  assert.ok(out.some((l) => l.includes("172.16.2.11")));
  const ping = t.run("ping 172.16.3.11");
  assert.ok(ping.ping.iterations.length === 5);
  assert.ok(ping.ping.iterations.filter((i) => i.ok).length >= 4);
});

test("a second reconverge with nothing changed reports no messages", () => {
  const net = solved("ospf");
  assert.equal(route.reconverge(net).messages.length, 0);
  const bgp = solved("bgp");
  assert.equal(route.reconverge(bgp).messages.length, 0);
  const rip = solved("rip");
  assert.equal(route.reconverge(rip).messages.length, 0);
});

test("the VLAN labs' forwarding is unchanged for routers without a routing table", () => {
  const net = fresh("static");
  for (const r of ["R1", "R2", "R3"]) net.devices[r].rib = [];
  assert.equal(oks(net, "PC1", "172.16.1.1", 2).every(Boolean), true);
});


test("the PCs start blank and the first tasks of every lab set their addresses", () => {
  for (const id of Object.keys(rs.ROUTING)) {
    const net = rs.ROUTING[id].build();
    const pcs = Object.values(net.devices).filter((d) => d.kind === "pc");
    const expected = id === "bgp" ? 8 : 6;
    assert.equal(pcs.length, expected);
    assert.ok(pcs.every((p) => p.ip === ""));
    const first = rs.ROUTING[id].tasks.slice(0, expected);
    assert.deepEqual(first.map((t) => t.id), Array.from({ length: expected }, (_, i) => `PC${i + 1}-ip`));
    assert.ok(first.every((t) => !t.done(net)));
    rs.configureHosts(id, net);
    assert.ok(first.every((t) => t.done(net)));
  }
});

test("before the hosts are configured nothing pings, and the routers are untouched", () => {
  const net = rs.ROUTING.static.build();
  assert.equal(net.ping("PC1", "172.16.1.12", 1).error, "no-route");
  assert.equal(net.devices.R1.statics.length, 0);
});


// ---- iBGP ----------------------------------------------------------------------------------

const bgpWithoutNhs = () => {
  const net = fresh("bgp");
  for (const id of ["R1", "R4", "R2", "R3"]) {
    const t = term(net, id);
    for (const c of task("bgp", id).commands) t.out(c);
  }
  return net;
};

test("BGP lab: 4 routers, 4 switches, 8 PCs and three AS numbers, one of them with two routers", () => {
  const net = fresh("bgp");
  const kinds = Object.values(net.devices).reduce((m, d) => ({ ...m, [d.kind]: (m[d.kind] ?? 0) + 1 }), {});
  assert.deepEqual(kinds, { router: 4, switch: 4, pc: 8 });
  rs.solveRouting("bgp", net);
  const asns = Object.values(net.devices).filter((d) => d.kind === "router").map((r) => r.bgp.asn).sort();
  assert.deepEqual(asns, [65001, 65001, 65002, 65003]);
});

test("iBGP: R1 has two eBGP neighbours and one iBGP neighbour, all Established", () => {
  const net = bgpWithoutNhs();
  const peers = net.devices.R1.state.bgpPeers;
  assert.deepEqual(peers.map((p) => [p.ip, p.remoteAs, p.state]), [["10.0.12.2", 65002, "Established"], ["10.0.13.2", 65003, "Established"], ["10.0.14.2", 65001, "Established"]]);
  assert.equal(net.devices.R4.state.bgpPeers[0].state, "Established");
});

test("iBGP without next-hop-self: R4 holds the external routes in its BGP table but cannot use them", () => {
  const net = bgpWithoutNhs();
  const table = net.devices.R4.state.bgpTable;
  const lan3 = table.find((p) => p.net === "172.16.3.0");
  assert.equal(lan3.valid, false);
  assert.equal(lan3.best, false);
  assert.equal(lan3.nextHop, "10.0.13.2");
  assert.equal(lan3.ibgp, true);
  assert.equal(find(net, "R4", "172.16.3.0/24").length, 0);
  assert.equal(oks(net, "PC7", "172.16.3.11", 3).some(Boolean), false);
  // R1's own LAN is reachable: R1 uses its own address as the next hop for what it originates
  assert.equal(find(net, "R4", "172.16.1.0/24")[0].proto, "B");
  assert.equal(oks(net, "PC7", "172.16.1.11", 3).every(Boolean), true);
});

test("iBGP with next-hop-self: R4 reaches everything and the routes carry AD 200", () => {
  const net = bgpWithoutNhs();
  const t = term(net, "R1");
  for (const c of task("bgp", "nhs").commands) t.out(c);
  assert.equal(oks(net, "PC7", "172.16.3.11", 4).every(Boolean), true);
  assert.equal(oks(net, "PC8", "172.16.2.12", 4).every(Boolean), true);
  const e = find(net, "R4", "172.16.3.0/24")[0];
  assert.equal(e.ad, 200);
  assert.equal(e.nextHop, "10.0.14.1");
  const toLan4 = find(net, "R1", "172.16.4.0/24")[0];
  assert.equal(toLan4.ad, 200);
  assert.equal(toLan4.nextHop, "10.0.14.2");
  assert.equal(find(net, "R1", "172.16.3.0/24")[0].ad, 20);
});

test("iBGP keeps the AS_PATH unchanged, while eBGP prepends the sender's AS", () => {
  const net = solved("bgp");
  const lan3 = net.devices.R4.state.bgpTable.find((p) => p.net === "172.16.3.0" && p.best);
  assert.deepEqual(lan3.asPath, [65003]);
  const lan4AtR3 = net.devices.R3.state.bgpTable.find((p) => p.net === "172.16.4.0" && p.best);
  assert.deepEqual(lan4AtR3.asPath, [65001]);
  const lan4AtR2 = net.devices.R2.state.bgpTable.find((p) => p.net === "172.16.4.0" && p.best);
  assert.deepEqual(lan4AtR2.asPath, [65001]);
});

test("a route learned from iBGP is passed to eBGP neighbours but never to another iBGP neighbour", () => {
  const net = solved("bgp");
  // R1 learned 172.16.4.0 from R4 over iBGP and advertised it to R2 and R3
  assert.ok(net.devices.R2.state.bgpTable.some((p) => p.net === "172.16.4.0"));
  assert.ok(net.devices.R3.state.bgpTable.some((p) => p.net === "172.16.4.0"));
  // R4 learned R2's and R3's LANs over iBGP and must not send them anywhere
  const r1sees = net.devices.R1.state.bgpTable.filter((p) => p.peer === "10.0.14.2").map((p) => p.net);
  assert.deepEqual(r1sees, ["172.16.4.0"]);
});

test("show ip bgp marks iBGP paths with i and shows LocPrf 100; unusable paths lose the star", () => {
  const net = bgpWithoutNhs();
  const t = term(net, "R4");
  t.out("enable");
  const out = t.out("show ip bgp");
  assert.ok(out.some((l) => l.startsWith(" *>i ") && l.includes("172.16.1.0/24") && l.includes("10.0.14.1") && l.includes(" 100 ")), out.join("\n"));
  assert.ok(out.some((l) => l.startsWith("   i ") && l.includes("172.16.3.0/24") && l.includes("10.0.13.2")), out.join("\n"));
  const t1 = term(net, "R1");
  for (const c of task("bgp", "nhs").commands) t1.out(c);
  const fixed = t.out("show ip bgp");
  assert.ok(fixed.some((l) => l.startsWith(" *>i ") && l.includes("172.16.3.0/24") && l.includes("10.0.14.1")));
  const route = t.out("show ip route bgp");
  assert.ok(route.some((l) => /^B {8}172\.16\.3\.0\/24 \[200\/0\] via 10\.0\.14\.1, \d\d:\d\d:\d\d$/.test(l)), route.join("\n"));
});

test("iBGP sessions send OPEN with a note about the shared AS and UPDATEs labelled iBGP", () => {
  const net = fresh("bgp");
  const msgs = [];
  for (const id of ["R1", "R4"]) {
    const t = term(net, id);
    for (const c of task("bgp", id).commands) {
      const r = t.run(c);
      if (r.proto) msgs.push(...r.proto.messages);
    }
  }
  const open = msgs.filter((m) => m.label === "OPEN" && m.detail.some((d) => d.includes("sesi iBGP")));
  assert.equal(open.length, 2);
  const updates = msgs.filter((m) => m.label.startsWith("iBGP UPDATE"));
  assert.ok(updates.length > 0);
  assert.ok(updates.some((m) => m.detail.some((d) => d.includes("LOCAL_PREF 100"))));
});

test("cutting the R1-R4 cable drops the iBGP session and R4 loses the routes it had learned", () => {
  const net = solved("bgp");
  assert.equal(oks(net, "PC7", "172.16.3.11", 3).every(Boolean), true);
  const trace = cut(net, "R1", "R4");
  assert.match(trace.logs.flatMap((l) => l.lines).join("\n"), /%BGP-5-ADJCHANGE: neighbor 10\.0\.14\.[12] Down Interface flap/);
  assert.equal(net.devices.R4.state.bgpPeers[0].state, "Idle", "no route to the neighbour address while the cable is out");
  assert.equal(find(net, "R4", "172.16.3.0/24").length, 0);
  assert.equal(find(net, "R2", "172.16.4.0/24").length, 0, "the eBGP neighbours withdraw R4's LAN");
  const back = cut(net, "R1", "R4");
  assert.ok(back.messages.length > 0);
  assert.equal(oks(net, "PC7", "172.16.3.11", 3).every(Boolean), true);
});

test("show running-config prints next-hop-self and neighbor next-hop-self needs an existing neighbor", () => {
  const net = solved("bgp");
  const t = term(net, "R1");
  t.out("enable");
  assert.match(t.out("show running-config").join("\n"), / neighbor 10\.0\.14\.2 remote-as 65001\n neighbor 10\.0\.14\.2 next-hop-self/);
  for (const c of ["configure terminal", "router bgp 65001"]) t.out(c);
  assert.deepEqual(t.out("neighbor 9.9.9.9 next-hop-self"), ["%BGP: Specified neighbor must be configured first"]);
  t.out("no neighbor 10.0.14.2 next-hop-self");
  assert.equal(find(net, "R4", "172.16.3.0/24").length, 0);
});

test("eBGP prefers a shorter AS_PATH, and prefers eBGP over iBGP when the paths are equally long", () => {
  const net = solved("bgp");
  const lan1AtR3 = net.devices.R3.state.bgpTable.filter((p) => p.net === "172.16.1.0");
  assert.equal(lan1AtR3.find((p) => p.best).asPath.length, 1);
  assert.equal(lan1AtR3.length, 2);
});

console.log(`\n${passed} checks passed${process.exitCode ? ", some FAILED" : ""}`);
