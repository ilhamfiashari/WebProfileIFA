#!/usr/bin/env node
// Checks the Cisco CLI emulator of the VLAN lab: modes, abbreviations, error
// messages, exact show-command layout, and that finishing each lab's tasks
// through the CLI makes the network behave. Run: node scripts/test-net-cli.mjs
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
const scen = load(join(root, "src/lib/labs/net-scenarios.ts"));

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
  const run = (line) => cli.execute(net, session, line);
  return { session, run, out: (line) => run(line).lines, prompt: () => cli.promptOf(net, session) };
};
const sol = (id) => {
  const net = scen.SCENARIOS[id].build();
  scen.solve(id, net);
  return net;
};

test("prompts follow the mode, like IOS", () => {
  const net = scen.SCENARIOS.trunk.build();
  const t = term(net, "SW1");
  assert.equal(t.prompt(), "SW1>");
  t.out("enable");
  assert.equal(t.prompt(), "SW1#");
  t.out("configure terminal");
  assert.equal(t.prompt(), "SW1(config)#");
  t.out("interface fa0/1");
  assert.equal(t.prompt(), "SW1(config-if)#");
  t.out("exit");
  assert.equal(t.prompt(), "SW1(config)#");
  t.out("vlan 10");
  assert.equal(t.prompt(), "SW1(config-vlan)#");
  t.out("end");
  assert.equal(t.prompt(), "SW1#");
  t.out("hostname CORE");
  t.out("conf t");
  t.out("hostname CORE");
  assert.equal(t.prompt(), "CORE(config)#");
});

test("commands can be abbreviated to any unambiguous prefix", () => {
  const net = sol("trunk");
  const t = term(net, "SW1");
  t.out("en");
  assert.equal(t.prompt(), "SW1#");
  assert.deepEqual(t.out("sh vl br"), t.out("show vlan brief"));
  assert.deepEqual(t.out("sh int tr"), t.out("show interfaces trunk"));
  t.out("conf t");
  t.out("int fa0/3");
  t.out("sw mo ac");
  assert.equal(net.devices.SW1.ports.FastEthernet0 === undefined, true);
  assert.equal(net.devices.SW1.ports["FastEthernet0/3"].mode, "access");
});

test("an invalid word puts the caret under the first bad character", () => {
  const net = scen.SCENARIOS.trunk.build();
  const t = term(net, "SW1");
  t.out("enable");
  assert.deepEqual(t.out("shw vlan"), ["      ^", "% Invalid input detected at '^' marker."]);
  assert.deepEqual(t.out("show vlna"), ["           ^", "% Invalid input detected at '^' marker."]);
});

test("ambiguous and incomplete commands get the IOS messages", () => {
  const t = term(scen.SCENARIOS.trunk.build(), "SW1");
  t.out("enable");
  assert.deepEqual(t.out("c"), ['% Ambiguous command:  "c"']);
  assert.deepEqual(t.out("show"), ["% Incomplete command."]);
});

test("show vlan brief has the exact column layout, with a wrapped port list", () => {
  const net = sol("trunk");
  const lines = term(net, "SW1");
  lines.out("enable");
  const out = lines.out("show vlan brief");
  assert.equal(out[1], "VLAN Name                             Status    Ports");
  assert.equal(out[2], "---- -------------------------------- --------- -------------------------------");
  const sales = out.find((l) => l.startsWith("10 "));
  assert.equal(sales.indexOf("active"), 38);
  assert.equal(sales.indexOf("Fa0/1"), 48);
  assert.equal(sales, "10   SALES                            active    Fa0/1");
  const def = out.findIndex((l) => l.startsWith("1    default"));
  assert.match(out[def], /active    Fa0\/3, Fa0\/4, Fa0\/5, Fa0\/6$/);
  assert.equal(out[def + 1], `${" ".repeat(48)}Fa0/7, Fa0/8, Fa0/9, Fa0/10`);
  assert.ok(out.includes("1002 fddi-default                     act/unsup"));
  assert.ok(!out.some((l) => /Gi0\/1/.test(l)), "a trunk port is not listed under any VLAN");
});

