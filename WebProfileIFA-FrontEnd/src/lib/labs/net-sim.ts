import { BROADCAST, type Frame, type IpPdu, type Mac } from "./net-wire";

/**
 * A small but faithful model of the pieces the VLAN lab needs: access and trunk
 * ports with 802.1Q tagging, MAC learning per VLAN, DTP's auto/trunk outcome,
 * a router with dot1Q subinterfaces, a multilayer switch with SVIs, and hosts
 * that ARP before they send. Every packet that crosses a link is recorded as an
 * event with a plain-language account of what the device did with it.
 *
 * Not modelled: spanning tree, VTP, CDP, ARP/MAC ageing, and anything above ICMP.
 */

export type DeviceId = string;
export type PortName = string;

export type SwPort = {
  name: PortName;
  mode: "dynamic" | "access" | "trunk";
  accessVlan: number;
  allowed: number[] | "all";
  native: number;
  shutdown: boolean;
  description: string;
  /** Multilayer switches refuse "mode trunk" until an encapsulation is chosen. */
  encapSet: boolean;
};

export type Svi = { ip: string | null; mask: string | null; shutdown: boolean };
export type MacEntry = { vlan: number; mac: Mac; port: PortName };

export type Switch = {
  kind: "switch";
  id: DeviceId;
  hostname: string;
  model: string;
  layer3: boolean;
  mac: Mac;
  vlans: Record<number, string>;
  ports: Record<PortName, SwPort>;
  portOrder: PortName[];
  macTable: MacEntry[];
  ipRouting: boolean;
  svis: Record<number, Svi>;
  arp: Record<string, Mac>;
};

export type SubIface = { name: string; vlan: number | null; native: boolean; ip: string | null; mask: string | null };
export type RouterIface = { name: PortName; shutdown: boolean; ip: string | null; mask: string | null; mac: Mac; subs: Record<string, SubIface> };
export type RouteProto = "C" | "S" | "R" | "O" | "B";
/** One installed route. A prefix with equal-cost paths has several entries. */
export type RibEntry = { proto: RouteProto; net: string; prefix: number; ad: number; metric: number; nextHop: string | null; iface: PortName; since: number };
export type StaticRoute = { net: string; mask: string; nextHop: string | null; iface: PortName | null; ad: number };
export type RipCfg = { version: 1 | 2; autoSummary: boolean; networks: string[]; passive: PortName[] };
export type OspfCfg = { pid: number; routerId: string | null; networks: { net: string; wildcard: string; area: number }[]; passive: PortName[] };
export type BgpCfg = { asn: number; routerId: string | null; neighbors: { ip: string; remoteAs: number; nextHopSelf?: boolean }[]; networks: { net: string; mask: string }[] };
export type OspfNbr = { id: string; ip: string; iface: PortName; role: "DR" | "BDR"; cost: number };
export type BgpPath = { net: string; prefix: number; nextHop: string; asPath: number[]; peer: string | null; peerId: string; best: boolean; /** Learned from a neighbour in the same AS. */ ibgp: boolean; /** False while the next hop cannot be reached. */ valid: boolean };
export type BgpPeer = { ip: string; remoteAs: number; state: "Established" | "Active" | "Idle"; received: number; since: number };
export type RipRoute = { net: string; prefix: number; metric: number; nextHop: string; iface: PortName };
/** What the routing protocols worked out; recomputed after every change. */
export type RoutingState = {
  ospfId: string | null;
  ospfNbrs: OspfNbr[];
  ospfLsa: { id: string; links: number }[];
  bgpId: string | null;
  bgpPeers: BgpPeer[];
  bgpTable: BgpPath[];
  ripRoutes: RipRoute[];
};
export type Router = {
  kind: "router";
  id: DeviceId;
  hostname: string;
  model: string;
  ifaces: Record<PortName, RouterIface>;
  ifaceOrder: PortName[];
  arp: Record<string, Mac>;
  statics: StaticRoute[];
  rip: RipCfg | null;
  ospf: OspfCfg | null;
  bgp: BgpCfg | null;
  ospfCost: Record<PortName, number>;
  /** The routing table. Empty until the first reconvergence; the lab then falls back to connected networks. */
  rib: RibEntry[];
  state: RoutingState;
};

export type Pc = {
  kind: "pc";
  id: DeviceId;
  hostname: string;
  mac: Mac;
  ip: string;
  mask: string;
  gw: string | null;
  arp: Record<string, Mac>;
  port: PortName;
  pending: { nextHop: string; ip: IpPdu }[];
};

export type Device = Switch | Router | Pc;
export type Link = { id: string; a: { dev: DeviceId; port: PortName }; b: { dev: DeviceId; port: PortName }; /** A cable pulled out. */ cut?: boolean };

export type Outcome = "forward" | "flood" | "route" | "deliver" | "reply" | "drop" | "ignore" | "learn";
export type PduType = "ARP" | "ICMP";

export type SimEvent = {
  id: number;
  /** Position in the exchange: events with the same depth travel at the same time. */
  depth: number;
  /** Seconds, as the event list of the simulator shows it. */
  time: number;
  from: DeviceId;
  fromPort: PortName;
  at: DeviceId;
  atPort: PortName;
  type: PduType;
  outcome: Outcome;
  ok: boolean;
  /** What is drawn on the link while the PDU travels. */
  tag: string;
  summary: string;
  steps: string[];
  frame: Frame;
  out: Frame[];
  iteration: number;
};

export type Iteration = {
  index: number;
  ok: boolean;
  failure?: "timeout" | "unreachable";
  /** Who said "destination unreachable". */
  from?: string;
  ttl?: number;
  rttMs?: number;
  events: SimEvent[];
};
export type PingResult = { dst: string; sent: number; iterations: Iteration[]; error?: "no-route" | "no-source" };

// ----------------------------------------------------------------------------
// addresses and names
// ----------------------------------------------------------------------------

