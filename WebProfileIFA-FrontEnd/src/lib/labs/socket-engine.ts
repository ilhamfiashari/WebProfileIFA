import {
  type Ip,
  TCP_FLAGS,
  concat,
  icmpPortUnreachable,
  ipText,
  ipv4Header,
  parseIp,
  seededRandom,
  tcpSegment,
  udpDatagram,
} from "./socket-wire";

/**
 * The timeline behind the socket lab. It plays the Python programs of the
 * practicum (UDP echo, TCP echo, TCP with an idle timeout) against a modelled
 * network and returns, step by step, what each program does and the exact
 * packets that appear on the wire.
 *
 * What is modelled for real: header layouts and checksums, sequence and
 * acknowledgement numbers, the TCP state of both ends, the retransmission
 * timer, the RST a closed port answers with, the ICMP error a closed UDP port
 * answers with, and the TIME_WAIT left behind by whoever closes first. What
 * is not: congestion control, delayed ACKs and anything below layer 3.
 */

export type Mode = "udp" | "tcp" | "idle";
export type Side = "client" | "server";

export type NetProfile = {
  id: string;
  label: string;
  rttMs: number;
  jitterMs: number;
  mss: number;
  clientIp: string;
  serverIp: string;
};

export const NETWORKS: NetProfile[] = [
  { id: "loopback", label: "Loopback 127.0.0.1 (satu mesin)", rttMs: 0.06, jitterMs: 0.02, mss: 65483, clientIp: "127.0.0.1", serverIp: "127.0.0.1" },
  { id: "lan", label: "LAN kampus (RTT ±1,5 ms)", rttMs: 1.5, jitterMs: 0.6, mss: 1460, clientIp: "192.168.20.37", serverIp: "192.168.20.10" },
  { id: "wan", label: "Internet (RTT ±45 ms)", rttMs: 45, jitterMs: 12, mss: 1460, clientIp: "10.44.6.91", serverIp: "203.0.113.25" },
];

export const SCENARIOS: Record<Mode, { id: string; label: string }[]> = {
  udp: [
    { id: "normal", label: "Normal: request dan balasan sampai" },
    { id: "loss", label: "Request hilang di jaringan" },
    { id: "replyloss", label: "Balasan server hilang" },
    { id: "offline", label: "Server tidak berjalan (port tertutup)" },
  ],
  tcp: [
    { id: "normal", label: "Normal: handshake, data, penutupan" },
    { id: "synloss", label: "SYN pertama hilang" },
    { id: "dataloss", label: "Segmen data hilang (retransmit)" },
    { id: "offline", label: "Server tidak berjalan (port tertutup)" },
  ],
  idle: [
    { id: "idle", label: "Client diam: tiga kali timeout" },
    { id: "normal", label: "Client mengirim laporan tepat waktu" },
  ],
};

export const CODE: Record<Mode, { client: string[]; server: string[]; clientFile: string; serverFile: string }> = {
  udp: {
    clientFile: "UDPClient.py",
    serverFile: "UDPServer.py",
    client: [
      "from socket import *",
      "serverName = '127.0.0.1'",
      "serverPort = 12000",
      "clientSocket = socket(AF_INET, SOCK_DGRAM)",
      "clientSocket.settimeout(1)",
      "message = input('Masukkan kalimat: ')",
      "clientSocket.sendto(message.encode(), (serverName, serverPort))",
      "try:",
      "    modifiedMessage, serverAddress = clientSocket.recvfrom(2048)",
      "    print(modifiedMessage.decode())",
      "except TimeoutError:",
      "    print('Request timed out')",
      "clientSocket.close()",
    ],
    server: [
      "from socket import *",
      "serverPort = 12000",
      "serverSocket = socket(AF_INET, SOCK_DGRAM)",
      "serverSocket.bind(('', serverPort))",
      "print('The server is ready to receive')",
      "while True:",
      "    message, clientAddress = serverSocket.recvfrom(2048)",
      "    modifiedMessage = message.decode().upper()",
      "    serverSocket.sendto(modifiedMessage.encode(), clientAddress)",
    ],
  },
  tcp: {
    clientFile: "TCPClient.py",
    serverFile: "TCPServer.py",
    client: [
      "from socket import *",
      "serverName = '127.0.0.1'",
      "serverPort = 12000",
      "clientSocket = socket(AF_INET, SOCK_STREAM)",
      "clientSocket.connect((serverName, serverPort))",
      "sentence = input('Masukkan kalimat: ')",
      "clientSocket.send(sentence.encode())",
      "modifiedSentence = clientSocket.recv(1024)",
      "print('From Server:', modifiedSentence.decode())",
      "clientSocket.close()",
    ],
    server: [
      "from socket import *",
      "serverPort = 12000",
      "serverSocket = socket(AF_INET, SOCK_STREAM)",
      "serverSocket.bind(('', serverPort))",
      "serverSocket.listen(1)",
      "print('The server is ready to receive')",
      "while True:",
      "    connectionSocket, addr = serverSocket.accept()",
      "    sentence = connectionSocket.recv(1024).decode()",
      "    capitalizedSentence = sentence.upper()",
      "    connectionSocket.send(capitalizedSentence.encode())",
      "    connectionSocket.close()",
    ],
  },
  idle: {
    clientFile: "TCPClient.py",
    serverFile: "TCPServer.py",
    client: [
      "from socket import *",
      "import time",
      "clientSocket = socket(AF_INET, SOCK_STREAM)",
      "clientSocket.connect(('127.0.0.1', 12000))",
      "laporan = input('Laporan (kosongkan jika tidak ada): ')",
      "if laporan:",
      "    clientSocket.send(laporan.encode())",
      "    print(clientSocket.recv(1024).decode())",
      "else:",
      "    time.sleep(40)  # tidak mengirim apa-apa",
      "clientSocket.close()",
    ],
    server: [
      "from socket import *",
      "serverSocket = socket(AF_INET, SOCK_STREAM)",
      "serverSocket.bind(('', 12000))",
      "serverSocket.listen(1)",
      "while True:",
      "    connectionSocket, addr = serverSocket.accept()",
      "    connectionSocket.settimeout(10)",
      "    timeouts = 0",
      "    while timeouts < 3:",
      "        try:",
      "            report = connectionSocket.recv(1024)",
      "        except TimeoutError:",
      "            timeouts += 1",
      "            print('timeout', timeouts, 'dari 3')",
      "            continue",
      "        if not report:",
      "            break",
      "        timeouts = 0",
      "        connectionSocket.send(b'hunter sent')",
      "    connectionSocket.close()",
    ],
  },
};

export type FieldRow = { name: string; value: string; note?: string };
export type FieldGroup = { title: string; rows: FieldRow[] };

