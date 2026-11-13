#!/usr/bin/env node
// Checks the VLAN lab's network engine: VLAN isolation, 802.1Q tagging on
// trunks, DTP, router-on-a-stick, SVIs, and the first-packet-lost behaviour of
// an ARP miss on a router. Run: node scripts/test-net-sim.mjs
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
const sim = load(join(root, "src/lib/labs/net-sim.ts"));
const wire = load(join(root, "src/lib/labs/net-wire.ts"));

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

const FA = (n) => `FastEthernet0/${n}`;
const GI = (n) => `GigabitEthernet0/${n}`;
const access = (sw, port, vlan) => {
  sw.ports[port].mode = "access";
  sw.ports[port].accessVlan = vlan;
};
const trunk = (sw, port, allowed = "all") => {
  sw.ports[port].mode = "trunk";
  sw.ports[port].allowed = allowed;
};
const vlans = (sw, ...ids) => ids.forEach((id) => (sw.vlans[id] = sim.vlanName(id)));

/** SW1 and SW2, each with a VLAN 10 and a VLAN 20 host, joined by a trunk. */
function twoSwitches() {
  const net = new sim.Network();
  const sw1 = net.add(sim.newSwitch("SW1", "SW1", 1));
  const sw2 = net.add(sim.newSwitch("SW2", "SW2", 2));
  net.add(sim.newPc("PC1", "PC1", 11, "192.168.10.11", "255.255.255.0", "192.168.10.1"));
  net.add(sim.newPc("PC2", "PC2", 12, "192.168.20.11", "255.255.255.0", "192.168.20.1"));
  net.add(sim.newPc("PC3", "PC3", 13, "192.168.10.12", "255.255.255.0", "192.168.10.1"));
  net.add(sim.newPc("PC4", "PC4", 14, "192.168.20.12", "255.255.255.0", "192.168.20.1"));
  net.connect("PC1", "FastEthernet0", "SW1", FA(1));
  net.connect("PC2", "FastEthernet0", "SW1", FA(2));
  net.connect("PC3", "FastEthernet0", "SW2", FA(1));
  net.connect("PC4", "FastEthernet0", "SW2", FA(2));
  net.connect("SW1", GI(1), "SW2", GI(1));
  for (const sw of [sw1, sw2]) {
    vlans(sw, 10, 20);
    access(sw, FA(1), 10);
    access(sw, FA(2), 20);
    trunk(sw, GI(1));
  }
  return { net, sw1, sw2 };
}
const okCount = (r) => r.iterations.filter((i) => i.ok).length;
const eventsAt = (r, dev) => r.iterations.flatMap((i) => i.events).filter((e) => e.at === dev);

test("same-VLAN hosts on different switches reach each other across the trunk", () => {
  const { net } = twoSwitches();
  const r = net.ping("PC1", "192.168.10.12", 4);
  assert.equal(okCount(r), 4);
  assert.equal(r.iterations[0].ttl, 128);
});

test("the ARP broadcast stays inside VLAN 10: nothing is delivered to the VLAN 20 hosts", () => {
  const { net } = twoSwitches();
  const r = net.ping("PC1", "192.168.10.12", 1);
  assert.equal(eventsAt(r, "PC2").length, 0);
  assert.equal(eventsAt(r, "PC4").length, 0);
});

test("frames cross the trunk with an 802.1Q tag; access links carry none", () => {
  const { net } = twoSwitches();
  const r = net.ping("PC1", "192.168.10.12", 1);
  const onTrunk = r.iterations[0].events.filter((e) => e.at === "SW2" && e.atPort === GI(1));
  assert.ok(onTrunk.length > 0);
  for (const e of onTrunk) assert.equal(e.frame.vlan, 10);
  const toHost = r.iterations[0].events.filter((e) => e.at === "PC3");
  for (const e of toHost) assert.equal(e.frame.vlan, null);
  // and the bytes really carry 0x8100 followed by the VLAN id
  const bytes = wire.frameBytes(onTrunk[0].frame);
  assert.deepEqual([bytes[12], bytes[13], bytes[14], bytes[15]], [0x81, 0x00, 0x00, 0x0a]);
});

