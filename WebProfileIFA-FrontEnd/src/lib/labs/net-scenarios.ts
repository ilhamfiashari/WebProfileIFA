import { type CliSession, execute, newSession } from "./net-cli";
import { type DeviceId, Network, type Pc, type Router, type Switch, newPc, newRouter, newSwitch } from "./net-sim";

/**
 * The four labs: a pair of switches joined by a trunk; a router with one
 * interface per VLAN; router-on-a-stick; and a multilayer switch with SVIs.
 * Switches and routers start with empty configurations. The tasks are what an
 * engineer would type, and "solved" is the same commands run through the real
 * CLI emulator.
 */

export type ScenarioId = "trunk" | "router" | "stick" | "l3switch";

export type Task = {
  id: string;
  title: string;
  /** Why this step exists. */
  detail: string;
  device: DeviceId;
  commands: string[];
  done: (net: Network) => boolean;
};

export type Placement = { x: number; y: number };
export type Scenario = {
  id: ScenarioId;
  title: string;
  summary: string;
  build: () => Network;
  layout: Record<DeviceId, Placement>;
  width: number;
  height: number;
  tasks: Task[];
  /** Suggested pings; the first one is the one the automatic demo sends. */
  tryPings: { label: string; from: DeviceId; to: string }[];
  /** The first terminal to open. */
  start: DeviceId;
};

const FA = (n: number) => `FastEthernet0/${n}`;

/** A PC and the address it should end up with. PCs start with no address at all. */
export type HostPlan = { id: DeviceId; seed: number; ip: string; gw: string };
const HOST_MASK = "255.255.255.0";
export const setAddressCommand = (h: HostPlan) => `netsh interface ip set address name="FastEthernet0" static ${h.ip} ${HOST_MASK} ${h.gw}`;
export const hostTasks = (hosts: HostPlan[]): Task[] =>
  hosts.map((h) => ({
    id: `${h.id}-ip`,
    title: `${h.id}: atur IP ${h.ip}/24, gateway ${h.gw}`,
    detail: "Alamat IP dan subnet mask menentukan apakah sebuah tujuan satu jaringan dengan PC. Kalau bukan, PC mengirim paketnya ke gateway, yaitu alamat router (atau SVI) di jaringan PC itu.",
    device: h.id,
    commands: [setAddressCommand(h)],
    done: (net: Network) => {
      const pc = net.devices[h.id] as Pc;
      return pc.ip === h.ip && pc.mask === HOST_MASK && pc.gw === h.gw;
    },
  }));
export const addHosts = (net: Network, hosts: HostPlan[]) => {
  for (const h of hosts) net.add(newPc(h.id, h.id, h.seed, "", "", null));
};

const TRUNK_HOSTS: HostPlan[] = [
  { id: "PC1", seed: 11, ip: "192.168.10.11", gw: "192.168.10.1" },
  { id: "PC2", seed: 12, ip: "192.168.20.11", gw: "192.168.20.1" },
  { id: "PC3", seed: 13, ip: "192.168.10.12", gw: "192.168.10.1" },
  { id: "PC4", seed: 14, ip: "192.168.20.12", gw: "192.168.20.1" },
];
const ROUTER_HOSTS: HostPlan[] = [
  { id: "PC1", seed: 11, ip: "192.168.5.11", gw: "192.168.5.1" },
  { id: "PC2", seed: 12, ip: "192.168.6.12", gw: "192.168.6.1" },
  { id: "PC3", seed: 13, ip: "192.168.5.13", gw: "192.168.5.1" },
  { id: "PC4", seed: 14, ip: "192.168.6.14", gw: "192.168.6.1" },
];
const STICK_HOSTS: HostPlan[] = [
  { id: "PC1", seed: 11, ip: "192.168.10.10", gw: "192.168.10.1" },
  { id: "PC2", seed: 12, ip: "192.168.20.10", gw: "192.168.20.1" },
];
const L3_HOSTS: HostPlan[] = [
  { id: "PC1", seed: 11, ip: "192.168.10.11", gw: "192.168.10.1" },
  { id: "PC2", seed: 12, ip: "192.168.20.12", gw: "192.168.20.1" },
  { id: "PC3", seed: 13, ip: "192.168.10.13", gw: "192.168.10.1" },
  { id: "PC4", seed: 14, ip: "192.168.20.14", gw: "192.168.20.1" },
];