test("show interfaces trunk matches the IOS layout", () => {
  const net = sol("trunk");
  const t = term(net, "SW1");
  t.out("enable");
  const out = t.out("show interfaces trunk");
  assert.deepEqual(out, [
    "Port        Mode         Encapsulation  Status        Native vlan",
    "Gi0/1       on           802.1q         trunking      1",
    "",
    "Port        Vlans allowed on trunk",
    "Gi0/1       10,20",
    "",
    "Port        Vlans allowed and active in management domain",
    "Gi0/1       10,20",
    "",
    "Port        Vlans in spanning tree forwarding state and not pruned",
    "Gi0/1       10,20",
  ]);
});

test("show mac address-table lists what was learned, per VLAN", () => {
  const net = sol("trunk");
  net.ping("PC1", "192.168.10.12", 1);
  const t = term(net, "SW1");
  t.out("enable");
  const out = t.out("show mac address-table");
  assert.ok(out.some((l) => l.includes(net.devices.PC1.mac) && l.includes("DYNAMIC") && l.endsWith("Fa0/1") && l.trimStart().startsWith("10")));
  assert.ok(out.some((l) => l.includes(net.devices.PC3.mac) && l.endsWith("Gi0/1")));
  assert.equal(out.at(-1), "Total Mac Addresses for this criterion: 2");
});

test("assigning a VLAN that does not exist creates it, with the IOS message", () => {
  const net = scen.SCENARIOS.trunk.build();
  const t = term(net, "SW1");
  for (const l of ["enable", "configure terminal", "interface fa0/5"]) t.out(l);
  assert.deepEqual(t.out("switchport access vlan 30"), ["% Access VLAN does not exist. Creating vlan 30"]);
  assert.equal(net.devices.SW1.vlans[30], "VLAN0030");
});

test("a global command typed inside an interface works and returns to global configuration", () => {
  const net = scen.SCENARIOS.trunk.build();
  const t = term(net, "SW1");
  for (const l of ["enable", "configure terminal", "interface fa0/1"]) t.out(l);
  t.out("vlan 99");
  assert.equal(t.prompt(), "SW1(config-vlan)#");
  assert.equal(net.devices.SW1.vlans[99], "VLAN0099");
});

test("do runs exec commands from configuration mode", () => {
  const net = sol("trunk");
  const t = term(net, "SW1");
  t.out("enable");
  const direct = t.out("show vlan brief");
  t.out("configure terminal");
  assert.deepEqual(t.out("do show vlan brief"), direct);
  assert.equal(t.prompt(), "SW1(config)#");
});

test("interface range configures every port in it", () => {
  const net = scen.SCENARIOS.trunk.build();
  const t = term(net, "SW1");
  for (const l of ["enable", "configure terminal", "interface range fa0/3 - 5", "switchport mode access", "switchport access vlan 10"]) t.out(l);
  for (const n of [3, 4, 5]) assert.equal(net.devices.SW1.ports[`FastEthernet0/${n}`].accessVlan, 10);
  assert.equal(net.devices.SW1.ports["FastEthernet0/6"].accessVlan, 1);
});

test("a layer 3 switch refuses 'mode trunk' until the encapsulation is chosen", () => {
  const net = scen.SCENARIOS.l3switch.build();
  const t = term(net, "DSW1");
  for (const l of ["enable", "configure terminal", "interface gi0/1"]) t.out(l);
  assert.deepEqual(t.out("switchport mode trunk"), ['Command rejected: An interface whose trunk encapsulation is "Auto" can not be configured to "trunk" mode.']);
  assert.equal(net.devices.DSW1.ports["GigabitEthernet0/1"].mode, "dynamic");
  t.out("switchport trunk encapsulation dot1q");
  assert.deepEqual(t.out("switchport mode trunk"), []);
});

