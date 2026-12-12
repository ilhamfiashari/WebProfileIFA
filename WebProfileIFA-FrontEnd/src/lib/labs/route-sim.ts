import {
  type BgpPath,
  type DeviceId,
  type Link,
  type Network,
  type OspfNbr,
  type PortName,
  type RibEntry,
  type RipRoute,
  type Router,
  emptyRoutingState,
  intToIp,
  ipToInt,
  networkOf,
  prefixOf,
  sameSubnet,
} from "./net-sim";

/**
 * The routing brain of the routing lab: static routes, RIP (distance vector),
 * OSPF (adjacencies, LSA flooding, SPF) and BGP (sessions, UPDATEs, best path).
 *
 * `reconverge(net)` recomputes every router's routing table from the current
 * configuration and cables, and returns the control-plane messages that had to
 * travel to get there. Only what changed since the last call is reported, so
 * typing a new `network` statement shows the new adjacency and nothing else,
 * and pulling a cable shows the withdrawal that follows.
 *
 * Simplified on purpose: timers are instantaneous, RIP has no hold-down,
 * OSPF is one area and neighbours must share a link, BGP is eBGP only.
 */

export type ProtoName = "RIP" | "OSPF" | "BGP";
export type ProtoMessage = {
  id: number;
  /** Messages with the same phase travel at the same time. */
  phase: number;
  phaseTitle: string;
  proto: ProtoName;
  from: DeviceId;
  fromPort: PortName;
  to: DeviceId;
  toPort: PortName;
  label: string;
  detail: string[];
};
export type ConsoleLog = { dev: DeviceId; lines: string[] };
export type Trace = { messages: ProtoMessage[]; logs: ConsoleLog[]; changed: boolean };

type Memo = {
  clock: number;
  since: Map<string, number>;
  ripIn: Map<string, Map<string, number>>;
  ripOut: Map<string, Map<string, number>>;
  ospfAdj: Set<string>;
  ospfSig: Map<string, string>;
  bgpEst: Map<string, { a: DeviceId; ipA: string; b: DeviceId; ipB: string; linkId: string }>;
  bgpIn: Map<string, Map<string, { asPath: number[]; nextHop: string }>>;
  bgpOut: Map<string, Map<string, string>>;
};

const memos = new WeakMap<Network, Memo>();
const memoOf = (net: Network): Memo => {
  let m = memos.get(net);
  if (!m) {
    m = { clock: 0, since: new Map(), ripIn: new Map(), ripOut: new Map(), ospfAdj: new Set(), ospfSig: new Map(), bgpEst: new Map(), bgpIn: new Map(), bgpOut: new Map() };
    memos.set(net, m);
  }
  return m;
};

/** "00:01:25": how long ago a route was installed, on the lab's own clock. */
export function ageOf(net: Network, since: number): string {
  const secs = Math.max(0, memoOf(net).clock - since);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
}

/** Forget what the protocols had learned, so the next reconvergence replays everything. */
export function resetProtocol(net: Network, proto: ProtoName | "all") {
  const m = memoOf(net);
  if (proto === "RIP" || proto === "all") {
    m.ripIn.clear();
    m.ripOut.clear();
  }
  if (proto === "OSPF" || proto === "all") {
    m.ospfAdj.clear();
    m.ospfSig.clear();
  }
  if (proto === "BGP" || proto === "all") {
    m.bgpEst.clear();
    m.bgpIn.clear();
    m.bgpOut.clear();
  }
}

// ----------------------------------------------------------------------------
// addresses
// ----------------------------------------------------------------------------

const AD = { C: 0, S: 1, B: 20, IB: 200, O: 110, R: 120 } as const;
const maskInt = (prefix: number) => (prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0);
export const prefixToMask = (prefix: number) => intToIp(maskInt(prefix));
export function classful(ip: string): { net: string; prefix: number } {
  const first = Number(ip.split(".")[0]);
  const prefix = first < 128 ? 8 : first < 192 ? 16 : 24;
  return { net: intToIp((ipToInt(ip) & maskInt(prefix)) >>> 0), prefix };
}
const keyOf = (net: string, prefix: number) => `${net}/${prefix}`;
const parseKey = (key: string) => {
  const [net, p] = key.split("/");
  return { net, prefix: Number(p) };
};
const byIp = (a: string, b: string) => ipToInt(a) - ipToInt(b);

// ----------------------------------------------------------------------------
// topology helpers
// ----------------------------------------------------------------------------

const routersOf = (net: Network): Router[] =>
  Object.values(net.devices)
    .filter((d): d is Router => d.kind === "router")
    .sort((a, b) => a.id.localeCompare(b.id));

const ifaceUp = (net: Network, r: Router, name: PortName) => {
  const i = r.ifaces[name];
  return Boolean(i && !i.shutdown && i.ip && i.mask && net.linkUp(r.id, name));
};

type End = { r: Router; iface: PortName; ip: string };
type Seg = { a: End; b: End; net: string; prefix: number; link: Link };

function segments(net: Network): Seg[] {
  const out: Seg[] = [];
  for (const link of net.links) {
    if (link.cut) continue;
    const da = net.devices[link.a.dev];
    const db = net.devices[link.b.dev];
    if (da.kind !== "router" || db.kind !== "router") continue;
    const ia = da.ifaces[link.a.port];
    const ib = db.ifaces[link.b.port];
    if (!ia || !ib || ia.shutdown || ib.shutdown || !ia.ip || !ib.ip || !ia.mask || ia.mask !== ib.mask || !sameSubnet(ia.ip, ib.ip, ia.mask)) continue;
    out.push({ a: { r: da, iface: link.a.port, ip: ia.ip }, b: { r: db, iface: link.b.port, ip: ib.ip }, net: networkOf(ia.ip, ia.mask), prefix: prefixOf(ia.mask), link });
  }
  return out;
}