const GI = (n: number) => `GigabitEthernet0/${n}`;

const sw = (net: Network, id: DeviceId) => net.devices[id] as Switch;
const rt = (net: Network, id: DeviceId) => net.devices[id] as Router;

const accessIs = (s: Switch, port: string, vlan: number) => s.ports[port].mode === "access" && s.ports[port].accessVlan === vlan;
const trunkOn = (s: Switch, port: string, vlans: number[]) => {
  const p = s.ports[port];
  return p.mode === "trunk" && p.encapSet && p.allowed !== "all" && p.allowed.length === vlans.length && vlans.every((v) => (p.allowed as number[]).includes(v));
};
const vlansDone = (s: Switch) => s.vlans[10] === "SALES" && s.vlans[20] === "ENGINEERING";
const portsDone = (s: Switch) => accessIs(s, FA(1), 10) && accessIs(s, FA(2), 20);

const vlan1020 = ["enable", "configure terminal", "vlan 10", "name SALES", "vlan 20", "name ENGINEERING", "exit"];
const ports1020 = ["interface fastethernet0/1", "switchport mode access", "switchport access vlan 10", "exit", "interface fastethernet0/2", "switchport mode access", "switchport access vlan 20", "exit"];
const trunk = (port: string, vlans: string, layer3 = false) => [`interface ${port}`, ...(layer3 ? ["switchport trunk encapsulation dot1q"] : []), "switchport mode trunk", `switchport trunk allowed vlan ${vlans}`, "exit"];

/** Two rows of two PCs with a switch between each pair, and a device underneath, as in the textbook drawings. */
const STACKED = {
  PC1: { x: 90, y: 75 },
  SW1: { x: 395, y: 75 },
  PC2: { x: 700, y: 75 },
  PC3: { x: 90, y: 305 },
  SW2: { x: 395, y: 305 },
  PC4: { x: 700, y: 305 },
  CORE: { x: 395, y: 540 },
};

// ---- 1. VLAN and trunk, layer 2 ------------------------------------------------

function buildTrunk(): Network {
  const net = new Network();
  net.add(newSwitch("SW1", "SW1", 1));
  net.add(newSwitch("SW2", "SW2", 2));
  addHosts(net, TRUNK_HOSTS);
  net.connect("PC1", "FastEthernet0", "SW1", FA(1));
  net.connect("PC2", "FastEthernet0", "SW1", FA(2));
  net.connect("PC3", "FastEthernet0", "SW2", FA(1));
  net.connect("PC4", "FastEthernet0", "SW2", FA(2));
  net.connect("SW1", GI(1), "SW2", GI(1));
  return net;
}

const trunkConfigTasks: Task[] = (["SW1", "SW2"] as const).flatMap((id): Task[] => [
  { id: `${id}-vlan`, title: `${id}: buat VLAN 10 dan 20`, detail: "VLAN harus ada di database setiap switch yang dilewatinya. Nama hanya label untuk manusia.", device: id, commands: vlan1020, done: (n) => vlansDone(sw(n, id)) },
  { id: `${id}-ports`, title: `${id}: pasang port ke VLAN`, detail: "Fa0/1 untuk VLAN 10 dan Fa0/2 untuk VLAN 20, sebagai port access (PC tidak mengerti tag).", device: id, commands: ports1020, done: (n) => portsDone(sw(n, id)) },
  { id: `${id}-trunk`, title: `${id}: jadikan Gi0/1 trunk`, detail: "Trunk membawa beberapa VLAN lewat satu kabel, dengan tag 802.1Q. Batasi hanya VLAN yang perlu.", device: id, commands: [...trunk(GI(1).replace("GigabitEthernet", "gigabitethernet"), "10,20")], done: (n) => trunkOn(sw(n, id), GI(1), [10, 20]) },
]);

// ---- 2. a router with one interface per VLAN -------------------------------------

function buildRouter(): Network {
  const net = new Network();
  net.add(newSwitch("SW1", "SW1", 1));
  net.add(newSwitch("SW2", "SW2", 2));
  net.add(newRouter("R1", "Router", 5));
  addHosts(net, ROUTER_HOSTS);
  net.connect("PC1", "FastEthernet0", "SW1", FA(1));
  net.connect("PC2", "FastEthernet0", "SW1", FA(2));
  net.connect("SW1", FA(24), "SW2", FA(24));
  net.connect("PC3", "FastEthernet0", "SW2", FA(1));
  net.connect("PC4", "FastEthernet0", "SW2", FA(2));
  net.connect("SW2", GI(1), "R1", GI(0));
  net.connect("SW2", GI(2), "R1", GI(1));
  return net;
}