export const ipToInt = (ip: string) => ip.split(".").reduce((n, part) => ((n << 8) | Number(part)) >>> 0, 0);
export const intToIp = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
export const validIp = (ip: string) => /^(\d{1,3})(\.\d{1,3}){3}$/.test(ip) && ip.split(".").every((p) => Number(p) <= 255);
export const prefixOf = (mask: string) => ipToInt(mask).toString(2).replace(/0/g, "").length;
export const validMask = (mask: string) => validIp(mask) && /^1*0*$/.test(ipToInt(mask).toString(2).padStart(32, "0"));
export const networkOf = (ip: string, mask: string) => intToIp((ipToInt(ip) & ipToInt(mask)) >>> 0);
export const sameSubnet = (a: string, b: string, mask: string) => networkOf(a, mask) === networkOf(b, mask);

const SHORT: [RegExp, string][] = [
  [/^FastEthernet/, "Fa"],
  [/^GigabitEthernet/, "Gi"],
];
export const abbr = (port: PortName) => SHORT.reduce((name, [re, short]) => name.replace(re, short), port);

export function vlanName(id: number) {
  return `VLAN${String(id).padStart(4, "0")}`;
}

const macFrom = (prefix: string, seed: number) => {
  const tail = ((seed * 2654435761) >>> 0).toString(16).padStart(8, "0").slice(-8);
  return `${prefix}.${tail.slice(0, 4)}.${tail.slice(4)}`;
};

// ----------------------------------------------------------------------------
// device constructors
// ----------------------------------------------------------------------------

export function newSwitch(id: DeviceId, hostname: string, seed: number, layer3 = false): Switch {
  const ports: Record<PortName, SwPort> = {};
  const order: PortName[] = [];
  const add = (name: PortName) => {
    ports[name] = { name, mode: "dynamic", accessVlan: 1, allowed: "all", native: 1, shutdown: false, description: "", encapSet: !layer3 };
    order.push(name);
  };
  for (let i = 1; i <= 24; i += 1) add(`FastEthernet0/${i}`);
  for (let i = 1; i <= 2; i += 1) add(`GigabitEthernet0/${i}`);
  return {
    kind: "switch",
    id,
    hostname,
    model: layer3 ? "3560-24PS" : "2960-24TT",
    layer3,
    mac: macFrom("0001.c7", seed),
    vlans: { 1: "default" },
    ports,
    portOrder: order,
    macTable: [],
    ipRouting: false,
    svis: {},
    arp: {},
  };
}

export const emptyRoutingState = (): RoutingState => ({ ospfId: null, ospfNbrs: [], ospfLsa: [], bgpId: null, bgpPeers: [], bgpTable: [], ripRoutes: [] });

export function newRouter(id: DeviceId, hostname: string, seed: number, ports = 2): Router {
  const ifaces: Record<PortName, RouterIface> = {};
  const order: PortName[] = [];
  Array.from({ length: ports }, (_, i) => `GigabitEthernet0/${i}`).forEach((name, i) => {
    ifaces[name] = { name, shutdown: true, ip: null, mask: null, mac: macFrom("0002.16", seed + i), subs: {} };
    order.push(name);
  });
  return { kind: "router", id, hostname, model: "1941", ifaces, ifaceOrder: order, arp: {}, statics: [], rip: null, ospf: null, bgp: null, ospfCost: {}, rib: [], state: emptyRoutingState() };
}

export function newPc(id: DeviceId, hostname: string, seed: number, ip: string, mask: string, gw: string | null): Pc {
  return { kind: "pc", id, hostname, mac: macFrom("0001.64", seed), ip, mask, gw, arp: {}, port: "FastEthernet0", pending: [] };
}

// ----------------------------------------------------------------------------
// the network
// ----------------------------------------------------------------------------

type L3If = { name: string; ip: string; mask: string; vlan: number | null; port?: PortName; sub?: SubIface };
type Out = { port: PortName; frame: Frame };
type Handled = { outputs: Out[]; steps: string[]; outcome: Outcome; ok: boolean; summary: string; tag?: string };
type Packet = { at: DeviceId; port: PortName; from: DeviceId; fromPort: PortName; frame: Frame; depth: number };

const EVENT_CAP = 400;

const PROTO_NAME: Record<RouteProto, string> = { C: "connected", S: "static", R: "RIP", O: "OSPF", B: "BGP" };

function describeRoute(egress: L3If, nextHop: string, entry: RibEntry | null, ttl: number): string {
  if (!entry) return `Rute: ${networkOf(egress.ip, egress.mask)}/${prefixOf(egress.mask)} terhubung langsung lewat ${abbr(egress.name)}. TTL dikurangi menjadi ${ttl}.`;
  return `Rute ${PROTO_NAME[entry.proto]}: ${entry.net}/${entry.prefix} [${entry.ad}/${entry.metric}] via ${nextHop}, keluar lewat ${abbr(egress.name)}. TTL dikurangi menjadi ${ttl}.`;
}

export class Network {
  devices: Record<DeviceId, Device> = {};
  links: Link[] = [];
  private queue: Packet[] = [];
  private events: SimEvent[] = [];
  private nextEventId = 1;
  private ipId = 0x1c00;
  private iteration = 0;
  private baseTime = 0;
  /** Set when the ping being run gets an answer. */
  private answer: { kind: "reply" | "unreachable"; from: string; ttl: number } | null = null;
  private pinger: { dev: DeviceId; id: number; seq: number } | null = null;
  /** Packets a router holds back while it waits for ARP. */
  private held: { dev: DeviceId; nextHop: string; egress: L3If; ip: IpPdu }[] = [];
  /** When true, transit packets wait for ARP instead of being dropped (the routing labs). */
  holdTransit = false;

  add(device: Device) {
    this.devices[device.id] = device;
    return device;
  }
  connect(a: DeviceId, aPort: PortName, b: DeviceId, bPort: PortName) {
    this.links.push({ id: `${a}:${aPort}-${b}:${bPort}`, a: { dev: a, port: aPort }, b: { dev: b, port: bPort } });
  }
  peer(dev: DeviceId, port: PortName): { dev: DeviceId; port: PortName } | null {
    for (const link of this.links) {
      if (link.a.dev === dev && link.a.port === port) return link.cut ? null : link.b;
      if (link.b.dev === dev && link.b.port === port) return link.cut ? null : link.a;
    }
    return null;
  }
  private portShutdown(dev: DeviceId, port: PortName): boolean {
    const d = this.devices[dev];
    if (d.kind === "switch") return d.ports[port]?.shutdown ?? true;
    if (d.kind === "router") return d.ifaces[port]?.shutdown ?? true;
    return false;
  }
  /** A link is up when both ends exist and neither is shut down. */
  linkUp(dev: DeviceId, port: PortName): boolean {
    const peer = this.peer(dev, port);
    return Boolean(peer) && !this.portShutdown(dev, port) && !this.portShutdown(peer!.dev, peer!.port);
  }