test("different VLANs, no router: the ping to another subnet times out and never reaches the host", () => {
  const { net } = twoSwitches();
  const r = net.ping("PC1", "192.168.20.11", 4);
  assert.equal(okCount(r), 0);
  assert.ok(r.iterations.every((i) => i.failure === "timeout"));
  assert.equal(eventsAt(r, "PC2").length, 0);
});

test("MAC addresses are learned per VLAN, on the right port", () => {
  const { net, sw1, sw2 } = twoSwitches();
  net.ping("PC1", "192.168.10.12", 1);
  const pc1 = net.devices.PC1.mac;
  const pc3 = net.devices.PC3.mac;
  assert.deepEqual(sw1.macTable.find((e) => e.mac === pc1), { vlan: 10, mac: pc1, port: FA(1) });
  assert.deepEqual(sw1.macTable.find((e) => e.mac === pc3), { vlan: 10, mac: pc3, port: GI(1) });
  assert.deepEqual(sw2.macTable.find((e) => e.mac === pc1), { vlan: 10, mac: pc1, port: GI(1) });
});

test("once learned, unicast no longer floods: the second ping touches fewer devices", () => {
  const { net } = twoSwitches();
  const r = net.ping("PC1", "192.168.10.12", 2);
  assert.ok(r.iterations[1].events.length < r.iterations[0].events.length);
  assert.ok(!r.iterations[1].events.some((e) => e.outcome === "flood"));
});

test("a VLAN missing from the far trunk is dropped at the far switch, with the reason", () => {
  const { net, sw2 } = twoSwitches();
  sw2.ports[GI(1)].allowed = [10];
  const r = net.ping("PC2", "192.168.20.12", 1);
  assert.equal(okCount(r), 0);
  const drop = r.iterations[0].events.find((e) => e.outcome === "drop");
  assert.equal(drop.at, "SW2");
  assert.match(drop.steps.join(" "), /tidak ada dalam daftar allowed VLAN/);
});

test("VLAN 20 not allowed on the near trunk: the frame is never even sent", () => {
  const { net, sw1 } = twoSwitches();
  sw1.ports[GI(1)].allowed = [10];
  const r = net.ping("PC2", "192.168.20.12", 1);
  assert.equal(okCount(r), 0);
  assert.equal(eventsAt(r, "SW2").length, 0);
});

test("DTP: a trunk on one side is enough, the other 'dynamic auto' side follows", () => {
  const { net, sw2 } = twoSwitches();
  sw2.ports[GI(1)].mode = "dynamic";
  assert.equal(net.effectiveMode(sw2, GI(1)), "trunk");
  assert.ok(net.negotiatedTrunk(sw2, GI(1)));
  assert.equal(okCount(net.ping("PC1", "192.168.10.12", 2)), 2);
});

test("an access port facing a trunk drops tagged frames", () => {
  const { net, sw2 } = twoSwitches();
  sw2.ports[GI(1)].mode = "access";
  sw2.ports[GI(1)].accessVlan = 10;
  const r = net.ping("PC1", "192.168.10.12", 1);
  assert.equal(okCount(r), 0);
  assert.ok(r.iterations[0].events.some((e) => e.outcome === "drop" && e.at === "SW2"));
});

test("a VLAN that is not in the database is dropped", () => {
  const { net, sw1 } = twoSwitches();
  delete sw1.vlans[10];
  assert.equal(okCount(net.ping("PC1", "192.168.10.12", 1)), 0);
});

test("a shut-down port carries nothing", () => {
  const { net, sw1 } = twoSwitches();
  sw1.ports[GI(1)].shutdown = true;
  assert.equal(okCount(net.ping("PC1", "192.168.10.12", 1)), 0);
});

/** SW1 with two hosts, a trunk to R1 (router on a stick). */
function routerOnAStick() {
  const net = new sim.Network();
  const sw = net.add(sim.newSwitch("SW1", "SW1", 1));
  const r = net.add(sim.newRouter("R1", "R1", 5));
  net.add(sim.newPc("PC1", "PC1", 11, "192.168.10.10", "255.255.255.0", "192.168.10.1"));
  net.add(sim.newPc("PC2", "PC2", 12, "192.168.20.10", "255.255.255.0", "192.168.20.1"));
  net.connect("PC1", "FastEthernet0", "SW1", FA(1));
  net.connect("PC2", "FastEthernet0", "SW1", FA(2));
  net.connect("SW1", GI(1), "R1", GI(0));
  vlans(sw, 10, 20);
  access(sw, FA(1), 10);
  access(sw, FA(2), 20);
  trunk(sw, GI(1));
  const g = r.ifaces[GI(0)];
  g.shutdown = false;
  g.subs["10"] = { name: `${GI(0).replace("0/0", "0/0")}.10`, vlan: 10, native: false, ip: "192.168.10.1", mask: "255.255.255.0" };
  g.subs["20"] = { name: `${GI(0)}.20`, vlan: 20, native: false, ip: "192.168.20.1", mask: "255.255.255.0" };
  return { net, sw, r };
}

