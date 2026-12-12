/**
 * Real bytes for the socket lab: IPv4, TCP, UDP and ICMP headers built the way
 * a stack builds them, with the Internet checksum (RFC 1071) computed for real.
 * Nothing here touches the network; it only produces the bytes a capture shows.
 */

export type Ip = [number, number, number, number];

export function parseIp(text: string): Ip {
  const parts = text.split(".").map(Number);
  return [parts[0], parts[1], parts[2], parts[3]];
}

export const ipText = (ip: Ip) => ip.join(".");

/** Ones'-complement sum of 16-bit words, folded, then inverted (RFC 1071). */
export function internetChecksum(bytes: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < bytes.length; i += 2) {
    sum += (bytes[i] << 8) | (i + 1 < bytes.length ? bytes[i + 1] : 0);
  }
  while (sum >> 16) sum = (sum & 0xffff) + (sum >> 16);
  return ~sum & 0xffff;
}

const be16 = (n: number) => [(n >> 8) & 0xff, n & 0xff];
const be32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];

export function concat(...parts: (number[] | Uint8Array)[]): Uint8Array {
  const size = parts.reduce((total, part) => total + part.length, 0);
  const out = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export type IpHeaderInput = {
  src: Ip;
  dst: Ip;
  protocol: number;
  payloadLength: number;
  id: number;
  ttl?: number;
  dontFragment?: boolean;
};

export function ipv4Header(input: IpHeaderInput): Uint8Array {
  const total = 20 + input.payloadLength;
  const flagsAndOffset = input.dontFragment ? 0x4000 : 0;
  const header = [
    0x45,
    0x00,
    ...be16(total),
    ...be16(input.id & 0xffff),
    ...be16(flagsAndOffset),
    input.ttl ?? 64,
    input.protocol,
    0,
    0,
    ...input.src,
    ...input.dst,
  ];
  const sum = internetChecksum(Uint8Array.from(header));
  header[10] = sum >> 8;
  header[11] = sum & 0xff;
  return Uint8Array.from(header);
}

function pseudoHeader(src: Ip, dst: Ip, protocol: number, length: number): number[] {
  return [...src, ...dst, 0, protocol, ...be16(length)];
}

export function udpDatagram(src: Ip, dst: Ip, srcPort: number, dstPort: number, payload: Uint8Array) {
  const length = 8 + payload.length;
  const header = [...be16(srcPort), ...be16(dstPort), ...be16(length), 0, 0];
  const sum = internetChecksum(concat(pseudoHeader(src, dst, 17, length), header, payload));
  // A computed checksum of zero is sent as all ones in UDP.
  const checksum = sum === 0 ? 0xffff : sum;
  header[6] = checksum >> 8;
  header[7] = checksum & 0xff;
  return { bytes: concat(header, payload), checksum, length };
}

export const TCP_FLAGS = { FIN: 0x01, SYN: 0x02, RST: 0x04, PSH: 0x08, ACK: 0x10 } as const;

export type TcpInput = {
  src: Ip;
  dst: Ip;
  srcPort: number;
  dstPort: number;
  seq: number;
  ack: number;
  flags: number;
  window: number;
  options: number[];
  payload: Uint8Array;
};

export function tcpSegment(input: TcpInput) {
  const options = input.options.slice();
  while (options.length % 4 !== 0) options.push(0x01);
  const headerLength = 20 + options.length;
  const header = [
    ...be16(input.srcPort),
    ...be16(input.dstPort),
    ...be32(input.seq >>> 0),
    ...be32(input.ack >>> 0),
    (headerLength / 4) << 4,
    input.flags,
    ...be16(input.window),
    0,
    0,
    0,
    0,
    ...options,
  ];
  const length = headerLength + input.payload.length;
  const sum = internetChecksum(concat(pseudoHeader(input.src, input.dst, 6, length), header, input.payload));
  header[16] = sum >> 8;
  header[17] = sum & 0xff;
  return { bytes: concat(header, input.payload), checksum: sum, headerLength };
}

/** ICMP destination unreachable, code 3 (port unreachable), quoting the offending datagram. */
export function icmpPortUnreachable(offendingIpHeader: Uint8Array, offendingL4: Uint8Array) {
  const body = [0, 0, 0, 0, ...offendingIpHeader, ...offendingL4.slice(0, 8)];
  const header = [3, 3, 0, 0, ...body];
  const sum = internetChecksum(Uint8Array.from(header));
  header[2] = sum >> 8;
  header[3] = sum & 0xff;
  return { bytes: Uint8Array.from(header), checksum: sum };
}

/** Classic `hexdump -C` layout: offset, 16 bytes, ASCII gutter. */
export function hexdump(bytes: Uint8Array): string[] {
  const lines: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 16) {
    const row = bytes.slice(offset, offset + 16);
    const hex = Array.from(row, (b) => b.toString(16).padStart(2, "0"));
    const left = hex.slice(0, 8).join(" ");
    const right = hex.slice(8).join(" ");
    const ascii = Array.from(row, (b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : ".")).join("");
    lines.push(`${offset.toString(16).padStart(4, "0")}  ${left.padEnd(23)}  ${right.padEnd(23)}  |${ascii}|`);
  }
  return lines;
}

/** Small seeded generator, so a run is reproducible while ports and ISNs still look random. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