  /** What the port really does: DTP turns an "auto" port next to a trunk into a trunk. */
  effectiveMode(sw: Switch, port: PortName): "access" | "trunk" {
    const p = sw.ports[port];
    if (p.mode === "trunk") return "trunk";
    if (p.mode === "access") return "access";
    const peer = this.peer(sw.id, port);
    if (peer) {
      const other = this.devices[peer.dev];
      if (other.kind === "switch" && other.ports[peer.port]?.mode === "trunk") return "trunk";
    }
    return "access";
  }
  /** True when the port forms a trunk only because the other end asked (DTP). */
  negotiatedTrunk(sw: Switch, port: PortName) {
    return sw.ports[port].mode === "dynamic" && this.effectiveMode(sw, port) === "trunk";
  }
  allows(port: SwPort, vlan: number) {
    return port.allowed === "all" || port.allowed.includes(vlan);
  }
  /** VLANs that actually pass: allowed on the trunk and present in the database. */
  activeVlans(sw: Switch, port: PortName): number[] {
    const p = sw.ports[port];
    const all = Object.keys(sw.vlans).map(Number).sort((a, b) => a - b);
    return all.filter((v) => this.allows(p, v));
  }
  /** A VLAN interface is up only with a live port in that VLAN, like on the real thing. */
  sviUp(sw: Switch, vlan: number): boolean {
    const svi = sw.svis[vlan];
    if (!svi || svi.shutdown || !sw.vlans[vlan]) return false;
    return sw.portOrder.some((name) => {
      if (!this.linkUp(sw.id, name)) return false;
      const mode = this.effectiveMode(sw, name);
      const p = sw.ports[name];
      return mode === "access" ? p.accessVlan === vlan : this.allows(p, vlan);
    });
  }

  hasRouters(): boolean {
    return Object.values(this.devices).some((d) => d.kind === "router");
  }

  /** An independent copy, to try something out without touching the lab. */
  clone(): Network {
    const copy = new Network();
    copy.devices = structuredClone(this.devices);
    copy.links = structuredClone(this.links);
    copy.holdTransit = this.holdTransit;
    return copy;
  }

  clearCaches() {
    this.held = [];
    for (const d of Object.values(this.devices)) {
      if (d.kind === "switch") {
        d.macTable = [];
        d.arp = {};
      } else {
        d.arp = {};
      }
      if (d.kind === "pc") d.pending = [];
    }
  }

  // ---- event plumbing ----------------------------------------------------

  private clockOf(depth: number) {
    return this.baseTime + depth * 0.001;
  }

  private transmit(dev: DeviceId, port: PortName, frame: Frame, depth: number) {
    const peer = this.peer(dev, port);
    if (!peer || !this.linkUp(dev, port)) return;
    this.queue.push({ at: peer.dev, port: peer.port, from: dev, fromPort: port, frame, depth });
  }

  private run() {
    let guard = 0;
    while (this.queue.length > 0 && guard < EVENT_CAP) {
      guard += 1;
      const pkt = this.queue.shift()!;
      const device = this.devices[pkt.at];
      const handled =
        device.kind === "pc" ? this.pcReceive(device, pkt) : device.kind === "switch" ? this.switchReceive(device, pkt) : this.routerReceive(device, pkt);
      this.events.push({
        id: this.nextEventId++,
        depth: pkt.depth,
        time: this.clockOf(pkt.depth),
        from: pkt.from,
        fromPort: pkt.fromPort,
        at: pkt.at,
        atPort: pkt.port,
        type: pkt.frame.type === "arp" ? "ARP" : "ICMP",
        outcome: handled.outcome,
        ok: handled.ok,
        tag: handled.tag ?? this.tagOf(pkt.frame),
        summary: handled.summary,
        steps: handled.steps,
        frame: pkt.frame,
        out: handled.outputs.map((o) => o.frame),
        iteration: this.iteration,
      });
      for (const out of handled.outputs) this.transmit(pkt.at, out.port, out.frame, pkt.depth + 1);
    }
    this.queue = [];
  }

  private tagOf(frame: Frame) {
    const base = frame.type === "arp" ? `ARP ${frame.arp!.op === 1 ? "request" : "reply"}` : frame.ip!.icmp.type === 8 ? "ICMP echo" : frame.ip!.icmp.type === 0 ? "ICMP reply" : "ICMP unreachable";
    return frame.vlan === null ? base : `${base} · VLAN ${frame.vlan}`;
  }

  private newIpId() {
    this.ipId = (this.ipId + 1) & 0xffff;
    return this.ipId;
  }

  // ---- PC ------------------------------------------------------------------

  private arpRequest(srcMac: Mac, srcIp: string, targetIp: string, vlan: number | null = null): Frame {
    return { dst: BROADCAST, src: srcMac, vlan, type: "arp", arp: { op: 1, sha: srcMac, spa: srcIp, tha: "0000.0000.0000", tpa: targetIp } };
  }

  /** The host's stack: pick the next hop, resolve it with ARP, then send. */
  private pcSendIp(pc: Pc, ip: IpPdu, depth: number): boolean {
    if (!pc.ip || !pc.mask) return false;
    const nextHop = sameSubnet(pc.ip, ip.dst, pc.mask) ? ip.dst : pc.gw;
    if (!nextHop) return false;
    const mac = pc.arp[nextHop];
    if (mac) {
      this.transmit(pc.id, pc.port, { dst: mac, src: pc.mac, vlan: null, type: "ip", ip }, depth);
      return true;
    }
    pc.pending.push({ nextHop, ip });
    this.transmit(pc.id, pc.port, this.arpRequest(pc.mac, pc.ip, nextHop), depth);
    return true;
  }