test("a router subinterface refuses an IP address before the encapsulation", () => {
  const net = scen.SCENARIOS.stick.build();
  const t = term(net, "R1");
  for (const l of ["enable", "configure terminal", "interface gi0/0.10"]) t.out(l);
  assert.equal(t.prompt(), "Router(config-subif)#");
  assert.match(t.out("ip address 192.168.10.1 255.255.255.0")[0], /^% Configuring IP routing on a LAN subinterface is only allowed/);
  t.out("encapsulation dot1Q 10");
  assert.deepEqual(t.out("ip address 192.168.10.1 255.255.255.0"), []);
});

test("no shutdown on a connected router interface prints the link messages", () => {
  const net = sol("stick");
  const t = term(net, "R1");
  for (const l of ["enable", "configure terminal", "interface gi0/0", "shutdown"]) t.out(l);
  const out = t.out("no shutdown");
  assert.deepEqual(out.slice(0, 2), ["%LINK-5-CHANGED: Interface GigabitEthernet0/0, changed state to up", "%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/0, changed state to up"]);
  assert.ok(out.includes("%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/0.10, changed state to up"), "subinterfaces come up with their parent");
});

test("every task, typed through the CLI, completes without an error message", () => {
  for (const id of Object.keys(scen.SCENARIOS)) {
    const net = scen.SCENARIOS[id].build();
    const sessions = {};
    for (const task of scen.SCENARIOS[id].tasks) {
      assert.equal(task.done(net), false, `${id}/${task.id} should not be done at the start`);
      sessions[task.device] ??= cli.newSession(task.device);
      const out = scen.runCommands(net, sessions[task.device], task.commands);
      for (const line of out) assert.ok(!/^%\s*Invalid|Command rejected|^% Incomplete|Ambiguous|Configuring IP routing/.test(line), `${id}/${task.id}: ${line}`);
      assert.equal(task.done(net), true, `${id}/${task.id} should be done`);
    }
  }
});

test("lab 1: same-VLAN PCs talk across the trunk, different VLANs stay apart", () => {
  const net = sol("trunk");
  assert.equal(net.clone().ping("PC1", "192.168.10.12", 4).iterations.every((i) => i.ok), true);
  assert.equal(net.clone().ping("PC2", "192.168.20.12", 4).iterations.every((i) => i.ok), true);
  assert.equal(net.clone().ping("PC1", "192.168.20.11", 4).iterations.some((i) => i.ok), false);
});

test("lab 2: router-on-a-stick routes between the VLANs", () => {
  const net = sol("stick");
  const r = net.ping("PC1", "192.168.20.10", 4);
  assert.deepEqual(r.iterations.map((i) => i.ok), [false, true, true, true]);
});

test("lab 3: the layer 3 switch routes between the VLANs", () => {
  const net = sol("l3switch");
  const r = net.ping("PC1", "192.168.20.14", 4);
  assert.deepEqual(r.iterations.map((i) => i.ok), [false, true, true, true]);
});

test("PC ping prints the Windows-style output with the first reply timing out", () => {
  const net = sol("stick");
  const t = term(net, "PC1");
  const out = t.out("ping 192.168.20.10");
  assert.equal(out[0], "Pinging 192.168.20.10 with 32 bytes of data:");
  assert.equal(out[2], "Request timed out.");
  assert.match(out[3], /^Reply from 192\.168\.20\.10: bytes=32 time=\d+ms TTL=127$/);
  assert.ok(out.includes("Ping statistics for 192.168.20.10:"));
  assert.ok(out.includes("    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),"));
});

test("router ping prints IOS output: .!!!! and 80 percent", () => {
  const net = sol("stick");
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("ping 192.168.20.10");
  assert.equal(out[0], "Type escape sequence to abort.");
  assert.equal(out[1], "Sending 5, 100-byte ICMP Echos to 192.168.20.10, timeout is 2 seconds:");
  assert.equal(out[2], ".!!!!");
  assert.match(out[3], /^Success rate is 80 percent \(4\/5\), round-trip min\/avg\/max = \d+\/\d+\/\d+ ms$/);
  const again = t.out("ping 192.168.20.10");
  assert.equal(again[2], "!!!!!");
  assert.match(again[3], /^Success rate is 100 percent \(5\/5\)/);
});

