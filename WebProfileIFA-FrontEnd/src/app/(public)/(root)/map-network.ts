import {
  distanceKm,
  liveArc,
  MAP_BAKED_EDGES,
  MAP_CLIP,
  MAP_HOME,
  MAP_LIVE_EDGES,
  MAP_NODES,
  MAP_REGION,
  MAP_SUPPRESS,
  type MapNode,
  type MapSeg,
  projectLatLon,
  sampleSeg,
} from "./map-geometry";
import type { FrameClock, FrameInfo, RenderTier } from "./render-clock";
import { onStudioEvent, type StudioNode } from "./studio-events";

const SVG = "http://www.w3.org/2000/svg";
const PLATE_W = 1774;

type Pt = [number, number];
type Edge = { a: string; b: string; pts: Pt[]; cum: number[]; length: number; km: number };
type Leg = { edge: Edge; forward: boolean };
type Packet = {
  legs: Leg[];
  leg: number;
  s: number;
  speed: number;
  ambient: boolean;
  /** Return along the same route (ping echo). */
  echo: boolean;
  /** Keep the route highlighted until this time (ms). */
  highlight: boolean;
  els: { trail: SVGPathElement[]; halo: SVGCircleElement; core: SVGCircleElement };
};
type NodeView = {
  node: MapNode;
  halo: SVGCircleElement;
  core: SVGCircleElement;
  period: number;
  phase: number;
  flash: number;
};

const LIMIT: Record<RenderTier, number> = { low: 2, medium: 4, high: 6 };
const TONES = { orange: "#ffb35a", blue: "#6cc2ff", white: "#f4f8ff" } as const;

const byId = new Map(MAP_NODES.map((node) => [node.id, node]));

function polyline(points: Pt[]) {
  const cum = [0];
  for (let i = 1; i < points.length; i++)
    cum.push(
      cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
    );
  return { cum, length: cum[cum.length - 1] };
}

function buildEdges() {
  const edges: Edge[] = [];
  const add = (a: string, b: string, pts: Pt[]) => {
    const { cum, length } = polyline(pts);
    const na = byId.get(a);
    const nb = byId.get(b);
    // The Pacific legs: off-map ends count as the ocean crossing to the other edge.
    const km = na && nb ? distanceKm(na, nb) : 4200;
    edges.push({ a, b, pts, cum, length, km });
  };
  for (const edge of MAP_BAKED_EDGES) {
    const pts: Pt[] = [];
    for (const seg of edge.segs ?? []) {
      const sampled = sampleSeg(seg, 18);
      pts.push(...(pts.length ? sampled.slice(1) : sampled));
    }
    add(edge.a, edge.b, pts);
  }
  for (const edge of MAP_LIVE_EDGES) {
    if (edge.segs) {
      add(edge.a, edge.b, sampleSeg(edge.segs[0], 18));
      continue;
    }
    const a = byId.get(edge.a);
    const b = byId.get(edge.b);
    if (a && b) add(edge.a, edge.b, liveArc(a, b, 22));
  }
  return edges;
}

const EDGES = buildEdges();
/** The two off-map ends of the Pacific are one node of the graph. */
const graphId = (id: string) => (id.startsWith("pacific") ? "pacific" : id);

/** Shortest route by plate length (Dijkstra; the graph is tiny). */
export function mapRoute(from: string, to: string): Leg[] | null {
  if (from === to) return [];
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, Leg>();
  const open = new Set([from]);
  while (open.size) {
    let current = "";
    let best = Number.POSITIVE_INFINITY;
    for (const id of open)
      if ((dist.get(id) ?? Number.POSITIVE_INFINITY) < best) {
        best = dist.get(id) ?? Number.POSITIVE_INFINITY;
        current = id;
      }
    open.delete(current);
    if (current === to) break;
    for (const edge of EDGES) {
      const a = graphId(edge.a);
      const b = graphId(edge.b);
      if (a !== current && b !== current) continue;
      const forward = a === current;
      const next = forward ? b : a;
      const d = best + edge.length;
      if (d < (dist.get(next) ?? Number.POSITIVE_INFINITY)) {
        dist.set(next, d);
        prev.set(next, { edge, forward });
        open.add(next);
      }
    }
  }
  if (!prev.has(to)) return null;
  const legs: Leg[] = [];
  for (let id = to; id !== from; ) {
    const leg = prev.get(id);
    if (!leg) return null;
    legs.unshift(leg);
    id = graphId(leg.forward ? leg.edge.a : leg.edge.b);
  }
  return legs;
}