  private pcReceive(pc: Pc, pkt: Packet): Handled {
    const { frame, depth } = pkt;
    const steps: string[] = [];
    if (frame.dst !== pc.mac && frame.dst !== BROADCAST) {
      return { outputs: [], steps: [`Frame tiba di ${abbr(pc.port)}, tetapi MAC tujuan ${frame.dst} bukan milik PC ini (${pc.mac}). Frame dibuang oleh NIC.`], outcome: "drop", ok: false, summary: "MAC tujuan bukan milik PC" };
    }
    if (frame.type === "arp" && frame.arp) {
      const arp = frame.arp;
      if (arp.op === 1) {
        if (arp.tpa !== pc.ip) {
          return { outputs: [], steps: [`Frame broadcast tiba di ${abbr(pc.port)}.`, `Isi ARP bertanya siapa pemilik ${arp.tpa}, sedangkan alamat PC ini ${pc.ip}.`, "PC mengabaikan permintaan itu."], outcome: "ignore", ok: true, summary: `ARP untuk ${arp.tpa} diabaikan` };
        }
        pc.arp[arp.spa] = arp.sha;
        steps.push(`Frame broadcast tiba di ${abbr(pc.port)}; MAC tujuan broadcast, jadi PC memprosesnya.`, `ARP request ini menanyakan ${arp.tpa}, dan itu alamat PC ini.`, `PC mencatat ${arp.spa} = ${arp.sha} di tabel ARP-nya.`, `PC membalas unicast ke ${arp.sha} dengan MAC miliknya (${pc.mac}).`);
        const reply: Frame = { dst: arp.sha, src: pc.mac, vlan: null, type: "arp", arp: { op: 2, sha: pc.mac, spa: pc.ip, tha: arp.sha, tpa: arp.spa } };
        return { outputs: [{ port: pc.port, frame: reply }], steps, outcome: "reply", ok: true, summary: `ARP reply: ${pc.ip} ada di ${pc.mac}` };
      }
      if (arp.tha !== pc.mac) return { outputs: [], steps: ["ARP reply ini bukan untuk PC ini."], outcome: "ignore", ok: true, summary: "ARP reply bukan untuk PC ini" };
      pc.arp[arp.spa] = arp.sha;
      steps.push(`ARP reply tiba: ${arp.spa} berada di MAC ${arp.sha}.`, "PC menyimpannya di tabel ARP, lalu mengirim paket yang tadi menunggu.");
      const outputs: Out[] = [];
      const waiting = pc.pending.filter((p) => p.nextHop === arp.spa);
      pc.pending = pc.pending.filter((p) => p.nextHop !== arp.spa);
      for (const p of waiting) outputs.push({ port: pc.port, frame: { dst: arp.sha, src: pc.mac, vlan: null, type: "ip", ip: p.ip } });
      return { outputs, steps, outcome: "learn", ok: true, summary: `ARP dipelajari: ${arp.spa}` };
    }
    const ip = frame.ip!;
    if (ip.dst !== pc.ip) {
      return { outputs: [], steps: [`Paket IP untuk ${ip.dst} tiba, tetapi alamat PC ini ${pc.ip}. Dibuang.`], outcome: "drop", ok: false, summary: "IP tujuan bukan milik PC" };
    }
    if (ip.icmp.type === 8) {
      steps.push(`Paket ICMP echo request dari ${ip.src} tiba (TTL ${ip.ttl}).`, "PC menyusun echo reply dengan identifier dan nomor urut yang sama.");
      const reply: IpPdu = { src: pc.ip, dst: ip.src, ttl: 128, ipId: this.newIpId(), icmp: { type: 0, code: 0, id: ip.icmp.id, seq: ip.icmp.seq } };
      const nextHop = sameSubnet(pc.ip, reply.dst, pc.mask) ? reply.dst : pc.gw;
      if (nextHop && !pc.arp[nextHop]) steps.push(`MAC untuk ${nextHop} belum diketahui, jadi PC mengirim ARP request dulu; balasan menunggu.`);
      else if (nextHop) steps.push(`Balasan dikirim ke next hop ${nextHop} (${pc.arp[nextHop]}).`);
      const before = this.queue.length;
      this.pcSendIp(pc, reply, depth + 1);
      const produced = this.queue.splice(before);
      return { outputs: produced.map((q) => ({ port: pc.port, frame: q.frame })), steps, outcome: "reply", ok: true, summary: `Echo reply dikirim ke ${ip.src}` };
    }
    if (ip.icmp.type === 0 && this.pinger && this.pinger.dev === pc.id && ip.icmp.id === this.pinger.id && ip.icmp.seq === this.pinger.seq) {
      this.answer = { kind: "reply", from: ip.src, ttl: ip.ttl };
      return { outputs: [], steps: [`Echo reply dari ${ip.src} tiba (TTL ${ip.ttl}).`, "Identifier dan nomor urutnya cocok dengan ping yang sedang berjalan: ping berhasil."], outcome: "deliver", ok: true, summary: `Echo reply diterima dari ${ip.src}` };
    }
    if (ip.icmp.type === 3 && this.pinger && this.pinger.dev === pc.id) {
      this.answer = { kind: "unreachable", from: ip.src, ttl: ip.ttl };
      return { outputs: [], steps: [`Pesan ICMP "destination unreachable" tiba dari ${ip.src}.`, "Router di jalur itu memberi tahu bahwa tujuan tidak punya rute."], outcome: "deliver", ok: false, summary: `Destination unreachable dari ${ip.src}` };
    }
    return { outputs: [], steps: ["Paket ICMP yang tidak dikenali diabaikan."], outcome: "ignore", ok: true, summary: "ICMP diabaikan" };
  }

  // ---- switch --------------------------------------------------------------

  private egressPorts(sw: Switch, vlan: number, exclude: PortName | null): { port: PortName; tagged: boolean; mode: "access" | "trunk" }[] {
    const result: { port: PortName; tagged: boolean; mode: "access" | "trunk" }[] = [];
    for (const name of sw.portOrder) {
      if (name === exclude || !this.linkUp(sw.id, name)) continue;
      const p = sw.ports[name];
      const mode = this.effectiveMode(sw, name);
      if (mode === "access" && p.accessVlan === vlan) result.push({ port: name, tagged: false, mode });
      if (mode === "trunk" && this.allows(p, vlan) && sw.vlans[vlan]) result.push({ port: name, tagged: vlan !== p.native, mode });
    }
    return result;
  }