const vlan2 = ["enable", "configure terminal", "vlan 2", "name ENGINEERING", "exit"];
const routerConfigTasks: Task[] = [
  { id: "sw1-vlan", title: "SW1: buat VLAN 2", detail: "VLAN 1 sudah ada secara bawaan; hanya VLAN 2 yang perlu dibuat.", device: "SW1", commands: vlan2, done: (n) => sw(n, "SW1").vlans[2] === "ENGINEERING" },
  { id: "sw1-ports", title: "SW1: pasang Fa0/2 ke VLAN 2", detail: "Fa0/1 tetap di VLAN 1. PC di Fa0/2 berpindah ke VLAN 2 dan subnet 192.168.6.0/24.", device: "SW1", commands: ["interface fastethernet0/2", "switchport mode access", "switchport access vlan 2", "exit"], done: (n) => accessIs(sw(n, "SW1"), FA(2), 2) },
  { id: "sw1-trunk", title: "SW1: trunk Fa0/24 ke SW2", detail: "Kabel antar-switch membawa VLAN 1 (native, tanpa tag) dan VLAN 2 (bertag).", device: "SW1", commands: trunk("fastethernet0/24", "1,2"), done: (n) => trunkOn(sw(n, "SW1"), FA(24), [1, 2]) },
  { id: "sw2-vlan", title: "SW2: buat VLAN 2", detail: "Setiap switch punya database VLAN sendiri.", device: "SW2", commands: vlan2, done: (n) => sw(n, "SW2").vlans[2] === "ENGINEERING" },
  { id: "sw2-ports", title: "SW2: pasang port PC dan port router ke VLAN", detail: "Fa0/2 ke VLAN 2 untuk PC4. Gi0/1 (ke router, VLAN 1) dan Gi0/2 (ke router, VLAN 2) adalah port access: satu kabel per VLAN.", device: "SW2", commands: ["interface fastethernet0/2", "switchport mode access", "switchport access vlan 2", "exit", "interface gigabitethernet0/1", "switchport mode access", "switchport access vlan 1", "exit", "interface gigabitethernet0/2", "switchport mode access", "switchport access vlan 2", "exit"], done: (n) => accessIs(sw(n, "SW2"), FA(2), 2) && accessIs(sw(n, "SW2"), GI(1), 1) && accessIs(sw(n, "SW2"), GI(2), 2) },
  { id: "sw2-trunk", title: "SW2: trunk Fa0/24 ke SW1", detail: "Ujung lain dari trunk antar-switch.", device: "SW2", commands: trunk("fastethernet0/24", "1,2"), done: (n) => trunkOn(sw(n, "SW2"), FA(24), [1, 2]) },
  { id: "r1-g0", title: "R1: Gi0/0 = gateway VLAN 1", detail: "Interface router ini tersambung ke port access VLAN 1, jadi alamat 192.168.5.1 menjadi gateway semua PC di VLAN 1.", device: "R1", commands: ["enable", "configure terminal", "interface gigabitethernet0/0", "ip address 192.168.5.1 255.255.255.0", "no shutdown", "exit"], done: (n) => rt(n, "R1").ifaces[GI(0)].ip === "192.168.5.1" && !rt(n, "R1").ifaces[GI(0)].shutdown },
  { id: "r1-g1", title: "R1: Gi0/1 = gateway VLAN 2", detail: "Interface kedua tersambung ke port access VLAN 2, dengan gateway 192.168.6.1.", device: "R1", commands: ["interface gigabitethernet0/1", "ip address 192.168.6.1 255.255.255.0", "no shutdown", "end"], done: (n) => rt(n, "R1").ifaces[GI(1)].ip === "192.168.6.1" && !rt(n, "R1").ifaces[GI(1)].shutdown },
];

// ---- 3. router on a stick -----------------------------------------------------------

