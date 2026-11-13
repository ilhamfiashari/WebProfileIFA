#!/usr/bin/env node
// Checks the socket lab engine against the protocol rules it claims to model:
// checksums verify, sequence/ack numbers line up, retransmissions reuse their
// sequence number, and each scenario ends in the state a real stack would.
// Run: node scripts/test-socket-engine.mjs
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
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const mod = { exports: {} };
  cache.set(file, mod);
  const localRequire = (spec) => load(join(dirname(file), `${spec.replace(/^\.\//, "")}.ts`));
  new Function("exports", "require", "module", outputText)(mod.exports, localRequire, mod);
  return mod.exports;
}

const wire = load(join(root, "src/lib/labs/socket-wire.ts"));
const engine = load(join(root, "src/lib/labs/socket-engine.ts"));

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

const sum16 = (bytes) => {
  let sum = 0;
  for (let i = 0; i < bytes.length; i += 2) sum += (bytes[i] << 8) | (i + 1 < bytes.length ? bytes[i + 1] : 0);
  while (sum >> 16) sum = (sum & 0xffff) + (sum >> 16);
  return sum;
};
const pseudo = (ip, protocol, length) => [...ip.slice(12, 20), 0, protocol, length >> 8, length & 255];

test("RFC 1071 example checksum", () => {
  assert.equal(wire.internetChecksum(Uint8Array.from([0x00, 0x01, 0xf2, 0x03, 0xf4, 0xf5, 0xf6, 0xf7])), 0x220d);
});

test("IPv4 header checksum matches a published capture", () => {
  const header = wire.ipv4Header({ src: [192, 168, 0, 1], dst: [192, 168, 0, 199], protocol: 17, payloadLength: 95, id: 0, dontFragment: true });
  // 4500 0073 0000 4000 4011 b861 c0a8 0001 c0a8 00c7
  assert.equal((header[10] << 8) | header[11], 0xb861);
});

test("hexdump uses the hexdump -C layout", () => {
  const [line] = wire.hexdump(Uint8Array.from([0x68, 0x61, 0x69, 0x00]));
  assert.match(line, /^0000  68 61 69 00 +\|hai\.\|$/);
});

const modes = Object.keys(engine.SCENARIOS);
const cases = modes.flatMap((mode) => engine.SCENARIOS[mode].map((s) => [mode, s.id]));
const run = (mode, scenario, net = engine.NETWORKS[0], seed = 7, message = "belajar jaringan komputer") =>
  engine.buildSimulation({ mode, scenario, message, net, seed });
const packetsOf = (sim) => sim.steps.filter((s) => s.packet).map((s) => s.packet);

for (const net of engine.NETWORKS) {
  for (const [mode, scenario] of cases) {
    test(`checksums verify: ${mode}/${scenario} on ${net.id}`, () => {
      const packets = packetsOf(run(mode, scenario, net));
      assert.ok(packets.length > 0);
      for (const p of packets) {
        const ipHeader = p.bytes.slice(0, 20);
        assert.equal(sum16(ipHeader), 0xffff, `IP header checksum of packet ${p.no}`);
        const l4 = p.bytes.slice(20);
        if (p.proto === "TCP") assert.equal(sum16(Uint8Array.from([...pseudo(ipHeader, 6, l4.length), ...l4])), 0xffff, `TCP checksum of packet ${p.no}`);
        if (p.proto === "UDP") assert.equal(sum16(Uint8Array.from([...pseudo(ipHeader, 17, l4.length), ...l4])), 0xffff, `UDP checksum of packet ${p.no}`);
        if (p.proto === "ICMP") assert.equal(sum16(l4), 0xffff, `ICMP checksum of packet ${p.no}`);
      }
    });
  }
}

const tcpFields = (p) => {
  const t = p.bytes.slice(20);
  const u32 = (o) => ((t[o] << 24) | (t[o + 1] << 16) | (t[o + 2] << 8) | t[o + 3]) >>> 0;
  return { seq: u32(4), ack: u32(8), flags: t[13], len: p.bytes.length - 20 - (t[12] >> 4) * 4 };
};

test("TCP numbers line up in the normal scenario", () => {
  const packets = packetsOf(run("tcp", "normal"));
  const [syn, synack, ack, data, response, fin1, ack1, fin2, ack2] = packets.map(tcpFields);
  assert.equal(packets.length, 9);
  assert.equal(synack.ack, (syn.seq + 1) >>> 0);
  assert.equal(ack.seq, (syn.seq + 1) >>> 0);
  assert.equal(ack.ack, (synack.seq + 1) >>> 0);
  assert.equal(data.seq, ack.seq);
  assert.equal(data.len, 25);
  assert.equal(response.ack, (data.seq + data.len) >>> 0);
  assert.equal(response.len, 25);
  assert.equal(fin1.seq, (response.seq + response.len) >>> 0);
  assert.equal(ack1.ack, (fin1.seq + 1) >>> 0);
  assert.equal(fin2.seq, ack1.seq);
  assert.equal(ack2.ack, (fin2.seq + 1) >>> 0);
});