  /** L2 forwarding inside the switch: known unicast goes to one port, everything else floods the VLAN. */
  private l2Forward(sw: Switch, vlan: number, frame: Frame, inPort: PortName | null, steps: string[]): { outputs: Out[]; flooded: boolean; filtered: boolean } {
    const known = frame.dst === BROADCAST ? undefined : sw.macTable.find((e) => e.vlan === vlan && e.mac === frame.dst);
    if (known) {
      if (known.port === inPort) {
        steps.push(`MAC tujuan ${frame.dst} dipelajari di port yang sama (${abbr(inPort!)}), jadi frame disaring (tidak diteruskan).`);
        return { outputs: [], flooded: false, filtered: true };
      }
      const out = this.egressPorts(sw, vlan, null).find((e) => e.port === known.port);
      if (out) {
        steps.push(`MAC tujuan ${frame.dst} ada di tabel MAC VLAN ${vlan}: keluar lewat ${abbr(known.port)} saja${out.mode === "trunk" ? (out.tagged ? `, diberi tag 802.1Q VLAN ${vlan}` : ", tanpa tag (VLAN native)") : ", tanpa tag (port access)"}.`);
        return { outputs: [{ port: out.port, frame: { ...frame, vlan: out.tagged ? vlan : null } }], flooded: false, filtered: false };
      }
    }
    const targets = this.egressPorts(sw, vlan, inPort);
    steps.push(
      frame.dst === BROADCAST
        ? `MAC tujuan broadcast: frame di-flood ke semua port VLAN ${vlan} selain ${inPort ? abbr(inPort) : "sumber"}.`
        : `MAC tujuan ${frame.dst} belum ada di tabel MAC VLAN ${vlan} (unknown unicast): frame di-flood ke semua port VLAN ${vlan}.`,
    );
    if (targets.length === 0) steps.push(`Tidak ada port lain di VLAN ${vlan}; frame tidak punya tujuan.`);
    for (const t of targets) steps.push(`  → ${abbr(t.port)}: ${t.mode === "trunk" ? (t.tagged ? `trunk, diberi tag VLAN ${vlan}` : "trunk, VLAN native tanpa tag") : "access, tanpa tag"}.`);
    return { outputs: targets.map((t) => ({ port: t.port, frame: { ...frame, vlan: t.tagged ? vlan : null } })), flooded: true, filtered: false };
  }

  private switchReceive(sw: Switch, pkt: Packet): Handled {
    const { frame, port } = pkt;
    const p = sw.ports[port];
    const steps: string[] = [];
    const fail = (why: string, summary: string): Handled => ({ outputs: [], steps: [...steps, why], outcome: "drop", ok: false, summary });

    if (p.shutdown) return fail(`Port ${abbr(port)} dalam keadaan shutdown. Frame dibuang.`, "port shutdown");
    const mode = this.effectiveMode(sw, port);
    let vlan: number;
    if (mode === "access") {
      if (frame.vlan !== null) return fail(`Port ${abbr(port)} adalah port access, tetapi frame datang dengan tag 802.1Q VLAN ${frame.vlan}. Port access tidak menerima frame bertag; frame dibuang.`, "frame bertag di port access");
      vlan = p.accessVlan;
      steps.push(`Frame tiba di ${abbr(port)}, port access di VLAN ${vlan}. Frame belum bertag: switch memasukkannya ke VLAN ${vlan} sesuai konfigurasi port.`);
    } else {
      vlan = frame.vlan ?? p.native;
      steps.push(
        frame.vlan === null
          ? `Frame tanpa tag tiba di trunk ${abbr(port)}: switch menganggapnya milik VLAN native (${p.native}).`
          : `Frame bertag 802.1Q tiba di trunk ${abbr(port)}: VLAN ${vlan}.`,
      );
      if (!this.allows(p, vlan)) return fail(`VLAN ${vlan} tidak ada dalam daftar allowed VLAN trunk ${abbr(port)}. Frame dibuang.`, `VLAN ${vlan} tidak diizinkan di trunk`);
    }
    if (!sw.vlans[vlan]) return fail(`VLAN ${vlan} tidak ada di database VLAN switch ini. Frame dibuang.`, `VLAN ${vlan} tidak ada`);

    const existing = sw.macTable.find((e) => e.vlan === vlan && e.mac === frame.src);
    if (!existing) {
      sw.macTable.push({ vlan, mac: frame.src, port });
      steps.push(`MAC sumber ${frame.src} dipelajari di VLAN ${vlan} pada ${abbr(port)} (dicatat di tabel MAC).`);
    } else if (existing.port !== port) {
      existing.port = port;
      steps.push(`MAC sumber ${frame.src} berpindah: tabel MAC VLAN ${vlan} diperbarui ke ${abbr(port)}.`);
    } else {
      steps.push(`MAC sumber ${frame.src} sudah ada di tabel MAC VLAN ${vlan} (${abbr(port)}).`);
    }

    // multilayer: the frame may be meant for the switch itself
    if (sw.layer3) {
      const svi = sw.svis[vlan];
      const sviIsUp = svi && svi.ip && this.sviUp(sw, vlan);
      if (frame.type === "arp" && frame.arp && frame.arp.op === 1 && sviIsUp && frame.arp.tpa === svi.ip) {
        steps.push(`ARP request menanyakan ${frame.arp.tpa}, yaitu alamat Vlan${vlan} milik switch ini. Switch menjawab dengan MAC-nya (${sw.mac}).`);
        sw.arp[frame.arp.spa] = frame.arp.sha;
        const reply: Frame = { dst: frame.arp.sha, src: sw.mac, vlan: null, type: "arp", arp: { op: 2, sha: sw.mac, spa: svi.ip!, tha: frame.arp.sha, tpa: frame.arp.spa } };
        const back = this.l2Forward(sw, vlan, reply, null, []);
        return { outputs: back.outputs, steps, outcome: "reply", ok: true, summary: `ARP reply dari Vlan${vlan} (${svi.ip})` };
      }
      if (frame.dst === sw.mac) {
        return this.l3SwitchRoute(sw, vlan, frame, port, steps);
      }
    }
    const forwarded = this.l2Forward(sw, vlan, frame, port, steps);
    const outcome: Outcome = forwarded.flooded ? "flood" : forwarded.filtered ? "drop" : "forward";
    return {
      outputs: forwarded.outputs,
      steps,
      outcome,
      ok: !forwarded.filtered,
      summary: forwarded.flooded ? `Flood di VLAN ${vlan}` : forwarded.filtered ? "frame disaring" : `Diteruskan di VLAN ${vlan}`,
    };
  }

