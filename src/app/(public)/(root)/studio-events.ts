/**
 * Shared studio event bus. One synchronous publish/subscribe channel so the
 * objects of the classic studio can react to each other without React state:
 * the CRT terminal publishes what it "does" (typing, pings, packets) and later
 * layers (keyboard RGB, router LEDs, cable pulses, map nodes) subscribe.
 *
 * Every event is a simulation of the on-screen demo. Nothing here touches the
 * network, the file system or a shell.
 */

/** Channel ids of the classic studio, mirrored by the six channel cards. */
export type StudioChannelId =
  | "cyber"
  | "software"
  | "network"
  | "crypto"
  | "research"
  | "insights"
  | "terminal";

/**
 * Named endpoints in the studio photo. `city:<name>` addresses a node of the
 * wall map (Stage 4), e.g. `city:bandar-lampung`.
 */
export type StudioNode =
  | "terminal"
  | "keyboard"
  | "router"
  | "iot-board"
  | "camera"
  | "cloud"
  | "internet"
  | `city:${string}`;

export type StudioEventMap = {
  /** The CRT changed channel. `source` tells who asked for it. */
  "channel-change": {
    id: StudioChannelId;
    index: number;
    previous: StudioChannelId | null;
    source: "card" | "casing" | "auto" | "terminal" | "settings";
  };
  /** CRT power state; emitted once the collapse/expand starts. */
  power: { on: boolean };
  /** A simulated ICMP echo reply (or timeout when `ok` is false). */
  ping: { host: string; ms: number; ok: boolean; channel: StudioChannelId };
  /** A simulated packet travelling between two studio nodes. */
  packet: {
    from: StudioNode;
    to: StudioNode;
    bytes: number;
    protocol: "icmp" | "tcp" | "udp" | "mqtt" | "tls" | "http";
    channel: StudioChannelId;
    /** Background traffic of the network simulation (not a terminal action). */
    ambient?: boolean;
  };
  /** Characters typed on the CRT (auto-typed demo or the visitor's own input). */
  typing: {
    chars: number;
    source: "auto" | "user";
    channel: StudioChannelId;
    /** The character(s) typed, when known (the desk keyboard presses the matching keys). */
    key?: string;
  };
  /** A simulated longer transfer; `progress` runs 0..1, `done` marks the end. */
  transfer: {
    from: StudioNode;
    to: StudioNode;
    label: string;
    progress: number;
    done: boolean;
    channel: StudioChannelId;
  };
  /** A command was run in the terminal (demo script or visitor). */
  command: { command: string; ok: boolean; source: "auto" | "user"; channel: StudioChannelId };
  /** A security-themed status flag raised by the demo monitor. */
  alert: { level: "info" | "warn" | "critical"; label: string; channel: StudioChannelId };
};

export type StudioEventType = keyof StudioEventMap;
export type StudioEvent<K extends StudioEventType = StudioEventType> = {
  type: K;
  detail: StudioEventMap[K];
  /** `performance.now()` at publish time. */
  time: number;
};
type Handler<K extends StudioEventType> = (
  detail: StudioEventMap[K],
  event: StudioEvent<K>,
) => void;
type AnyHandler = (event: StudioEvent) => void;

const handlers = new Map<StudioEventType, Set<Handler<StudioEventType>>>();
const anyHandlers = new Set<AnyHandler>();
const latest = new Map<StudioEventType, StudioEvent>();

/**
 * Publish synchronously. A failing subscriber is isolated so one broken layer
 * can never stop the terminal or the other layers.
 */
export function emitStudioEvent<K extends StudioEventType>(type: K, detail: StudioEventMap[K]) {
  const event: StudioEvent<K> = {
    type,
    detail,
    time: typeof performance === "undefined" ? 0 : performance.now(),
  };
  latest.set(type, event as StudioEvent);
  const set = handlers.get(type);
  if (set) {
    for (const handler of set) {
      try {
        (handler as Handler<K>)(detail, event);
      } catch (error) {
        console.warn("studio-events subscriber failed", error);
      }
    }
  }
  for (const handler of anyHandlers) {
    try {
      handler(event as StudioEvent);
    } catch (error) {
      console.warn("studio-events subscriber failed", error);
    }
  }
}

/** Subscribe to one event type. Returns the unsubscribe function. */
export function onStudioEvent<K extends StudioEventType>(type: K, handler: Handler<K>) {
  let set = handlers.get(type);
  if (!set) {
    set = new Set();
    handlers.set(type, set);
  }
  set.add(handler as Handler<StudioEventType>);
  return () => {
    set.delete(handler as Handler<StudioEventType>);
  };
}

/** Subscribe to every event (debug overlays, the Stage 4 map log). */
export function onAnyStudioEvent(handler: AnyHandler) {
  anyHandlers.add(handler);
  return () => {
    anyHandlers.delete(handler);
  };
}

/** The most recent event of a type, so a late subscriber can sync its state. */
export function lastStudioEvent<K extends StudioEventType>(type: K) {
  return latest.get(type) as StudioEvent<K> | undefined;
}