test("the side that closes first holds TIME_WAIT", () => {
  const normal = run("tcp", "normal").steps;
  assert.match(normal.at(-2).serverState, /TIME_WAIT/);
  const idleNormal = run("idle", "normal").steps;
  assert.match(idleNormal.at(-1).clientState, /TIME_WAIT/);
  const idle = run("idle", "idle").steps;
  assert.match(idle.at(-1).serverState, /TIME_WAIT/);
});

test("a lost SYN is retransmitted with the same sequence number after 1 s", () => {
  const packets = packetsOf(run("tcp", "synloss"));
  assert.equal(packets[0].lost, true);
  assert.equal(packets[1].retransmission, true);
  assert.equal(tcpFields(packets[1]).seq, tcpFields(packets[0]).seq);
  assert.ok(packets[1].time - packets[0].time >= 1000);
  assert.equal(packets.length, 10);
});

test("a lost data segment is retransmitted unchanged, not sooner than the minimum RTO", () => {
  const packets = packetsOf(run("tcp", "dataloss"));
  const lost = packets.find((p) => p.lost);
  const again = packets.find((p) => p.retransmission);
  assert.ok(lost && again);
  assert.equal(tcpFields(again).seq, tcpFields(lost).seq);
  assert.deepEqual([...again.bytes.slice(-25)], [...lost.bytes.slice(-25)]);
  assert.ok(again.time - lost.time >= 200);
});

test("a closed TCP port answers SYN with RST,ACK and nothing else", () => {
  const packets = packetsOf(run("tcp", "offline"));
  assert.equal(packets.length, 2);
  assert.equal(tcpFields(packets[1]).flags, 0x14);
  assert.equal(tcpFields(packets[1]).ack, (tcpFields(packets[0]).seq + 1) >>> 0);
});

test("a closed UDP port answers with ICMP port unreachable that quotes the datagram", () => {
  const packets = packetsOf(run("udp", "offline"));
  assert.equal(packets.length, 2);
  const icmp = packets[1];
  assert.equal(icmp.proto, "ICMP");
  assert.deepEqual([icmp.bytes[20], icmp.bytes[21]], [3, 3]);
  // the quoted IP header starts after the 8 byte ICMP header
  assert.deepEqual([...icmp.bytes.slice(28, 48)], [...packets[0].bytes.slice(0, 20)]);
});

test("UDP request and reply carry the right text", () => {
  const packets = packetsOf(run("udp", "normal", engine.NETWORKS[0], 3, "halo dunia"));
  assert.equal(new TextDecoder().decode(packets[0].bytes.slice(28)), "halo dunia");
  assert.equal(new TextDecoder().decode(packets[1].bytes.slice(28)), "HALO DUNIA");
});

test("idle scenario waits three 10 s timeouts and counts them", () => {
  const steps = run("idle", "idle").steps;
  const waits = steps.filter((s) => s.waitMs === 10000);
  assert.equal(waits.length, 3);
  const text = steps.flatMap((s) => s.logs.map((l) => l.text)).join("\n");
  assert.match(text, /timeout 3 dari 3/);
});

test("steps never go back in time and packet times follow the clock", () => {
  for (const [mode, scenario] of cases) {
    const steps = run(mode, scenario).steps;
    for (let i = 1; i < steps.length; i += 1) {
      assert.ok(steps[i].at + 1e-9 >= steps[i - 1].at, `${mode}/${scenario} step ${i}: ${steps[i].at} < ${steps[i - 1].at}`);
    }
    const packets = packetsOf({ steps });
    for (let i = 1; i < packets.length; i += 1) assert.ok(packets[i].time >= packets[i - 1].time);
  }
});

test("the same seed gives the same run and another seed gives another port", () => {
  const a = run("tcp", "normal", engine.NETWORKS[0], 11);
  const b = run("tcp", "normal", engine.NETWORKS[0], 11);
  const c = run("tcp", "normal", engine.NETWORKS[0], 12);
  assert.deepEqual(packetsOf(a).map((p) => p.info), packetsOf(b).map((p) => p.info));
  assert.notEqual(a.clientPort, c.clientPort);
  assert.ok(a.clientPort >= 32768 && a.clientPort < 61000);
});

test("every highlighted code line exists", () => {
  for (const [mode, scenario] of cases) {
    const sim = run(mode, scenario);
    for (const step of sim.steps) {
      if (step.clientLine) assert.ok(step.clientLine >= 1 && step.clientLine <= engine.CODE[mode].client.length);
      if (step.serverLine) assert.ok(step.serverLine >= 1 && step.serverLine <= engine.CODE[mode].server.length);
    }
  }
});

console.log(`\n${passed} checks passed${process.exitCode ? ", some FAILED" : ""}`);
