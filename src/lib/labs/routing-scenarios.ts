import { type CliSession, execute, newSession } from "./net-cli";
import { type HostPlan, addHosts, hostTasks } from "./net-scenarios";
import { type DeviceId, Network, type Router, newRouter, newSwitch } from "./net-sim";
import { reconverge } from "./route-sim";

/**
 * The routing lab: three routers in a triangle, each with a switch and two PCs.
 * Interfaces and addresses are already in place, so the labs are about the
 * routing itself: static routes, RIP, OSPF and BGP on the same topology.
 *
 *   LAN1 172.16.1.0/24 (R1)   LAN2 172.16.2.0/24 (R2)   LAN3 172.16.3.0/24 (R3)
 *   R1-R2 10.0.12.0/30        R2-R3 10.0.23.0/30        R1-R3 10.0.13.0/30
 */

export type RoutingId = "static" | "rip" | "ospf" | "bgp";

export type RoutingTask = {
  id: string;
  title: string;
  detail: string;
  device: DeviceId;
  commands: string[];
  done: (net: Network) => boolean;
  optional?: boolean;
};

export type RoutingScenario = {
  id: RoutingId;
  title: string;
  summary: string;
  build: () => Network;
  layout: Record<DeviceId, { x: number; y: number }>;
  width: number;
  height: number;
  tasks: RoutingTask[];
  tryPings: { label: string; from: DeviceId; to: string }[];
  start: DeviceId;
};

const GI = (n: number) => `GigabitEthernet0/${n}`;
const FA = (n: number) => `FastEthernet0/${n}`;
const MASK24 = "255.255.255.0";
const MASK30 = "255.255.255.252";

const rt = (net: Network, id: DeviceId) => net.devices[id] as Router;

const HOSTS: HostPlan[] = [
  { id: "PC1", seed: 11, ip: "172.16.1.11", gw: "172.16.1.1" },
  { id: "PC2", seed: 12, ip: "172.16.1.12", gw: "172.16.1.1" },
  { id: "PC3", seed: 13, ip: "172.16.2.11", gw: "172.16.2.1" },
  { id: "PC4", seed: 14, ip: "172.16.2.12", gw: "172.16.2.1" },
  { id: "PC5", seed: 15, ip: "172.16.3.11", gw: "172.16.3.1" },
  { id: "PC6", seed: 16, ip: "172.16.3.12", gw: "172.16.3.1" },
];

function setIface(r: Router, name: string, ip: string, mask: string) {
  r.ifaces[name].ip = ip;
  r.ifaces[name].mask = mask;
  r.ifaces[name].shutdown = false;
}

function buildTopology(): Network {
  const net = new Network();
  net.holdTransit = true;
  const r1 = net.add(newRouter("R1", "R1", 21, 3)) as Router;
  const r2 = net.add(newRouter("R2", "R2", 31, 3)) as Router;
  const r3 = net.add(newRouter("R3", "R3", 41, 3)) as Router;
  net.add(newSwitch("SW1", "SW1", 1));
  net.add(newSwitch("SW2", "SW2", 2));
  net.add(newSwitch("SW3", "SW3", 3));
  addHosts(net, HOSTS);
  for (const [sw, a, b] of [["SW1", "PC1", "PC2"], ["SW2", "PC3", "PC4"], ["SW3", "PC5", "PC6"]]) {
    net.connect(a, "FastEthernet0", sw, FA(1));
    net.connect(b, "FastEthernet0", sw, FA(2));
  }
  net.connect("SW1", GI(1), "R1", GI(0));
  net.connect("SW2", GI(1), "R2", GI(0));
  net.connect("SW3", GI(1), "R3", GI(0));
  net.connect("R1", GI(1), "R2", GI(1));
  net.connect("R2", GI(2), "R3", GI(1));
  net.connect("R1", GI(2), "R3", GI(2));
  setIface(r1, GI(0), "172.16.1.1", MASK24);
  setIface(r1, GI(1), "10.0.12.1", MASK30);
  setIface(r1, GI(2), "10.0.13.1", MASK30);
  setIface(r2, GI(0), "172.16.2.1", MASK24);
  setIface(r2, GI(1), "10.0.12.2", MASK30);
  setIface(r2, GI(2), "10.0.23.1", MASK30);
  setIface(r3, GI(0), "172.16.3.1", MASK24);
  setIface(r3, GI(1), "10.0.23.2", MASK30);
  setIface(r3, GI(2), "10.0.13.2", MASK30);
  reconverge(net);
  return net;
}

const enter = ["enable", "configure terminal"];

// ---- 1. static --------------------------------------------------------------------

