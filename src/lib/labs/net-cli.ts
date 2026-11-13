import {
  type Device,
  type Iteration,
  type Network,
  type Pc,
  type Router,
  type SubIface,
  type Switch,
  abbr,
  ipToInt,
  networkOf,
  prefixOf,
  validIp,
  validMask,
  vlanName,
} from "./net-sim";

/**
 * A Cisco IOS command line for the lab's switches, routers and a Windows-style
 * prompt for the PCs. Modes, prefix abbreviations ("sh vl br"), "?" help, the
 * "% Invalid input detected" caret, and the exact column layout of the show
 * commands follow the real thing, so what is typed here can be typed on a
 * device unchanged.
 */

export type CliMode = "user" | "priv" | "config" | "config-if" | "config-if-range" | "config-vlan" | "config-subif";

export type CliSession = {
  dev: string;
  mode: CliMode;
  /** The interfaces being configured: names for a port, "Vlan10" for an SVI, "Gi0/0.10" for a subinterface. */
  targets: string[];
  vlanId: number | null;
  history: string[];
};

export type PingRun = {
  kind: "ios" | "pc";
  iterations: Iteration[];
  /** What the terminal shows after each iteration finished, cumulative for IOS and one added line for a PC. */
  stages: string[];
  headerLines: string[];
  footerLines: string[];
  dst: string;
};

export type CliResult = { lines: string[]; ping?: PingRun; clear?: boolean };

export function newSession(dev: string): CliSession {
  return { dev, mode: "user", targets: [], vlanId: null, history: [] };
}

const PC_PROMPT = "C:\\>";

export function promptOf(net: Network, session: CliSession): string {
  const d = net.devices[session.dev];
  if (d.kind === "pc") return PC_PROMPT;
  const suffix: Record<CliMode, string> = {
    user: ">",
    priv: "#",
    config: "(config)#",
    "config-if": "(config-if)#",
    "config-if-range": "(config-if-range)#",
    "config-vlan": "(config-vlan)#",
    "config-subif": "(config-subif)#",
  };
  return `${d.hostname}${suffix[session.mode]}`;
}

// ----------------------------------------------------------------------------
// names, ranges and formatting helpers
// ----------------------------------------------------------------------------

const TYPES: [RegExp, string][] = [
  [/^(fastethernet|fa|f)$/i, "FastEthernet"],
  [/^(gigabitethernet|gigabit|gig|gi|g)$/i, "GigabitEthernet"],
];

/** "fa0/1", "Gi 0/2", "gigabitethernet0/0.10" → canonical name, or null. */
export function resolvePort(dev: Device, text: string): string | null {
  const m = text.trim().match(/^([a-zA-Z]+)\s*(\d+\/\d+)(\.\d+)?$/);
  if (!m) return null;
  const type = TYPES.find(([re]) => re.test(m[1]));
  if (!type) return null;
  const base = `${type[1]}${m[2]}`;
  if (dev.kind === "switch") return dev.ports[base] && !m[3] ? base : null;
  if (dev.kind === "router") return dev.ifaces[base] ? `${base}${m[3] ?? ""}` : null;
  return null;
}

/** "10,20,30-32" → [10,20,30,31,32]; null when malformed. */
export function parseVlanList(text: string): number[] | null {
  const result: number[] = [];
  for (const part of text.split(",")) {
    const m = part.trim().match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return null;
    const from = Number(m[1]);
    const to = m[2] ? Number(m[2]) : from;
    if (from < 1 || to > 4094 || to < from) return null;
    for (let v = from; v <= to; v += 1) result.push(v);
  }
  return [...new Set(result)].sort((a, b) => a - b);
}

export function formatVlanList(ids: number[]): string {
  const sorted = [...ids].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j += 1;
    parts.push(j > i ? `${sorted[i]}-${sorted[j]}` : String(sorted[i]));
    i = j + 1;
  }
  return parts.join(",") || "none";
}

const pad = (text: string, width: number) => (text.length >= width ? `${text} ` : text.padEnd(width));

/** Expand "fa0/1 - 3", "fa0/1 - fa0/3", "fa0/1-3", "fa0/1 - 2 , fa0/5" into port names. */
function expandRange(dev: Device, text: string): string[] | null {
  const ports: string[] = [];
  for (const chunk of text.split(",")) {
    const m = chunk.trim().match(/^([a-zA-Z]+)\s*(\d+)\/(\d+)\s*(?:-\s*(?:([a-zA-Z]+)\s*\d+\/)?(\d+))?$/);
    if (!m) return null;
    const first = resolvePort(dev, `${m[1]}${m[2]}/${m[3]}`);
    if (!first) return null;
    const last = m[5] ? Number(m[5]) : Number(m[3]);
    for (let n = Number(m[3]); n <= last; n += 1) {
      const name = resolvePort(dev, `${m[1]}${m[2]}/${n}`);
      if (!name) return null;
      ports.push(name);
    }
  }
  return ports;
}

// ----------------------------------------------------------------------------
// command definitions
// ----------------------------------------------------------------------------

type Ctx = {
  net: Network;
  dev: Switch | Router;
  sess: CliSession;
  out: string[];
  /** Filled by commands that run a ping. */
  ping?: PingRun;
};
type Def = {
  pattern: string;
  help: string;
  modes: CliMode[];
  /** Allowed on this kind of device only. */
  on?: "switch" | "router" | "layer3";
  run: (ctx: Ctx, args: string[]) => void;
};

const EXEC: CliMode[] = ["priv"];
const CONFIGS: CliMode[] = ["config", "config-if", "config-if-range", "config-vlan", "config-subif"];
const SWITCH_IF: CliMode[] = ["config-if", "config-if-range"];

const KEYWORD_HELP: Record<string, string> = {
  show: "Show running system information",
  configure: "Enter configuration mode",
  enable: "Turn on privileged commands",
  disable: "Turn off privileged commands",
  exit: "Exit from the EXEC",
  end: "Exit to privileged EXEC",
  ping: "Send echo messages",
  vlan: "VLAN commands",
  interface: "Select an interface to configure",
  hostname: "Set system's network name",
  switchport: "Set switching mode characteristics",
  shutdown: "Shutdown the selected interface",
  no: "Negate a command or set its defaults",
  ip: "Interface Internet Protocol config commands",
  name: "Ascii name of the VLAN",
  description: "Interface specific description",
  encapsulation: "Set encapsulation type for an interface",
  copy: "Copy from one file to another",
  write: "Write running configuration to memory, network, or terminal",
  clear: "Reset functions",
  do: "To run exec commands in config mode",
  mode: "Set trunking mode of the interface",
  access: "Set access mode characteristics of the interface",
  trunk: "Set trunking characteristics of the interface",
  allowed: "Set allowed VLAN characteristics when interface is in trunking mode",
  native: "Set trunking native characteristics when interface is in trunking mode",
  routing: "Enable IP routing",
  vlans: "Virtual LANs Information",
  mac: "MAC configuration",
  interfaces: "Interface status and configuration",
  brief: "VLAN status in brief",
  route: "IP routing table",
  arp: "IP ARP table",
  "running-config": "Current operating configuration",
  trunk_: "",
};