test("ping stages reveal the result one probe at a time", () => {
  const net = sol("stick");
  const t = term(net, "R1");
  t.out("enable");
  const res = t.run("ping 192.168.20.10");
  assert.deepEqual(res.ping.stages, [".", ".!", ".!!", ".!!!", ".!!!!"]);
});

test("show ip route on the router lists the connected and local routes like IOS", () => {
  const net = sol("stick");
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("show ip route");
  assert.ok(out.includes("Gateway of last resort is not set"));
  assert.ok(out.includes("C        192.168.10.0/24 is directly connected, GigabitEthernet0/0.10"));
  assert.ok(out.includes("L        192.168.10.1/32 is directly connected, GigabitEthernet0/0.10"));
  assert.ok(out.includes("C        192.168.20.0/24 is directly connected, GigabitEthernet0/0.20"));
});

test("show ip interface brief on the router shows the subinterfaces", () => {
  const net = sol("stick");
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("show ip interface brief");
  assert.equal(out[0], "Interface              IP-Address      OK? Method Status                Protocol");
  assert.equal(out[1], "GigabitEthernet0/0     unassigned      YES unset  up                    up");
  assert.equal(out[2], "GigabitEthernet0/0.10  192.168.10.1    YES manual up                    up");
  assert.equal(out[4], "GigabitEthernet0/1     unassigned      YES unset  administratively down down");
});

test("show ip route and show ip interface brief on the layer 3 switch", () => {
  const net = sol("l3switch");
  const t = term(net, "DSW1");
  t.out("enable");
  assert.ok(t.out("show ip route").includes("C        192.168.20.0/24 is directly connected, Vlan20"));
  const brief = t.out("show ip interface brief");
  assert.ok(brief.some((l) => l.startsWith("Vlan10") && l.includes("192.168.10.1") && l.includes("up") && l.endsWith("up")));
});

test("show ip arp lists the router's own and learned addresses", () => {
  const net = sol("stick");
  net.ping("PC1", "192.168.20.10", 2);
  const t = term(net, "R1");
  t.out("enable");
  const out = t.out("show ip arp");
  assert.ok(out.some((l) => l.includes("192.168.20.10") && l.includes(net.devices.PC2.mac) && l.endsWith("Vlan20".replace("Vlan20", "GigabitEthernet0/0.20"))));
});

test("ipconfig and arp -a on a PC", () => {
  const net = sol("stick");
  const t = term(net, "PC1");
  const out = t.out("ipconfig");
  assert.ok(out.includes("   IPv4 Address....................: 192.168.10.10"));
  assert.ok(out.includes("   Default Gateway.................: 192.168.10.1"));
  net.ping("PC1", "192.168.10.1", 1);
  assert.ok(t.out("arp -a").some((l) => l.includes("192.168.10.1")));
});

test("? lists what may follow, with descriptions", () => {
  const net = scen.SCENARIOS.trunk.build();
  const t = term(net, "SW1");
  t.out("enable");
  const lines = cli.help(net, t.session, "show vlan ");
  assert.ok(lines.some((l) => l.includes("brief")));
  assert.ok(cli.help(net, t.session, "con").some((l) => l.includes("configure")));
});

test("Tab completes a unique word", () => {
  const net = scen.SCENARIOS.trunk.build();
  const t = term(net, "SW1");
  t.out("enable");
  assert.equal(cli.complete(net, t.session, "conf"), "configure ");
  assert.equal(cli.complete(net, t.session, "show vl"), "show vlan ");
});

test("show running-config reflects the configuration", () => {
  const net = sol("trunk");
  const t = term(net, "SW1");
  t.out("enable");
  const out = t.out("show running-config").join("\n");
  assert.match(out, /vlan 10\n name SALES/);
  assert.match(out, /interface FastEthernet0\/1\n switchport access vlan 10\n switchport mode access/);
  assert.match(out, /interface GigabitEthernet0\/1\n switchport trunk allowed vlan 10,20\n switchport mode trunk/);
});


