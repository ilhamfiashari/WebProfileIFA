import { type CliSession, execute, newSession } from "./net-cli";
import { type DeviceId, Network, type Switch, newPc, newRouter, newSwitch } from "./net-sim";

/**
 * The three labs: a pair of switches joined by a trunk, router-on-a-stick, and a
 * multilayer switch with SVIs. Each starts with empty switch and router
 * configurations; the tasks are what an engineer would type, and "solved" is the
 * same commands run through the real CLI emulator.
 */

export type ScenarioId = "trunk" | "router" | "l3switch";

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
  /** Suggested first ping, as "from → address". */
  tryPings: { label: string; from: DeviceId; to: string }[];
  /** The first terminal to open. */
  start: DeviceId;
};

const FA = (n: number) => `FastEthernet0/${n}`;
const GI = (n: number) => `GigabitEthernet0/${n}`;

const vlanDone = (sw: Switch) => sw.vlans[10] === "SALES" && sw.vlans[20] === "ENGINEERING";
const portsDone = (sw: Switch) => sw.ports[FA(1)].mode === "access" && sw.ports[FA(1)].accessVlan === 10 && sw.ports[FA(2)].mode === "access" && sw.ports[FA(2)].accessVlan === 20;
const trunkDone = (sw: Switch) => {
  const p = sw.ports[GI(1)];
  return p.mode === "trunk" && p.encapSet && p.allowed !== "all" && p.allowed.length === 2 && p.allowed.includes(10) && p.allowed.includes(20);
};
const sw = (net: Network, id: DeviceId) => net.devices[id] as Switch;

const vlanCommands = ["enable", "configure terminal", "vlan 10", "name SALES", "vlan 20", "name ENGINEERING", "exit"];
const portCommands = ["interface fastethernet0/1", "switchport mode access", "switchport access vlan 10", "exit", "interface fastethernet0/2", "switchport mode access", "switchport access vlan 20", "exit"];

function trunkCommands(layer3: boolean) {
  return ["interface gigabitethernet0/1", ...(layer3 ? ["switchport trunk encapsulation dot1q"] : []), "switchport mode trunk", "switchport trunk allowed vlan 10,20", "end"];
}

// ---- 1. VLAN and trunk, layer 2 ------------------------------------------------

function buildTrunk(): Network {
  const net = new Network();
  net.add(newSwitch("SW1", "Switch", 1));
  net.add(newSwitch("SW2", "Switch", 2));
  net.devices.SW1.hostname = "SW1";
  net.devices.SW2.hostname = "SW2";
  net.add(newPc("PC1", "PC1", 11, "192.168.10.11", "255.255.255.0", "192.168.10.1"));
  net.add(newPc("PC2", "PC2", 12, "192.168.20.11", "255.255.255.0", "192.168.20.1"));
  net.add(newPc("PC3", "PC3", 13, "192.168.10.12", "255.255.255.0", "192.168.10.1"));
  net.add(newPc("PC4", "PC4", 14, "192.168.20.12", "255.255.255.0", "192.168.20.1"));
  net.connect("PC1", "FastEthernet0", "SW1", FA(1));
  net.connect("PC2", "FastEthernet0", "SW1", FA(2));
  net.connect("PC3", "FastEthernet0", "SW2", FA(1));
  net.connect("PC4", "FastEthernet0", "SW2", FA(2));
  net.connect("SW1", GI(1), "SW2", GI(1));
  return net;
}

const trunkTasks: Task[] = (["SW1", "SW2"] as const).flatMap((id): Task[] => [
  { id: `${id}-vlan`, title: `${id}: buat VLAN 10 dan 20`, detail: "VLAN harus ada di database setiap switch yang dilewatinya. Nama hanya label untuk manusia.", device: id, commands: vlanCommands, done: (n) => vlanDone(sw(n, id)) },
  { id: `${id}-ports`, title: `${id}: pasang port ke VLAN`, detail: "Fa0/1 untuk VLAN 10 dan Fa0/2 untuk VLAN 20, sebagai port access (PC tidak mengerti tag).", device: id, commands: portCommands, done: (n) => portsDone(sw(n, id)) },
  { id: `${id}-trunk`, title: `${id}: jadikan Gi0/1 trunk`, detail: "Trunk membawa beberapa VLAN lewat satu kabel, dengan tag 802.1Q. Batasi hanya VLAN yang perlu.", device: id, commands: trunkCommands(false), done: (n) => trunkDone(sw(n, id)) },
]);