const hasStatic = (net: Network, id: DeviceId, netAddr: string, hop: string, ad = 1) => rt(net, id).statics.some((s) => s.net === netAddr && s.nextHop === hop && s.ad === ad);
const staticTasks: RoutingTask[] = [
  { id: "r1", title: "R1: rute static ke LAN2 dan LAN3", detail: "Router hanya tahu jaringan yang terhubung langsung. Untuk jaringan lain kamu harus menyebut next hop: alamat router tetangga yang tersambung ke R1.", device: "R1", commands: [...enter, `ip route 172.16.2.0 ${MASK24} 10.0.12.2`, `ip route 172.16.3.0 ${MASK24} 10.0.13.2`, "end"], done: (n) => hasStatic(n, "R1", "172.16.2.0", "10.0.12.2") && hasStatic(n, "R1", "172.16.3.0", "10.0.13.2") },
  { id: "r2", title: "R2: rute static ke LAN1 dan LAN3", detail: "R2 tersambung ke R1 lewat 10.0.12.0/30 dan ke R3 lewat 10.0.23.0/30.", device: "R2", commands: [...enter, `ip route 172.16.1.0 ${MASK24} 10.0.12.1`, `ip route 172.16.3.0 ${MASK24} 10.0.23.2`, "end"], done: (n) => hasStatic(n, "R2", "172.16.1.0", "10.0.12.1") && hasStatic(n, "R2", "172.16.3.0", "10.0.23.2") },
  { id: "r3", title: "R3: rute static ke LAN1 dan LAN2", detail: "Jalur balik sama pentingnya: paket ping akan sampai, tetapi balasannya hilang kalau salah satu router tidak punya rute pulang.", device: "R3", commands: [...enter, `ip route 172.16.1.0 ${MASK24} 10.0.13.1`, `ip route 172.16.2.0 ${MASK24} 10.0.23.1`, "end"], done: (n) => hasStatic(n, "R3", "172.16.1.0", "10.0.13.1") && hasStatic(n, "R3", "172.16.2.0", "10.0.23.1") },
  { id: "r1-backup", title: "(cadangan) R1: floating static ke LAN3 lewat R2", detail: "Distance 200 membuat rute ini kalah dari rute static biasa (1), jadi baru dipakai kalau rute utama hilang. Putuskan kabel R1-R3 untuk melihatnya bekerja.", device: "R1", commands: [...enter, `ip route 172.16.3.0 ${MASK24} 10.0.12.2 200`, "end"], done: (n) => hasStatic(n, "R1", "172.16.3.0", "10.0.12.2", 200), optional: true },
  { id: "r3-backup", title: "(cadangan) R3: floating static ke LAN1 lewat R2", detail: "Pasangan dari R1: jalur kembali juga butuh cadangan, kalau tidak balasan ping tetap hilang.", device: "R3", commands: [...enter, `ip route 172.16.1.0 ${MASK24} 10.0.23.1 200`, "end"], done: (n) => hasStatic(n, "R3", "172.16.1.0", "10.0.23.1", 200), optional: true },
];

// ---- 2. RIP -------------------------------------------------------------------------

const ripDone = (net: Network, id: DeviceId) => {
  const c = rt(net, id).rip;
  return Boolean(c && c.version === 2 && !c.autoSummary && c.networks.includes("172.16.0.0") && c.networks.includes("10.0.0.0") && c.passive.includes(GI(0)));
};
const ripCommands = [...enter, "router rip", "version 2", "no auto-summary", "network 172.16.0.0", "network 10.0.0.0", "passive-interface gigabitethernet0/0", "end"];
const ripTasks: RoutingTask[] = (["R1", "R2", "R3"] as const).map((id) => ({
  id,
  title: `${id}: aktifkan RIP versi 2`,
  detail: "Perintah network memakai alamat classful: 172.16.0.0 mencakup LAN, 10.0.0.0 mencakup kabel antar-router. Tanpa 'no auto-summary', subnet 172.16.x.0 diringkas menjadi 172.16.0.0/16 di tengah jaringan 10.x, dan routing antar-LAN jadi kacau. Gi0/0 dibuat passive karena di LAN tidak ada router yang perlu mendengar update.",
  device: id,
  commands: ripCommands,
  done: (n: Network) => ripDone(n, id),
}));

// ---- 3. OSPF ------------------------------------------------------------------------

