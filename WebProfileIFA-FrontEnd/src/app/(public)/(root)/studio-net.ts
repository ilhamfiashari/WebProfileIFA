import type { NetActivity } from "./desk-settings";
import { MAP_BAKED_EDGES, MAP_LIVE_EDGES } from "./map-geometry";
import type { FrameClock, FrameInfo } from "./render-clock";
import {
  emitStudioEvent,
  onAnyStudioEvent,
  onStudioEvent,
  type StudioChannelId,
  type StudioEventMap,
  type StudioNode,
} from "./studio-events";

/**
 * The studio's simulated network. Everything here is a demo: no real network
 * is touched. One ambient traffic generator runs as a stage of the studio
 * clock (so it pauses with the scene) and publishes ordinary `packet` events
 * on the studio bus; the router LEDs, the cable pulses and the wall map react
 * to those exactly as they react to the CRT terminal's own events. It also
 * keeps the counters shown by the router's status panel.
 */

const RATE: Record<NetActivity, number> = { calm: 0.45, balanced: 1, busy: 1.85 };

type Ambient = { every: number; next: number; emit: () => void };

export type NetStats = {
  /** Packets the router forwarded (simulated). */
  packets: number;
  /** Bytes forwarded (simulated). */
  bytes: number;
  /** Wireless clients (simulated). */
  clients: number;
  /** Seconds of simulated uptime. */
  uptime: number;
  /** 0..1, recent traffic through the router. */
  load: number;
  /** Last ping round trip in ms. */
  rtt: number;
};

const worldEdges = [...MAP_BAKED_EDGES, ...MAP_LIVE_EDGES].filter(
  (edge) => !edge.a.startsWith("pacific") && !edge.b.startsWith("pacific"),
);
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

let channel: StudioChannelId = "cyber";
let activity: NetActivity = "balanced";
const stats: NetStats = {
  packets: 4812,
  bytes: 3.1e6,
  clients: 6,
  uptime: 43200,
  load: 0,
  rtt: 3.8,
};
let snapshot: NetStats = { ...stats };
const listeners = new Set<() => void>();
let lastPublish = 0;

function packet(
  from: StudioNode,
  to: StudioNode,
  protocol: StudioEventMap["packet"]["protocol"],
  bytes: number,
) {
  emitStudioEvent("packet", { from, to, bytes, protocol, channel, ambient: true });
}

/** Publish a simulated reading when the visitor selects the professor. */
export function requestStudioIotReading() {
  emitStudioEvent("packet", {
    from: "iot-board",
    to: "router",
    protocol: "mqtt",
    bytes: 96,
    channel,
  });
}

const ambient: Ambient[] = [
  // Internet traffic through the WAN port, both directions.
  { every: 2.4, next: 1.2, emit: () => packet("router", "internet", "tcp", 1400) },
  { every: 2.9, next: 2.1, emit: () => packet("internet", "router", "tcp", 900) },
  // The IoT board reports a sensor reading over the cable.
  { every: 4.6, next: 3.0, emit: () => packet("iot-board", "router", "mqtt", 96) },
  // A wireless client (the desk camera) on the WLAN.
  { every: 3.7, next: 0.8, emit: () => packet("camera", "router", "udp", 1200) },
  // Traffic between other cities on the wall map.
  {
    every: 3.3,
    next: 0.6,
    emit: () => {
      const edge = pick(worldEdges);
      const [a, b] = Math.random() < 0.5 ? [edge.a, edge.b] : [edge.b, edge.a];
      packet(`city:${a}`, `city:${b}`, "tcp", 1500);
    },
  },
];

function frame(info: FrameInfo) {
  if (info.dt <= 0) return;
  stats.uptime += info.dt;
  stats.load *= Math.exp(-info.dt / 1.6);
  // Channel 03 (networks) is busier, in a controlled way: twice the base rate.
  const rate = RATE[activity] * (channel === "network" ? 2 : 1);
  for (const item of ambient) {
    item.next -= info.dt * rate;
    if (item.next > 0) continue;
    // Jitter keeps the streams from lining up.
    item.next = item.every * (0.55 + Math.random() * 0.9);
    item.emit();
  }
  const now = performance.now();
  if (listeners.size && now - lastPublish > 500) {
    lastPublish = now;
    snapshot = { ...stats };
    for (const listener of listeners) listener();
  }
}

function count(detail: { from: StudioNode; to: StudioNode; bytes?: number }) {
  if (detail.from !== "router" && detail.to !== "router") return;
  stats.packets += 1;
  stats.bytes += detail.bytes ?? 64;
  stats.load = Math.min(1, stats.load + 0.18);
}

/** Starts the generator on the studio clock; returns the stop function. */
export function startStudioNet(clock: FrameClock) {
  const stops = [
    clock.add(4, frame),
    onStudioEvent("channel-change", (detail) => {
      channel = detail.id;
    }),
    onStudioEvent("packet", count),
    onStudioEvent("transfer", (detail) => count({ ...detail, bytes: 2048 })),
    onStudioEvent("ping", (detail) => {
      stats.rtt = detail.ms;
    }),
  ];
  // `?studioTrace`: keep a log of studio events for the verification tools.
  if (new URLSearchParams(window.location.search).has("studioTrace")) {
    const log: { type: string; time: number; detail: unknown }[] = [];
    (window as unknown as { __studioTrace: typeof log }).__studioTrace = log;
    stops.push(
      onAnyStudioEvent((event) =>
        log.push({ type: event.type, time: event.time, detail: event.detail }),
      ),
    );
  }
  return () => {
    for (const stop of stops) stop();
  };
}

export function setNetActivity(value: NetActivity) {
  activity = value;
}

export function subscribeNetStats(listener: () => void) {
  listeners.add(listener);
  snapshot = { ...stats };
  return () => {
    listeners.delete(listener);
  };
}

export function getNetStats() {
  return snapshot;
}