const okList = (net, from, to, n) => net.ping(from, to, n).iterations.map((i) => i.ok);

test("every lab starts with all tasks open and ends with all tasks done after solve()", () => {
  for (const id of Object.keys(scen.SCENARIOS)) {
    const fresh = scen.SCENARIOS[id].build();
    assert.ok(scen.SCENARIOS[id].tasks.every((t) => !t.done(fresh)), `${id}: a task is already done`);
    const net = sol(id);
    for (const t of scen.SCENARIOS[id].tasks) assert.ok(t.done(net), `${id}: task ${t.id} not done after solve`);
  }
});

test("every suggested ping of every lab works once the lab is solved", () => {
  for (const id of Object.keys(scen.SCENARIOS)) {
    for (const p of scen.SCENARIOS[id].tryPings) {
      const net = sol(id);
      const r = net.ping(p.from, p.to, 4);
      const expectOk = !(id === "trunk" && p.label.includes("beda VLAN"));
      assert.equal(r.iterations.some((i) => i.ok), expectOk, `${id}: ${p.label}`);
    }
  }
});

test("lab 2 (one router cable per VLAN): VLAN 1 reaches VLAN 2 through the router, across both switches", () => {
  const net = sol("router");
  assert.deepEqual(okList(net, "PC1", "192.168.6.14", 4), [false, true, true, true]);
  assert.equal(net.ping("PC1", "192.168.6.14", 1).iterations[0].ttl, 127);
  // a pair that never talked before loses its first packet to ARP, then works
  assert.equal(okList(net, "PC1", "192.168.5.13", 3).slice(1).every(Boolean), true);
  assert.equal(okList(net, "PC2", "192.168.6.14", 3).slice(1).every(Boolean), true);
  assert.equal(okList(net, "PC2", "192.168.5.13", 4).slice(1).every(Boolean), true);
});

test("lab 2: the router interfaces are the gateways and need 'no shutdown'", () => {
  const net = sol("router");
  const t = term(net, "R1");
  t.out("enable");
  const brief = t.out("show ip interface brief");
  assert.ok(brief.some((l) => l.startsWith("GigabitEthernet0/0") && l.includes("192.168.5.1") && l.endsWith("up")));
  assert.ok(brief.some((l) => l.startsWith("GigabitEthernet0/1") && l.includes("192.168.6.1") && l.endsWith("up")));
  t.out("configure terminal");
  t.out("interface gigabitethernet0/1");
  t.out("shutdown");
  assert.equal(okList(net, "PC1", "192.168.6.14", 2).some(Boolean), false);
});

test("lab 2: without the trunk between the switches only the local PCs can talk", () => {
  const net = sol("router");
  const t = term(net, "SW1");
  for (const l of ["enable", "configure terminal", "interface fastethernet0/24", "no switchport mode trunk", "switchport mode access"]) t.out(l);
  // VLAN 2 cannot cross: the near port is now an access port in VLAN 1
  assert.equal(okList(net, "PC2", "192.168.6.14", 2).some(Boolean), false);
  // VLAN 1 still crosses, as untagged frames: the classic surprise of the native VLAN
  assert.equal(okList(net, "PC1", "192.168.5.13", 3).some(Boolean), true);
});

test("lab 4 (two access switches and a layer 3 switch): every VLAN pair works", () => {
  const net = sol("l3switch");
  assert.deepEqual(okList(net, "PC1", "192.168.20.14", 4), [false, true, true, true]);
  for (const [from, to] of [["PC2", "192.168.10.13"], ["PC1", "192.168.10.13"], ["PC2", "192.168.20.14"]]) {
    assert.equal(okList(net, from, to, 4).slice(1).every(Boolean), true, `${from} -> ${to}`);
  }
});

test("lab 4: SVIs do nothing until 'ip routing' is on", () => {
  const net = sol("l3switch");
  const t = term(net, "DSW1");
  for (const l of ["enable", "configure terminal", "no ip routing"]) t.out(l);
  assert.equal(okList(net, "PC1", "192.168.20.14", 3).some(Boolean), false);
  assert.equal(okList(net, "PC1", "192.168.10.1", 3).some(Boolean), true);
});