  // ---- layer 3: shared by routers and multilayer switches -------------------

  /** Connected interfaces of a layer-3 device, as {name, ip, mask}. */
  private l3Interfaces(dev: Router | Switch): L3If[] {
    const list: L3If[] = [];
    if (dev.kind === "router") {
      for (const iface of Object.values(dev.ifaces)) {
        if (iface.shutdown) continue;
        if (iface.ip && iface.mask) list.push({ name: iface.name, ip: iface.ip, mask: iface.mask, vlan: null, port: iface.name });
        for (const sub of Object.values(iface.subs)) {
          if (sub.ip && sub.mask && sub.vlan !== null) list.push({ name: sub.name, ip: sub.ip, mask: sub.mask, vlan: sub.vlan, port: iface.name, sub });
        }
      }
    } else {
      for (const [vlan, svi] of Object.entries(dev.svis)) {
        const id = Number(vlan);
        if (svi.ip && svi.mask && this.sviUp(dev, id)) list.push({ name: `Vlan${id}`, ip: svi.ip, mask: svi.mask, vlan: id });
      }
    }
    return list;
  }

  /** Ingress for a router: which logical interface did this frame arrive on? */
  private routerReceive(r: Router, pkt: Packet): Handled {
    const { frame, port } = pkt;
    const iface = r.ifaces[port];
    const steps: string[] = [];
    const fail = (why: string, summary: string): Handled => ({ outputs: [], steps: [...steps, why], outcome: "drop", ok: false, summary });
    if (!iface || iface.shutdown) return fail(`Interface ${abbr(port)} dalam keadaan shutdown (administratively down). Frame dibuang.`, "interface shutdown");

    let logical: { name: string; ip: string | null; mask: string | null; vlan: number | null };
    if (frame.vlan !== null) {
      const sub = Object.values(iface.subs).find((s) => s.vlan === frame.vlan && !s.native);
      if (!sub) return fail(`Frame bertag 802.1Q VLAN ${frame.vlan} tiba di ${abbr(port)}, tetapi tidak ada subinterface dengan "encapsulation dot1Q ${frame.vlan}". Frame dibuang.`, `tidak ada subinterface VLAN ${frame.vlan}`);
      logical = sub;
      steps.push(`Frame bertag 802.1Q VLAN ${frame.vlan} tiba di ${abbr(port)}. Router mencocokkan tag itu dengan subinterface ${abbr(sub.name)} (encapsulation dot1Q ${sub.vlan}) dan melepas tag-nya.`);
    } else {
      const nativeSub = Object.values(iface.subs).find((s) => s.native);
      logical = nativeSub ?? { name: iface.name, ip: iface.ip, mask: iface.mask, vlan: null };
      steps.push(`Frame tanpa tag tiba di ${abbr(port)}; diproses oleh ${abbr(logical.name)}.`);
    }
    if (!logical.ip || !logical.mask) return fail(`Interface ${abbr(logical.name)} belum punya alamat IP, jadi router tidak memproses frame ini.`, "interface tanpa IP");
    if (frame.dst !== iface.mac && frame.dst !== BROADCAST) return fail(`MAC tujuan ${frame.dst} bukan MAC interface ini (${iface.mac}). Frame dibuang.`, "bukan untuk router");

    return this.l3Process(r, { name: logical.name, ip: logical.ip, mask: logical.mask, vlan: logical.vlan, port }, frame, steps);
  }

  /** A multilayer switch routing a frame that was addressed to its own MAC. */
  private l3SwitchRoute(sw: Switch, vlan: number, frame: Frame, inPort: PortName, steps: string[]): Handled {
    const svi = sw.svis[vlan];
    if (!svi || !svi.ip || !svi.mask) {
      return { outputs: [], steps: [...steps, `Frame ditujukan ke MAC switch, tetapi tidak ada interface Vlan${vlan} dengan alamat IP. Frame dibuang.`], outcome: "drop", ok: false, summary: `tidak ada SVI untuk VLAN ${vlan}` };
    }
    if (!this.sviUp(sw, vlan)) {
      return { outputs: [], steps: [...steps, `Interface Vlan${vlan} dalam keadaan down. Frame dibuang.`], outcome: "drop", ok: false, summary: `Vlan${vlan} down` };
    }
    steps.push(`MAC tujuan ${frame.dst} adalah MAC switch sendiri: frame diserahkan ke interface Vlan${vlan} (${svi.ip}) untuk diproses di layer 3.`);
    void inPort;
    return this.l3Process(sw, { name: `Vlan${vlan}`, ip: svi.ip, mask: svi.mask, vlan, port: undefined }, frame, steps);
  }