test("router on a stick: the first ping loses its first packet to ARP, the rest succeed with TTL 127", () => {
  const { net } = routerOnAStick();
  const r = net.ping("PC1", "192.168.20.10", 4);
  assert.deepEqual(r.iterations.map((i) => i.ok), [false, true, true, true]);
  assert.equal(r.iterations[1].ttl, 127);
  assert.equal(r.iterations[0].failure, "timeout");
});

test("router on a stick: the packet leaves PC1 in VLAN 10 and reaches PC2 retagged for VLAN 20", () => {
  const { net } = routerOnAStick();
  const r = net.ping("PC1", "192.168.20.10", 2);
  const second = r.iterations[1].events;
  const atRouter = second.find((e) => e.at === "R1" && e.type === "ICMP");
  assert.equal(atRouter.frame.vlan, 10);
  assert.equal(atRouter.out[0].vlan, 20);
  assert.equal(atRouter.frame.ip.ttl - 1, atRouter.out[0].ip.ttl);
  const router = net.devices.R1;
  assert.equal(atRouter.out[0].src, router.ifaces[GI(0)].mac, "the router's MAC is the new source");
  assert.equal(atRouter.out[0].dst, net.devices.PC2.mac);
  const atPc2 = second.find((e) => e.at === "PC2" && e.type === "ICMP");
  assert.equal(atPc2.frame.vlan, null);
});

test("router on a stick: without the VLAN 20 subinterface the router has no route and says so", () => {
  const { net, r } = routerOnAStick();
  delete r.ifaces[GI(0)].subs["20"];
  const res = net.ping("PC1", "192.168.20.10", 2);
  assert.ok(res.iterations.every((i) => i.failure === "unreachable" && i.from === "192.168.10.1"));
});

test("router on a stick: tagged frames for a VLAN with no subinterface are dropped with the reason", () => {
  const { net, r } = routerOnAStick();
  delete r.ifaces[GI(0)].subs["10"];
  const res = net.ping("PC1", "192.168.10.1", 1);
  const drop = res.iterations[0].events.find((e) => e.at === "R1");
  assert.equal(drop.outcome, "drop");
  assert.match(drop.steps.join(" "), /tidak ada subinterface/);
});

test("router on a stick: a shut-down physical interface kills both VLANs", () => {
  const { net, r } = routerOnAStick();
  r.ifaces[GI(0)].shutdown = true;
  assert.equal(okCount(net.ping("PC1", "192.168.20.10", 2)), 0);
  assert.equal(okCount(net.ping("PC1", "192.168.10.1", 2)), 0);
});

test("the router answers pings to its own subinterface address with TTL 255", () => {
  const { net } = routerOnAStick();
  const r = net.ping("PC1", "192.168.10.1", 4);
  assert.equal(okCount(r), 4);
  assert.equal(r.iterations[0].ttl, 255);
});

test("a destination with no route makes the router answer 'destination unreachable'", () => {
  const { net } = routerOnAStick();
  const r = net.ping("PC1", "10.9.9.9", 2);
  assert.ok(r.iterations.every((i) => i.failure === "unreachable"));
  assert.equal(r.iterations[0].from, "192.168.10.1");
});

test("a router can ping from its own CLI side too, losing the first packet to ARP", () => {
  const { net } = routerOnAStick();
  const r = net.ping("R1", "192.168.20.10", 5);
  assert.deepEqual(r.iterations.map((i) => i.ok), [false, true, true, true, true]);
});