export type WirePacket = {
  no: number;
  /** Milliseconds since the first packet of the run (what the packet list shows). */
  time: number;
  /** The same moment on the run's own clock, so a step can be placed in time. */
  at: number;
  dir: "c2s" | "s2c";
  proto: "TCP" | "UDP" | "ICMP";
  src: string;
  dst: string;
  length: number;
  info: string;
  /** Dropped in the network: captured on its way, never delivered. */
  lost: boolean;
  retransmission: boolean;
  /** Short label drawn on the wire while the packet travels. */
  tag: string;
  bytes: Uint8Array;
  fields: FieldGroup[];
};

export type LogLine = { side: Side; text: string; tone?: "ok" | "warn" | "bad" | "mute" };

export type SimStep = {
  phase: string;
  head: string;
  desc: string;
  /** Virtual clock (ms) when the step starts. */
  at: number;
  clientLine?: number;
  serverLine?: number;
  logs: LogLine[];
  packet?: WirePacket;
  clientState?: string;
  serverState?: string;
  /** The program is blocked (recv, accept, timeout) for this long, in virtual ms. */
  waitMs?: number;
  waitLabel?: string;
};

export type Simulation = {
  mode: Mode;
  scenario: string;
  steps: SimStep[];
  clientPort: number;
  serverPort: number;
  clientIp: string;
  serverIp: string;
  net: NetProfile;
};

export type SimOptions = {
  mode: Mode;
  scenario: string;
  message: string;
  net: NetProfile;
  seed: number;
};

const SERVER_PORT = 12000;
const INITIAL_RTO_MS = 1000; // RFC 6298 section 2.1
const MIN_RTO_MS = 200; // Linux TCP_RTO_MIN
const UDP_TIMEOUT_MS = 1000;
const IDLE_TIMEOUT_MS = 10_000;
const TIME_WAIT_MS = 60_000; // Linux TCP_TIMEWAIT_LEN

const encoder = new TextEncoder();
const hex = (n: number, width = 4) => `0x${(n >>> 0).toString(16).padStart(width, "0")}`;

function flagNames(flags: number): string {
  const names: string[] = [];
  if (flags & TCP_FLAGS.SYN) names.push("SYN");
  if (flags & TCP_FLAGS.FIN) names.push("FIN");
  if (flags & TCP_FLAGS.RST) names.push("RST");
  if (flags & TCP_FLAGS.PSH) names.push("PSH");
  if (flags & TCP_FLAGS.ACK) names.push("ACK");
  return names.join(", ");
}

class Builder {
  steps: SimStep[] = [];
  net: NetProfile;
  rng: () => number;
  clientIp: Ip;
  serverIp: Ip;
  clientPort: number;
  now = 0;
  private firstPacketAt: number | null = null;
  private packetNo = 0;
  private ipId = { client: 0, server: 0 };
  private isn = { client: 0, server: 0 };
  private seq = { client: 0, server: 0 };
  private ackedFrom = { client: 0, server: 0 };
  private tsBase = { client: 0, server: 0 };
  private tsLast = { client: 0, server: 0 };
  clientCode: string[];
  serverCode: string[];
  /** Where each TCP packet started in the stream, so a retransmission can reuse it. */
  private streamStart = new WeakMap<WirePacket, number>();

  constructor(opts: SimOptions) {
    this.net = opts.net;
    this.rng = seededRandom(opts.seed);
    this.clientIp = parseIp(opts.net.clientIp);
    this.serverIp = parseIp(opts.net.serverIp);
    this.clientPort = 32768 + Math.floor(this.rng() * 28232);
    this.ipId.client = Math.floor(this.rng() * 0xffff);
    this.ipId.server = Math.floor(this.rng() * 0xffff);
    this.isn.client = Math.floor(this.rng() * 0xffffffff);
    this.isn.server = Math.floor(this.rng() * 0xffffffff);
    this.seq.client = this.isn.client;
    this.seq.server = this.isn.server;
    this.tsBase.client = Math.floor(this.rng() * 0x0fffffff);
    this.tsBase.server = Math.floor(this.rng() * 0x0fffffff);
    this.clientCode = CODE[opts.mode].client;
    this.serverCode = CODE[opts.mode].server;
  }

  // ---- code highlighting ----
  line(side: Side, needle: string, nth = 0): number {
    const code = side === "client" ? this.clientCode : this.serverCode;
    let seen = 0;
    for (let i = 0; i < code.length; i += 1) {
      if (code[i].includes(needle)) {
        if (seen === nth) return i + 1;
        seen += 1;
      }
    }
    throw new Error(`no line with "${needle}" in the ${side} code`);
  }

  // ---- time ----
  advance(ms: number) {
    this.now += ms;
  }
  private oneWay() {
    const jitter = (this.rng() - 0.5) * this.net.jitterMs;
    return Math.max(0.004, this.net.rttMs / 2 + jitter);
  }
  /** A little work on the host between receiving and answering. */
  think(maxMs = 0.05) {
    this.advance(0.008 + this.rng() * maxMs);
  }

  // ---- steps ----
  step(phase: string, head: string, desc: string, extra: Partial<SimStep> = {}): SimStep {
    const step: SimStep = { phase, head, desc, at: this.now, logs: [], ...extra };
    this.steps.push(step);
    return step;
  }

  private nextId(side: Side) {
    this.ipId[side] = (this.ipId[side] + 1) & 0xffff;
    return this.ipId[side];
  }
  private ts(side: Side) {
    return (this.tsBase[side] + Math.floor(this.now / 4)) >>> 0;
  }
  private relSeq(side: Side, abs: number) {
    return (abs - this.isn[side]) >>> 0;
  }

  // ---- UDP ----
  udp(dir: "c2s" | "s2c", payload: string, opts: { lost?: boolean; label?: string } = {}) {
    const fromClient = dir === "c2s";
    const srcIp = fromClient ? this.clientIp : this.serverIp;
    const dstIp = fromClient ? this.serverIp : this.clientIp;
    const srcPort = fromClient ? this.clientPort : SERVER_PORT;
    const dstPort = fromClient ? SERVER_PORT : this.clientPort;
    const data = encoder.encode(payload);
    const datagram = udpDatagram(srcIp, dstIp, srcPort, dstPort, data);
    const ip = ipv4Header({ src: srcIp, dst: dstIp, protocol: 17, payloadLength: datagram.bytes.length, id: this.nextId(fromClient ? "client" : "server") });
    const bytes = concat(ip, datagram.bytes);
    const packet = this.record({
      dir,
      proto: "UDP",
      srcIp,
      dstIp,
      bytes,
      info: `${srcPort} → ${dstPort}  Len=${data.length}`,
      tag: opts.label ?? `UDP · ${data.length} B`,
      lost: Boolean(opts.lost),
      retransmission: false,
      fields: [
        this.ipFields(ip, srcIp, dstIp, bytes.length, "UDP (17)"),
        {
          title: "User Datagram Protocol",
          rows: [
            { name: "Source Port", value: String(srcPort) },
            { name: "Destination Port", value: String(dstPort) },
            { name: "Length", value: `${datagram.length} byte`, note: "8 byte header + data" },
            { name: "Checksum", value: hex(datagram.checksum), note: "dihitung dari pseudo-header + header + data" },
          ],
        },
        this.dataGroup(data),
      ],
    });
    if (!opts.lost) this.advance(this.oneWay());
    return packet;
  }