  private l3Process(
    dev: Router | Switch,
    ingress: { name: string; ip: string; mask: string; vlan: number | null; port?: PortName },
    frame: Frame,
    steps: string[],
  ): Handled {
    const mac = dev.kind === "router" ? dev.ifaces[ingress.port!].mac : dev.mac;
    const arpTable = dev.arp;
    const ifaces = this.l3Interfaces(dev);

    if (frame.type === "arp" && frame.arp) {
      const arp = frame.arp;
      if (arp.op === 1) {
        if (arp.tpa !== ingress.ip) return { outputs: [], steps: [...steps, `ARP request menanyakan ${arp.tpa}, bukan ${ingress.ip}. Diabaikan.`], outcome: "ignore", ok: true, summary: "ARP bukan untuk router" };
        arpTable[arp.spa] = arp.sha;
        steps.push(`ARP request menanyakan ${arp.tpa}, yaitu alamat ${abbr(ingress.name)}.`, `${dev.hostname} mencatat ${arp.spa} = ${arp.sha} dan membalas dengan MAC ${mac}.`);
        const reply: Frame = { dst: arp.sha, src: mac, vlan: frame.vlan, type: "arp", arp: { op: 2, sha: mac, spa: ingress.ip, tha: arp.sha, tpa: arp.spa } };
        return { outputs: this.l3Out(dev, ingress, reply), steps, outcome: "reply", ok: true, summary: `ARP reply: ${ingress.ip} ada di ${mac}` };
      }
      if (arp.tha !== mac && arp.tpa !== ingress.ip) return { outputs: [], steps: [...steps, "ARP reply ini bukan untuk router."], outcome: "ignore", ok: true, summary: "ARP reply bukan untuk router" };
      arpTable[arp.spa] = arp.sha;
      const waiting = this.held.filter((h) => h.dev === dev.id && h.nextHop === arp.spa);
      if (waiting.length > 0) {
        this.held = this.held.filter((h) => !waiting.includes(h));
        const released = waiting.flatMap((h) => this.l3Out(dev, h.egress, { dst: arp.sha, src: dev.kind === "router" ? dev.ifaces[h.egress.port!].mac : dev.mac, vlan: null, type: "ip", ip: h.ip }));
        return { outputs: released, steps: [...steps, `ARP reply tiba: ${arp.spa} berada di MAC ${arp.sha}. Router mencatatnya di tabel ARP.`, "Paket yang menunggu ARP kini dikirim ke MAC itu."], outcome: "route", ok: true, summary: `ARP dipelajari, paket ke ${arp.spa} diteruskan` };
      }
      return { outputs: [], steps: [...steps, `ARP reply tiba: ${arp.spa} berada di MAC ${arp.sha}. Router mencatatnya di tabel ARP.`, "Paket yang tadi memicu ARP sudah dibuang (router tidak menahannya); paket berikutnya akan memakai entri ini."], outcome: "learn", ok: true, summary: `ARP dipelajari: ${arp.spa}` };
    }

    const ip = frame.ip!;
    const own = ifaces.find((i) => i.ip === ip.dst);
    if (own) {
      if (ip.icmp.type === 8) {
        steps.push(`Paket ICMP echo request untuk ${ip.dst}, alamat router/switch ini. Dibalas langsung.`);
        const reply: IpPdu = { src: ip.dst, dst: ip.src, ttl: 255, ipId: this.newIpId(), icmp: { type: 0, code: 0, id: ip.icmp.id, seq: ip.icmp.seq } };
        const sent = this.l3Emit(dev, reply, steps);
        return { outputs: sent, steps, outcome: "reply", ok: true, summary: `Echo reply dari ${ip.dst}` };
      }
      if (ip.icmp.type === 0 && this.pinger && this.pinger.dev === dev.id && ip.icmp.id === this.pinger.id && ip.icmp.seq === this.pinger.seq) {
        this.answer = { kind: "reply", from: ip.src, ttl: ip.ttl };
        return { outputs: [], steps: [...steps, `Echo reply dari ${ip.src} tiba (TTL ${ip.ttl}): ping berhasil.`], outcome: "deliver", ok: true, summary: `Echo reply diterima dari ${ip.src}` };
      }
      if (ip.icmp.type === 3 && this.pinger && this.pinger.dev === dev.id) {
        this.answer = { kind: "unreachable", from: ip.src, ttl: ip.ttl };
        return { outputs: [], steps: [...steps, `ICMP destination unreachable tiba dari ${ip.src}.`], outcome: "deliver", ok: false, summary: `Destination unreachable dari ${ip.src}` };
      }
      return { outputs: [], steps: [...steps, "Paket ICMP diabaikan."], outcome: "ignore", ok: true, summary: "ICMP diabaikan" };
    }

    if (dev.kind === "switch" && !dev.ipRouting) {
      return { outputs: [], steps: [...steps, `Paket untuk ${ip.dst} bukan untuk switch ini, dan "ip routing" belum diaktifkan, jadi switch tidak meneruskannya antar VLAN. Paket dibuang.`], outcome: "drop", ok: false, summary: "ip routing mati" };
    }
    const route = this.resolveRoute(dev, ip.dst, ifaces);
    steps.push(`Tujuan ${ip.dst} bukan alamat perangkat ini, jadi ini harus di-route. ${dev.hostname} mencari di tabel routing.`);
    if (!route) {
      steps.push(`Tidak ada rute ke ${ip.dst}. Paket dibuang dan ICMP "destination host unreachable" dikirim ke ${ip.src}.`);
      const err: IpPdu = { src: ingress.ip, dst: ip.src, ttl: 255, ipId: this.newIpId(), icmp: { type: 3, code: 1, id: 0, seq: 0 } };
      const sent = this.l3Emit(dev, err, steps);
      return { outputs: sent, steps, outcome: "reply", ok: false, summary: `Tidak ada rute ke ${ip.dst}`, tag: "ICMP unreachable" };
    }
    const { egress, nextHop, entry } = route;
    if (ip.ttl <= 1) return { outputs: [], steps: [...steps, "TTL habis. Paket dibuang."], outcome: "drop", ok: false, summary: "TTL habis" };
    steps.push(describeRoute(egress, nextHop, entry, ip.ttl - 1));
    const forwarded: IpPdu = { ...ip, ttl: ip.ttl - 1 };
    const outputs = this.l3EmitVia(dev, forwarded, egress, steps, nextHop, this.holdTransit);
    const arpMissing = !arpTable[nextHop];
    const holding = arpMissing && this.holdTransit;
    return {
      outputs,
      steps,
      outcome: "route",
      ok: !arpMissing || holding,
      summary: arpMissing ? (holding ? `ARP untuk ${nextHop} dulu; paket ditahan` : `ARP untuk ${nextHop} dulu; paket pertama dibuang`) : `Di-route ${abbr(ingress.name)} → ${abbr(egress.name)}`,
    };
  }