// ---- 2. router on a stick ---------------------------------------------------------

function buildRouter(): Network {
  const net = new Network();
  net.add(newSwitch("SW1", "Switch", 1));
  net.devices.SW1.hostname = "SW1";
  net.add(newRouter("R1", "Router", 5));
  net.add(newPc("PC1", "PC1", 11, "192.168.10.10", "255.255.255.0", "192.168.10.1"));
  net.add(newPc("PC2", "PC2", 12, "192.168.20.10", "255.255.255.0", "192.168.20.1"));
  net.connect("PC1", "FastEthernet0", "SW1", FA(1));
  net.connect("PC2", "FastEthernet0", "SW1", FA(2));
  net.connect("SW1", GI(1), "R1", GI(0));
  return net;
}

const routerTasks: Task[] = [
  { id: "sw-vlan", title: "SW1: buat VLAN 10 dan 20", detail: "Sama seperti lab sebelumnya: VLAN didefinisikan dulu di switch.", device: "SW1", commands: vlanCommands, done: (n) => vlanDone(sw(n, "SW1")) },
  { id: "sw-ports", title: "SW1: pasang port PC ke VLAN", detail: "PC1 di VLAN 10, PC2 di VLAN 20.", device: "SW1", commands: portCommands, done: (n) => portsDone(sw(n, "SW1")) },
  { id: "sw-trunk", title: "SW1: trunk ke router (Gi0/1)", detail: "Kabel ke router harus trunk, karena router perlu melihat frame dari kedua VLAN.", device: "SW1", commands: trunkCommands(false), done: (n) => trunkDone(sw(n, "SW1")) },
  {
    id: "r1-phys", title: "R1: aktifkan Gi0/0", detail: "Interface fisik hanya perlu no shutdown, tanpa IP. Semua alamat ada di subinterface.", device: "R1",
    commands: ["enable", "configure terminal", "interface gigabitethernet0/0", "no shutdown", "exit"],
    done: (n) => !(n.devices.R1 as import("./net-sim").Router).ifaces[GI(0)].shutdown,
  },
  {
    id: "r1-sub10", title: "R1: subinterface untuk VLAN 10", detail: "Urutannya penting: encapsulation dulu, baru alamat IP. Alamatnya menjadi gateway PC di VLAN 10.", device: "R1",
    commands: ["interface gigabitethernet0/0.10", "encapsulation dot1Q 10", "ip address 192.168.10.1 255.255.255.0", "exit"],
    done: (n) => (n.devices.R1 as import("./net-sim").Router).ifaces[GI(0)].subs["10"]?.ip === "192.168.10.1" && (n.devices.R1 as import("./net-sim").Router).ifaces[GI(0)].subs["10"]?.vlan === 10,
  },
  {
    id: "r1-sub20", title: "R1: subinterface untuk VLAN 20", detail: "Hal yang sama untuk VLAN 20, dengan gateway 192.168.20.1.", device: "R1",
    commands: ["interface gigabitethernet0/0.20", "encapsulation dot1Q 20", "ip address 192.168.20.1 255.255.255.0", "end"],
    done: (n) => (n.devices.R1 as import("./net-sim").Router).ifaces[GI(0)].subs["20"]?.ip === "192.168.20.1" && (n.devices.R1 as import("./net-sim").Router).ifaces[GI(0)].subs["20"]?.vlan === 20,
  },
];

// ---- 3. layer 3 switch -------------------------------------------------------------

function buildL3(): Network {
  const net = new Network();
  net.add(newSwitch("ASW1", "Switch", 1));
  net.add(newSwitch("DSW1", "Switch", 2, true));
  net.devices.ASW1.hostname = "ASW1";
  net.devices.DSW1.hostname = "DSW1";
  net.add(newPc("PC1", "PC1", 11, "192.168.10.10", "255.255.255.0", "192.168.10.1"));
  net.add(newPc("PC2", "PC2", 12, "192.168.20.10", "255.255.255.0", "192.168.20.1"));
  net.connect("PC1", "FastEthernet0", "ASW1", FA(1));
  net.connect("PC2", "FastEthernet0", "ASW1", FA(2));
  net.connect("ASW1", GI(1), "DSW1", GI(1));
  return net;
}