  /** The ICMP error a host sends when a UDP datagram reaches a port nobody listens on. */
  icmpUnreachable(offending: WirePacket) {
    const offendingIp = offending.bytes.slice(0, 20);
    const offendingL4 = offending.bytes.slice(20);
    const icmp = icmpPortUnreachable(offendingIp, offendingL4);
    const ip = ipv4Header({ src: this.serverIp, dst: this.clientIp, protocol: 1, payloadLength: icmp.bytes.length, id: this.nextId("server") });
    const bytes = concat(ip, icmp.bytes);
    const packet = this.record({
      dir: "s2c",
      proto: "ICMP",
      srcIp: this.serverIp,
      dstIp: this.clientIp,
      bytes,
      info: "Destination unreachable (Port unreachable)",
      tag: "ICMP 3/3",
      lost: false,
      retransmission: false,
      fields: [
        this.ipFields(ip, this.serverIp, this.clientIp, bytes.length, "ICMP (1)"),
        {
          title: "Internet Control Message Protocol",
          rows: [
            { name: "Type", value: "3", note: "Destination Unreachable" },
            { name: "Code", value: "3", note: "Port Unreachable" },
            { name: "Checksum", value: hex(icmp.checksum) },
            { name: "Isi", value: "header IP + 8 byte pertama datagram UDP yang ditolak" },
          ],
        },
      ],
    });
    this.advance(this.oneWay());
    return packet;
  }

  // ---- TCP ----
  tcp(
    dir: "c2s" | "s2c",
    o: { flags: number; payload?: string; lost?: boolean; retransmission?: boolean; seqAbs?: number; noClock?: boolean },
  ) {
    const from: Side = dir === "c2s" ? "client" : "server";
    const to: Side = dir === "c2s" ? "server" : "client";
    const srcIp = dir === "c2s" ? this.clientIp : this.serverIp;
    const dstIp = dir === "c2s" ? this.serverIp : this.clientIp;
    const srcPort = dir === "c2s" ? this.clientPort : SERVER_PORT;
    const dstPort = dir === "c2s" ? SERVER_PORT : this.clientPort;
    const data = encoder.encode(o.payload ?? "");
    const isSyn = Boolean(o.flags & TCP_FLAGS.SYN);
    const isRst = Boolean(o.flags & TCP_FLAGS.RST);
    const isRstAck = isRst;
    const seqAbs = o.seqAbs ?? (isRstAck ? 0 : this.seq[from]);
    const hasAck = Boolean(o.flags & TCP_FLAGS.ACK);
    const ackAbs = hasAck ? this.ackedFrom[from] : 0;
    const loopback = this.net.id === "loopback";
    const synWindow = loopback ? 65495 : 64240;
    const window = isSyn ? synWindow : isRst ? 0 : loopback ? 512 : 502;

    const timestamps = (this.ts(from) >>> 0);
    const echo = this.tsLast[from];
    const options: number[] = [];
    if (isSyn) {
      options.push(2, 4, this.net.mss >> 8, this.net.mss & 0xff);
      options.push(4, 2);
      options.push(8, 10, ...[timestamps >>> 24, timestamps >>> 16, timestamps >>> 8, timestamps].map((b) => b & 0xff), ...[echo >>> 24, echo >>> 16, echo >>> 8, echo].map((b) => b & 0xff));
      options.push(1, 3, 3, 7);
    } else if (!isRst) {
      options.push(1, 1, 8, 10, ...[timestamps >>> 24, timestamps >>> 16, timestamps >>> 8, timestamps].map((b) => b & 0xff), ...[echo >>> 24, echo >>> 16, echo >>> 8, echo].map((b) => b & 0xff));
    }
    const segment = tcpSegment({ src: srcIp, dst: dstIp, srcPort, dstPort, seq: seqAbs, ack: ackAbs, flags: o.flags, window, options, payload: data });
    const ip = ipv4Header({ src: srcIp, dst: dstIp, protocol: 6, payloadLength: segment.bytes.length, id: this.nextId(from), dontFragment: true });
    const bytes = concat(ip, segment.bytes);

    const relSeq = isRstAck ? 0 : this.relSeq(from, seqAbs);
    const relAck = hasAck ? this.relSeq(to, ackAbs) : 0;
    const tcpOptionsText = isSyn ? `MSS=${this.net.mss} SACK_PERM TSval=${timestamps} WS=128` : isRst ? "" : `TSval=${timestamps} TSecr=${echo}`;
    const info = `${srcPort} → ${dstPort} [${flagNames(o.flags)}] Seq=${relSeq}${hasAck ? ` Ack=${relAck}` : ""} Win=${window} Len=${data.length}${tcpOptionsText ? ` ${tcpOptionsText}` : ""}`;
    const label = `${flagNames(o.flags).replace(/, /g, "·")}${data.length ? ` · ${data.length} B` : ""}`;

    const fields: FieldGroup[] = [
      this.ipFields(ip, srcIp, dstIp, bytes.length, "TCP (6)"),
      {
        title: "Transmission Control Protocol",
        rows: [
          { name: "Source Port", value: String(srcPort) },
          { name: "Destination Port", value: String(dstPort) },
          { name: "Sequence Number", value: `${relSeq} (relatif)`, note: `nilai mentah ${seqAbs >>> 0}` },
          { name: "Acknowledgment Number", value: hasAck ? `${relAck} (relatif)` : "0 (tidak dipakai)", note: hasAck ? `nilai mentah ${ackAbs >>> 0}` : undefined },
          { name: "Header Length", value: `${segment.headerLength} byte` },
          { name: "Flags", value: `${hex(o.flags, 3)}  ${flagNames(o.flags)}` },
          { name: "Window", value: String(window), note: isSyn ? "belum diskalakan" : "dikali 128 (window scale 7)" },
          { name: "Checksum", value: hex(segment.checksum), note: "dihitung dari pseudo-header + segmen" },
          { name: "Options", value: tcpOptionsText || "tidak ada" },
          { name: "TCP payload", value: `${data.length} byte` },
        ],
      },
    ];
    if (data.length) fields.push(this.dataGroup(data));

    const packet = this.record({ dir, proto: "TCP", srcIp, dstIp, bytes, info, tag: label, lost: Boolean(o.lost), retransmission: Boolean(o.retransmission), fields });
    this.streamStart.set(packet, seqAbs);

    if (!o.lost) {
      // Delivered: the receiver learns the sender's timestamp and the stream advances.
      this.tsLast[to] = timestamps;
      this.ackedFrom[to] = (seqAbs + data.length + (isSyn ? 1 : 0) + (o.flags & TCP_FLAGS.FIN ? 1 : 0)) >>> 0;
      if (!o.noClock) this.advance(this.oneWay());
    }
    if (!o.retransmission) {
      this.seq[from] = (seqAbs + data.length + (isSyn ? 1 : 0) + (o.flags & TCP_FLAGS.FIN ? 1 : 0)) >>> 0;
    }
    return packet;
  }