/** Simulated route summary from the studio to a city (for the info popover). */
export function mapRouteInfo(to: string) {
  const legs = mapRoute(MAP_HOME, to) ?? [];
  const hops = [MAP_HOME];
  let km = 0;
  for (const leg of legs) {
    km += leg.edge.km;
    hops.push(graphId(leg.forward ? leg.edge.b : leg.edge.a));
  }
  // Light in fibre ≈ 200 km/ms, real paths ≈ 1.4× the great circle, plus per-hop queueing.
  const rtt = to === MAP_HOME ? 1.8 : (2 * km * 1.4) / 200 + 2.4 * legs.length + 3.1;
  return { hops: hops.filter((id) => id !== "pacific"), km: Math.round(km), rtt, legs };
}

function pointAt(edge: Edge, s: number): Pt {
  const { pts, cum } = edge;
  const d = Math.min(edge.length, Math.max(0, s));
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] < d) lo = mid;
    else hi = mid;
  }
  const span = cum[hi] - cum[lo] || 1;
  const t = (d - cum[lo]) / span;
  return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * t, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * t];
}

function el<K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number>) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

const pathOf = (pts: Pt[]) =>
  pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

/** A city id named by a studio node, if any (`city:<id>` addresses the map). */
const cityOf = (node: StudioNode) => (node.startsWith("city:") ? node.slice(5) : null);
/** Hosts the visitor pings map to a stable, simulated destination. */
const PING_CITIES = [
  "singapore",
  "tokyo",
  "frankfurt",
  "london",
  "new-york",
  "san-francisco",
  "sydney",
  "sao-paulo",
];
function cityForHost(host: string) {
  if (/^(192\.168|10\.|127\.|localhost)/.test(host)) return null;
  let hash = 0;
  for (const ch of host) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return PING_CITIES[hash % PING_CITIES.length];
}

export type MapControllerOptions = {
  svg: SVGSVGElement;
  fill: HTMLCanvasElement;
  plates: HTMLElement;
  clock: FrameClock;
  idPrefix: string;
  debug?: boolean;
};

/**
 * Live layer of the wall map: LEDs over the printed nodes, packets along the
 * printed trails, route highlights and the suppression fill for the printed
 * glows that lie in the ocean. One stage of the studio clock; it reacts only
 * to studio events (terminal pings, packets and transfers, and the ambient
 * simulation in `studio-net.ts`).
 */
export class MapController {
  private nodes: NodeView[] = [];
  private nodeById = new Map<string, NodeView>();
  private packets: Packet[] = [];
  private pool: Packet["els"][] = [];
  private routeLayer: SVGGElement;
  private packetLayer: SVGGElement;
  private highlights = new Map<Edge, { el: SVGPathElement; level: number; pinned: boolean }>();
  private motion = true;
  private tier: RenderTier;
  private elapsedTwinkle = 0;
  private twinkleSkip = 0;
  private disposers: (() => void)[] = [];
  private plate = "";
  private loaded = "";
  private decoding = "";
  private disposed = false;