// ---- shared output builders -------------------------------------------------

function physicalStatus(net: Network, dev: Switch | Router, port: string): { status: string; protocol: string } {
  const shut = dev.kind === "switch" ? dev.ports[port].shutdown : dev.ifaces[port].shutdown;
  if (shut) return { status: "administratively down", protocol: "down" };
  return net.linkUp(dev.id, port) ? { status: "up", protocol: "up" } : { status: "down", protocol: "down" };
}

function ipBrief(ctx: Ctx): string[] {
  const { net, dev } = ctx;
  const lines = ["Interface              IP-Address      OK? Method Status                Protocol"];
  const row = (name: string, ip: string | null, status: { status: string; protocol: string }, method = "unset") =>
    lines.push(`${pad(name, 23)}${pad(ip ?? "unassigned", 16)}YES ${pad(ip ? "manual" : method, 7)}${pad(status.status, 22)}${status.protocol}`);
  if (dev.kind === "router") {
    for (const name of dev.ifaceOrder) {
      const iface = dev.ifaces[name];
      row(name, iface.ip, physicalStatus(net, dev, name));
      for (const sub of Object.values(iface.subs)) {
        const up = !iface.shutdown && net.linkUp(dev.id, name) && sub.vlan !== null;
        row(sub.name, sub.ip, up ? { status: "up", protocol: "up" } : { status: iface.shutdown ? "administratively down" : "down", protocol: "down" });
      }
    }
  } else {
    const vlansWithSvi = new Set([1, ...Object.keys(dev.svis).map(Number)]);
    for (const vlan of [...vlansWithSvi].sort((a, b) => a - b)) {
      const svi = dev.svis[vlan];
      const status = !svi || svi.shutdown ? { status: "administratively down", protocol: "down" } : net.sviUp(dev, vlan) ? { status: "up", protocol: "up" } : { status: "up", protocol: "down" };
      row(`Vlan${vlan}`, svi?.ip ?? null, vlan === 1 && !svi ? { status: "administratively down", protocol: "down" } : status);
    }
    for (const name of dev.portOrder) row(name, null, physicalStatus(net, dev, name));
  }
  return lines;
}