function buildStick(): Network {
  const net = new Network();
  net.add(newSwitch("SW1", "SW1", 1));
  net.add(newRouter("R1", "Router", 5));
  addHosts(net, STICK_HOSTS);
  net.connect("PC1", "FastEthernet0", "SW1", FA(1));
  net.connect("PC2", "FastEthernet0", "SW1", FA(2));
  net.connect("SW1", GI(1), "R1", GI(0));
  return net;
}

const sub = (n: Network, key: string) => rt(n, "R1").ifaces[GI(0)].subs[key];
const stickConfigTasks: Task[] = [
  { id: "sw-vlan", title: "SW1: buat VLAN 10 dan 20", detail: "VLAN didefinisikan dulu di switch.", device: "SW1", commands: vlan1020, done: (n) => vlansDone(sw(n, "SW1")) },
  { id: "sw-ports", title: "SW1: pasang port PC ke VLAN", detail: "PC1 di VLAN 10, PC2 di VLAN 20.", device: "SW1", commands: ports1020, done: (n) => portsDone(sw(n, "SW1")) },
  { id: "sw-trunk", title: "SW1: trunk ke router (Gi0/1)", detail: "Kabel ke router harus trunk, karena router perlu melihat frame dari kedua VLAN.", device: "SW1", commands: [...trunk("gigabitethernet0/1", "10,20").slice(0, -1), "end"], done: (n) => trunkOn(sw(n, "SW1"), GI(1), [10, 20]) },
  { id: "r1-phys", title: "R1: aktifkan Gi0/0", detail: "Interface fisik hanya perlu no shutdown, tanpa IP. Semua alamat ada di subinterface.", device: "R1", commands: ["enable", "configure terminal", "interface gigabitethernet0/0", "no shutdown", "exit"], done: (n) => !rt(n, "R1").ifaces[GI(0)].shutdown },
  { id: "r1-sub10", title: "R1: subinterface untuk VLAN 10", detail: "Urutannya penting: encapsulation dulu, baru alamat IP. Alamatnya menjadi gateway PC di VLAN 10.", device: "R1", commands: ["interface gigabitethernet0/0.10", "encapsulation dot1Q 10", "ip address 192.168.10.1 255.255.255.0", "exit"], done: (n) => sub(n, "10")?.ip === "192.168.10.1" && sub(n, "10")?.vlan === 10 },
  { id: "r1-sub20", title: "R1: subinterface untuk VLAN 20", detail: "Hal yang sama untuk VLAN 20, dengan gateway 192.168.20.1.", device: "R1", commands: ["interface gigabitethernet0/0.20", "encapsulation dot1Q 20", "ip address 192.168.20.1 255.255.255.0", "end"], done: (n) => sub(n, "20")?.ip === "192.168.20.1" && sub(n, "20")?.vlan === 20 },
];

// ---- 4. layer 3 switch, two access switches --------------------------------------------

function buildL3(): Network {
  const net = new Network();
  net.add(newSwitch("ASW1", "ASW1", 1));
  net.add(newSwitch("ASW2", "ASW2", 2));
  net.add(newSwitch("DSW1", "DSW1", 3, true));
  addHosts(net, L3_HOSTS);
  net.connect("PC1", "FastEthernet0", "ASW1", FA(1));
  net.connect("PC2", "FastEthernet0", "ASW1", FA(2));
  net.connect("ASW1", FA(24), "ASW2", FA(24));
  net.connect("PC3", "FastEthernet0", "ASW2", FA(1));
  net.connect("PC4", "FastEthernet0", "ASW2", FA(2));
  net.connect("ASW2", GI(1), "DSW1", GI(1));
  return net;
}