  constructor(private opts: MapControllerOptions) {
    const { svg, clock, idPrefix } = opts;
    this.tier = clock.tier;
    svg.setAttribute(
      "viewBox",
      `${MAP_REGION.x} ${MAP_REGION.y} ${MAP_REGION.width} ${MAP_REGION.height}`,
    );
    const defs = el("defs", {});
    for (const [name, color] of Object.entries(TONES)) {
      const grad = el("radialGradient", { id: `${idPrefix}-${name}` });
      grad.append(
        el("stop", { offset: "0", "stop-color": color, "stop-opacity": 0.95 }),
        el("stop", { offset: "0.28", "stop-color": color, "stop-opacity": 0.42 }),
        el("stop", { offset: "1", "stop-color": color, "stop-opacity": 0 }),
      );
      defs.append(grad);
    }
    const clip = el("clipPath", { id: `${idPrefix}-clip` });
    const poly: string[] = [];
    for (let i = 0; i < MAP_CLIP.length; i += 2) poly.push(`${MAP_CLIP[i]},${MAP_CLIP[i + 1]}`);
    clip.append(el("polygon", { points: poly.join(" ") }));
    defs.append(clip);
    svg.append(defs);
    const root = el("g", { "clip-path": `url(#${idPrefix}-clip)` });
    svg.append(root);

    // Live links are drawn faintly like the printed trails; the printed ones already exist.
    const links = el("g", { fill: "none", stroke: "#8fcaff", "stroke-linecap": "round" });
    for (const edge of EDGES.slice(MAP_BAKED_EDGES.length))
      links.append(el("path", { d: pathOf(edge.pts), "stroke-width": 0.55, opacity: 0.34 }));
    root.append(links);
    // Printed trails that cross a suppressed glow are redrawn there, so they stay continuous.
    const patch = el("clipPath", { id: `${idPrefix}-sup` });
    for (const [cx, cy, r] of MAP_SUPPRESS.circles)
      patch.append(el("circle", { cx, cy, r: r * 1.15 }));
    defs.append(patch);
    const mend = el("g", {
      fill: "none",
      stroke: "#8fc8ff",
      "stroke-linecap": "round",
      "clip-path": `url(#${idPrefix}-sup)`,
    });
    for (const edge of EDGES.slice(0, MAP_BAKED_EDGES.length))
      if (
        edge.pts.some(([x, y]) =>
          MAP_SUPPRESS.circles.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r * 1.2),
        )
      )
        mend.append(el("path", { d: pathOf(edge.pts), "stroke-width": 1.1, opacity: 0.34 }));
    root.append(mend);
    this.routeLayer = el("g", { fill: "none", "stroke-linecap": "round" });
    root.append(this.routeLayer);

    const nodeLayer = el("g", {});
    for (const node of MAP_NODES) {
      const tone = node.id === MAP_HOME ? "white" : node.tone;
      const halo = el("circle", {
        cx: node.x,
        cy: node.y,
        r: node.baked ? 7 : 5.2,
        fill: `url(#${idPrefix}-${tone})`,
        opacity: node.baked ? 0 : 0.6,
      });
      const core = el("circle", {
        cx: node.x,
        cy: node.y,
        r: node.baked ? 1.15 : 0.95,
        fill: TONES.white,
        opacity: node.baked ? 0.22 : 0.85,
      });
      nodeLayer.append(halo, core);
      const view: NodeView = {
        node,
        halo,
        core,
        period: 1.7 + Math.random() * 3.2,
        phase: Math.random() * Math.PI * 2,
        flash: 0,
      };
      this.nodes.push(view);
      this.nodeById.set(node.id, view);
    }
    // The studio: a fine steady ring around the home LED.
    const home = byId.get(MAP_HOME);
    if (home)
      nodeLayer.append(
        el("circle", {
          cx: home.x,
          cy: home.y,
          r: 2.6,
          fill: "none",
          stroke: TONES.white,
          "stroke-width": 0.4,
          opacity: 0.7,
        }),
      );
    root.append(nodeLayer);
    this.packetLayer = el("g", { fill: "none", "stroke-linecap": "round" });
    root.append(this.packetLayer);
    if (opts.debug) this.drawDebug(root);