  /** The same segment again, with the same sequence number, after a retransmission timeout. */
  resend(original: WirePacket, o: { flags: number; payload?: string }) {
    const start = this.streamStart.get(original);
    if (start === undefined) throw new Error("resend() needs a TCP packet that was built by tcp()");
    return this.tcp(original.dir, { ...o, retransmission: true, seqAbs: start });
  }

  // ---- shared ----
  private ipFields(ip: Uint8Array, src: Ip, dst: Ip, total: number, proto: string): FieldGroup {
    const flags = ip[6] & 0x40 ? "Don't Fragment" : "tanpa flag";
    return {
      title: "Internet Protocol Version 4",
      rows: [
        { name: "Version / Header Length", value: "4 / 20 byte" },
        { name: "Total Length", value: `${total} byte` },
        { name: "Identification", value: hex((ip[4] << 8) | ip[5]) },
        { name: "Flags", value: flags },
        { name: "Time to Live", value: String(ip[8]) },
        { name: "Protocol", value: proto },
        { name: "Header Checksum", value: hex((ip[10] << 8) | ip[11]), note: "terverifikasi benar" },
        { name: "Source", value: ipText(src) },
        { name: "Destination", value: ipText(dst) },
      ],
    };
  }

  private dataGroup(data: Uint8Array): FieldGroup {
    const text = new TextDecoder().decode(data);
    return { title: "Data", rows: [{ name: `${data.length} byte`, value: JSON.stringify(text) }] };
  }

  private record(p: {
    dir: "c2s" | "s2c";
    proto: "TCP" | "UDP" | "ICMP";
    srcIp: Ip;
    dstIp: Ip;
    bytes: Uint8Array;
    info: string;
    tag: string;
    lost: boolean;
    retransmission: boolean;
    fields: FieldGroup[];
  }): WirePacket {
    if (this.firstPacketAt === null) this.firstPacketAt = this.now;
    this.packetNo += 1;
    const srcPort = p.dir === "c2s" ? this.clientPort : SERVER_PORT;
    const dstPort = p.dir === "c2s" ? SERVER_PORT : this.clientPort;
    const endpoint = (ip: Ip, port: number) => (p.proto === "ICMP" ? ipText(ip) : `${ipText(ip)}:${port}`);
    return {
      no: this.packetNo,
      time: this.now - this.firstPacketAt,
      at: this.now,
      dir: p.dir,
      proto: p.proto,
      src: endpoint(p.srcIp, srcPort),
      dst: endpoint(p.dstIp, dstPort),
      length: p.bytes.length,
      info: p.retransmission ? `[Retransmission] ${p.info}` : p.info,
      lost: p.lost,
      retransmission: p.retransmission,
      tag: p.tag,
      bytes: p.bytes,
      fields: p.fields,
    };
  }
}

const upper = (text: string) => text.toUpperCase();
const q = (text: string) => JSON.stringify(text);