/** Both ends of every segment, as (near end, far end) pairs. */
function directed(segs: Seg[]): { near: End; far: End; seg: Seg }[] {
  return segs.flatMap((seg) => [
    { near: seg.a, far: seg.b, seg },
    { near: seg.b, far: seg.a, seg },
  ]);
}

function connectedEntries(net: Network, r: Router): RibEntry[] {
  const list: RibEntry[] = [];
  for (const iface of Object.values(r.ifaces)) {
    if (iface.shutdown || !net.linkUp(r.id, iface.name)) continue;
    if (iface.ip && iface.mask) list.push({ proto: "C", net: networkOf(iface.ip, iface.mask), prefix: prefixOf(iface.mask), ad: 0, metric: 0, nextHop: null, iface: iface.name, since: 0 });
    for (const sub of Object.values(iface.subs)) {
      if (sub.ip && sub.mask && sub.vlan !== null) list.push({ proto: "C", net: networkOf(sub.ip, sub.mask), prefix: prefixOf(sub.mask), ad: 0, metric: 0, nextHop: null, iface: sub.name, since: 0 });
    }
  }
  return list;
}

/** The up interface whose subnet holds `ip` (a next hop), and that interface's own address. */
function egressFor(net: Network, r: Router, ip: string): { iface: PortName; own: string } | null {
  for (const name of r.ifaceOrder) {
    if (!ifaceUp(net, r, name)) continue;
    const i = r.ifaces[name];
    if (sameSubnet(i.ip!, ip, i.mask!) && i.ip !== ip) return { iface: name, own: i.ip! };
  }
  return null;
}

const highestIp = (net: Network, r: Router) =>
  r.ifaceOrder
    .filter((n) => ifaceUp(net, r, n))
    .map((n) => r.ifaces[n].ip!)
    .sort(byIp)
    .pop() ?? null;

const stamp = (clock: number, offset = 0) => {
  const t = 20 + clock + offset;
  return `*Mar  1 00:${String(Math.floor(t / 60) % 60).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}.${String((t * 137) % 1000).padStart(3, "0")}`;
};

// ----------------------------------------------------------------------------
// the main entry point
// ----------------------------------------------------------------------------

export function reconverge(net: Network): Trace {
  const memo = memoOf(net);
  memo.clock += 6;
  const routers = routersOf(net);
  const segs = segments(net);
  const messages: ProtoMessage[] = [];
  const logs: ConsoleLog[] = [];
  let phase = 0;
  let nextId = 1;
  const log = (dev: DeviceId, text: string) => {
    const entry = logs.find((l) => l.dev === dev);
    const line = `${stamp(memo.clock, logs.reduce((n, l) => n + l.lines.length, 0))}: ${text}`;
    if (entry) entry.lines.push(line);
    else logs.push({ dev, lines: [line] });
  };
  const send = (title: string, proto: ProtoName, from: End, to: End, label: string, detail: string[], thisPhase: number) =>
    messages.push({ id: nextId++, phase: thisPhase, phaseTitle: title, proto, from: from.r.id, fromPort: from.iface, to: to.r.id, toPort: to.iface, label, detail });

  const before = JSON.stringify(routers.map((r) => r.rib.map((e) => [e.net, e.prefix, e.nextHop, e.proto, e.metric])));

  // ---- candidates: connected and static ----
  const candidates = new Map<DeviceId, RibEntry[]>();
  for (const r of routers) {
    const list = connectedEntries(net, r);
    for (const s of r.statics) {
      const prefix = prefixOf(s.mask);
      const nn = networkOf(s.net, s.mask);
      if (s.nextHop) {
        const out = egressFor(net, r, s.nextHop);
        if (out) list.push({ proto: "S", net: nn, prefix, ad: s.ad, metric: 0, nextHop: s.nextHop, iface: out.iface, since: 0 });
      } else if (s.iface && ifaceUp(net, r, s.iface)) {
        list.push({ proto: "S", net: nn, prefix, ad: s.ad, metric: 0, nextHop: null, iface: s.iface, since: 0 });
      }
    }
    candidates.set(r.id, list);
    r.state = emptyRoutingState();
  }

  runRip(net, routers, segs, memo, candidates, () => ++phase, send);
  runOspf(net, routers, segs, memo, candidates, () => ++phase, send, log);

  // BGP originates what is already in the table, so build the pre-BGP table first
  const pre = new Map<DeviceId, RibEntry[]>();
  for (const r of routers) pre.set(r.id, select(candidates.get(r.id)!));
  runBgp(net, routers, segs, memo, candidates, pre, () => ++phase, send, log);

  const live = new Set<string>();
  for (const r of routers) {
    r.rib = select(candidates.get(r.id)!);
    for (const e of r.rib) {
      const k = `${r.id}|${e.proto}|${e.net}/${e.prefix}|${e.nextHop}|${e.iface}`;
      live.add(k);
      if (!memo.since.has(k)) memo.since.set(k, memo.clock);
      e.since = memo.since.get(k)!;
    }
  }
  for (const k of [...memo.since.keys()]) if (!live.has(k)) memo.since.delete(k);

  const after = JSON.stringify(routers.map((r) => r.rib.map((e) => [e.net, e.prefix, e.nextHop, e.proto, e.metric])));
  return { messages, logs, changed: before !== after || messages.length > 0 };
}