test("PCs start with no address: ipconfig is blank and ping fails with 'General failure'", () => {
  for (const id of Object.keys(scen.SCENARIOS)) {
    const net = scen.SCENARIOS[id].build();
    for (const pc of Object.values(net.devices).filter((d) => d.kind === "pc")) assert.equal(pc.ip, "", `${id}/${pc.id}`);
  }
  const net = scen.SCENARIOS.trunk.build();
  const t = term(net, "PC1");
  assert.ok(t.out("ipconfig").includes("   IPv4 Address....................: "));
  const ping = t.out("ping 192.168.10.12");
  assert.equal(ping.filter((l) => l === "PING: transmit failed. General failure.").length, 4);
  assert.ok(ping.includes("    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),"));
  assert.equal(t.out("tracert 192.168.10.12")[0], "Unable to contact IP driver. Error code 2.");
});

test("netsh sets the address, mask and gateway of a PC, and ipconfig shows them", () => {
  const net = scen.SCENARIOS.trunk.build();
  const t = term(net, "PC1");
  assert.deepEqual(t.out('netsh interface ip set address name="FastEthernet0" static 192.168.10.11 255.255.255.0 192.168.10.1'), []);
  assert.equal(net.devices.PC1.ip, "192.168.10.11");
  assert.equal(net.devices.PC1.mask, "255.255.255.0");
  assert.equal(net.devices.PC1.gw, "192.168.10.1");
  const out = t.out("ipconfig");
  assert.ok(out.includes("   IPv4 Address....................: 192.168.10.11"));
  assert.ok(out.includes("   Default Gateway.................: 192.168.10.1"));
  t.out('netsh interface ip set address "FastEthernet0" static 192.168.10.12 255.255.255.0');
  assert.equal(net.devices.PC1.gw, null, "the gateway is optional");
});

test("netsh refuses a malformed command, a bad address and a bad mask", () => {
  const net = scen.SCENARIOS.trunk.build();
  const t = term(net, "PC1");
  assert.match(t.out("netsh interface ip show address")[0], /syntax supplied for this command is not valid/);
  assert.deepEqual(t.out('netsh interface ip set address name="FastEthernet0" static 300.1.1.1 255.255.255.0'), ["The parameter is incorrect."]);
  assert.deepEqual(t.out('netsh interface ip set address name="FastEthernet0" static 192.168.1.5 255.0.255.0'), ["The parameter is incorrect."]);
  assert.equal(net.devices.PC1.ip, "");
});

test("configureHosts gives only the PCs their addresses; the network devices stay empty", () => {
  const net = scen.SCENARIOS.l3switch.build();
  scen.configureHosts("l3switch", net);
  assert.equal(net.devices.PC4.ip, "192.168.20.14");
  assert.equal(net.devices.DSW1.ipRouting, false);
  assert.equal(net.devices.ASW1.vlans[10], undefined);
});

test("a PC without a gateway reaches its own subnet but not another one", () => {
  const net = sol("stick");
  const t = term(net, "PC1");
  t.out('netsh interface ip set address name="FastEthernet0" static 192.168.10.10 255.255.255.0');
  assert.equal(net.ping("PC1", "192.168.20.10", 2).error, "no-route");
});

test("the first task of every lab is a PC address task per PC, and all of them are done after solve", () => {
  for (const id of Object.keys(scen.SCENARIOS)) {
    const tasks = scen.SCENARIOS[id].tasks;
    const pcs = Object.values(scen.SCENARIOS[id].build().devices).filter((d) => d.kind === "pc");
    assert.deepEqual(tasks.slice(0, pcs.length).map((t) => t.id), pcs.map((p) => `${p.id}-ip`), id);
    assert.ok(tasks.slice(0, pcs.length).every((t) => t.commands[0].startsWith("netsh interface ip set address")));
  }
});

console.log(`\n${passed} checks passed${process.exitCode ? ", some FAILED" : ""}`);