function buildUdp(b: Builder, message: string, scenario: string) {
  const reply = upper(message);
  const bytes = encoder.encode(message).length;
  const serverUp = scenario !== "offline";

  if (serverUp) {
    b.step("Persiapan", "Server membuat socket UDP", "SOCK_DGRAM: socket datagram, tanpa koneksi. Belum ada alamat yang terikat.", {
      serverLine: b.line("server", "socket(AF_INET"),
      serverState: "socket terbuka (belum bind)",
      logs: [{ side: "server", text: "$ python3 UDPServer.py", tone: "mute" }],
    });
    b.advance(0.2);
    b.step("Persiapan", "Server bind ke port 12000", "bind() mendaftarkan port 12000 di kernel. Datagram yang tiba di port ini akan diantrikan ke socket ini.", {
      serverLine: b.line("server", "bind("),
      serverState: "bound :12000",
      logs: [{ side: "server", text: "The server is ready to receive", tone: "ok" }],
    });
    b.advance(0.05);
    b.step("Persiapan", "Server menunggu di recvfrom()", "recvfrom() memblokir sampai ada datagram. Tidak ada listen() maupun accept() pada UDP.", {
      serverLine: b.line("server", "recvfrom("),
      serverState: "recvfrom(): menunggu",
    });
  } else {
    b.step("Persiapan", "Tidak ada server di port 12000", "Tidak ada proses yang bind ke port 12000. Kernel akan menolak datagram yang datang dengan pesan ICMP.", {
      serverState: "tidak berjalan",
      logs: [{ side: "server", text: "(UDPServer.py tidak dijalankan)", tone: "warn" }],
    });
  }

  b.advance(1.4);
  b.step("Persiapan", "Client membuat socket dan mengatur timeout", "Tanpa settimeout(1), recvfrom() akan memblokir tanpa batas bila balasan tidak pernah datang.", {
    clientLine: b.line("client", "settimeout"),
    clientState: "socket terbuka, timeout 1 s",
    logs: [{ side: "client", text: "$ python3 UDPClient.py", tone: "mute" }],
  });
  b.advance(900);
  b.step("Persiapan", "Pengguna mengetik kalimat", `Teks diubah menjadi ${bytes} byte UTF-8 oleh encode(). Itu yang akan dikirim.`, {
    clientLine: b.line("client", "input("),
    logs: [{ side: "client", text: `Masukkan kalimat: ${message}` }],
  });
  b.advance(0.4);

  const request = b.udp("c2s", message, { lost: scenario === "loss", label: `UDP · ${bytes} B` });
  b.steps.push(
    stepAt(request, "Datagram", "Client memanggil sendto()", `Datagram dialamatkan ke 127.0.0.1:12000. Port sumber ${b.clientPort} dipilih kernel (ephemeral) saat sendto() dipanggil pertama kali.`, {
      clientLine: b.line("client", "sendto("),
      clientState: "recvfrom(): menunggu (timeout 1 s)",
      packet: request,
    }),
  );

  if (scenario === "normal") {
    b.step("Datagram", "Server menerima datagram", "recvfrom() mengembalikan data dan alamat pengirim (IP dan port client). Alamat itu dipakai untuk membalas.", {
      serverLine: b.line("server", "recvfrom("),
      serverState: "memproses",
      logs: [{ side: "server", text: `recvfrom() ← ('${b.net.clientIp}', ${b.clientPort}): ${q(message)}` }],
    });
    b.think();
    b.step("Datagram", "Server mengubah ke huruf besar", "decode(), upper(), lalu encode(): hampir tidak memakan waktu dibanding perjalanan jaringan.", {
      serverLine: b.line("server", "upper()"),
    });
    b.think();
    const answer = b.udp("s2c", reply, { label: `UDP · ${encoder.encode(reply).length} B` });
    b.steps.push(
      stepAt(answer, "Datagram", "Server membalas dengan sendto()", "Balasan dialamatkan ke IP dan port yang tadi dibaca recvfrom(). Setelah itu server kembali menunggu datagram berikutnya.", {
        serverLine: b.line("server", "sendto("),
        serverState: "recvfrom(): menunggu",
        packet: answer,
      }),
    );
    b.step("Selesai", "Client menerima balasan", "recvfrom() mengembalikan datagram balasan sebelum timeout 1 detik habis.", {
      clientLine: b.line("client", "recvfrom("),
      logs: [{ side: "client", text: reply, tone: "ok" }],
    });
  } else if (scenario === "loss") {
    b.step("Datagram", "Datagram hilang di jaringan", "UDP tidak punya ACK dan tidak mengirim ulang. Pengirim tidak tahu apa-apa; satu-satunya petunjuk adalah balasan yang tidak datang.", {
      serverLine: b.line("server", "recvfrom("),
      logs: [{ side: "server", text: "(tidak ada datagram yang tiba)", tone: "mute" }],
    });
  } else if (scenario === "replyloss") {
    b.step("Datagram", "Server menerima dan memproses", "Requestnya sampai dan server mengerjakannya. Dari sisi server semuanya berhasil.", {
      serverLine: b.line("server", "upper()"),
      serverState: "memproses",
      logs: [{ side: "server", text: `recvfrom() ← ('${b.net.clientIp}', ${b.clientPort}): ${q(message)}` }],
    });
    b.think();
    const answer = b.udp("s2c", reply, { lost: true, label: `UDP · ${encoder.encode(reply).length} B` });
    b.steps.push(
      stepAt(answer, "Datagram", "Balasan hilang di jaringan", "Server sudah mengirim dan tidak akan pernah tahu balasannya hilang. Client mengira request-nya yang gagal, padahal pekerjaan sudah dilakukan.", {
        serverLine: b.line("server", "sendto("),
        serverState: "recvfrom(): menunggu",
        packet: answer,
      }),
    );
  } else {
    b.step("Datagram", "Kernel server menolak datagram", "Tidak ada socket di port 12000, jadi host server membalas dengan ICMP Destination Unreachable (Port Unreachable).", {
      serverState: "tidak berjalan",
    });
    const icmp = b.icmpUnreachable(request);
    b.steps.push(
      stepAt(icmp, "Datagram", "Client menerima ICMP port unreachable", "Pada socket UDP yang belum connect(), Linux tidak meneruskan error ICMP ini ke recvfrom(). Aplikasi tidak melihat apa pun dan tetap menunggu.", {
        clientLine: b.line("client", "recvfrom("),
        packet: icmp,
        logs: [{ side: "client", text: "(ICMP diterima kernel, tidak sampai ke aplikasi)", tone: "mute" }],
      }),
    );
  }

  if (scenario !== "normal") {
    b.step("Datagram", "recvfrom() menunggu sampai timeout", "Tidak ada yang bisa dilakukan selain menunggu. Timeout 1 detik adalah satu-satunya cara client tahu ada masalah.", {
      clientLine: b.line("client", "recvfrom("),
      waitMs: UDP_TIMEOUT_MS,
      waitLabel: "timeout 1 s",
    });
    b.advance(UDP_TIMEOUT_MS);
    b.step("Selesai", "TimeoutError", "Program menangkap exception dan mencetak pesan. Mengirim ulang adalah tanggung jawab aplikasi, bukan UDP.", {
      clientLine: b.line("client", "print('Request timed out')"),
      logs: [
        { side: "client", text: "TimeoutError: timed out", tone: "bad" },
        { side: "client", text: "Request timed out", tone: "warn" },
      ],
    });
  }

  b.advance(0.1);
  b.step("Selesai", "Client menutup socket", "close() hanya membebaskan socket di kernel. Tidak ada paket penutup di UDP.", {
    clientLine: b.line("client", "close()"),
    clientState: "ditutup",
  });
}