const vlanAndPorts = [...vlan1020, ...ports1020];
const l3ConfigTasks: Task[] = [
  { id: "asw1-vlan", title: "ASW1: buat VLAN dan pasang port PC", detail: "Switch akses cukup layer 2: VLAN 10 untuk Fa0/1 dan VLAN 20 untuk Fa0/2.", device: "ASW1", commands: vlanAndPorts, done: (n) => vlansDone(sw(n, "ASW1")) && portsDone(sw(n, "ASW1")) },
  { id: "asw1-trunk", title: "ASW1: trunk Fa0/24 ke ASW2", detail: "Kedua VLAN harus bisa melewati kabel antar-switch.", device: "ASW1", commands: [...trunk("fastethernet0/24", "10,20").slice(0, -1), "end"], done: (n) => trunkOn(sw(n, "ASW1"), FA(24), [10, 20]) },
  { id: "asw2-vlan", title: "ASW2: buat VLAN dan pasang port PC", detail: "Konfigurasi yang sama dengan ASW1.", device: "ASW2", commands: vlanAndPorts, done: (n) => vlansDone(sw(n, "ASW2")) && portsDone(sw(n, "ASW2")) },
  { id: "asw2-trunk", title: "ASW2: trunk ke ASW1 dan ke switch layer 3", detail: "ASW2 memiliki dua trunk: Fa0/24 ke ASW1 dan Gi0/1 ke DSW1 sebagai uplink.", device: "ASW2", commands: [...trunk("fastethernet0/24", "10,20"), ...trunk("gigabitethernet0/1", "10,20").slice(0, -1), "end"], done: (n) => trunkOn(sw(n, "ASW2"), FA(24), [10, 20]) && trunkOn(sw(n, "ASW2"), GI(1), [10, 20]) },
  { id: "dsw-vlan", title: "DSW1: buat VLAN 10 dan 20", detail: "SVI hanya aktif kalau VLAN-nya ada di database switch ini.", device: "DSW1", commands: vlan1020, done: (n) => vlansDone(sw(n, "DSW1")) },
  { id: "dsw-trunk", title: "DSW1: trunk ke ASW2 (encapsulation dulu)", detail: "Switch layer 3 meminta encapsulation dipilih sebelum mode trunk; coba tanpa baris pertama dan lihat pesan galatnya.", device: "DSW1", commands: trunk("gigabitethernet0/1", "10,20", true), done: (n) => trunkOn(sw(n, "DSW1"), GI(1), [10, 20]) },
  { id: "dsw-routing", title: "DSW1: aktifkan ip routing", detail: "Tanpa perintah ini switch layer 3 hanya berperan sebagai switch biasa.", device: "DSW1", commands: ["ip routing"], done: (n) => sw(n, "DSW1").ipRouting },
  { id: "dsw-svi", title: "DSW1: buat SVI untuk VLAN 10 dan 20", detail: "Interface VLAN adalah gateway tiap VLAN, di dalam switch itu sendiri.", device: "DSW1", commands: ["interface vlan 10", "ip address 192.168.10.1 255.255.255.0", "no shutdown", "exit", "interface vlan 20", "ip address 192.168.20.1 255.255.255.0", "no shutdown", "end"], done: (n) => sw(n, "DSW1").svis[10]?.ip === "192.168.10.1" && sw(n, "DSW1").svis[20]?.ip === "192.168.20.1" && !sw(n, "DSW1").svis[10].shutdown && !sw(n, "DSW1").svis[20].shutdown },
];