const l3Tasks: Task[] = [
  { id: "asw-vlan", title: "ASW1: buat VLAN 10 dan 20", detail: "Switch akses cukup layer 2.", device: "ASW1", commands: vlanCommands, done: (n) => vlanDone(sw(n, "ASW1")) },
  { id: "asw-ports", title: "ASW1: pasang port PC ke VLAN", detail: "PC1 di VLAN 10, PC2 di VLAN 20.", device: "ASW1", commands: portCommands, done: (n) => portsDone(sw(n, "ASW1")) },
  { id: "asw-trunk", title: "ASW1: trunk ke switch layer 3", detail: "Uplink membawa kedua VLAN ke switch yang melakukan routing.", device: "ASW1", commands: trunkCommands(false), done: (n) => trunkDone(sw(n, "ASW1")) },
  { id: "dsw-vlan", title: "DSW1: buat VLAN 10 dan 20", detail: "SVI hanya aktif kalau VLAN-nya ada di database switch ini.", device: "DSW1", commands: vlanCommands, done: (n) => vlanDone(sw(n, "DSW1")) },
  {
    id: "dsw-trunk", title: "DSW1: trunk ke ASW1 (encapsulation dulu)", detail: "Switch layer 3 meminta encapsulation dipilih sebelum mode trunk; coba tanpa baris pertama dan lihat pesan galatnya.", device: "DSW1",
    commands: ["interface gigabitethernet0/1", "switchport trunk encapsulation dot1q", "switchport mode trunk", "switchport trunk allowed vlan 10,20", "exit"],
    done: (n) => trunkDone(sw(n, "DSW1")),
  },
  { id: "dsw-routing", title: "DSW1: aktifkan ip routing", detail: "Tanpa perintah ini switch layer 3 hanya berperan sebagai switch biasa.", device: "DSW1", commands: ["ip routing"], done: (n) => sw(n, "DSW1").ipRouting },
  {
    id: "dsw-svi", title: "DSW1: buat SVI untuk VLAN 10 dan 20", detail: "Interface VLAN adalah gateway tiap VLAN, di dalam switch itu sendiri.", device: "DSW1",
    commands: ["interface vlan 10", "ip address 192.168.10.1 255.255.255.0", "no shutdown", "exit", "interface vlan 20", "ip address 192.168.20.1 255.255.255.0", "no shutdown", "end"],
    done: (n) => sw(n, "DSW1").svis[10]?.ip === "192.168.10.1" && sw(n, "DSW1").svis[20]?.ip === "192.168.20.1" && !sw(n, "DSW1").svis[10].shutdown && !sw(n, "DSW1").svis[20].shutdown,
  },
];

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
    title: "Trunk ke router: router-on-a-stick (layer 3)",
    summary: "Satu kabel trunk ke router, satu subinterface per VLAN. Router membuka tag, memutuskan rute, lalu memasang tag VLAN tujuan.",
    build: buildRouter,
    layout: { PC1: { x: 90, y: 85 }, PC2: { x: 90, y: 305 }, SW1: { x: 310, y: 195 }, R1: { x: 620, y: 195 } },
    width: 790,
    height: 400,
    tasks: routerTasks,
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
    summary: "Routing dilakukan di dalam switch layer 3 lewat interface VLAN (SVI). Trunk hanya membawa frame ke atas dan ke bawah; tidak ada router terpisah.",
    build: buildL3,
    layout: { PC1: { x: 90, y: 85 }, PC2: { x: 90, y: 305 }, ASW1: { x: 310, y: 195 }, DSW1: { x: 620, y: 195 } },
    width: 790,
    height: 400,
    tasks: l3Tasks,
    tryPings: [
      { label: "PC1 → PC2 (antar VLAN lewat SVI)", from: "PC1", to: "192.168.20.10" },
      { label: "PC2 → gateway 192.168.20.1", from: "PC2", to: "192.168.20.1" },
      { label: "DSW1 → PC1", from: "DSW1", to: "192.168.10.10" },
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