function buildTcp(b: Builder, message: string, scenario: string) {
  const reply = upper(message);
  const serverUp = scenario !== "offline";

  if (serverUp) {
    b.step("Persiapan", "Server membuat listening socket", "SOCK_STREAM: socket yang akan menerima koneksi. Ini bukan socket yang dipakai untuk bertukar data.", {
      serverLine: b.line("server", "socket(AF_INET"),
      serverState: "CLOSED",
      logs: [{ side: "server", text: "$ python3 TCPServer.py", tone: "mute" }],
    });
    b.advance(0.2);
    b.step("Persiapan", "Server bind lalu listen()", "listen(1) memindahkan socket ke state LISTEN. Kernel mulai menjawab SYN yang masuk ke port 12000 tanpa menunggu aplikasi.", {
      serverLine: b.line("server", "listen("),
      serverState: "LISTEN",
      logs: [{ side: "server", text: "The server is ready to receive", tone: "ok" }],
    });
    b.advance(0.05);
    b.step("Persiapan", "Server menunggu di accept()", "accept() memblokir sampai ada koneksi yang selesai handshake.", {
      serverLine: b.line("server", "accept("),
    });
  } else {
    b.step("Persiapan", "Tidak ada server di port 12000", "Tidak ada socket LISTEN di port 12000.", {
      serverState: "tidak berjalan",
      logs: [{ side: "server", text: "(TCPServer.py tidak dijalankan)", tone: "warn" }],
    });
  }

  b.advance(1.2);
  b.step("Persiapan", "Client membuat socket", "Belum ada paket yang dikirim. Socket baru berada di state CLOSED.", {
    clientLine: b.line("client", "socket(AF_INET"),
    clientState: "CLOSED",
    logs: [{ side: "client", text: "$ python3 TCPClient.py", tone: "mute" }],
  });
  b.advance(0.3);

  const synFlags = TCP_FLAGS.SYN;
  const connectDesc = "connect() membuat kernel mengirim SYN dan memblokir sampai handshake selesai atau gagal.";

  if (scenario === "offline") {
    const syn = b.tcp("c2s", { flags: synFlags });
    b.steps.push(stepAt(syn, "Handshake", "Client memanggil connect()", connectDesc, { clientLine: b.line("client", "connect("), clientState: "SYN_SENT", packet: syn }));
    b.think();
    const rst = b.tcp("s2c", { flags: TCP_FLAGS.RST | TCP_FLAGS.ACK });
    b.steps.push(stepAt(rst, "Handshake", "Host server menjawab RST", "Tidak ada yang LISTEN di port 12000, jadi kernel server menolak dengan RST+ACK. Tidak ada koneksi yang terbentuk.", { clientLine: b.line("client", "connect("), clientState: "CLOSED", packet: rst }));
    b.step("Selesai", "connect() gagal", "RST pada SYN diterjemahkan Python menjadi ConnectionRefusedError (errno 111 di Linux).", {
      clientLine: b.line("client", "connect("),
      clientState: "CLOSED",
      logs: [
        { side: "client", text: "Traceback (most recent call last):", tone: "bad" },
        { side: "client", text: "  File \"TCPClient.py\", line 5, in <module>", tone: "bad" },
        { side: "client", text: "ConnectionRefusedError: [Errno 111] Connection refused", tone: "bad" },
      ],
    });
    return;
  }

  // 3-way handshake, with the first SYN lost when asked for
  const synLost = scenario === "synloss";
  const syn = b.tcp("c2s", { flags: synFlags, lost: synLost });
  b.steps.push(stepAt(syn, "Handshake", "Client memanggil connect(): SYN", connectDesc, { clientLine: b.line("client", "connect("), clientState: "SYN_SENT", packet: syn }));
  let handshakeRtt = b.net.rttMs;
  if (synLost) {
    b.step("Handshake", "SYN hilang, client menunggu", "Client tidak menerima SYN-ACK. Timer retransmisi awal bernilai 1 detik (RFC 6298); connect() tetap memblokir.", {
      clientLine: b.line("client", "connect("),
      waitMs: INITIAL_RTO_MS,
      waitLabel: "RTO awal 1 s",
    });
    b.advance(INITIAL_RTO_MS);
    const again = b.resend(syn, { flags: synFlags });
    b.steps.push(stepAt(again, "Handshake", "RTO habis: SYN dikirim ulang", "Kernel mengirim ulang SYN yang sama (nomor urut sama). Jika hilang lagi, jedanya digandakan: 2 s, 4 s, 8 s.", { clientLine: b.line("client", "connect("), clientState: "SYN_SENT", packet: again }));
    handshakeRtt = b.net.rttMs;
  }
  b.think();
  const synack = b.tcp("s2c", { flags: synFlags | TCP_FLAGS.ACK });
  b.steps.push(stepAt(synack, "Handshake", "Server membalas SYN-ACK", "Kernel server (state SYN_RCVD) menjawab sendiri, tanpa menunggu accept(). Ack = Seq client + 1; Seq server dipilih acak (ISN).", { serverState: "LISTEN · koneksi baru: SYN_RCVD", packet: synack }));
  b.think();
  const ack = b.tcp("c2s", { flags: TCP_FLAGS.ACK });
  b.steps.push(stepAt(ack, "Handshake", "Client mengirim ACK: ESTABLISHED", "Setelah ACK ini, connect() kembali di sisi client. Satu RTT berlalu untuk membangun koneksi.", { clientLine: b.line("client", "connect("), clientState: "ESTABLISHED", packet: ack }));
  b.think();
  b.step("Handshake", "accept() mengembalikan connection socket", "Server kini memegang dua socket: listening socket (tetap LISTEN) dan connection socket untuk client ini.", {
    serverLine: b.line("server", "accept("),
    serverState: "LISTEN · koneksi: ESTABLISHED",
    logs: [{ side: "server", text: `accept() → ('${b.net.clientIp}', ${b.clientPort})` }],
  });

  b.advance(900);
  b.step("Data", "Pengguna mengetik kalimat", `Teks sebanyak ${encoder.encode(message).length} byte siap dikirim lewat aliran byte TCP.`, {
    clientLine: b.line("client", "input("),
    logs: [{ side: "client", text: `Masukkan kalimat: ${message}` }],
  });
  b.advance(0.3);

  const dataLost = scenario === "dataloss";
  const data = b.tcp("c2s", { flags: TCP_FLAGS.PSH | TCP_FLAGS.ACK, payload: message, lost: dataLost });
  b.steps.push(stepAt(data, "Data", "Client memanggil send()", "send() hanya menyalin byte ke buffer kernel dan langsung kembali; kernel yang mengirim segmennya dan menjaganya sampai di-ACK.", { clientLine: b.line("client", "send("), packet: data }));
  b.step("Data", "Client menunggu di recv()", "recv(1024) memblokir sampai ada byte yang tiba. Ia mengembalikan byte apa pun yang tersedia, bukan satu pesan utuh.", {
    clientLine: b.line("client", "recv("),
  });

  if (dataLost) {
    const rto = Math.max(MIN_RTO_MS, Math.ceil(handshakeRtt * 4));
    b.step("Data", "Segmen data hilang, tidak ada ACK", `Timer retransmisi berjalan. RTO dihitung dari RTT yang terukur; di Linux nilainya tidak pernah di bawah ${MIN_RTO_MS} ms.`, {
      serverLine: b.line("server", "recv("),
      waitMs: rto,
      waitLabel: `RTO ${rto} ms`,
    });
    b.advance(rto);
    const again = b.resend(data, { flags: TCP_FLAGS.PSH | TCP_FLAGS.ACK, payload: message });
    b.steps.push(stepAt(again, "Data", "RTO habis: segmen dikirim ulang", "Aplikasi tidak melakukan apa-apa; retransmisi sepenuhnya urusan TCP. Byte yang sama dikirim dengan nomor urut yang sama.", { packet: again }));
  }

  b.think();
  b.step("Data", "Server membaca dan memprosesnya", "recv() di server mengembalikan byte yang sama persis, lalu upper() dijalankan.", {
    serverLine: b.line("server", "upper()"),
    logs: [{ side: "server", text: `recv() → ${q(message)}` }],
  });
  b.think();
  const response = b.tcp("s2c", { flags: TCP_FLAGS.PSH | TCP_FLAGS.ACK, payload: reply });
  b.steps.push(stepAt(response, "Data", "Server memanggil send()", "Balasan membawa sekaligus ACK untuk data client, jadi tidak perlu segmen ACK terpisah (piggybacking).", { serverLine: b.line("server", "send("), packet: response }));
  b.think(0.02);
  const serverFin = b.tcp("s2c", { flags: TCP_FLAGS.FIN | TCP_FLAGS.ACK });
  b.steps.push(stepAt(serverFin, "Penutupan", "Server memanggil close(): FIN", "Server menutup lebih dulu, jadi ia yang akan menanggung TIME_WAIT. Sisi server masuk FIN_WAIT_1.", { serverLine: b.line("server", "close()"), serverState: "LISTEN · koneksi: FIN_WAIT_1", packet: serverFin }));
  b.think();
  const clientAck = b.tcp("c2s", { flags: TCP_FLAGS.ACK });
  b.steps.push(stepAt(clientAck, "Penutupan", "Client menerima data dan FIN, membalas ACK", "Satu ACK menutupi balasan sekaligus FIN. Client masuk CLOSE_WAIT: pihak lawan sudah selesai, tapi client belum menutup.", { clientLine: b.line("client", "recv("), clientState: "CLOSE_WAIT", serverState: "LISTEN · koneksi: FIN_WAIT_2", packet: clientAck }));
  b.step("Penutupan", "recv() mengembalikan balasan", "Data yang sudah menunggu di buffer dikembalikan ke aplikasi dan dicetak.", {
    clientLine: b.line("client", "print('From Server:'"),
    logs: [{ side: "client", text: `From Server: ${reply}`, tone: "ok" }],
  });
  b.advance(0.2);
  const clientFin = b.tcp("c2s", { flags: TCP_FLAGS.FIN | TCP_FLAGS.ACK });
  b.steps.push(stepAt(clientFin, "Penutupan", "Client memanggil close(): FIN", "Client menutup sisinya. Ia masuk LAST_ACK dan menunggu ACK terakhir.", { clientLine: b.line("client", "close()"), clientState: "LAST_ACK", packet: clientFin }));
  b.think();
  const serverAck = b.tcp("s2c", { flags: TCP_FLAGS.ACK });
  b.steps.push(stepAt(serverAck, "Penutupan", "Server membalas ACK terakhir", "Client langsung CLOSED. Server, sebagai penutup pertama, masuk TIME_WAIT.", { clientState: "CLOSED", serverState: "LISTEN · koneksi: TIME_WAIT", packet: serverAck }));
  b.step("Selesai", "TIME_WAIT di server", "Pasangan alamat ini ditahan selama 2×MSL (60 detik di Linux) supaya segmen nyasar dari koneksi lama tidak tercampur ke koneksi baru. Listening socket tetap menerima client lain.", {
    serverLine: b.line("server", "accept("),
    serverState: "LISTEN · koneksi: TIME_WAIT",
    waitMs: TIME_WAIT_MS,
    waitLabel: "TIME_WAIT 60 s",
  });
  b.advance(TIME_WAIT_MS);
  b.step("Selesai", "Koneksi benar-benar hilang", "Setelah TIME_WAIT habis, kernel membuang catatan koneksi. Server kembali menunggu di accept().", {
    serverState: "LISTEN",
  });
}