// every lab begins with PCs that have no address: setting them up is the first task
const trunkTasks: Task[] = [...hostTasks(TRUNK_HOSTS), ...trunkConfigTasks];
const routerTasks: Task[] = [...hostTasks(ROUTER_HOSTS), ...routerConfigTasks];
const stickTasks: Task[] = [...hostTasks(STICK_HOSTS), ...stickConfigTasks];
const l3Tasks: Task[] = [...hostTasks(L3_HOSTS), ...l3ConfigTasks];

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  trunk: {
    id: "trunk",
    title: "VLAN dan trunk (layer 2)",
    summary: "Dua switch, empat PC di dua VLAN, satu kabel trunk di antaranya. PC dalam VLAN yang sama saling terhubung melewati trunk; VLAN yang berbeda tetap terpisah.",
    build: buildTrunk,
    layout: { PC1: { x: 90, y: 85 }, PC2: { x: 90, y: 305 }, SW1: { x: 275, y: 195 }, SW2: { x: 515, y: 195 }, PC3: { x: 700, y: 85 }, PC4: { x: 700, y: 305 } },
    width: 790,
    height: 400,
    tasks: trunkTasks,
    tryPings: [
      { label: "PC1 → PC3 (VLAN 10, beda switch)", from: "PC1", to: "192.168.10.12" },
      { label: "PC2 → PC4 (VLAN 20, beda switch)", from: "PC2", to: "192.168.20.12" },
      { label: "PC1 → PC2 (beda VLAN)", from: "PC1", to: "192.168.20.11" },
    ],
    start: "SW1",
  },
  router: {
    id: "router",
    title: "Inter-VLAN routing: satu kabel router per VLAN",
    summary: "Dua switch dengan dua VLAN, dan satu router yang punya satu antarmuka untuk tiap VLAN. Router menghubungkan dua subnet: 192.168.5.0/24 (VLAN 1) dan 192.168.6.0/24 (VLAN 2).",
    build: buildRouter,
    layout: { PC1: STACKED.PC1, SW1: STACKED.SW1, PC2: STACKED.PC2, PC3: STACKED.PC3, SW2: STACKED.SW2, PC4: STACKED.PC4, R1: STACKED.CORE },
    width: 790,
    height: 625,
    tasks: routerTasks,
    tryPings: [
      { label: "PC1 → PC4 (VLAN 1 ke VLAN 2, lewat router)", from: "PC1", to: "192.168.6.14" },
      { label: "PC2 → PC3 (VLAN 2 ke VLAN 1)", from: "PC2", to: "192.168.5.13" },
      { label: "PC1 → PC3 (VLAN 1, sama VLAN)", from: "PC1", to: "192.168.5.13" },
      { label: "R1 → PC4", from: "R1", to: "192.168.6.14" },
    ],
    start: "SW1",
  },
  stick: {
    id: "stick",
    title: "Trunk ke router: router-on-a-stick",
    summary: "Satu kabel trunk ke router, satu subinterface per VLAN. Router membuka tag, memutuskan rute, lalu memasang tag VLAN tujuan.",
    build: buildStick,
    layout: { PC1: { x: 90, y: 85 }, PC2: { x: 90, y: 305 }, SW1: { x: 310, y: 195 }, R1: { x: 620, y: 195 } },
    width: 790,
    height: 400,
    tasks: stickTasks,
    tryPings: [
      { label: "PC1 → PC2 (antar VLAN lewat router)", from: "PC1", to: "192.168.20.10" },
      { label: "PC1 → gateway 192.168.10.1", from: "PC1", to: "192.168.10.1" },
      { label: "R1 → PC2", from: "R1", to: "192.168.20.10" },
    ],
    start: "SW1",
  },
  l3switch: {
    id: "l3switch",
    title: "Inter-VLAN routing dengan switch layer 3 (SVI)",
    summary: "Dua switch akses dan satu switch layer 3 di bawahnya. Routing dilakukan di dalam switch layer 3 lewat interface VLAN (SVI); tidak ada router terpisah.",
    build: buildL3,
    layout: { PC1: STACKED.PC1, ASW1: STACKED.SW1, PC2: STACKED.PC2, PC3: STACKED.PC3, ASW2: STACKED.SW2, PC4: STACKED.PC4, DSW1: STACKED.CORE },
    width: 790,
    height: 625,
    tasks: l3Tasks,
    tryPings: [
      { label: "PC1 → PC4 (VLAN 10 ke VLAN 20, lewat SVI)", from: "PC1", to: "192.168.20.14" },
      { label: "PC2 → PC3 (VLAN 20 ke VLAN 10)", from: "PC2", to: "192.168.10.13" },
      { label: "PC2 → gateway 192.168.20.1", from: "PC2", to: "192.168.20.1" },
      { label: "DSW1 → PC1", from: "DSW1", to: "192.168.10.11" },
    ],
    start: "ASW1",
  },
};

export function hostnameOf(net: Network, id: DeviceId) {
  return net.devices[id].hostname;
}

/** Type commands into a device exactly as a person would, through the CLI emulator. */
export function runCommands(net: Network, session: CliSession, commands: string[]): string[] {
  const outputs: string[] = [];
  for (const command of commands) outputs.push(...execute(net, session, command).lines);
  return outputs;
}

/** Apply every task of a scenario, as if the lab had been completed. */
export function solve(id: ScenarioId, net: Network): void {
  const sessions: Record<string, CliSession> = {};
  for (const task of SCENARIOS[id].tasks) {
    const session = (sessions[task.device] ??= newSession(task.device));
    runCommands(net, session, task.commands);
  }
}

/** Give the PCs of a lab their addresses (the host tasks only), leaving the switches and routers empty. */
export function configureHosts(id: ScenarioId, net: Network): void {
  for (const task of SCENARIOS[id].tasks) {
    if (!task.id.endsWith("-ip")) continue;
    runCommands(net, newSession(task.device), task.commands);
  }
}