const ospfPlan: Record<string, { id: string; lan: string; wans: string[] }> = {
  R1: { id: "1.1.1.1", lan: "172.16.1.0", wans: ["10.0.12.0", "10.0.13.0"] },
  R2: { id: "2.2.2.2", lan: "172.16.2.0", wans: ["10.0.12.0", "10.0.23.0"] },
  R3: { id: "3.3.3.3", lan: "172.16.3.0", wans: ["10.0.13.0", "10.0.23.0"] },
};
const ospfDone = (net: Network, id: DeviceId) => {
  const c = rt(net, id).ospf;
  const plan = ospfPlan[id];
  return Boolean(c && c.routerId === plan.id && c.passive.includes(GI(0)) && [plan.lan, ...plan.wans].every((n) => c.networks.some((x) => x.net === n && x.area === 0)));
};
const ospfCommands = (id: string) => {
  const p = ospfPlan[id];
  return [...enter, "router ospf 1", `router-id ${p.id}`, `network ${p.lan} 0.0.0.255 area 0`, ...p.wans.map((w) => `network ${w} 0.0.0.3 area 0`), "passive-interface gigabitethernet0/0", "end"];
};
const ospfTasks: RoutingTask[] = [
  ...(["R1", "R2", "R3"] as const).map((id) => ({
    id,
    title: `${id}: aktifkan OSPF area 0`,
    detail: "OSPF memakai wildcard mask, bukan subnet mask: 0.0.0.3 untuk /30 dan 0.0.0.255 untuk /24. Router-id ditulis eksplisit supaya stabil. Setelah dua router saling mengaktifkan OSPF, lihat Hello, DBD, dan LSU berjalan di kabel di antara mereka.",
    device: id,
    commands: ospfCommands(id),
    done: (n: Network) => ospfDone(n, id),
  })),
  { id: "cost-r1", title: "(opsional) R1: naikkan cost Gi0/2 ke 10", detail: "Cost bawaan Gigabit adalah 1, jadi jalur langsung R1-R3 (cost 1+1) mengalahkan lewat R2 (cost 1+1+1). Dengan cost 10, OSPF memilih jalan memutar lewat R2.", device: "R1", commands: [...enter, "interface gigabitethernet0/2", "ip ospf cost 10", "end"], done: (n) => rt(n, "R1").ospfCost[GI(2)] === 10, optional: true },
  { id: "cost-r3", title: "(opsional) R3: naikkan cost Gi0/2 ke 10", detail: "Cost dihitung per arah. Agar jalur balik ikut pindah, sisi R3 juga dinaikkan.", device: "R3", commands: [...enter, "interface gigabitethernet0/2", "ip ospf cost 10", "end"], done: (n) => rt(n, "R3").ospfCost[GI(2)] === 10, optional: true },
];

// ---- 4. BGP -------------------------------------------------------------------------

const bgpPlan: Record<string, { asn: number; id: string; lan: string; peers: [string, number][] }> = {
  R1: { asn: 65001, id: "1.1.1.1", lan: "172.16.1.0", peers: [["10.0.12.2", 65002], ["10.0.13.2", 65003]] },
  R2: { asn: 65002, id: "2.2.2.2", lan: "172.16.2.0", peers: [["10.0.12.1", 65001], ["10.0.23.2", 65003]] },
  R3: { asn: 65003, id: "3.3.3.3", lan: "172.16.3.0", peers: [["10.0.23.1", 65002], ["10.0.13.1", 65001]] },
};
const bgpDone = (net: Network, id: DeviceId) => {
  const c = rt(net, id).bgp;
  const p = bgpPlan[id];
  return Boolean(c && c.asn === p.asn && c.networks.some((x) => x.net === p.lan && x.mask === MASK24) && p.peers.every(([ip, as]) => c.neighbors.some((x) => x.ip === ip && x.remoteAs === as)));
};
const bgpCommands = (id: string) => {
  const p = bgpPlan[id];
  return [...enter, `router bgp ${p.asn}`, `bgp router-id ${p.id}`, ...p.peers.map(([ip, as]) => `neighbor ${ip} remote-as ${as}`), `network ${p.lan} mask ${MASK24}`, "end"];
};
const bgpTasks: RoutingTask[] = (["R1", "R2", "R3"] as const).map((id) => ({
  id,
  title: `${id}: BGP AS ${bgpPlan[id].asn} dengan dua tetangga`,
  detail: "Setiap router berada di AS sendiri, jadi sesinya eBGP. Perintah network hanya mengiklankan rute yang sudah ada di tabel routing dengan prefix dan mask yang persis sama; di sini LAN-nya terhubung langsung, jadi cocok. Pastikan remote-as di kedua ujung saling cocok.",
  device: id,
  commands: bgpCommands(id),
  done: (n: Network) => bgpDone(n, id),
}));

// ---- layout -------------------------------------------------------------------------