  /** Longest-prefix match over the routing table; falls back to connected networks while no table exists. */
  private resolveRoute(dev: Router | Switch, dst: string, ifaces: L3If[]): { egress: L3If; nextHop: string; entry: RibEntry | null } | null {
    if (dev.kind !== "router" || dev.rib.length === 0) {
      const egress = ifaces.find((i) => sameSubnet(i.ip, dst, i.mask));
      return egress ? { egress, nextHop: dst, entry: null } : null;
    }
    const target = ipToInt(dst);
    let bestPrefix = -1;
    let matches: RibEntry[] = [];
    for (const e of dev.rib) {
      const mask = e.prefix === 0 ? 0 : (0xffffffff << (32 - e.prefix)) >>> 0;
      if (((target & mask) >>> 0) !== ipToInt(e.net)) continue;
      if (e.prefix > bestPrefix) {
        bestPrefix = e.prefix;
        matches = [e];
      } else if (e.prefix === bestPrefix) matches.push(e);
    }
    if (matches.length === 0) return null;
    // equal-cost paths share load per destination, like CEF
    const entry = matches[target % matches.length];
    const egress = ifaces.find((i) => i.name === entry.iface);
    if (!egress) return null;
    return { egress, nextHop: entry.nextHop ?? dst, entry: entry.proto === "C" ? null : entry };
  }

  /** Put a frame onto the wire from a logical interface. */
  private l3Out(dev: Router | Switch, logical: { name: string; vlan: number | null; port?: PortName }, frame: Frame): Out[] {
    if (dev.kind === "router") return [{ port: logical.port!, frame: { ...frame, vlan: logical.vlan } }];
    // multilayer switch: the frame enters the VLAN's own L2 forwarding
    const vlan = logical.vlan!;
    return this.l2Forward(dev, vlan, { ...frame, vlan: null }, null, []).outputs;
  }

  private l3EmitVia(dev: Router | Switch, ip: IpPdu, egress: L3If, steps: string[], nextHop: string = ip.dst, hold = false): Out[] {
    const mac = dev.kind === "router" ? dev.ifaces[egress.port!].mac : dev.mac;
    const known = dev.arp[nextHop];
    if (known) {
      steps.push(`MAC untuk ${nextHop} sudah ada di tabel ARP (${known}). Paket dibungkus frame baru dan dikirim lewat ${abbr(egress.name)}.`);
      return this.l3Out(dev, egress, { dst: known, src: mac, vlan: null, type: "ip", ip });
    }
    if (hold) {
      this.held.push({ dev: dev.id, nextHop, egress, ip });
      steps.push(`Tabel ARP belum punya ${nextHop}. ${dev.hostname} mengirim ARP request lewat ${abbr(egress.name)} dan menahan paket ini sampai ARP reply datang.`);
    } else {
      steps.push(`Tabel ARP belum punya ${nextHop}. ${dev.hostname} mengirim ARP request lewat ${abbr(egress.name)} dan membuang paket ini; ping berikutnya akan berhasil.`);
    }
    return this.l3Out(dev, egress, this.arpRequest(mac, egress.ip, nextHop));
  }

  /** A layer-3 device sending its own packet (a reply, an error, or a ping). */
  private l3Emit(dev: Router | Switch, ip: IpPdu, steps: string[]): Out[] {
    const route = this.resolveRoute(dev, ip.dst, this.l3Interfaces(dev));
    if (!route) {
      steps.push(`Tidak ada rute ke ${ip.dst}; paket tidak bisa dikirim.`);
      return [];
    }
    return this.l3EmitVia(dev, ip, route.egress, steps, route.nextHop, this.holdTransit);
  }

  // ---- ping ------------------------------------------------------------------

  /** Run one ping exchange, `count` times, from a device. */
  ping(srcId: DeviceId, dstIp: string, count: number): PingResult {
    const src = this.devices[srcId];
    const iterations: Iteration[] = [];
    const id = 1 + Math.floor(this.ipId % 5);
    this.baseTime = 0;
    let probed = false;

    for (let i = 1; i <= count; i += 1) {
      this.iteration = i - 1;
      this.events = [];
      this.held = [];
      this.answer = null;
      this.pinger = { dev: srcId, id, seq: i };
      this.baseTime = (i - 1) * (src.kind === "pc" ? 1.0 : 2.0);
      const ip: IpPdu = { src: "", dst: dstIp, ttl: src.kind === "pc" ? 128 : 255, ipId: this.newIpId(), icmp: { type: 8, code: 0, id, seq: i } };
      let started = false;
      if (src.kind === "pc") {
        ip.src = src.ip;
        started = this.pcSendIp(src, ip, 0);
      } else {
        const route = this.resolveRoute(src, dstIp, this.l3Interfaces(src));
        const ownIp = this.l3Interfaces(src).find((x) => x.ip === dstIp);
        if (ownIp) {
          this.answer = { kind: "reply", from: dstIp, ttl: 255 };
          started = true;
        } else if (route) {
          ip.src = route.egress.ip;
          const steps: string[] = [];
          const outs = this.l3EmitVia(src, ip, route.egress, steps, route.nextHop, false);
          for (const out of outs) this.transmit(srcId, out.port, out.frame, 0);
          started = true;
        }
      }
      if (!started) {
        if (!probed) return { dst: dstIp, sent: count, iterations: [], error: "no-route" };
      }
      probed = true;
      this.run();
      const answer = this.answer as { kind: "reply" | "unreachable"; from: string; ttl: number } | null;
      const eventsHere = this.events;
      const hops = eventsHere.filter((e) => e.ok && e.outcome !== "ignore").length;
      iterations.push(
        answer?.kind === "reply"
          ? { index: i, ok: true, ttl: answer.ttl, rttMs: Math.max(0, Math.round(hops * 0.35) + (i === 1 ? 1 : 0)), events: eventsHere }
          : answer?.kind === "unreachable"
            ? { index: i, ok: false, failure: "unreachable", from: answer.from, events: eventsHere }
            : { index: i, ok: false, failure: "timeout", events: eventsHere },
      );
    }
    this.pinger = null;
    return { dst: dstIp, sent: count, iterations };
  }
}