function buildIdle(b: Builder, message: string, scenario: string) {
  b.step("Persiapan", "Server membuka layanan", "socket, bind, listen: server berada di state LISTEN dan menunggu di accept().", {
    serverLine: b.line("server", "listen("),
    serverState: "LISTEN",
    logs: [{ side: "server", text: "$ python3 TCPServer.py", tone: "mute" }],
  });
  b.advance(1.5);
  b.step("Persiapan", "Client menjalankan program", "Client dijalankan dan segera connect() ke server.", {
    clientLine: b.line("client", "socket(AF_INET"),
    clientState: "CLOSED",
    logs: [{ side: "client", text: "$ python3 TCPClient.py", tone: "mute" }],
  });
  const syn = b.tcp("c2s", { flags: TCP_FLAGS.SYN });
  b.steps.push(stepAt(syn, "Persiapan", "Client memanggil connect(): SYN", "Handshake tiga arah mengikuti urutan yang sama dengan skenario TCP biasa.", { clientLine: b.line("client", "connect("), clientState: "SYN_SENT", packet: syn }));
  b.think();
  const synack = b.tcp("s2c", { flags: TCP_FLAGS.SYN | TCP_FLAGS.ACK });
  b.steps.push(stepAt(synack, "Persiapan", "Server membalas SYN-ACK", "SYN_RCVD di sisi server.", { serverState: "LISTEN · koneksi baru: SYN_RCVD", packet: synack }));
  b.think();
  const ack = b.tcp("c2s", { flags: TCP_FLAGS.ACK });
  b.steps.push(stepAt(ack, "Persiapan", "Client mengirim ACK: ESTABLISHED", "Koneksi terbentuk di kedua sisi.", { clientState: "ESTABLISHED", packet: ack }));
  b.step("Persiapan", "accept() kembali, timeout dipasang", "settimeout(10) membuat setiap recv() di connection socket ini melempar TimeoutError bila tidak ada data dalam 10 detik.", {
    serverLine: b.line("server", "settimeout("),
    serverState: "LISTEN · koneksi: ESTABLISHED, timeout 10 s",
    logs: [{ side: "server", text: `accept() → ('${b.net.clientIp}', ${b.clientPort})` }],
  });

  const report = message.trim() || "serigala di hutan utara";
  if (scenario === "normal") {
    b.advance(1800);
    b.step("Laporan", "Client mengetik laporan", "Laporan dikirim jauh sebelum 10 detik habis.", {
      clientLine: b.line("client", "input("),
      logs: [{ side: "client", text: `Laporan (kosongkan jika tidak ada): ${report}` }],
    });
    const data = b.tcp("c2s", { flags: TCP_FLAGS.PSH | TCP_FLAGS.ACK, payload: report });
    b.steps.push(stepAt(data, "Laporan", "Client memanggil send()", "Segmen data berisi laporan.", { clientLine: b.line("client", "send("), packet: data }));
    b.think();
    b.step("Laporan", "recv() di server mengembalikan data", "Tidak ada timeout. Penghitung timeouts diatur ulang ke 0.", {
      serverLine: b.line("server", "timeouts = 0"),
      logs: [{ side: "server", text: `recv() → ${q(report)}` }],
    });
    b.think();
    const response = b.tcp("s2c", { flags: TCP_FLAGS.PSH | TCP_FLAGS.ACK, payload: "hunter sent" });
    b.steps.push(stepAt(response, "Laporan", "Server membalas \"hunter sent\"", "Balasan sekaligus meng-ACK laporan.", { serverLine: b.line("server", "send("), packet: response }));
    b.step("Laporan", "Client membaca balasan", "recv() mengembalikan teks balasan.", {
      clientLine: b.line("client", "print(clientSocket.recv"),
      logs: [{ side: "client", text: "hunter sent", tone: "ok" }],
    });
    b.advance(0.3);
    const clientFin = b.tcp("c2s", { flags: TCP_FLAGS.FIN | TCP_FLAGS.ACK });
    b.steps.push(stepAt(clientFin, "Penutupan", "Client memanggil close(): FIN", "Kali ini client yang menutup lebih dulu (FIN_WAIT_1).", { clientLine: b.line("client", "close()"), clientState: "FIN_WAIT_1", packet: clientFin }));
    b.think();
    const serverAck = b.tcp("s2c", { flags: TCP_FLAGS.ACK });
    b.steps.push(stepAt(serverAck, "Penutupan", "Server membalas ACK: CLOSE_WAIT", "Server sudah tahu client selesai, tetapi belum menutup socketnya.", { clientState: "FIN_WAIT_2", serverState: "LISTEN · koneksi: CLOSE_WAIT", packet: serverAck }));
    b.step("Penutupan", "recv() di server mengembalikan b''", "Data kosong adalah tanda lawan sudah menutup. Program keluar dari loop dan memanggil close().", {
      serverLine: b.line("server", "if not report"),
    });
    b.think();
    const serverFin = b.tcp("s2c", { flags: TCP_FLAGS.FIN | TCP_FLAGS.ACK });
    b.steps.push(stepAt(serverFin, "Penutupan", "Server memanggil close(): FIN", "Server masuk LAST_ACK.", { serverLine: b.line("server", "connectionSocket.close()"), serverState: "LISTEN · koneksi: LAST_ACK", packet: serverFin }));
    b.think();
    const lastAck = b.tcp("c2s", { flags: TCP_FLAGS.ACK });
    b.steps.push(stepAt(lastAck, "Penutupan", "Client mengirim ACK: TIME_WAIT", "Karena client menutup duluan, TIME_WAIT ada di client.", { clientState: "TIME_WAIT", serverState: "LISTEN", packet: lastAck }));
    return;
  }

  // idle: the client sends nothing, the server's recv times out three times
  b.step("Menunggu", "Client tidak mengirim apa-apa", "Pengguna mengosongkan laporan, jadi program client hanya tidur 40 detik. Koneksi tetap terbuka, tetapi tidak ada satu byte pun yang lewat.", {
    clientLine: b.line("client", "time.sleep"),
  });
  for (let round = 1; round <= 3; round += 1) {
    b.step("Menunggu", `Server menunggu di recv() · putaran ${round}`, "TCP tidak mengirim apa pun saat koneksi sepi (keepalive mati secara bawaan). Jaringan sunyi sepanjang 10 detik.", {
      serverLine: b.line("server", "recv(1024)"),
      waitMs: IDLE_TIMEOUT_MS,
      waitLabel: "settimeout 10 s",
    });
    b.advance(IDLE_TIMEOUT_MS);
    b.step("Menunggu", `TimeoutError ke-${round}`, "recv() melempar TimeoutError. Koneksinya sendiri masih ESTABLISHED; yang berhenti hanyalah penantian aplikasi.", {
      serverLine: b.line("server", "timeouts += 1"),
      logs: [
        { side: "server", text: "TimeoutError: timed out", tone: "warn" },
        { side: "server", text: `timeout ${round} dari 3`, tone: round === 3 ? "bad" : "warn" },
      ],
    });
  }
  b.step("Penutupan", "Batas tiga timeout tercapai", "while timeouts < 3 berakhir dan program keluar dari loop menuju close().", {
    serverLine: b.line("server", "connectionSocket.close()"),
  });
  const serverFin = b.tcp("s2c", { flags: TCP_FLAGS.FIN | TCP_FLAGS.ACK });
  b.steps.push(stepAt(serverFin, "Penutupan", "Server memanggil close(): FIN", "Server menutup lebih dulu (FIN_WAIT_1).", { serverState: "LISTEN · koneksi: FIN_WAIT_1", packet: serverFin }));
  b.think();
  const clientAck = b.tcp("c2s", { flags: TCP_FLAGS.ACK });
  b.steps.push(stepAt(clientAck, "Penutupan", "Kernel client membalas ACK: CLOSE_WAIT", "Kernel client menjawab sendiri; program client masih tidur dan belum tahu apa-apa.", { clientState: "CLOSE_WAIT (program masih tidur)", serverState: "LISTEN · koneksi: FIN_WAIT_2", packet: clientAck }));
  b.advance(1000);
  b.step("Penutupan", "Client selesai tidur, lalu close()", "Program baru memanggil close() setelah bangun, sehingga FIN client terlambat dibanding FIN server.", {
    clientLine: b.line("client", "clientSocket.close()"),
  });
  const clientFin = b.tcp("c2s", { flags: TCP_FLAGS.FIN | TCP_FLAGS.ACK });
  b.steps.push(stepAt(clientFin, "Penutupan", "Client mengirim FIN", "LAST_ACK di sisi client.", { clientState: "LAST_ACK", packet: clientFin }));
  b.think();
  const lastAck = b.tcp("s2c", { flags: TCP_FLAGS.ACK });
  b.steps.push(stepAt(lastAck, "Penutupan", "Server membalas ACK terakhir", "Client CLOSED; server menanggung TIME_WAIT 60 detik.", { clientState: "CLOSED", serverState: "LISTEN · koneksi: TIME_WAIT", packet: lastAck }));
}

/** A step that carries a packet is stamped with the moment the packet was sent. */
function stepAt(packet: WirePacket, phase: string, head: string, desc: string, extra: Partial<SimStep>): SimStep {
  return { phase, head, desc, at: packet.at, logs: [], ...extra };
}

export function buildSimulation(opts: SimOptions): Simulation {
  const b = new Builder(opts);
  const message = opts.message.trim() || "belajar jaringan komputer";
  if (opts.mode === "udp") buildUdp(b, message, opts.scenario);
  else if (opts.mode === "tcp") buildTcp(b, message, opts.scenario);
  else buildIdle(b, message, opts.scenario);
  return {
    mode: opts.mode,
    scenario: opts.scenario,
    steps: b.steps,
    clientPort: b.clientPort,
    serverPort: SERVER_PORT,
    clientIp: opts.net.clientIp,
    serverIp: opts.net.serverIp,
    net: opts.net,
  };
}