/** Per prefix: the lowest administrative distance wins, then the lowest metric; equal paths are all kept. */
function select(cands: RibEntry[]): RibEntry[] {
  const groups = new Map<string, RibEntry[]>();
  for (const c of cands) {
    const k = keyOf(c.net, c.prefix);
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  const result: RibEntry[] = [];
  for (const g of groups.values()) {
    const ad = Math.min(...g.map((e) => e.ad));
    const best = g.filter((e) => e.ad === ad);
    const metric = Math.min(...best.map((e) => e.metric));
    const chosen = best.filter((e) => e.metric === metric);
    // the same path found twice (for example OSPF reaching a /30 from both ends) is one route
    const seen = new Set<string>();
    for (const e of chosen) {
      const id = `${e.nextHop}|${e.iface}`;
      if (!seen.has(id)) {
        seen.add(id);
        result.push(e);
      }
    }
  }
  return result.sort((x, y) => ipToInt(x.net) - ipToInt(y.net) || x.prefix - y.prefix || byIp(x.nextHop ?? "0.0.0.0", y.nextHop ?? "0.0.0.0"));
}

type Sender = (title: string, proto: ProtoName, from: End, to: End, label: string, detail: string[], phase: number) => void;
type Logger = (dev: DeviceId, text: string) => void;

// ----------------------------------------------------------------------------
// RIP
// ----------------------------------------------------------------------------

type RipEntryT = { net: string; prefix: number; metric: number; sources: { nextHop: string; iface: PortName }[] };

function ripEnabled(net: Network, r: Router, name: PortName): boolean {
  const cfg = r.rip;
  if (!cfg || !ifaceUp(net, r, name)) return false;
  const c = classful(r.ifaces[name].ip!);
  return cfg.networks.some((n) => classful(n).net === c.net);
}
const ripSends = (net: Network, e: End) => ripEnabled(net, e.r, e.iface) && !e.r.rip!.passive.includes(e.iface);

function ripTable(net: Network, r: Router, memo: Memo, segs: Seg[]): Map<string, RipEntryT> {
  const table = new Map<string, RipEntryT>();
  for (const name of r.ifaceOrder) {
    if (!ripEnabled(net, r, name)) continue;
    const i = r.ifaces[name];
    const prefix = prefixOf(i.mask!);
    table.set(keyOf(networkOf(i.ip!, i.mask!), prefix), { net: networkOf(i.ip!, i.mask!), prefix, metric: 0, sources: [] });
  }
  for (const name of r.ifaceOrder) {
    const learned = memo.ripIn.get(`${r.id}|${name}`);
    if (!learned) continue;
    const seg = segs.find((s) => (s.a.r.id === r.id && s.a.iface === name) || (s.b.r.id === r.id && s.b.iface === name));
    if (!seg) continue;
    const far = seg.a.r.id === r.id && seg.a.iface === name ? seg.b : seg.a;
    for (const [key, metric] of learned) {
      if (metric >= 16) continue;
      const existing = table.get(key);
      if (existing && existing.metric === 0) continue;
      const source = { nextHop: far.ip, iface: name };
      if (!existing || metric < existing.metric) table.set(key, { ...parseKey(key), metric, sources: [source] });
      else if (metric === existing.metric) existing.sources.push(source);
    }
  }
  return table;
}

function ripAdvert(r: Router, near: End, table: Map<string, RipEntryT>): Map<string, number> {
  const i = r.ifaces[near.iface];
  const ifNet = networkOf(i.ip!, i.mask!);
  const ifPrefix = prefixOf(i.mask!);
  const ifClass = classful(i.ip!).net;
  const summarize = r.rip!.version === 1 || r.rip!.autoSummary;
  const out = new Map<string, number>();
  for (const e of table.values()) {
    if (e.net === ifNet && e.prefix === ifPrefix) continue;
    if (e.sources.some((s) => s.iface === near.iface)) continue; // split horizon
    let { net: n, prefix: p } = e;
    const c = classful(e.net);
    if (summarize && c.net !== ifClass) {
      n = c.net;
      p = c.prefix;
    }
    const k = keyOf(n, p);
    const metric = Math.min(16, e.metric + 1);
    const old = out.get(k);
    if (old === undefined || metric < old) out.set(k, metric);
  }
  return out;
}

function runRip(net: Network, routers: Router[], segs: Seg[], memo: Memo, candidates: Map<DeviceId, RibEntry[]>, nextPhase: () => number, send: Sender) {
  const links = directed(segs);
  // forget what no longer has a working adjacency behind it
  const validOut = new Set(links.filter(({ near, far }) => ripSends(net, near) && ripEnabled(net, far.r, far.iface)).map(({ near }) => `${near.r.id}|${near.iface}`));
  const validIn = new Set(links.filter(({ near, far }) => ripEnabled(net, near.r, near.iface) && ripSends(net, far)).map(({ near }) => `${near.r.id}|${near.iface}`));
  for (const k of [...memo.ripOut.keys()]) if (!validOut.has(k)) memo.ripOut.delete(k);
  for (const k of [...memo.ripIn.keys()]) if (!validIn.has(k)) memo.ripIn.delete(k);

  for (let round = 1; round <= 30; round += 1) {
    const tables = new Map(routers.map((r) => [r.id, r.rip ? ripTable(net, r, memo, segs) : new Map<string, RipEntryT>()]));
    const deliveries: { near: End; far: End; changes: Map<string, number> }[] = [];
    for (const { near, far } of links) {
      if (!ripSends(net, near) || !ripEnabled(net, far.r, far.iface)) continue;
      const advert = ripAdvert(near.r, near, tables.get(near.r.id)!);
      const k = `${near.r.id}|${near.iface}`;
      const prev = memo.ripOut.get(k) ?? new Map<string, number>();
      const changes = new Map<string, number>();
      for (const [key, metric] of advert) if (prev.get(key) !== metric) changes.set(key, metric);
      for (const key of prev.keys()) if (!advert.has(key)) changes.set(key, 16);
      if (changes.size > 0) {
        deliveries.push({ near, far, changes });
        memo.ripOut.set(k, advert);
      }
    }
    if (deliveries.length === 0) break;
    const phase = nextPhase();
    for (const { near, far, changes } of deliveries) {
      const v = near.r.rip!.version;
      const detail = [`UDP 520 → ${v === 2 ? "224.0.0.9 (multicast)" : "255.255.255.255 (broadcast)"}`, `RIPv${v} Response, ${changes.size} rute:`];
      for (const [key, metric] of changes) detail.push(`  ${key}  metric ${metric}${metric >= 16 ? " (tidak terjangkau)" : ""}`);
      if (v === 1) detail.push("RIPv1 tidak membawa subnet mask: rute dikirim secara classful.");
      send(`RIP · Response, ronde ${round}`, "RIP", near, far, `RIPv${v} update`, detail, phase);
      const inKey = `${far.r.id}|${far.iface}`;
      const map = memo.ripIn.get(inKey) ?? new Map<string, number>();
      for (const [key, metric] of changes) {
        if (metric >= 16) map.delete(key);
        else map.set(key, metric);
      }
      memo.ripIn.set(inKey, map);
    }
  }

  for (const r of routers) {
    if (!r.rip) continue;
    const table = ripTable(net, r, memo, segs);
    const learned: RipRoute[] = [];
    for (const e of table.values()) {
      if (e.metric === 0) continue;
      for (const s of e.sources) {
        learned.push({ net: e.net, prefix: e.prefix, metric: e.metric, nextHop: s.nextHop, iface: s.iface });
        candidates.get(r.id)!.push({ proto: "R", net: e.net, prefix: e.prefix, ad: AD.R, metric: e.metric, nextHop: s.nextHop, iface: s.iface, since: 0 });
      }
    }
    r.state.ripRoutes = learned;
  }
}

// ----------------------------------------------------------------------------
// OSPF
// ----------------------------------------------------------------------------

function ospfArea(net: Network, r: Router, name: PortName): number | null {
  const cfg = r.ospf;
  if (!cfg || !ifaceUp(net, r, name)) return null;
  const ip = ipToInt(r.ifaces[name].ip!);
  for (const n of cfg.networks) {
    const wild = ipToInt(n.wildcard);
    if (((ip & ~wild) >>> 0) === ((ipToInt(n.net) & ~wild) >>> 0)) return n.area;
  }
  return null;
}
const ospfCost = (r: Router, name: PortName) => r.ospfCost[name] ?? 1;
const ospfId = (net: Network, r: Router) => r.ospf?.routerId ?? highestIp(net, r) ?? "0.0.0.0";

function runOspf(net: Network, routers: Router[], segs: Seg[], memo: Memo, candidates: Map<DeviceId, RibEntry[]>, nextPhase: () => number, send: Sender, log: Logger) {
  const ospfRouters = routers.filter((r) => r.ospf);
  const ids = new Map(ospfRouters.map((r) => [r.id, ospfId(net, r)]));

  // adjacencies: both ends enabled, neither passive, same area
  type Adj = { a: End; b: End; seg: Seg; key: string };
  const adjs: Adj[] = [];
  for (const seg of segs) {
    if (!seg.a.r.ospf || !seg.b.r.ospf) continue;
    const areaA = ospfArea(net, seg.a.r, seg.a.iface);
    const areaB = ospfArea(net, seg.b.r, seg.b.iface);
    if (areaA === null || areaA !== areaB) continue;
    if (seg.a.r.ospf.passive.includes(seg.a.iface) || seg.b.r.ospf.passive.includes(seg.b.iface)) continue;
    adjs.push({ a: seg.a, b: seg.b, seg, key: `${seg.a.r.id}:${seg.a.iface}|${seg.b.r.id}:${seg.b.iface}` });
  }
  const adjKeys = new Set(adjs.map((a) => a.key));

  // each router's LSA: stub networks (enabled interfaces) and links to neighbours
  const lsa = (r: Router) => {
    const stubs = r.ifaceOrder
      .filter((n) => ospfArea(net, r, n) !== null)
      .map((n) => ({ net: networkOf(r.ifaces[n].ip!, r.ifaces[n].mask!), prefix: prefixOf(r.ifaces[n].mask!), cost: ospfCost(r, n), iface: n }));
    const links = adjs.filter((a) => a.a.r.id === r.id || a.b.r.id === r.id).map((a) => (a.a.r.id === r.id ? a.b.r.id : a.a.r.id) + `/${ospfCost(r, a.a.r.id === r.id ? a.a.iface : a.b.iface)}`);
    return { stubs, links: links.sort() };
  };
  const sig = new Map(ospfRouters.map((r) => [r.id, JSON.stringify(lsa(r))]));

  // ---- messages: new adjacencies ----
  const fresh = adjs.filter((a) => !memo.ospfAdj.has(a.key));
  const roleOf = (a: Adj, end: End) => (ipToInt(ids.get(end.r.id)!) > ipToInt(ids.get((end === a.a ? a.b : a.a).r.id)!) ? "DR" : "BDR");
  if (fresh.length > 0) {
    const hello = nextPhase();
    for (const a of fresh) {
      for (const [from, to] of [[a.a, a.b], [a.b, a.a]] as const) {
        send("OSPF · Hello", "OSPF", from, to, "Hello", [`IP 89 → 224.0.0.5 (AllSPFRouters)`, `Router ID ${ids.get(from.r.id)}, area 0, hello 10 s, dead 40 s`, `Neighbor ${ids.get(to.r.id)}: ${a.a.r.id === from.r.id ? "Down → Init" : "Init → 2-Way"}`], hello);
      }
    }
    const dbd = nextPhase();
    for (const a of fresh) {
      const master = ipToInt(ids.get(a.a.r.id)!) > ipToInt(ids.get(a.b.r.id)!) ? a.a : a.b;
      for (const [from, to] of [[a.a, a.b], [a.b, a.a]] as const) {
        send("OSPF · Database Description", "OSPF", from, to, "DBD", [`${from === master ? "Master" : "Slave"}: Router ID ${ids.get(from.r.id)}`, "Berisi ringkasan (header) LSA yang dimiliki, bukan isinya", `Neighbor ${ids.get(to.r.id)}: ExStart → Exchange`], dbd);
      }
    }
    const lsr = nextPhase();
    for (const a of fresh) {
      for (const [from, to] of [[a.a, a.b], [a.b, a.a]] as const) {
        send("OSPF · LSR dan LSU", "OSPF", from, to, "LSR/LSU", [`LSR: meminta LSA yang belum dimiliki dari ${ids.get(to.r.id)}`, "LSU: mengirim isi Router-LSA beserta LSAck", `Neighbor ${ids.get(to.r.id)}: Loading → Full`], lsr);
      }
    }
    for (const a of fresh) {
      for (const end of [a.a, a.b]) {
        const far = end === a.a ? a.b : a.a;
        log(end.r.id, `%OSPF-5-ADJCHG: Process ${end.r.ospf!.pid}, Nbr ${ids.get(far.r.id)} on ${end.iface} from LOADING to FULL, Loading Done`);
      }
    }
  }
  for (const key of memo.ospfAdj) {
    if (adjKeys.has(key)) continue;
    const [left, right] = key.split("|").map((x) => x.split(":"));
    for (const [self, other] of [[left, right], [right, left]]) {
      const r = net.devices[self[0]];
      const o = net.devices[other[0]];
      if (r?.kind !== "router" || !r.ospf || o?.kind !== "router") continue;
      const linkOk = net.linkUp(r.id, self[1]);
      log(r.id, `%OSPF-5-ADJCHG: Process ${r.ospf.pid}, Nbr ${ids.get(o.id) ?? ospfId(net, o)} on ${self[1]} from FULL to DOWN, Neighbor Down: ${linkOk ? "Dead timer expired" : "Interface down or detached"}`);
    }
  }

  // ---- messages: flooding the changed LSAs ----
  const changed = ospfRouters.filter((r) => memo.ospfSig.get(r.id) !== sig.get(r.id));
  if (changed.length > 0 && adjs.length > 0) {
    const reached = new Set(changed.map((r) => r.id));
    let frontier = changed.map((r) => r.id);
    let wave = 1;
    while (frontier.length > 0 && wave < 6) {
      const next: string[] = [];
      const pending: { from: End; to: End; lsa: string }[] = [];
      for (const a of adjs) {
        for (const [from, to] of [[a.a, a.b], [a.b, a.a]] as const) {
          if (!frontier.includes(from.r.id) || reached.has(to.r.id)) continue;
          // routers that just became neighbours already swapped their LSAs
          pending.push({ from, to, lsa: ids.get(from.r.id)! });
          next.push(to.r.id);
        }
      }
      if (pending.length > 0) {
        const phase = nextPhase();
        const origins = changed.map((r) => ids.get(r.id)).join(", ");
        for (const p of pending) send(`OSPF · LSU banjir, langkah ${wave}`, "OSPF", p.from, p.to, "LSU", [`IP 89 → 224.0.0.5/224.0.0.6`, `Router-LSA yang berubah: ${origins}`, `Diteruskan oleh ${p.lsa}; penerima menjalankan SPF`], phase);
      }
      next.forEach((id) => reached.add(id));
      frontier = [...new Set(next)];
      wave += 1;
    }
  }
  memo.ospfAdj = adjKeys;
  memo.ospfSig = new Map([...sig].filter(([id]) => ospfRouters.some((r) => r.id === id)));

  // ---- SPF per router ----
  const neighborsOf = (id: DeviceId) => adjs.filter((a) => a.a.r.id === id || a.b.r.id === id).map((a) => (a.a.r.id === id ? { self: a.a, other: a.b, adj: a } : { self: a.b, other: a.a, adj: a }));
  for (const r of ospfRouters) {
    r.state.ospfId = ids.get(r.id)!;
    r.state.ospfNbrs = neighborsOf(r.id).map(({ self, other, adj }): OspfNbr => ({ id: ids.get(other.r.id)!, ip: other.ip, iface: self.iface, role: roleOf(adj, other), cost: ospfCost(r, self.iface) }));
    const dist = new Map<string, number>([[r.id, 0]]);
    const hops = new Map<string, { nextHop: string; iface: PortName }[]>([[r.id, []]]);
    const todo = new Set(ospfRouters.map((x) => x.id));
    while (todo.size > 0) {
      let u: string | null = null;
      for (const id of todo) if (dist.has(id) && (u === null || dist.get(id)! < dist.get(u)!)) u = id;
      if (u === null) break;
      todo.delete(u);
      for (const { self, other } of neighborsOf(u)) {
        const cost = dist.get(u)! + ospfCost(self.r, self.iface);
        const first = u === r.id ? [{ nextHop: other.ip, iface: self.iface }] : hops.get(u)!;
        const known = dist.get(other.r.id);
        if (known === undefined || cost < known) {
          dist.set(other.r.id, cost);
          hops.set(other.r.id, [...first]);
        } else if (cost === known) {
          const merged = hops.get(other.r.id)!;
          for (const h of first) if (!merged.some((m) => m.nextHop === h.nextHop && m.iface === h.iface)) merged.push(h);
        }
      }
    }
    const component = [...dist.keys()];
    r.state.ospfLsa = component.map((id) => ({ id: ids.get(id)!, links: lsa(net.devices[id] as Router).links.length + lsa(net.devices[id] as Router).stubs.length })).sort((x, y) => byIp(x.id, y.id));
    const best = new Map<string, { metric: number; hops: { nextHop: string; iface: PortName }[] }>();
    for (const id of component) {
      if (id === r.id) continue;
      const x = net.devices[id] as Router;
      for (const stub of lsa(x).stubs) {
        const metric = dist.get(id)! + stub.cost;
        const k = keyOf(stub.net, stub.prefix);
        const cur = best.get(k);
        if (!cur || metric < cur.metric) best.set(k, { metric, hops: [...hops.get(id)!] });
        else if (metric === cur.metric) for (const h of hops.get(id)!) if (!cur.hops.some((m) => m.nextHop === h.nextHop && m.iface === h.iface)) cur.hops.push(h);
      }
    }
    const own = new Set(connectedEntries(net, r).map((e) => keyOf(e.net, e.prefix)));
    for (const [k, v] of best) {
      if (own.has(k)) continue;
      const { net: n, prefix } = parseKey(k);
      for (const h of v.hops) candidates.get(r.id)!.push({ proto: "O", net: n, prefix, ad: AD.O, metric: v.metric, nextHop: h.nextHop, iface: h.iface, since: 0 });
    }
  }
}

// ----------------------------------------------------------------------------
// BGP
// ----------------------------------------------------------------------------

const bgpId = (net: Network, r: Router) => r.bgp?.routerId ?? highestIp(net, r) ?? "0.0.0.0";

type Path = { net: string; prefix: number; asPath: number[]; nextHop: string; peer: string | null; peerId: string; ibgp: boolean; valid: boolean };

function runBgp(net: Network, routers: Router[], segs: Seg[], memo: Memo, candidates: Map<DeviceId, RibEntry[]>, pre: Map<DeviceId, RibEntry[]>, nextPhase: () => number, send: Sender, log: Logger) {
  const speakers = routers.filter((r) => r.bgp);
  const ids = new Map(speakers.map((r) => [r.id, bgpId(net, r)]));
  const links = directed(segs);

  // sessions: the neighbour address is on a shared link and both sides agree on the AS numbers
  type Sess = { near: End; far: End; peerIp: string; linkId: string; ibgp: boolean };
  const sessions: Sess[] = [];
  const stateOf = new Map<string, "Established" | "Active" | "Idle">();
  for (const r of speakers) {
    for (const n of r.bgp!.neighbors) {
      const link = links.find(({ near, far }) => near.r.id === r.id && far.ip === n.ip);
      const key = `${r.id}|${n.ip}`;
      if (!link) {
        stateOf.set(key, egressFor(net, r, n.ip) ? "Active" : "Idle");
        continue;
      }
      const far = link.far.r;
      const back = far.bgp?.neighbors.find((m) => m.ip === link.near.ip);
      if (far.bgp && back && back.remoteAs === r.bgp!.asn && n.remoteAs === far.bgp.asn) {
        stateOf.set(key, "Established");
        sessions.push({ near: link.near, far: link.far, peerIp: n.ip, linkId: link.seg.link.id, ibgp: far.bgp.asn === r.bgp!.asn });
      } else stateOf.set(key, "Active");
    }
  }
  const nowEst = new Map(sessions.map((s) => [s.linkId, { a: s.near.r.id, ipA: s.near.ip, b: s.far.r.id, ipB: s.far.ip, linkId: s.linkId }]));

  // sessions that went away take their paths with them
  for (const [key, was] of memo.bgpEst) {
    if (nowEst.has(key)) continue;
    const link = net.links.find((l) => l.id === was.linkId);
    const wire = Boolean(link && !link.cut && net.linkUp(link.a.dev, link.a.port));
    const reason = wire ? "BGP Notification sent" : "Interface flap";
    log(was.a, `%BGP-5-ADJCHANGE: neighbor ${was.ipB} Down ${reason}`);
    log(was.b, `%BGP-5-ADJCHANGE: neighbor ${was.ipA} Down ${reason}`);
  }
  const keepIn = new Set(sessions.map((s) => `${s.near.r.id}|${s.peerIp}`));
  for (const k of [...memo.bgpIn.keys()]) if (!keepIn.has(k)) memo.bgpIn.delete(k);
  for (const k of [...memo.bgpOut.keys()]) if (!keepIn.has(k)) memo.bgpOut.delete(k);

  // session setup messages
  const fresh = sessions.filter((s) => !memo.bgpEst.has(s.linkId) && ipToInt(s.near.ip) < ipToInt(s.far.ip));
  if (fresh.length > 0) {
    const tcp = nextPhase();
    for (const s of fresh) {
      send("BGP · TCP port 179", "BGP", s.near, s.far, "TCP SYN", [`${s.near.ip} → ${s.far.ip}:179`, "State: Idle → Connect", "Sesi BGP berjalan di atas TCP, jadi ARP dan rute ke tetangga harus sudah beres"], tcp);
      send("BGP · TCP port 179", "BGP", s.far, s.near, "TCP SYN/ACK", [`${s.far.ip}:179 → ${s.near.ip}`, "Tiga arah jabat tangan TCP selesai dengan ACK berikutnya"], tcp);
    }
    const open = nextPhase();
    for (const s of fresh) {
      for (const [from, to] of [[s.near, s.far], [s.far, s.near]] as const) {
        send("BGP · OPEN", "BGP", from, to, "OPEN", [`My AS ${from.r.bgp!.asn}, hold time 180 s, BGP ID ${ids.get(from.r.id)}`, s.ibgp ? "AS di kedua sisi sama (" + from.r.bgp!.asn + "): ini sesi iBGP" : "Tetangga memeriksa: AS saya = remote-as yang ia tulis?", "State: OpenSent → OpenConfirm"], open);
      }
    }
    const keep = nextPhase();
    for (const s of fresh) {
      for (const [from, to] of [[s.near, s.far], [s.far, s.near]] as const) {
        send("BGP · KEEPALIVE", "BGP", from, to, "KEEPALIVE", ["Konfirmasi OPEN diterima", "State: OpenConfirm → Established"], keep);
      }
    }
    for (const s of fresh) {
      log(s.near.r.id, `%BGP-5-ADJCHANGE: neighbor ${s.far.ip} Up`);
      log(s.far.r.id, `%BGP-5-ADJCHANGE: neighbor ${s.near.ip} Up`);
    }
  }
  memo.bgpEst = nowEst;

  // a BGP next hop must be reachable through the other routes (connected, static, IGP)
  const resolve = (r: Router, hop: string): { iface: PortName; nextHop: string } | null => {
    if (hop === "0.0.0.0") return null;
    const target = ipToInt(hop);
    let best: RibEntry | null = null;
    for (const e of pre.get(r.id)!) {
      if (((target & maskInt(e.prefix)) >>> 0) !== ipToInt(e.net)) continue;
      if (!best || e.prefix > best.prefix) best = e;
    }
    return best ? { iface: best.iface, nextHop: best.nextHop ?? hop } : null;
  };
  // locally originated prefixes need an exact match in the routing table
  const local = (r: Router): Path[] =>
    r.bgp!.networks.flatMap((n) => {
      const prefix = prefixOf(n.mask);
      const nn = networkOf(n.net, n.mask);
      return pre.get(r.id)!.some((e) => e.net === nn && e.prefix === prefix) ? [{ net: nn, prefix, asPath: [], nextHop: "0.0.0.0", peer: null, peerId: ids.get(r.id)!, ibgp: false, valid: true }] : [];
    });
  const received = (r: Router): Path[] => {
    const out: Path[] = [];
    for (const s of sessions.filter((x) => x.near.r.id === r.id)) {
      const map = memo.bgpIn.get(`${r.id}|${s.peerIp}`);
      if (!map) continue;
      for (const [key, v] of map) {
        if (v.asPath.includes(r.bgp!.asn)) continue;
        out.push({ ...parseKey(key), asPath: v.asPath, nextHop: v.nextHop, peer: s.peerIp, peerId: ids.get(s.far.r.id)!, ibgp: s.ibgp, valid: resolve(r, v.nextHop) !== null });
      }
    }
    return out;
  };
  // locally originated, then shortest AS_PATH, then eBGP over iBGP, then the lowest router ID
  const better = (a: Path, b: Path) => {
    if ((a.peer === null) !== (b.peer === null)) return a.peer === null;
    if (a.asPath.length !== b.asPath.length) return a.asPath.length < b.asPath.length;
    if (a.ibgp !== b.ibgp) return !a.ibgp;
    return ipToInt(a.peerId) < ipToInt(b.peerId);
  };
  const sameAs = (a: Path | undefined, b: Path) => Boolean(a && a.peer === b.peer && a.asPath.join(" ") === b.asPath.join(" "));
  const bestOf = (r: Router): Map<string, Path> => {
    const best = new Map<string, Path>();
    for (const p of [...local(r), ...received(r)]) {
      if (!p.valid) continue;
      const k = keyOf(p.net, p.prefix);
      const cur = best.get(k);
      if (!cur || better(p, cur)) best.set(k, p);
    }
    return best;
  };

  type Adv = { path: number[]; nextHop: string };
  const signature = (v: Adv) => `${v.path.join(" ")}|${v.nextHop}`;
  for (let round = 1; round <= 12; round += 1) {
    const bests = new Map(speakers.map((r) => [r.id, bestOf(r)]));
    const out: { s: Sess; changes: Map<string, Adv | null> }[] = [];
    for (const s of sessions) {
      const r = s.near.r;
      const config = r.bgp!.neighbors.find((n) => n.ip === s.peerIp);
      const adv = new Map<string, Adv>();
      for (const [k, p] of bests.get(r.id)!) {
        if (p.peer === s.peerIp) continue;
        if (s.ibgp) {
          // a route learned from an iBGP neighbour is never passed to another iBGP neighbour
          if (p.ibgp) continue;
          adv.set(k, { path: p.asPath, nextHop: p.peer === null || config?.nextHopSelf ? s.near.ip : p.nextHop });
        } else {
          if (p.asPath.includes(s.far.r.bgp!.asn)) continue;
          adv.set(k, { path: [r.bgp!.asn, ...p.asPath], nextHop: s.near.ip });
        }
      }
      const memoKey = `${r.id}|${s.peerIp}`;
      const prev = memo.bgpOut.get(memoKey) ?? new Map<string, string>();
      const changes = new Map<string, Adv | null>();
      for (const [k, v] of adv) if (prev.get(k) !== signature(v)) changes.set(k, v);
      for (const k of prev.keys()) if (!adv.has(k)) changes.set(k, null);
      if (changes.size > 0) {
        out.push({ s, changes });
        memo.bgpOut.set(memoKey, new Map([...adv].map(([k, v]) => [k, signature(v)])));
      }
    }
    if (out.length === 0) break;
    const phase = nextPhase();
    for (const { s, changes } of out) {
      const updates = [...changes].filter(([, v]) => v);
      const withdrawn = [...changes].filter(([, v]) => !v);
      const detail: string[] = [];
      for (const [k, v] of updates) {
        detail.push(`NLRI ${k}`, `  AS_PATH ${v!.path.length > 0 ? v!.path.join(" ") : "(kosong: berasal dari AS ini)"}, NEXT_HOP ${v!.nextHop}${s.ibgp ? ", LOCAL_PREF 100" : ""}`);
      }
      for (const [k] of withdrawn) detail.push(`Withdrawn ${k}`);
      if (s.ibgp) detail.push("iBGP: AS_PATH tidak ditambah, dan NEXT_HOP dibiarkan kecuali ada next-hop-self");
      const kind = s.ibgp ? "iBGP UPDATE" : "UPDATE";
      send(`BGP · UPDATE, ronde ${round}`, "BGP", s.near, s.far, withdrawn.length > 0 && updates.length === 0 ? `${kind} (withdraw)` : kind, [`TCP 179, ${s.near.ip} → ${s.far.ip}`, ...detail], phase);
      const inKey = `${s.far.r.id}|${s.near.ip}`;
      const map = memo.bgpIn.get(inKey) ?? new Map<string, { asPath: number[]; nextHop: string }>();
      for (const [k, v] of changes) {
        if (v) map.set(k, { asPath: v.path, nextHop: v.nextHop });
        else map.delete(k);
      }
      memo.bgpIn.set(inKey, map);
    }
  }

  for (const r of speakers) {
    const best = bestOf(r);
    const all = [...local(r), ...received(r)];
    const table: BgpPath[] = all
      .map((p) => ({ net: p.net, prefix: p.prefix, nextHop: p.nextHop, asPath: p.asPath, peer: p.peer, peerId: p.peerId, best: sameAs(best.get(keyOf(p.net, p.prefix)), p), ibgp: p.ibgp, valid: p.valid }))
      .sort((x, y) => ipToInt(x.net) - ipToInt(y.net) || Number(y.best) - Number(x.best));
    r.state.bgpId = ids.get(r.id)!;
    r.state.bgpTable = table;
    r.state.bgpPeers = r.bgp!.neighbors.map((n) => ({
      ip: n.ip,
      remoteAs: n.remoteAs,
      state: stateOf.get(`${r.id}|${n.ip}`) ?? "Idle",
      received: memo.bgpIn.get(`${r.id}|${n.ip}`)?.size ?? 0,
      since: memo.clock,
    }));
    for (const p of best.values()) {
      if (p.peer === null) continue;
      const out = resolve(r, p.nextHop);
      if (out) candidates.get(r.id)!.push({ proto: "B", net: p.net, prefix: p.prefix, ad: p.ibgp ? AD.IB : AD.B, metric: 0, nextHop: out.nextHop, iface: out.iface, since: 0 });
    }
  }
}

// ----------------------------------------------------------------------------
// following a packet through the tables (traceroute)
// ----------------------------------------------------------------------------

export type TraceHop = { ip: string; router: DeviceId | null };
export type PathTrace = { hops: TraceHop[]; reached: boolean; failure: "no-route" | "loop" | null; failedAt: string | null };

function lookup(r: Router, dst: string): RibEntry | null {
  const target = ipToInt(dst);
  let best: RibEntry[] = [];
  let bestPrefix = -1;
  for (const e of r.rib) {
    if (((target & maskInt(e.prefix)) >>> 0) !== ipToInt(e.net)) continue;
    if (e.prefix > bestPrefix) {
      bestPrefix = e.prefix;
      best = [e];
    } else if (e.prefix === bestPrefix) best.push(e);
  }
  return best.length > 0 ? best[target % best.length] : null;
}

/** The addresses a traceroute would print: the interface each router received the probe on. */
export function tracePath(net: Network, srcId: DeviceId, dst: string): PathTrace {
  const src = net.devices[srcId];
  const hops: TraceHop[] = [];
  const owner = (ip: string) => routersOf(net).find((r) => r.ifaceOrder.some((n) => r.ifaces[n].ip === ip)) ?? null;
  let current: Router | null = null;
  let ingress = "";
  if (src.kind === "pc") {
    if (!src.gw) return { hops, reached: false, failure: "no-route", failedAt: src.ip };
    if (sameSubnet(src.ip, dst, src.mask)) return { hops: [{ ip: dst, router: null }], reached: true, failure: null, failedAt: null };
    current = owner(src.gw);
    ingress = src.gw;
    if (!current) return { hops, reached: false, failure: "no-route", failedAt: src.gw };
  } else if (src.kind === "router") {
    const first = lookup(src, dst);
    if (!first) return { hops, reached: false, failure: "no-route", failedAt: src.ifaceOrder.map((n) => src.ifaces[n].ip).find(Boolean) ?? null };
    if (!first.nextHop) return { hops: [{ ip: dst, router: null }], reached: true, failure: null, failedAt: null };
    current = owner(first.nextHop);
    ingress = first.nextHop;
    if (!current) return { hops, reached: false, failure: "no-route", failedAt: ingress };
  } else return { hops, reached: false, failure: "no-route", failedAt: null };

  for (let ttl = 0; ttl < 30 && current; ttl += 1) {
    hops.push({ ip: ingress, router: current.id });
    if (current.ifaceOrder.some((n) => current!.ifaces[n].ip === dst)) return { hops, reached: true, failure: null, failedAt: null };
    const route = lookup(current, dst);
    if (!route) return { hops, reached: false, failure: "no-route", failedAt: ingress };
    if (!route.nextHop) {
      // the destination host sits on a connected network
      const host = Object.values(net.devices).find((d) => d.kind === "pc" && d.ip === dst);
      if (host) hops.push({ ip: dst, router: null });
      return { hops, reached: Boolean(host), failure: host ? null : "no-route", failedAt: host ? null : ingress };
    }
    ingress = route.nextHop;
    current = owner(route.nextHop);
  }
  return { hops, reached: false, failure: "loop", failedAt: hops[hops.length - 1]?.ip ?? null };
}