/** Access switch + multilayer switch with SVIs. */
function layer3Switch() {
  const net = new sim.Network();
  const asw = net.add(sim.newSwitch("ASW1", "ASW1", 1));
  const dsw = net.add(sim.newSwitch("DSW1", "DSW1", 2, true));
  net.add(sim.newPc("PC1", "PC1", 11, "192.168.10.10", "255.255.255.0", "192.168.10.1"));
  net.add(sim.newPc("PC2", "PC2", 12, "192.168.20.10", "255.255.255.0", "192.168.20.1"));
  net.connect("PC1", "FastEthernet0", "ASW1", FA(1));
  net.connect("PC2", "FastEthernet0", "ASW1", FA(2));
  net.connect("ASW1", GI(1), "DSW1", GI(1));
  for (const sw of [asw, dsw]) vlans(sw, 10, 20);
  access(asw, FA(1), 10);
  access(asw, FA(2), 20);
  trunk(asw, GI(1));
  trunk(dsw, GI(1));
  dsw.ipRouting = true;
  dsw.svis[10] = { ip: "192.168.10.1", mask: "255.255.255.0", shutdown: false };
  dsw.svis[20] = { ip: "192.168.20.1", mask: "255.255.255.0", shutdown: false };
  return { net, asw, dsw };
}

test("layer 3 switch: routes between VLANs on its SVIs, first packet lost to ARP like a router", () => {
  const { net } = layer3Switch();
  const r = net.ping("PC1", "192.168.20.10", 4);
  assert.deepEqual(r.iterations.map((i) => i.ok), [false, true, true, true]);
  assert.equal(r.iterations[1].ttl, 127);
});

test("layer 3 switch: without 'ip routing' the SVIs answer but nothing is routed", () => {
  const { net, dsw } = layer3Switch();
  dsw.ipRouting = false;
  assert.equal(okCount(net.ping("PC1", "192.168.20.10", 3)), 0);
  assert.equal(okCount(net.ping("PC1", "192.168.10.1", 2)), 2);
});

test("layer 3 switch: an SVI is down until a live port is in its VLAN", () => {
  const { net, dsw } = layer3Switch();
  assert.ok(net.sviUp(dsw, 10));
  dsw.ports[GI(1)].allowed = [20];
  assert.ok(!net.sviUp(dsw, 10));
  assert.ok(net.sviUp(dsw, 20));
});

test("layer 3 switch: no SVI for the destination VLAN gives 'unreachable'", () => {
  const { net, dsw } = layer3Switch();
  delete dsw.svis[20];
  const r = net.ping("PC1", "192.168.20.10", 2);
  assert.ok(r.iterations.every((i) => i.failure === "unreachable"));
});

test("frame bytes: ARP is padded to 60 bytes and a tagged frame to 64", () => {
  const { net } = twoSwitches();
  const r = net.ping("PC1", "192.168.10.12", 1);
  const arp = r.iterations[0].events.find((e) => e.type === "ARP");
  assert.equal(wire.frameBytes(arp.frame).length, 60);
  const tagged = r.iterations[0].events.find((e) => e.type === "ARP" && e.frame.vlan === 10);
  assert.equal(wire.frameBytes(tagged.frame).length, 64);
});

test("frame bytes: the ICMP checksum and IPv4 header checksum verify", () => {
  const { net } = twoSwitches();
  const r = net.ping("PC1", "192.168.10.12", 1);
  const echo = r.iterations[0].events.find((e) => e.type === "ICMP");
  const bytes = wire.frameBytes(echo.frame);
  const ip = bytes.slice(14, 34);
  const icmp = bytes.slice(34, 34 + 40);
  const sum = (b) => {
    let s = 0;
    for (let i = 0; i < b.length; i += 2) s += (b[i] << 8) | (i + 1 < b.length ? b[i + 1] : 0);
    while (s >> 16) s = (s & 0xffff) + (s >> 16);
    return s;
  };
  assert.equal(sum(ip), 0xffff);
  assert.equal(sum(icmp), 0xffff);
});

test("clearCaches brings back the first-ping behaviour", () => {
  const { net } = routerOnAStick();
  net.ping("PC1", "192.168.20.10", 3);
  assert.equal(net.ping("PC1", "192.168.20.10", 1).iterations[0].ok, true);
  net.clearCaches();
  assert.equal(net.ping("PC1", "192.168.20.10", 1).iterations[0].ok, false);
});

console.log(`\n${passed} checks passed${process.exitCode ? ", some FAILED" : ""}`);
