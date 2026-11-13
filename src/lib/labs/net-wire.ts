import { type Ip, concat, internetChecksum, ipv4Header, parseIp } from "./socket-wire";

/**
 * Real bytes for the VLAN lab: Ethernet II, 802.1Q, ARP, IPv4 and ICMP echo,
 * the way a capture of the link shows them. Reuses the checksum code of the
 * socket lab.
 */

export type Mac = string; // "0001.6444.3d52", the way Cisco prints it
export const BROADCAST: Mac = "ffff.ffff.ffff";

export type ArpPdu = { op: 1 | 2; sha: Mac; spa: string; tha: Mac; tpa: string };
export type IcmpPdu = { type: 0 | 3 | 8; code: number; id: number; seq: number };
export type IpPdu = { src: string; dst: string; ttl: number; ipId: number; icmp: IcmpPdu };

export type Frame = {
  dst: Mac;
  src: Mac;
  /** 802.1Q VLAN id, or null for an untagged frame. */
  vlan: number | null;
  type: "arp" | "ip";
  arp?: ArpPdu;
  ip?: IpPdu;
};

export function macBytes(mac: Mac): number[] {
  const hex = mac.replace(/\./g, "");
  return [0, 2, 4, 6, 8, 10].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
}

const be16 = (n: number) => [(n >> 8) & 0xff, n & 0xff];

/** What Windows' ping puts in the data field: the alphabet, 32 bytes. */
export const PING_DATA = Uint8Array.from("abcdefghijklmnopqrstuvwabcdefghi", (c) => c.charCodeAt(0));

export function arpBytes(arp: ArpPdu): Uint8Array {
  return Uint8Array.from([
    ...be16(1), // hardware type: Ethernet
    ...be16(0x0800), // protocol: IPv4
    6,
    4,
    ...be16(arp.op),
    ...macBytes(arp.sha),
    ...parseIp(arp.spa),
    ...macBytes(arp.tha),
    ...parseIp(arp.tpa),
  ]);
}

export function icmpBytes(icmp: IcmpPdu): Uint8Array {
  if (icmp.type === 3) {
    // Destination unreachable: 4 unused bytes, then the offending header (kept short here).
    const body = [icmp.type, icmp.code, 0, 0, 0, 0, 0, 0];
    const sum = internetChecksum(Uint8Array.from(body));
    body[2] = sum >> 8;
    body[3] = sum & 0xff;
    return Uint8Array.from(body);
  }
  const header = [icmp.type, icmp.code, 0, 0, ...be16(icmp.id), ...be16(icmp.seq)];
  const sum = internetChecksum(concat(header, PING_DATA));
  header[2] = sum >> 8;
  header[3] = sum & 0xff;
  return concat(header, PING_DATA);
}

export function ipBytes(ip: IpPdu): Uint8Array {
  const icmp = icmpBytes(ip.icmp);
  const header = ipv4Header({ src: parseIp(ip.src) as Ip, dst: parseIp(ip.dst) as Ip, protocol: 1, payloadLength: icmp.length, id: ip.ipId, ttl: ip.ttl });
  return concat(header, icmp);
}

/** The frame as it is on the wire, without the FCS, padded to the Ethernet minimum. */
export function frameBytes(frame: Frame): Uint8Array {
  const payload = frame.type === "arp" ? arpBytes(frame.arp!) : ipBytes(frame.ip!);
  const etherType = frame.type === "arp" ? 0x0806 : 0x0800;
  const tag = frame.vlan === null ? [] : [...be16(0x8100), ...be16(frame.vlan & 0x0fff)];
  const head = [...macBytes(frame.dst), ...macBytes(frame.src), ...tag, ...be16(etherType)];
  const minimum = frame.vlan === null ? 60 : 64;
  const padding = Math.max(0, minimum - head.length - payload.length);
  return concat(head, payload, new Uint8Array(padding));
}

export type FieldRow = { name: string; value: string; note?: string };
export type FieldGroup = { title: string; rows: FieldRow[] };
const hex = (n: number, width = 4) => `0x${(n >>> 0).toString(16).padStart(width, "0")}`;

export function describeFrame(frame: Frame): FieldGroup[] {
  const groups: FieldGroup[] = [
    {
      title: "Ethernet II",
      rows: [
        { name: "Destination", value: frame.dst, note: frame.dst === BROADCAST ? "broadcast" : undefined },
        { name: "Source", value: frame.src },
        ...(frame.vlan === null
          ? []
          : [{ name: "Type", value: "0x8100", note: "802.1Q VLAN tag menyusul" }]),
        ...(frame.vlan === null ? [{ name: "Type", value: frame.type === "arp" ? "0x0806 (ARP)" : "0x0800 (IPv4)" }] : []),
      ],
    },
  ];
  if (frame.vlan !== null) {
    groups.push({
      title: "802.1Q Virtual LAN",
      rows: [
        { name: "Priority (PCP)", value: "0" },
        { name: "DEI", value: "0" },
        { name: "VLAN ID", value: String(frame.vlan), note: "12 bit, 1–4094" },
        { name: "Type", value: frame.type === "arp" ? "0x0806 (ARP)" : "0x0800 (IPv4)" },
      ],
    });
  }
  if (frame.type === "arp" && frame.arp) {
    const a = frame.arp;
    groups.push({
      title: "Address Resolution Protocol",
      rows: [
        { name: "Hardware / Protocol", value: "Ethernet (1) / IPv4 (0x0800)" },
        { name: "Opcode", value: a.op === 1 ? "1 (request)" : "2 (reply)" },
        { name: "Sender MAC", value: a.sha },
        { name: "Sender IP", value: a.spa },
        { name: "Target MAC", value: a.tha, note: a.op === 1 ? "belum diketahui" : undefined },
        { name: "Target IP", value: a.tpa },
      ],
    });
  }
  if (frame.type === "ip" && frame.ip) {
    const ip = frame.ip;
    const kind = ip.icmp.type === 8 ? "Echo (ping) request" : ip.icmp.type === 0 ? "Echo (ping) reply" : "Destination unreachable";
    groups.push(
      {
        title: "Internet Protocol Version 4",
        rows: [
          { name: "Source", value: ip.src },
          { name: "Destination", value: ip.dst },
          { name: "Time to Live", value: String(ip.ttl) },
          { name: "Protocol", value: "ICMP (1)" },
          { name: "Identification", value: hex(ip.ipId) },
        ],
      },
      {
        title: "Internet Control Message Protocol",
        rows: [
          { name: "Type", value: `${ip.icmp.type}`, note: kind },
          { name: "Code", value: String(ip.icmp.code) },
          ...(ip.icmp.type === 3 ? [] : [{ name: "Identifier / Sequence", value: `${ip.icmp.id} / ${ip.icmp.seq}` }]),
        ],
      },
    );
  }
  return groups;
}

export { hexdump } from "./socket-wire";