function wrapPorts(ports: string[], width = 31): string[] {
  const lines: string[] = [];
  let current = "";
  for (const port of ports) {
    const next = current ? `${current}, ${port}` : port;
    if (next.length > width && current) {
      lines.push(current);
      current = port;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function showVlanBrief(ctx: Ctx): string[] {
  const sw = ctx.dev as Switch;
  const lines = ["", "VLAN Name                             Status    Ports", "---- -------------------------------- --------- -------------------------------"];
  const ids = Object.keys(sw.vlans).map(Number).sort((a, b) => a - b);
  for (const id of ids) {
    const members = sw.portOrder.filter((p) => ctx.net.effectiveMode(sw, p) === "access" && sw.ports[p].accessVlan === id).map(abbr);
    const wrapped = wrapPorts(members);
    lines.push(`${pad(String(id), 5)}${pad(sw.vlans[id], 33)}${pad("active", 10)}${wrapped[0] ?? ""}`.trimEnd());
    for (const more of wrapped.slice(1)) lines.push(`${" ".repeat(48)}${more}`);
  }
  const fixed: [number, string][] = [[1002, "fddi-default"], [1003, "token-ring-default"], [1004, "fddinet-default"], [1005, "trnet-default"]];
  for (const [id, name] of fixed) if (!sw.vlans[id]) lines.push(`${pad(String(id), 5)}${pad(name, 33)}act/unsup`);
  return lines;
}

function showTrunk(ctx: Ctx): string[] {
  const sw = ctx.dev as Switch;
  const trunks = sw.portOrder.filter((p) => ctx.net.linkUp(sw.id, p) && ctx.net.effectiveMode(sw, p) === "trunk");
  if (trunks.length === 0) return [];
  const lines = ["Port        Mode         Encapsulation  Status        Native vlan"];
  for (const p of trunks) {
    const negotiated = ctx.net.negotiatedTrunk(sw, p);
    lines.push(`${pad(abbr(p), 11)} ${pad(negotiated ? "auto" : "on", 12)} ${pad(negotiated ? "n-802.1q" : "802.1q", 14)} ${pad("trunking", 13)} ${sw.ports[p].native}`);
  }
  const section = (title: string, f: (p: string) => string) => {
    lines.push("", `Port        ${title}`);
    for (const p of trunks) lines.push(`${pad(abbr(p), 11)} ${f(p)}`);
  };
  section("Vlans allowed on trunk", (p) => (sw.ports[p].allowed === "all" ? "1-4094" : formatVlanList(sw.ports[p].allowed as number[])));
  section("Vlans allowed and active in management domain", (p) => formatVlanList(ctx.net.activeVlans(sw, p)));
  section("Vlans in spanning tree forwarding state and not pruned", (p) => formatVlanList(ctx.net.activeVlans(sw, p)));
  return lines;
}

function showMacTable(ctx: Ctx): string[] {
  const sw = ctx.dev as Switch;
  const lines = ["          Mac Address Table", "-------------------------------------------", "", "Vlan    Mac Address       Type        Ports", "----    -----------       --------    -----"];
  const rows = [...sw.macTable].sort((a, b) => a.vlan - b.vlan);
  for (const e of rows) lines.push(`${String(e.vlan).padStart(4)}    ${e.mac}    ${pad("DYNAMIC", 11)} ${abbr(e.port)}`);
  lines.push(`Total Mac Addresses for this criterion: ${rows.length}`);
  return lines;
}

function connectedRoutes(ctx: Ctx): { net: string; prefix: number; ip: string; ifname: string }[] {
  const { net, dev } = ctx;
  const routes: { net: string; prefix: number; ip: string; ifname: string }[] = [];
  if (dev.kind === "router") {
    for (const iface of Object.values(dev.ifaces)) {
      if (iface.shutdown) continue;
      if (iface.ip && iface.mask && net.linkUp(dev.id, iface.name)) routes.push({ net: networkOf(iface.ip, iface.mask), prefix: prefixOf(iface.mask), ip: iface.ip, ifname: iface.name });
      for (const sub of Object.values(iface.subs)) {
        if (sub.ip && sub.mask && sub.vlan !== null && net.linkUp(dev.id, iface.name)) routes.push({ net: networkOf(sub.ip, sub.mask), prefix: prefixOf(sub.mask), ip: sub.ip, ifname: sub.name });
      }
    }
  } else {
    for (const [vlan, svi] of Object.entries(dev.svis)) {
      if (svi.ip && svi.mask && net.sviUp(dev, Number(vlan))) routes.push({ net: networkOf(svi.ip, svi.mask), prefix: prefixOf(svi.mask), ip: svi.ip, ifname: `Vlan${vlan}` });
    }
  }
  return routes.sort((a, b) => ipToInt(a.net) - ipToInt(b.net));
}

function showIpRoute(ctx: Ctx): string[] {
  const lines = [
    "Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP",
    "       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area",
    "       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2",
    "       E1 - OSPF external type 1, E2 - OSPF external type 2, E - EGP",
    "       i - IS-IS, L1 - IS-IS level-1, L2 - IS-IS level-2, ia - IS-IS inter area",
    "       * - candidate default, U - per-user static route, o - ODR",
    "       P - periodic downloaded static route",
    "",
    "Gateway of last resort is not set",
    "",
  ];
  for (const r of connectedRoutes(ctx)) {
    lines.push(`      ${r.net}/${r.prefix} is variably subnetted, 2 subnets, 2 masks`);
    lines.push(`C        ${r.net}/${r.prefix} is directly connected, ${r.ifname}`);
    lines.push(`L        ${r.ip}/32 is directly connected, ${r.ifname}`);
  }
  return lines;
}

function showIpArp(ctx: Ctx): string[] {
  const { dev } = ctx;
  const lines = ["Protocol  Address          Age (min)  Hardware Addr   Type   Interface"];
  const routes = connectedRoutes(ctx);
  const own = routes.map((r) => ({ ip: r.ip, mac: dev.kind === "router" ? dev.ifaces[Object.values(dev.ifaces).find((i) => r.ifname.startsWith(i.name))!.name].mac : dev.mac, ifname: r.ifname, age: "-" }));
  const learned = Object.entries(dev.arp).map(([ip, mac]) => ({ ip, mac, ifname: routes.find((r) => networkOf(ip, "255.255.255.0") === r.net)?.ifname ?? "", age: "0" }));
  for (const e of [...own, ...learned]) lines.push(`Internet  ${pad(e.ip, 16)}${e.age.padStart(8)}   ${pad(e.mac, 15)} ARPA   ${e.ifname}`);
  return lines;
}

function showSwitchport(ctx: Ctx, text: string): string[] {
  const sw = ctx.dev as Switch;
  const port = resolvePort(sw, text);
  if (!port) return ["% Invalid input detected at '^' marker."];
  const p = sw.ports[port];
  const mode = ctx.net.effectiveMode(sw, port);
  const admin = p.mode === "trunk" ? "trunk" : p.mode === "access" ? "static access" : "dynamic auto";
  const operational = mode === "trunk" ? "trunk" : "static access";
  return [
    `Name: ${abbr(port)}`,
    "Switchport: Enabled",
    `Administrative Mode: ${admin}`,
    `Operational Mode: ${operational}`,
    "Administrative Trunking Encapsulation: dot1q",
    `Operational Trunking Encapsulation: ${mode === "trunk" ? "dot1q" : "native"}`,
    `Negotiation of Trunking: ${p.mode === "dynamic" ? "On" : "Off"}`,
    `Access Mode VLAN: ${p.accessVlan} (${sw.vlans[p.accessVlan] ?? "inactive"})`,
    `Trunking Native Mode VLAN: ${p.native} (${sw.vlans[p.native] ?? "inactive"})`,
    `Trunking VLANs Enabled: ${p.allowed === "all" ? "ALL" : formatVlanList(p.allowed)}`,
  ];
}

function showRunning(ctx: Ctx): string[] {
  const { dev } = ctx;
  const lines = ["Building configuration...", "", "Current configuration : 0 bytes", "!", "version 15.0", "!", `hostname ${dev.hostname}`, "!"];
  if (dev.kind === "switch") {
    if (dev.layer3 && dev.ipRouting) lines.push("ip routing", "!");
    for (const id of Object.keys(dev.vlans).map(Number).sort((a, b) => a - b)) {
      if (id === 1) continue;
      lines.push(`vlan ${id}`, ` name ${dev.vlans[id]}`, "!");
    }
    for (const name of dev.portOrder) {
      const p = dev.ports[name];
      const body: string[] = [];
      if (p.description) body.push(` description ${p.description}`);
      if (p.mode === "trunk") {
        if (dev.layer3) body.push(" switchport trunk encapsulation dot1q");
        if (p.native !== 1) body.push(` switchport trunk native vlan ${p.native}`);
        if (p.allowed !== "all") body.push(` switchport trunk allowed vlan ${formatVlanList(p.allowed)}`);
        body.push(" switchport mode trunk");
      } else if (p.mode === "access") {
        if (p.accessVlan !== 1) body.push(` switchport access vlan ${p.accessVlan}`);
        body.push(" switchport mode access");
      }
      if (p.shutdown) body.push(" shutdown");
      if (body.length > 0) lines.push(`interface ${name}`, ...body, "!");
    }
    for (const [vlan, svi] of Object.entries(dev.svis)) {
      lines.push(`interface Vlan${vlan}`, svi.ip ? ` ip address ${svi.ip} ${svi.mask}` : " no ip address");
      if (svi.shutdown) lines.push(" shutdown");
      lines.push("!");
    }
  } else {
    for (const name of dev.ifaceOrder) {
      const iface = dev.ifaces[name];
      lines.push(`interface ${name}`, iface.ip ? ` ip address ${iface.ip} ${iface.mask}` : " no ip address", ` ${iface.shutdown ? "shutdown" : "duplex auto"}`, "!");
      for (const sub of Object.values(iface.subs)) {
        lines.push(`interface ${sub.name}`);
        if (sub.vlan !== null) lines.push(` encapsulation dot1Q ${sub.vlan}${sub.native ? " native" : ""}`);
        lines.push(sub.ip ? ` ip address ${sub.ip} ${sub.mask}` : " no ip address", "!");
      }
    }
  }
  lines.push("end");
  return lines;
}

function pingCommand(ctx: Ctx, args: string[]) {
  const target = args[0];
  if (!validIp(target)) {
    ctx.out.push(`Translating "${target}"...domain server (255.255.255.255)`, "% Unrecognized host or address, or protocol not running.");
    return;
  }
  const result = ctx.net.ping(ctx.dev.id, target, 5);
  const header = ["Type escape sequence to abort.", `Sending 5, 100-byte ICMP Echos to ${target}, timeout is 2 seconds:`];
  ctx.out.push(...header);
  if (result.error || result.iterations.length === 0) {
    // no interface in the target's network and no route: every probe times out
    const stages = [".", "..", "...", "....", "....."];
    const footer = ["Success rate is 0 percent (0/5)"];
    ctx.out.push(stages[4], ...footer);
    ctx.ping = { kind: "ios", iterations: [], stages, headerLines: header, footerLines: footer, dst: target };
    return;
  }
  const chars = result.iterations.map((it) => (it.ok ? "!" : it.failure === "unreachable" ? "U" : "."));
  const stages = chars.map((_, i) => chars.slice(0, i + 1).join(""));
  const ok = result.iterations.filter((i) => i.ok);
  const rtts = ok.map((i) => i.rttMs ?? 0);
  const percent = Math.round((ok.length / 5) * 100);
  const footer = [
    ok.length > 0
      ? `Success rate is ${percent} percent (${ok.length}/5), round-trip min/avg/max = ${Math.min(...rtts)}/${Math.round(rtts.reduce((a, b) => a + b, 0) / rtts.length)}/${Math.max(...rtts)} ms`
      : `Success rate is 0 percent (0/5)`,
  ];
  ctx.out.push(stages[stages.length - 1], ...footer);
  ctx.ping = { kind: "ios", iterations: result.iterations, stages, headerLines: header, footerLines: footer, dst: target };
}

// ---- configuration helpers ---------------------------------------------------

function ensureVlan(sw: Switch, id: number): boolean {
  if (sw.vlans[id]) return false;
  sw.vlans[id] = vlanName(id);
  return true;
}

function linkMessages(net: Network, dev: Switch | Router, name: string): string[] {
  const isSvi = /^Vlan\d+$/.test(name);
  if (isSvi) {
    const vlan = Number(name.slice(4));
    return dev.kind === "switch" && net.sviUp(dev, vlan)
      ? [`%LINK-5-CHANGED: Interface ${name}, changed state to up`, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${name}, changed state to up`]
      : [];
  }
  return net.linkUp(dev.id, name.split(".")[0])
    ? [`%LINK-5-CHANGED: Interface ${name}, changed state to up`, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${name}, changed state to up`]
    : [];
}

function targetsOf(ctx: Ctx): string[] {
  return ctx.sess.targets;
}

function forEachPort(ctx: Ctx, f: (p: Switch["ports"][string]) => void) {
  const sw = ctx.dev as Switch;
  for (const name of targetsOf(ctx)) if (sw.ports[name]) f(sw.ports[name]);
}

function interfaceCommand(ctx: Ctx, args: string[]) {
  const dev = ctx.dev;
  const text = args.join(" ");
  const svi = text.match(/^vlan\s*(\d+)$/i);
  if (svi) {
    if (dev.kind !== "switch") return void ctx.out.push("% Invalid input detected at '^' marker.");
    const id = Number(svi[1]);
    if (!dev.layer3 && id !== 1) return void ctx.out.push("% Invalid input detected at '^' marker.");
    if (!dev.svis[id]) {
      dev.svis[id] = { ip: null, mask: null, shutdown: id === 1 };
      if (dev.layer3) ctx.out.push(...[]);
    }
    ctx.sess.mode = "config-if";
    ctx.sess.targets = [`Vlan${id}`];
    return;
  }
  const port = resolvePort(dev, text.replace(/\s+/g, ""));
  const sub = text.replace(/\s+/g, "").match(/^([a-zA-Z]+\d+\/\d+)\.(\d+)$/);
  if (dev.kind === "router" && sub) {
    const base = resolvePort(dev, sub[1]);
    if (!base) return void ctx.out.push("% Invalid input detected at '^' marker.");
    const iface = dev.ifaces[base];
    if (!iface.subs[sub[2]]) iface.subs[sub[2]] = { name: `${base}.${sub[2]}`, vlan: null, native: false, ip: null, mask: null };
    ctx.sess.mode = "config-subif";
    ctx.sess.targets = [`${base}.${sub[2]}`];
    return;
  }
  if (!port) return void ctx.out.push("% Invalid input detected at '^' marker.");
  ctx.sess.mode = "config-if";
  ctx.sess.targets = [port];
}

function currentSub(ctx: Ctx): { iface: Router["ifaces"][string]; sub: SubIface } | null {
  const dev = ctx.dev;
  if (dev.kind !== "router") return null;
  const name = ctx.sess.targets[0];
  const m = name.match(/^(.*)\.(\d+)$/);
  if (!m) return null;
  const iface = dev.ifaces[m[1]];
  const sub = iface?.subs[m[2]];
  return iface && sub ? { iface, sub } : null;
}

function setIpAddress(ctx: Ctx, args: string[]) {
  const [ip, mask] = args;
  if (!validIp(ip) || !validMask(mask)) return void ctx.out.push("% Invalid input detected at '^' marker.");
  const dev = ctx.dev;
  const name = ctx.sess.targets[0];
  if (dev.kind === "switch") {
    const m = name.match(/^Vlan(\d+)$/);
    if (!m) return void ctx.out.push("% Invalid input detected at '^' marker.");
    dev.svis[Number(m[1])].ip = ip;
    dev.svis[Number(m[1])].mask = mask;
    ctx.out.push(...linkMessages(ctx.net, dev, name));
    return;
  }
  const subRef = currentSub(ctx);
  if (subRef) {
    if (subRef.sub.vlan === null) {
      return void ctx.out.push("% Configuring IP routing on a LAN subinterface is only allowed if that subinterface is already configured as part of an IEEE 802.10, IEEE 802.1Q, or ISL Virtual LAN.");
    }
    subRef.sub.ip = ip;
    subRef.sub.mask = mask;
    return;
  }
  const iface = dev.ifaces[name];
  if (Object.values(iface.subs).some((s) => s.native)) return;
  iface.ip = ip;
  iface.mask = mask;
}

function setShutdown(ctx: Ctx, down: boolean) {
  const dev = ctx.dev;
  for (const name of targetsOf(ctx)) {
    if (dev.kind === "switch") {
      const svi = name.match(/^Vlan(\d+)$/);
      if (svi) {
        const was = dev.svis[Number(svi[1])].shutdown;
        dev.svis[Number(svi[1])].shutdown = down;
        if (!down && was) ctx.out.push(...linkMessages(ctx.net, dev, name));
        continue;
      }
      const was = dev.ports[name].shutdown;
      dev.ports[name].shutdown = down;
      if (down && !was) ctx.out.push(`%LINK-5-CHANGED: Interface ${name}, changed state to administratively down`, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${name}, changed state to down`);
      if (!down && was) ctx.out.push(...linkMessages(ctx.net, dev, name));
    } else {
      const ref = currentSub(ctx);
      if (ref) {
        // a subinterface follows its parent; "shutdown" on it is not modelled separately
        ctx.out.push(...(down ? [] : linkMessages(ctx.net, dev, name)));
        continue;
      }
      const iface = dev.ifaces[name];
      const was = iface.shutdown;
      iface.shutdown = down;
      if (down && !was) ctx.out.push(`%LINK-5-CHANGED: Interface ${name}, changed state to administratively down`, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${name}, changed state to down`);
      if (!down && was) {
        ctx.out.push(...linkMessages(ctx.net, dev, name));
        for (const sub of Object.values(iface.subs)) if (sub.vlan !== null) ctx.out.push(...linkMessages(ctx.net, dev, sub.name));
      }
    }
  }
}

const DEFS: Def[] = [
  // ---- user / privileged EXEC ----
  { pattern: "enable", help: "Turn on privileged commands", modes: ["user"], run: (c) => void (c.sess.mode = "priv") },
  { pattern: "disable", help: "Turn off privileged commands", modes: EXEC, run: (c) => void (c.sess.mode = "user") },
  { pattern: "exit", help: "Exit from the EXEC", modes: ["user", "priv"], run: () => {} },
  { pattern: "configure terminal", help: "Configuration from the terminal", modes: EXEC, run: (c) => { c.sess.mode = "config"; c.out.push("Enter configuration commands, one per line.  End with CNTL/Z."); } },
  { pattern: "ping <ip>", help: "Send echo messages", modes: ["user", "priv"], run: pingCommand },
  { pattern: "show vlan brief", help: "VLAN status in brief", modes: EXEC, on: "switch", run: (c) => void c.out.push(...showVlanBrief(c)) },
  { pattern: "show vlan", help: "VTP VLAN status", modes: EXEC, on: "switch", run: (c) => void c.out.push(...showVlanBrief(c)) },
  { pattern: "show interfaces trunk", help: "Show interface trunk information", modes: EXEC, on: "switch", run: (c) => void c.out.push(...showTrunk(c)) },
  { pattern: "show interfaces <rest>", help: "Show interface information", modes: EXEC, on: "switch", run: (c, a) => {
    const m = a.join(" ").match(/^(.*?)\s+switchport$/i);
    if (m) c.out.push(...showSwitchport(c, m[1]));
    else c.out.push("% Invalid input detected at '^' marker.");
  } },
  { pattern: "show mac address-table", help: "MAC forwarding table", modes: EXEC, on: "switch", run: (c) => void c.out.push(...showMacTable(c)) },
  { pattern: "show mac-address-table", help: "MAC forwarding table", modes: EXEC, on: "switch", run: (c) => void c.out.push(...showMacTable(c)) },
  { pattern: "clear mac address-table dynamic", help: "Clear dynamic entries from the MAC table", modes: EXEC, on: "switch", run: (c) => void ((c.dev as Switch).macTable = []) },
  { pattern: "show ip interface brief", help: "Brief summary of IP status and configuration", modes: EXEC, run: (c) => void c.out.push(...ipBrief(c)) },
  { pattern: "show ip route", help: "IP routing table", modes: EXEC, on: "layer3", run: (c) => void c.out.push(...showIpRoute(c)) },
  { pattern: "show ip arp", help: "IP ARP table", modes: EXEC, on: "layer3", run: (c) => void c.out.push(...showIpArp(c)) },
  { pattern: "clear arp-cache", help: "Clear the entire ARP cache", modes: EXEC, on: "layer3", run: (c) => void (c.dev.arp = {}) },
  { pattern: "show running-config", help: "Current operating configuration", modes: EXEC, run: (c) => void c.out.push(...showRunning(c)) },
  { pattern: "write memory", help: "Write to NV memory", modes: EXEC, run: (c) => void c.out.push("Building configuration...", "[OK]") },
  { pattern: "copy running-config startup-config", help: "Copy from one file to another", modes: EXEC, run: (c) => void c.out.push("Destination filename [startup-config]? ", "Building configuration...", "[OK]") },

  // ---- global configuration ----
  { pattern: "hostname <name>", help: "Set system's network name", modes: CONFIGS, run: (c, a) => void (c.dev.hostname = a[0]) },
  { pattern: "vlan <id>", help: "VLAN commands", modes: CONFIGS, on: "switch", run: (c, a) => {
    const list = parseVlanList(a[0]);
    if (!list || list.length !== 1) return void c.out.push("% Invalid input detected at '^' marker.");
    ensureVlan(c.dev as Switch, list[0]);
    c.sess.mode = "config-vlan";
    c.sess.vlanId = list[0];
  } },
  { pattern: "no vlan <id>", help: "Delete a VLAN", modes: CONFIGS, on: "switch", run: (c, a) => {
    const list = parseVlanList(a[0]);
    if (!list) return void c.out.push("% Invalid input detected at '^' marker.");
    for (const id of list) {
      if (id === 1) { c.out.push("%Default VLAN 1 may not be deleted."); continue; }
      delete (c.dev as Switch).vlans[id];
    }
  } },
  { pattern: "interface range <rest>", help: "Select a range of interfaces", modes: CONFIGS, on: "switch", run: (c, a) => {
    const ports = expandRange(c.dev, a.join(" "));
    if (!ports) return void c.out.push("% Invalid input detected at '^' marker.");
    c.sess.mode = "config-if-range";
    c.sess.targets = ports;
  } },
  { pattern: "interface <rest>", help: "Select an interface to configure", modes: CONFIGS, run: interfaceCommand },
  { pattern: "ip routing", help: "Enable IP routing", modes: CONFIGS, on: "layer3", run: (c) => void ((c.dev as Switch).ipRouting = true) },
  { pattern: "no ip routing", help: "Disable IP routing", modes: CONFIGS, on: "layer3", run: (c) => void ((c.dev as Switch).ipRouting = false) },
  { pattern: "ip default-gateway <ip>", help: "Specify default gateway (if not routing IP)", modes: ["config"], on: "switch", run: () => {} },
  { pattern: "end", help: "Exit from configure mode", modes: [...CONFIGS], run: (c) => { c.sess.mode = "priv"; c.sess.targets = []; } },

  // ---- VLAN configuration ----
  { pattern: "name <name>", help: "Ascii name of the VLAN", modes: ["config-vlan"], on: "switch", run: (c, a) => {
    const sw = c.dev as Switch;
    if (c.sess.vlanId !== null) sw.vlans[c.sess.vlanId] = a[0];
  } },

  // ---- switch interfaces ----
  { pattern: "switchport mode access", help: "Set trunking mode to ACCESS unconditionally", modes: SWITCH_IF, on: "switch", run: (c) => forEachPort(c, (p) => (p.mode = "access")) },
  { pattern: "switchport mode trunk", help: "Set trunking mode to TRUNK unconditionally", modes: SWITCH_IF, on: "switch", run: (c) => {
    const sw = c.dev as Switch;
    if (sw.layer3 && targetsOf(c).some((n) => !sw.ports[n].encapSet)) {
      return void c.out.push('Command rejected: An interface whose trunk encapsulation is "Auto" can not be configured to "trunk" mode.');
    }
    forEachPort(c, (p) => (p.mode = "trunk"));
  } },
  { pattern: "switchport mode dynamic auto", help: "Set trunking mode to dynamically negotiate access or trunk mode", modes: SWITCH_IF, on: "switch", run: (c) => forEachPort(c, (p) => (p.mode = "dynamic")) },
  { pattern: "switchport trunk encapsulation dot1q", help: "Set trunking encapsulation to 802.1Q", modes: SWITCH_IF, on: "layer3", run: (c) => forEachPort(c, (p) => (p.encapSet = true)) },
  { pattern: "switchport access vlan <id>", help: "Set VLAN when interface is in access mode", modes: SWITCH_IF, on: "switch", run: (c, a) => {
    const list = parseVlanList(a[0]);
    if (!list || list.length !== 1) return void c.out.push("% Invalid input detected at '^' marker.");
    if (ensureVlan(c.dev as Switch, list[0])) c.out.push(`% Access VLAN does not exist. Creating vlan ${list[0]}`);
    forEachPort(c, (p) => (p.accessVlan = list[0]));
  } },
  { pattern: "no switchport access vlan", help: "Set VLAN when interface is in access mode", modes: SWITCH_IF, on: "switch", run: (c) => forEachPort(c, (p) => (p.accessVlan = 1)) },
  { pattern: "switchport trunk allowed vlan all", help: "All VLANs", modes: SWITCH_IF, on: "switch", run: (c) => forEachPort(c, (p) => (p.allowed = "all")) },
  { pattern: "switchport trunk allowed vlan none", help: "No VLANs", modes: SWITCH_IF, on: "switch", run: (c) => forEachPort(c, (p) => (p.allowed = [])) },
  { pattern: "switchport trunk allowed vlan add <list>", help: "add VLANs to the current list", modes: SWITCH_IF, on: "switch", run: (c, a) => {
    const list = parseVlanList(a[0]);
    if (!list) return void c.out.push("% Invalid input detected at '^' marker.");
    forEachPort(c, (p) => { if (p.allowed !== "all") p.allowed = [...new Set([...p.allowed, ...list])].sort((x, y) => x - y); });
  } },
  { pattern: "switchport trunk allowed vlan remove <list>", help: "remove VLANs from the current list", modes: SWITCH_IF, on: "switch", run: (c, a) => {
    const list = parseVlanList(a[0]);
    if (!list) return void c.out.push("% Invalid input detected at '^' marker.");
    forEachPort(c, (p) => {
      const current = p.allowed === "all" ? Array.from({ length: 4094 }, (_, i) => i + 1) : p.allowed;
      p.allowed = current.filter((v) => !list.includes(v));
    });
  } },
  { pattern: "switchport trunk allowed vlan <list>", help: "VLAN IDs of the allowed VLANs when this port is in trunking mode", modes: SWITCH_IF, on: "switch", run: (c, a) => {
    const list = parseVlanList(a[0]);
    if (!list) return void c.out.push("% Invalid input detected at '^' marker.");
    forEachPort(c, (p) => (p.allowed = list));
  } },
  { pattern: "no switchport trunk allowed vlan", help: "Set allowed VLANs back to all", modes: SWITCH_IF, on: "switch", run: (c) => forEachPort(c, (p) => (p.allowed = "all")) },
  { pattern: "switchport trunk native vlan <id>", help: "Set native VLAN when interface is in trunking mode", modes: SWITCH_IF, on: "switch", run: (c, a) => {
    const list = parseVlanList(a[0]);
    if (!list || list.length !== 1) return void c.out.push("% Invalid input detected at '^' marker.");
    forEachPort(c, (p) => (p.native = list[0]));
  } },
  { pattern: "no switchport trunk native vlan", help: "Set native VLAN back to 1", modes: SWITCH_IF, on: "switch", run: (c) => forEachPort(c, (p) => (p.native = 1)) },
  { pattern: "description <rest>", help: "Interface specific description", modes: ["config-if", "config-if-range", "config-subif"], run: (c, a) => {
    const text = a.join(" ");
    if (c.dev.kind === "switch") forEachPort(c, (p) => (p.description = text));
  } },

  // ---- shared interface commands ----
  { pattern: "shutdown", help: "Shutdown the selected interface", modes: ["config-if", "config-if-range", "config-subif"], run: (c) => setShutdown(c, true) },
  { pattern: "no shutdown", help: "Enable the selected interface", modes: ["config-if", "config-if-range", "config-subif"], run: (c) => setShutdown(c, false) },
  { pattern: "ip address <ip> <mask>", help: "Set the IP address of an interface", modes: ["config-if", "config-subif"], run: setIpAddress },
  { pattern: "no ip address", help: "Remove the IP address of an interface", modes: ["config-if", "config-subif"], run: (c) => {
    const dev = c.dev;
    const name = c.sess.targets[0];
    if (dev.kind === "switch") {
      const m = name.match(/^Vlan(\d+)$/);
      if (m) { dev.svis[Number(m[1])].ip = null; dev.svis[Number(m[1])].mask = null; }
      return;
    }
    const ref = currentSub(c);
    if (ref) { ref.sub.ip = null; ref.sub.mask = null; } else { dev.ifaces[name].ip = null; dev.ifaces[name].mask = null; }
  } },

  // ---- router subinterfaces ----
  { pattern: "encapsulation dot1q <id>", help: "IEEE 802.1Q Virtual LAN", modes: ["config-subif"], on: "router", run: (c, a) => {
    const ref = currentSub(c);
    const id = Number(a[0]);
    if (!ref || !Number.isInteger(id) || id < 1 || id > 4094) return void c.out.push("% Invalid input detected at '^' marker.");
    ref.sub.vlan = id;
    ref.sub.native = false;
    c.out.push(...linkMessages(c.net, c.dev, ref.sub.name));
  } },
  { pattern: "encapsulation dot1q <id> native", help: "Make this VLAN the native VLAN", modes: ["config-subif"], on: "router", run: (c, a) => {
    const ref = currentSub(c);
    const id = Number(a[0]);
    if (!ref || !Number.isInteger(id)) return void c.out.push("% Invalid input detected at '^' marker.");
    ref.sub.vlan = id;
    ref.sub.native = true;
  } },
];

// ----------------------------------------------------------------------------
// matching
// ----------------------------------------------------------------------------

type Matched = { kind: "ok"; def: Def; args: string[] } | { kind: "invalid"; index: number; col: number } | { kind: "incomplete" } | { kind: "ambiguous"; token: string };

function isArg(word: string) {
  return word.startsWith("<");
}

function defsFor(dev: Device, mode: CliMode, extra?: CliMode): Def[] {
  const kind = dev.kind === "switch" && dev.layer3 ? "layer3" : dev.kind;
  return DEFS.filter((d) => {
    if (!(d.modes.includes(mode) || (extra && d.modes.includes(extra)))) return false;
    if (!d.on) return true;
    if (d.on === "layer3") return kind === "layer3" || kind === "router";
    return d.on === dev.kind;
  });
}

function matchTokens(defs: Def[], tokens: string[]): Matched {
  let candidates = defs.map((d) => ({ d, words: d.pattern.split(" ") }));
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i].toLowerCase();
    const next = candidates.filter((c) => c.words[i] !== undefined && (isArg(c.words[i]) || c.words[i].startsWith(t)));
    if (next.length === 0) {
      // IOS puts the caret on the first character that no command can continue with.
      const known = candidates.filter((c) => c.words[i] !== undefined && !isArg(c.words[i])).map((c) => c.words[i]);
      let col = 0;
      while (col < t.length && known.some((w) => w.startsWith(t.slice(0, col + 1)))) col += 1;
      return { kind: "invalid", index: i, col };
    }
    const keywords = [...new Set(next.filter((c) => !isArg(c.words[i])).map((c) => c.words[i]))];
    const exact = keywords.find((k) => k === t);
    if (!exact && keywords.length > 1) return { kind: "ambiguous", token: tokens[i] };
    // a typed keyword (or its only completion) wins over an argument slot at the same position
    const keyword = exact ?? (keywords.length === 1 ? keywords[0] : undefined);
    candidates = keyword ? next.filter((c) => c.words[i] === keyword) : next;
    // a "<rest>" argument swallows everything that is left
    const rest = candidates.find((c) => c.words[i].includes("rest"));
    if (rest && !keyword) return { kind: "ok", def: rest.d, args: argsOf(rest, tokens) };
  }
  const complete = candidates.filter((c) => c.words.length === tokens.length);
  if (complete.length > 0) return { kind: "ok", def: complete[0].d, args: argsOf(complete[0], tokens) };
  return { kind: "incomplete" };
}

function argsOf(c: { d: Def; words: string[] }, tokens: string[]): string[] {
  const out: string[] = [];
  c.words.forEach((w, i) => {
    if (!isArg(w)) return;
    if (w.includes("rest")) out.push(...tokens.slice(i));
    else out.push(tokens[i]);
  });
  return out;
}

// ----------------------------------------------------------------------------
// the shell
// ----------------------------------------------------------------------------

function exitMode(sess: CliSession): boolean {
  if (sess.mode === "config") sess.mode = "priv";
  else if (sess.mode === "priv") sess.mode = "user";
  else if (sess.mode === "user") return false;
  else {
    sess.mode = "config";
    sess.targets = [];
    sess.vlanId = null;
  }
  return true;
}

export function execute(net: Network, session: CliSession, input: string): CliResult {
  const dev = net.devices[session.dev];
  if (dev.kind === "pc") return executePc(net, dev, input);
  const line = input.trim();
  const out: string[] = [];
  if (!line) return { lines: [] };
  const ctx: Ctx = { net, dev, sess: session, out };
  const tokens = line.split(/\s+/);

  if (tokens[0].toLowerCase() === "do" && CONFIGS.includes(session.mode)) {
    if (tokens.length === 1) return { lines: ["% Incomplete command."] };
    const saved = { ...session, targets: [...session.targets] };
    session.mode = "priv";
    const result = execute(net, session, tokens.slice(1).join(" "));
    session.mode = saved.mode;
    session.targets = saved.targets;
    session.vlanId = saved.vlanId;
    return result;
  }

  const lower = tokens[0].toLowerCase();
  if (lower.length >= 1 && "exit".startsWith(lower) && tokens.length === 1 && lower !== "e") {
    if (!exitMode(session)) return { lines: [] };
    return { lines: [] };
  }
  if (tokens.length === 1 && lower === "end" && session.mode !== "user" && session.mode !== "priv") {
    session.mode = "priv";
    session.targets = [];
    return { lines: [] };
  }

  const defs = defsFor(dev, session.mode);
  let matched = matchTokens(defs, tokens);
  let usedGlobal = false;
  // A global configuration command typed inside an interface or VLAN context works there too.
  if (matched.kind !== "ok" && ["config-if", "config-if-range", "config-vlan", "config-subif"].includes(session.mode)) {
    const global = matchTokens(defsFor(dev, "config"), tokens);
    if (global.kind === "ok") {
      matched = global;
      usedGlobal = true;
    }
  }
  if (matched.kind === "invalid") {
    const prompt = promptOf(net, session);
    const offset = tokens.slice(0, matched.index).join(" ").length + (matched.index > 0 ? 1 : 0) + matched.col;
    out.push(`${" ".repeat(prompt.length + offset)}^`, "% Invalid input detected at '^' marker.", "");
    return { lines: out.slice(0, -1) };
  }
  if (matched.kind === "ambiguous") return { lines: [`% Ambiguous command:  "${line}"`] };
  if (matched.kind === "incomplete") return { lines: ["% Incomplete command."] };

  if (usedGlobal) {
    session.mode = "config";
    session.targets = [];
  }
  matched.def.run(ctx, matched.args);
  if (matched.def.pattern === "exit" && !usedGlobal) exitMode(session);
  return { lines: out, ping: ctx.ping };
}

/** "?": what could come next at this point. */
export function help(net: Network, session: CliSession, input: string): string[] {
  const dev = net.devices[session.dev];
  if (dev.kind === "pc") return ["Perintah: ipconfig, ipconfig /all, ping <ip>, arp -a"];
  const defs = [...defsFor(dev, session.mode), ...(CONFIGS.includes(session.mode) ? defsFor(dev, "config") : [])];
  const tokens = input.trim() === "" ? [] : input.trim().split(/\s+/);
  const endsWithSpace = /\s$/.test(input) || input.trim() === "";
  const prefix = endsWithSpace ? tokens : tokens.slice(0, -1);
  const partial = endsWithSpace ? "" : (tokens[tokens.length - 1] ?? "").toLowerCase();
  const pos = prefix.length;
  const candidates = defs.filter((d) => {
    const words = d.pattern.split(" ");
    return prefix.every((t, i) => words[i] && (isArg(words[i]) || words[i].startsWith(t.toLowerCase()))) && words[pos] !== undefined && (isArg(words[pos]) || words[pos].startsWith(partial));
  });
  const lines: string[] = [];
  const seen = new Set<string>();
  for (const d of candidates) {
    const word = d.pattern.split(" ")[pos];
    if (seen.has(word)) continue;
    seen.add(word);
    const ends = d.pattern.split(" ").length === pos + 1;
    const text = isArg(word) ? (ends ? d.help : (KEYWORD_HELP[word] ?? d.help)) : (KEYWORD_HELP[word] ?? d.help);
    const shown = word.replace("<rest>", "LINE").replace("<", "<").replace(">", ">");
    lines.push(`  ${pad(shown, 18)}${text}`);
  }
  const done = candidates.some((d) => d.pattern.split(" ").length === pos);
  if (endsWithSpace && candidates.some((d) => d.pattern.split(" ").length === pos)) lines.push(`  ${pad("<cr>", 18)}`);
  void done;
  return lines.length > 0 ? lines : ["% Unrecognized command"];
}

/** Tab: finish the word being typed when only one command fits. */
export function complete(net: Network, session: CliSession, input: string): string {
  const dev = net.devices[session.dev];
  if (dev.kind === "pc") return input;
  const defs = [...defsFor(dev, session.mode), ...(CONFIGS.includes(session.mode) ? defsFor(dev, "config") : [])];
  const tokens = input.split(/\s+/);
  const last = tokens[tokens.length - 1].toLowerCase();
  if (!last) return input;
  const pos = tokens.length - 1;
  const prefix = tokens.slice(0, -1);
  const words = new Set<string>();
  for (const d of defs) {
    const w = d.pattern.split(" ");
    if (prefix.every((t, i) => w[i] && (isArg(w[i]) || w[i].startsWith(t.toLowerCase()))) && w[pos] && !isArg(w[pos]) && w[pos].startsWith(last)) words.add(w[pos]);
  }
  if (words.size !== 1) return input;
  return [...prefix, [...words][0]].join(" ") + " ";
}

// ----------------------------------------------------------------------------
// the PC prompt
// ----------------------------------------------------------------------------

function executePc(net: Network, pc: Pc, input: string): CliResult {
  const line = input.trim();
  if (!line) return { lines: [] };
  const [cmd, ...rest] = line.split(/\s+/);
  const lower = cmd.toLowerCase();
  if (lower === "ipconfig") {
    const full = rest[0]?.toLowerCase() === "/all";
    const lines = ["", "FastEthernet0 Connection:(default port)", ""];
    if (full) lines.push(`   Physical Address................: ${pc.mac.replace(/\./g, "").match(/../g)!.join("-").toUpperCase()}`);
    lines.push("   Connection-specific DNS Suffix..: ", `   IPv4 Address....................: ${pc.ip}`, `   Subnet Mask.....................: ${pc.mask}`, `   Default Gateway.................: ${pc.gw ?? ""}`);
    return { lines };
  }
  if (lower === "arp" && rest[0] === "-a") {
    const entries = Object.entries(pc.arp);
    if (entries.length === 0) return { lines: ["No ARP Entries Found"] };
    return { lines: ["  Internet Address      Physical Address      Type", ...entries.map(([ip, mac]) => `  ${pad(ip, 22)}${pad(mac, 22)}dynamic`)] };
  }
  if (lower === "ping") {
    const target = rest[0];
    if (!target || !validIp(target)) return { lines: ["Ping request could not find host " + (target ?? "") + ". Please check the name and try again."] };
    const result = net.ping(pc.id, target, 4);
    const header = [`Pinging ${target} with 32 bytes of data:`, ""];
    if (result.error) {
      const stages = Array.from({ length: 4 }, () => `Reply from ${pc.ip}: Destination host unreachable.`);
      return { lines: [...header, ...stages, "", ...pcStats(target, 0, 4, [])], ping: { kind: "pc", iterations: [], stages, headerLines: header, footerLines: ["", ...pcStats(target, 0, 4, [])], dst: target } };
    }
    const stages = result.iterations.map((it) =>
      it.ok ? `Reply from ${target}: bytes=32 time=${it.rttMs}ms TTL=${it.ttl}` : it.failure === "unreachable" ? `Reply from ${it.from}: Destination host unreachable.` : "Request timed out.",
    );
    const rtts = result.iterations.filter((i) => i.ok).map((i) => i.rttMs ?? 0);
    const footer = ["", ...pcStats(target, rtts.length, 4, rtts)];
    return { lines: [...header, ...stages, ...footer], ping: { kind: "pc", iterations: result.iterations, stages, headerLines: header, footerLines: footer, dst: target } };
  }
  if (lower === "help" || lower === "?") return { lines: ["Perintah yang tersedia:", "  ipconfig        tampilkan konfigurasi IP", "  ipconfig /all   tampilkan konfigurasi lengkap", "  ping <ip>       kirim ICMP echo", "  arp -a          tampilkan tabel ARP"] };
  if (lower === "cls") return { lines: [], clear: true };
  return { lines: ["Invalid Command."] };
}

function pcStats(target: string, received: number, sent: number, rtts: number[]): string[] {
  const lost = sent - received;
  const lines = [`Ping statistics for ${target}:`, `    Packets: Sent = ${sent}, Received = ${received}, Lost = ${lost} (${Math.round((lost / sent) * 100)}% loss),`];
  if (rtts.length > 0) {
    lines.push("Approximate round trip times in milli-seconds:", `    Minimum = ${Math.min(...rtts)}ms, Maximum = ${Math.max(...rtts)}ms, Average = ${Math.round(rtts.reduce((a, b) => a + b, 0) / rtts.length)}ms`);
  }
  return lines;
}