    this.disposers.push(
      clock.add(18, this.frame),
      clock.onTier((tier) => {
        this.tier = tier;
      }),
      onStudioEvent("packet", (detail) =>
        this.onPacket(detail.from, detail.to, detail.bytes, detail.ambient ?? false),
      ),
      onStudioEvent("transfer", (detail) => {
        if (detail.progress > 0 && !detail.done) return;
        this.onPacket(detail.from, detail.to, 4096, false);
      }),
      onStudioEvent("ping", (detail) => {
        const city = cityForHost(detail.host);
        // A LAN ping never leaves the studio: its node lights up on the map.
        this.flash(MAP_HOME, 1);
        if (city) this.send(MAP_HOME, city, { echo: true, highlight: true });
      }),
    );
    this.render(0);
  }

  setPlate(plate: string) {
    this.plate = plate;
    this.capture();
  }

  setMotion(motion: boolean) {
    this.motion = motion;
    if (!motion) this.clearPackets();
    this.opts.clock.invalidate();
    this.render(0);
  }

  /** Node at a plate pixel (nearest within `radius`). */
  nodeAt(x: number, y: number, radius = 9) {
    let best: MapNode | null = null;
    let bestD = radius;
    for (const { node } of this.nodes) {
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    // Jakarta sits 3.6 px from the studio's own node: both answer as the studio.
    if (best?.id === "jakarta" && Math.hypot(best.x - x, best.y - y) > 2)
      return byId.get(MAP_HOME) ?? best;
    return best;
  }

  /** Highlight (and, with motion, send a packet along) the route to a city; null clears. */
  pinRoute(to: string | null) {
    for (const item of this.highlights.values()) item.pinned = false;
    if (to) {
      const legs = mapRoute(MAP_HOME, to) ?? [];
      for (const leg of legs) this.highlight(leg.edge, true);
      this.flash(to, 1);
      if (this.motion && this.opts.clock.isRunning)
        this.send(MAP_HOME, to, { highlight: true, priority: true });
    }
    this.opts.clock.invalidate();
    if (!this.opts.clock.isRunning) this.render(0);
  }

  dispose() {
    this.disposed = true;
    for (const dispose of this.disposers) dispose();
    this.opts.svg.replaceChildren();
  }

  // --- Events ---------------------------------------------------------------

  private onPacket(from: StudioNode, to: StudioNode, bytes: number, ambient: boolean) {
    const a = cityOf(from);
    const b = cityOf(to);
    if (a && b) {
      // A terminal hop (traceroute) is shown as the whole route from the studio.
      if (ambient) this.send(a, b, { ambient: true });
      else this.send(MAP_HOME, b, { highlight: true, priority: true });
      return;
    }
    if (b && (from === "internet" || from === "router")) {
      this.send(MAP_HOME, b, { highlight: true, priority: true });
      return;
    }
    // Studio traffic to the cloud (TLS sessions, transfers): the simulated cloud region.
    if (to === "cloud" || from === "cloud") {
      const [x, y] = to === "cloud" ? [MAP_HOME, "singapore"] : ["singapore", MAP_HOME];
      this.send(x, y, { highlight: bytes > 2000 });
      return;
    }
    // Plain WAN traffic: now and then a packet leaves the studio for a nearby hub.
    if (from === "router" && to === "internet" && Math.random() < 0.45)
      this.send(MAP_HOME, Math.random() < 0.6 ? "singapore" : pick(PING_CITIES), { ambient: true });
    else if (from === "internet" && to === "router" && Math.random() < 0.3)
      this.send(pick(PING_CITIES), MAP_HOME, { ambient: true });
  }

  private send(
    from: string,
    to: string,
    options: { ambient?: boolean; echo?: boolean; highlight?: boolean; priority?: boolean } = {},
  ) {
    if (!this.motion || !this.opts.clock.isRunning) {
      this.flash(to, 0.8);
      return;
    }
    const legs = mapRoute(from, to);
    if (!legs?.length) {
      this.flash(to, 0.8);
      return;
    }
    const limit = LIMIT[this.tier];
    if (this.packets.length >= limit) {
      if (options.ambient) return;
      const victim = this.packets.findIndex((p) => p.ambient);
      if (victim < 0) return;
      this.release(this.packets.splice(victim, 1)[0]);
    }
    const els = this.pool.pop() ?? this.makePacketEls();
    this.packetLayer.append(els.trail[0], els.trail[1], els.trail[2], els.halo, els.core);
    const length = legs.reduce((sum, leg) => sum + leg.edge.length, 0);
    this.packets.push({
      legs,
      leg: 0,
      s: 0,
      // Long routes travel a little faster so they still read as one gesture.
      speed: Math.min(150, 62 + length * 0.12),
      ambient: options.ambient ?? false,
      echo: options.echo ?? false,
      highlight: options.highlight ?? false,
      els,
    });
    if (options.highlight) for (const leg of legs) this.highlight(leg.edge, false);
    this.flash(from, 0.6);
  }

  private flash(id: string, amount: number) {
    const view = this.nodeById.get(id);
    if (view) view.flash = Math.max(view.flash, amount);
    this.opts.clock.invalidate();
  }

  private highlight(edge: Edge, pinned: boolean) {
    let item = this.highlights.get(edge);
    if (!item) {
      const path = el("path", {
        d: pathOf(edge.pts),
        stroke: "#e2f2ff",
        "stroke-width": 1.15,
        opacity: 0,
      });
      this.routeLayer.append(path);
      item = { el: path, level: 0, pinned };
      this.highlights.set(edge, item);
    }
    item.pinned = item.pinned || pinned;
    item.level = Math.max(item.level, 0.9);
  }

  private makePacketEls(): Packet["els"] {
    return {
      trail: [
        el("path", { stroke: TONES.white, "stroke-width": 1.7, opacity: 0.16 }),
        el("path", { stroke: "#bfe4ff", "stroke-width": 1.1, opacity: 0.42 }),
        el("path", { stroke: TONES.white, "stroke-width": 0.75, opacity: 0.85 }),
      ],
      halo: el("circle", { r: 4.2, fill: `url(#${this.opts.idPrefix}-white)`, opacity: 0.9 }),
      core: el("circle", { r: 0.9, fill: TONES.white }),
    };
  }

  private release(packet: Packet) {
    const { trail, halo, core } = packet.els;
    for (const node of [...trail, halo, core]) node.remove();
    this.pool.push(packet.els);
  }

  private clearPackets() {
    for (const packet of this.packets) this.release(packet);
    this.packets = [];
  }

  // --- Frame ------------------------------------------------------------------

  private frame = (info: FrameInfo) => {
    const animate = this.motion && info.dt > 0;
    if (!animate) {
      if (this.packets.length) this.clearPackets();
      this.render(0);
      return;
    }
    let busy = this.packets.length > 0;
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const p = this.packets[i];
      p.s += p.speed * info.dt;
      let leg = p.legs[p.leg];
      while (p.s >= leg.edge.length) {
        p.s -= leg.edge.length;
        const reached = graphId(leg.forward ? leg.edge.b : leg.edge.a);
        this.flash(reached, p.leg === p.legs.length - 1 ? 1 : 0.45);
        p.leg += 1;
        if (p.leg >= p.legs.length) {
          if (p.echo) {
            // The echo reply returns along the same route.
            p.legs = p.legs.map((l) => ({ edge: l.edge, forward: !l.forward })).reverse();
            p.leg = 0;
            p.echo = false;
          } else {
            this.release(p);
            this.packets.splice(i, 1);
            break;
          }
        }
        leg = p.legs[p.leg];
      }
    }
    for (const view of this.nodes) if (view.flash > 0.002) busy = true;
    for (const item of this.highlights.values()) if (!item.pinned && item.level > 0) busy = true;
    // Ambient twinkle needs no more than 20 updates a second (10 on Low).
    this.elapsedTwinkle += info.dt;
    const skip = this.tier === "low" ? 6 : 3;
    if (!busy && this.twinkleSkip++ % skip) return;
    this.render(info.dt, this.elapsedTwinkle);
  };

  private render(dt: number, t = 0) {
    const twinkle = this.motion && dt > 0;
    const decay = dt > 0 ? Math.exp(-dt / 0.45) : 0;
    for (const view of this.nodes) {
      const { node } = view;
      const blink = twinkle
        ? (0.5 + 0.5 * Math.sin((t * Math.PI * 2) / view.period + view.phase)) ** 6
        : 0.18;
      const f = view.flash;
      const haloOpacity = node.baked ? blink * 0.32 + f * 0.85 : 0.42 + blink * 0.3 + f * 0.6;
      const coreOpacity = node.baked
        ? 0.18 + blink * 0.45 + f * 0.8
        : 0.72 + blink * 0.25 + f * 0.3;
      view.halo.setAttribute("opacity", Math.min(1, haloOpacity).toFixed(3));
      view.halo.setAttribute("r", ((node.baked ? 7 : 5.2) * (1 + f * 0.55)).toFixed(2));
      view.core.setAttribute("opacity", Math.min(1, coreOpacity).toFixed(3));
      view.flash = dt > 0 ? f * decay : f;
    }
    for (const [edge, item] of this.highlights) {
      if (!item.pinned) item.level = dt > 0 ? item.level - dt * 0.55 : this.motion ? item.level : 0;
      if (item.pinned) item.level = 0.9;
      if (item.level <= 0) {
        item.el.remove();
        this.highlights.delete(edge);
        continue;
      }
      item.el.setAttribute("opacity", Math.min(0.9, item.level).toFixed(3));
    }
    for (const p of this.packets) {
      const leg = p.legs[p.leg];
      const len = leg.edge.length;
      const at = (s: number) => pointAt(leg.edge, leg.forward ? s : len - s);
      const [x, y] = at(p.s);
      p.els.halo.setAttribute("cx", x.toFixed(2));
      p.els.halo.setAttribute("cy", y.toFixed(2));
      p.els.core.setAttribute("cx", x.toFixed(2));
      p.els.core.setAttribute("cy", y.toFixed(2));
      // A comet trail in three fading pieces behind the packet.
      const tail = 22;
      for (let k = 0; k < 3; k++) {
        const s1 = p.s - (tail * k) / 3;
        const s0 = p.s - (tail * (k + 1)) / 3;
        const pts: Pt[] = [];
        for (let j = 0; j <= 3; j++) pts.push(at(Math.max(0, s0 + ((s1 - s0) * j) / 3)));
        p.els.trail[2 - k].setAttribute("d", pathOf(pts));
      }
    }
  }

  // --- Plate-matched suppression of the printed ocean glows -----------------------

  private capture = () => {
    const image = this.opts.plates.querySelector<HTMLImageElement>(
      `img[data-plate-name="${this.plate}"]`,
    );
    if (!image) return;
    if (!image.complete || !image.naturalWidth) {
      image.addEventListener("load", this.capture, { once: true });
      return;
    }
    const src = image.currentSrc || image.src;
    if (this.loaded === src || this.decoding === src) return;
    this.decoding = src;
    const copy = new Image();
    copy.decoding = "async";
    copy.src = src;
    copy
      .decode()
      .then(() => {
        if (this.disposed || this.decoding !== src) return;
        this.fillSuppression(copy);
        this.loaded = src;
      })
      .catch(() => {})
      .finally(() => {
        if (this.decoding === src) this.decoding = "";
      });
  };

  /**
   * Removes the printed ocean glows with the plate's own pixels:
   *  - each glow's halo is taken out as its radial profile (per-ring median
   *    minus the ring just outside it), so the ocean's own texture and any
   *    trail crossing it stay;
   *  - the two seaward trail ends off Chile are filled by normalised
   *    convolution of their unmasked neighbourhood.
   * Drawn once per plate into a canvas that covers only those pixels.
   */
  private fillSuppression(image: HTMLImageElement) {
    const canvas = this.opts.fill;
    const { x: X, y: Y, width: W, height: H } = MAP_REGION;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const k = image.naturalWidth / PLATE_W;
    ctx.drawImage(image, X * k, Y * k, W * k, H * k, 0, 0, W, H);
    const px = ctx.getImageData(0, 0, W, H).data;
    const work = new Float32Array(W * H * 3);
    for (let o = 0; o < W * H; o++) for (let c = 0; c < 3; c++) work[o * 3 + c] = px[o * 4 + c];
    const alpha = new Float32Array(W * H);
    const median = (list: number[]) => {
      list.sort((a, b) => a - b);
      return list.length ? list[list.length >> 1] : 0;
    };
    for (const [gx, gy, r] of MAP_SUPPRESS.circles) {
      const cx = gx - X;
      const cy = gy - Y;
      const R = Math.round(r * 1.5);
      const bins: number[][][] = Array.from({ length: R + 4 }, () => [[], [], []]);
      const x0 = Math.max(0, Math.floor(cx - R - 4));
      const x1 = Math.min(W - 1, Math.ceil(cx + R + 4));
      const y0 = Math.max(0, Math.floor(cy - R - 4));
      const y1 = Math.min(H - 1, Math.ceil(cy + R + 4));
      for (let j = y0; j <= y1; j++)
        for (let i = x0; i <= x1; i++) {
          const d = Math.floor(Math.hypot(i + 0.5 - cx, j + 0.5 - cy));
          if (d >= R + 4) continue;
          for (let c = 0; c < 3; c++) bins[d][c].push(work[(j * W + i) * 3 + c]);
        }
      const outside = [0, 1, 2].map((c) => median(bins.slice(R, R + 4).flatMap((bin) => bin[c])));
      const profile = bins.map((bin) =>
        [0, 1, 2].map((c, n) => Math.max(0, median(bin[c]) - outside[n])),
      );
      // A light 3-tap smoothing so the rings do not show.
      const smooth = profile.map((value, d) =>
        value.map(
          (v, c) =>
            (v * 2 + (profile[Math.max(0, d - 1)][c] + profile[Math.min(R + 3, d + 1)][c])) / 4,
        ),
      );
      for (let j = y0; j <= y1; j++)
        for (let i = x0; i <= x1; i++) {
          const dist = Math.hypot(i + 0.5 - cx, j + 0.5 - cy);
          if (dist >= R + 1) continue;
          const d = Math.min(R, Math.floor(dist));
          const f = dist - d;
          const o = j * W + i;
          for (let c = 0; c < 3; c++) {
            const p = smooth[d][c] * (1 - f) + smooth[Math.min(R + 3, d + 1)][c] * f;
            // Never darker than the sea just outside the glow (the halo is not perfectly round).
            const v = work[o * 3 + c];
            work[o * 3 + c] = Math.max(v - p, Math.min(v, outside[c] - 5));
          }
          alpha[o] = Math.max(alpha[o], Math.min(1, R + 1 - dist));
        }
    }
    // The glow cores (where a radial profile is least reliable) and the trail
    // ends: normalised convolution, blur(colour × known) / blur(known).
    const mask = new Float32Array(W * H);
    const discs: [number, number, number][] = MAP_SUPPRESS.circles.map(([gx, gy, r]) => [
      gx,
      gy,
      r * 0.45,
    ]);
    for (const { seg, t0, t1, width } of MAP_SUPPRESS.strokes)
      for (const [sx, sy] of sampleSeg(seg as MapSeg, 60).filter(
        (_, i) => i / 60 >= t0 && i / 60 <= t1,
      ))
        discs.push([sx, sy, width / 2]);
    for (const [sx, sy, rad] of discs) {
      for (let j = Math.floor(sy - Y - rad - 3); j <= Math.ceil(sy - Y + rad + 3); j++)
        for (let i = Math.floor(sx - X - rad - 3); i <= Math.ceil(sx - X + rad + 3); i++) {
          if (i < 0 || j < 0 || i >= W || j >= H) continue;
          const m = Math.min(
            1,
            Math.max(0, (rad + 2.5 - Math.hypot(i + 0.5 - (sx - X), j + 0.5 - (sy - Y))) / 3),
          );
          mask[j * W + i] = Math.max(mask[j * W + i], m);
        }
    }
    const known = new Float32Array(W * H);
    const acc = new Float32Array(W * H * 3);
    for (let o = 0; o < W * H; o++) {
      const w = mask[o] > 0.02 ? 0 : 1;
      known[o] = w;
      for (let c = 0; c < 3; c++) acc[o * 3 + c] = work[o * 3 + c] * w;
    }
    const blur = (data: Float32Array, channels: number, r: number) => {
      const tmp = new Float32Array(data.length);
      for (let j = 0; j < H; j++)
        for (let c = 0; c < channels; c++) {
          let sum = 0;
          for (let i = -r; i <= r; i++)
            sum += data[(j * W + Math.min(W - 1, Math.max(0, i))) * channels + c];
          for (let i = 0; i < W; i++) {
            tmp[(j * W + i) * channels + c] = sum;
            sum +=
              data[(j * W + Math.min(W - 1, i + r + 1)) * channels + c] -
              data[(j * W + Math.max(0, i - r)) * channels + c];
          }
        }
      for (let i = 0; i < W; i++)
        for (let c = 0; c < channels; c++) {
          let sum = 0;
          for (let j = -r; j <= r; j++)
            sum += tmp[(Math.min(H - 1, Math.max(0, j)) * W + i) * channels + c];
          for (let j = 0; j < H; j++) {
            data[(j * W + i) * channels + c] = sum;
            sum +=
              tmp[(Math.min(H - 1, j + r + 1) * W + i) * channels + c] -
              tmp[(Math.max(0, j - r) * W + i) * channels + c];
          }
        }
    };
    for (const r of [6, 4, 3]) {
      blur(acc, 3, r);
      blur(known, 1, r);
    }
    const out = ctx.createImageData(W, H);
    const od = out.data;
    for (let o = 0; o < W * H; o++) {
      const m = mask[o];
      const a = Math.max(alpha[o], m);
      if (a <= 0) continue;
      const w = known[o] || 1;
      for (let c = 0; c < 3; c++)
        od[o * 4 + c] =
          m > 0 ? (acc[o * 3 + c] / w) * m + work[o * 3 + c] * (1 - m) : work[o * 3 + c];
      od[o * 4 + 3] = Math.round(a * 255);
    }
    ctx.putImageData(out, 0, 0);
    canvas.dataset.ready = "true";
  }

  /** `?mapDebug=1`: the fitted graticule and every node, for the projection proof. */
  private drawDebug(root: SVGGElement) {
    const g = el("g", { fill: "none", stroke: "#ff3df2", "stroke-width": 0.5, opacity: 0.9 });
    for (let lon = -150; lon <= 180; lon += 30) {
      const pts: Pt[] = [];
      for (let lat = -60; lat <= 80; lat += 5) pts.push(projectLatLon(lat, lon));
      g.append(el("path", { d: pathOf(pts) }));
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const pts: Pt[] = [];
      for (let lon = -168; lon <= 190; lon += 4) pts.push(projectLatLon(lat, lon));
      g.append(el("path", { d: pathOf(pts) }));
    }
    for (const node of MAP_NODES) {
      const [fx, fy] = projectLatLon(node.lat, node.lon);
      g.append(
        el("path", {
          d: `M${fx - 2} ${fy}H${fx + 2}M${fx} ${fy - 2}V${fy + 2}`,
          stroke: "#00ff66",
        }),
      );
      g.append(
        el("path", { d: `M${fx} ${fy}L${node.x} ${node.y}`, stroke: "#00ff66", opacity: 0.6 }),
      );
    }
    root.append(g);
  }
}

function pick<T>(list: readonly T[]) {
  return list[Math.floor(Math.random() * list.length)];
}