const LAYOUT: Record<DeviceId, { x: number; y: number }> = {
  R1: { x: 165, y: 150 },
  R3: { x: 735, y: 150 },
  R2: { x: 450, y: 290 },
  SW1: { x: 165, y: 365 },
  SW3: { x: 735, y: 365 },
  SW2: { x: 450, y: 495 },
  PC1: { x: 80, y: 545 },
  PC2: { x: 250, y: 545 },
  PC5: { x: 650, y: 545 },
  PC6: { x: 820, y: 545 },
  PC3: { x: 365, y: 640 },
  PC4: { x: 535, y: 640 },
};

const pings = [
  { label: "PC1 → PC5 (LAN1 ke LAN3)", from: "PC1", to: "172.16.3.11" },
  { label: "PC3 → PC1 (LAN2 ke LAN1)", from: "PC3", to: "172.16.1.11" },
  { label: "PC6 → PC4 (LAN3 ke LAN2)", from: "PC6", to: "172.16.2.12" },
  { label: "PC1 → PC2 (satu LAN)", from: "PC1", to: "172.16.1.12" },
  { label: "R1 → 172.16.3.1", from: "R1", to: "172.16.3.1" },
];

export const ROUTING: Record<RoutingId, RoutingScenario> = {
  static: {
    id: "static",
    title: "Static routing",
    summary: "Tiga router membentuk segitiga. Setiap router hanya mengenal jaringannya sendiri; rute ke LAN lain harus ditulis tangan, lengkap dengan jalur kembalinya. Putuskan satu kabel untuk melihat apa yang terjadi pada rute yang tidak punya cadangan.",
    build: buildTopology,
    layout: LAYOUT,
    width: 900,
    height: 700,
    tasks: [...hostTasks(HOSTS), ...staticTasks],
    tryPings: pings,
    start: "R1",
  },
  rip: {
    id: "rip",
    title: "RIP",
    summary: "Router saling bertukar tabel routing tiap beberapa detik. Metriknya jumlah hop, dan 16 berarti tidak terjangkau. Aktifkan RIPv2 di ketiga router, lalu perhatikan ronde update yang menyebarkan rute LAN.",
    build: buildTopology,
    layout: LAYOUT,
    width: 900,
    height: 700,
    tasks: [...hostTasks(HOSTS), ...ripTasks],
    tryPings: pings,
    start: "R1",
  },
  ospf: {
    id: "ospf",
    title: "OSPF",
    summary: "Router membentuk adjacency, bertukar LSA sampai semua punya peta yang sama, lalu masing-masing menghitung jalur terpendek dengan algoritma Dijkstra. Metriknya cost, bukan hop.",
    build: buildTopology,
    layout: LAYOUT,
    width: 900,
    height: 700,
    tasks: [...hostTasks(HOSTS), ...ospfTasks],
    tryPings: pings,
    start: "R1",
  },
  bgp: {
    id: "bgp",
    title: "BGP",
    summary: "Tiga router di tiga AS berbeda (eBGP). Mereka membuka sesi TCP port 179, lalu saling mengiklankan prefix LAN beserta AS-PATH. Jalur dengan AS-PATH terpendek menang.",
    build: buildTopology,
    layout: LAYOUT,
    width: 900,
    height: 700,
    tasks: [...hostTasks(HOSTS), ...bgpTasks],
    tryPings: pings,
    start: "R1",
  },
};

export const ROUTER_LINKS = ["R1:GigabitEthernet0/1-R2:GigabitEthernet0/1", "R2:GigabitEthernet0/2-R3:GigabitEthernet0/1", "R1:GigabitEthernet0/2-R3:GigabitEthernet0/2"] as const;

/** Type commands into a device as a person would, through the CLI emulator. */
export function runCommands(net: Network, session: CliSession, commands: string[]): string[] {
  const out: string[] = [];
  for (const command of commands) out.push(...execute(net, session, command).lines);
  return out;
}

/** Apply every task of a lab, as if it had been completed; optional ones (backup routes, cost tuning) can be left out. */
export function solveRouting(id: RoutingId, net: Network, includeOptional = true): void {
  const sessions: Record<string, CliSession> = {};
  for (const task of ROUTING[id].tasks) {
    if (task.optional && !includeOptional) continue;
    const session = (sessions[task.device] ??= newSession(task.device));
    runCommands(net, session, task.commands);
  }
}

/** Give the PCs of a lab their addresses (the host tasks only). */
export function configureHosts(id: RoutingId, net: Network): void {
  for (const task of ROUTING[id].tasks) {
    if (!task.id.endsWith("-ip")) continue;
    runCommands(net, newSession(task.device), task.commands);
  }
}
