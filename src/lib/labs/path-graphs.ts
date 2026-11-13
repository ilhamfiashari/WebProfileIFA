/**
 * The three small networks the routing lab works on, and the geometry to draw
 * their links. Pure data and arithmetic, so the drawing and the tests share it.
 */

export type NodeId = string;

export type GraphNode = { id: NodeId; x: number; y: number };
export type GraphEdge = {
  id: string;
  u: NodeId;
  v: NodeId;
  w: number;
  /** Sideways bulge of the link as a fraction of its length; 0 is a straight line. */
  bend?: number;
  /** Where along the link the weight badge sits, 0 (at u) to 1 (at v). Defaults to the middle. */
  labelAt?: number;
};
export type GraphDef = {
  id: string;
  name: string;
  /** A directed graph is walked u → v only; an undirected one is walked both ways. */
  directed: boolean;
  nodes: GraphNode[];
  edges: GraphEdge[];
  source: NodeId;
  target: NodeId;
  width: number;
  height: number;
};

/** Six routers; link costs as an OSPF cost would be (lower = faster link). */
export const NETWORK: GraphDef = {
  id: "network",
  name: "Jaringan enam router",
  directed: false,
  width: 760,
  height: 470,
  source: "R1",
  target: "R6",
  nodes: [
    { id: "R1", x: 80, y: 235 },
    { id: "R2", x: 290, y: 105 },
    { id: "R3", x: 290, y: 365 },
    { id: "R4", x: 520, y: 105 },
    { id: "R5", x: 520, y: 365 },
    { id: "R6", x: 690, y: 235 },
  ],
  edges: [
    { id: "R1-R2", u: "R1", v: "R2", w: 4 },
    { id: "R1-R3", u: "R1", v: "R3", w: 3 },
    { id: "R2-R4", u: "R2", v: "R4", w: 3 },
    { id: "R2-R5", u: "R2", v: "R5", w: 2 },
    { id: "R3-R5", u: "R3", v: "R5", w: 3 },
    { id: "R4-R6", u: "R4", v: "R6", w: 2 },
    { id: "R5-R6", u: "R5", v: "R6", w: 2 },
  ],
};

/** A directed graph with negative edges: the textbook case Dijkstra cannot handle. */
export function negativeGraph(negativeCycle: boolean): GraphDef {
  return {
    id: negativeCycle ? "negative-cycle" : "negative",
    name: "Graph berarah dengan bobot negatif",
    directed: true,
    width: 760,
    height: 470,
    source: "A",
    target: "E",
    nodes: [
      { id: "A", x: 70, y: 235 },
      { id: "B", x: 270, y: 90 },
      { id: "C", x: 270, y: 380 },
      { id: "D", x: 520, y: 90 },
      { id: "E", x: 520, y: 380 },
    ],
    edges: [
      { id: "A-B", u: "A", v: "B", w: 6 },
      { id: "A-C", u: "A", v: "C", w: 7 },
      { id: "B-C", u: "B", v: "C", w: negativeCycle ? -10 : 8 },
      { id: "B-D", u: "B", v: "D", w: 5, bend: -0.12 },
      { id: "B-E", u: "B", v: "E", w: -4, bend: 0.16, labelAt: 0.38 },
      { id: "C-D", u: "C", v: "D", w: -3, bend: -0.16, labelAt: 0.3 },
      { id: "C-E", u: "C", v: "E", w: 9, bend: 0.12 },
      { id: "D-B", u: "D", v: "B", w: -2, bend: -0.12 },
      { id: "E-D", u: "E", v: "D", w: 7 },
      { id: "E-A", u: "E", v: "A", w: 2, bend: 0.5, labelAt: 0.78 },
    ],
  };
}

/** A line of three routers: the smallest network that shows count-to-infinity. */
export const LINE: GraphDef = {
  id: "line",
  name: "Tiga router berderet",
  directed: false,
  width: 760,
  height: 300,
  source: "R1",
  target: "R3",
  nodes: [
    { id: "R1", x: 110, y: 150 },
    { id: "R2", x: 380, y: 150 },
    { id: "R3", x: 650, y: 150 },
  ],
  edges: [
    { id: "R1-R2", u: "R1", v: "R2", w: 1 },
    { id: "R2-R3", u: "R2", v: "R3", w: 1 },
  ],
};

export const NODE_RADIUS = 30;

export type Point = { x: number; y: number };
export type EdgeGeometry = {
  /** Start and end of the visible line (clear of the node circles) and its control point. */
  a: Point;
  b: Point;
  c: Point;
  /** Where the weight badge sits. */
  label: Point;
};

export function nodeOf(graph: GraphDef, id: NodeId): GraphNode {
  const node = graph.nodes.find((n) => n.id === id);
  if (!node) throw new Error(`unknown node ${id}`);
  return node;
}

export function edgeGeometry(graph: GraphDef, edge: GraphEdge): EdgeGeometry {
  const from = nodeOf(graph, edge.u);
  const to = nodeOf(graph, edge.v);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const ux = dx / length;
  const uy = dy / length;
  const gap = NODE_RADIUS + (graph.directed ? 9 : 2);
  const a = { x: from.x + ux * (NODE_RADIUS + 2), y: from.y + uy * (NODE_RADIUS + 2) };
  const b = { x: to.x - ux * gap, y: to.y - uy * gap };
  const bend = (edge.bend ?? 0) * length;
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const c = { x: mid.x - uy * bend, y: mid.y + ux * bend };
  const t = edge.labelAt ?? 0.5;
  const label = {
    x: (1 - t) * (1 - t) * a.x + 2 * t * (1 - t) * c.x + t * t * b.x,
    y: (1 - t) * (1 - t) * a.y + 2 * t * (1 - t) * c.y + t * t * b.y,
  };
  return { a, b, c, label };
}

/** SVG path for a link, drawn from `fromNode` toward the other end. */
export function edgePath(geometry: EdgeGeometry, reversed = false): string {
  const { a, b, c } = geometry;
  const [start, end] = reversed ? [b, a] : [a, b];
  return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${c.x.toFixed(1)} ${c.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}

/** The links a node can use to leave: out-edges of a directed graph, or every link of an undirected one. */
export function outgoing(graph: GraphDef, id: NodeId): { edge: GraphEdge; to: NodeId }[] {
  const result: { edge: GraphEdge; to: NodeId }[] = [];
  for (const edge of graph.edges) {
    if (edge.u === id) result.push({ edge, to: edge.v });
    else if (!graph.directed && edge.v === id) result.push({ edge, to: edge.u });
  }
  return result;
}

/** Hop-by-hop: the router a packet leaves through to follow the predecessor chain to `dest`. */
export function firstHop(prev: Record<NodeId, NodeId | null>, source: NodeId, dest: NodeId): NodeId | null {
  let node: NodeId | null = dest;
  let guard = 0;
  while (node && prev[node] !== source) {
    node = prev[node] ?? null;
    guard += 1;
    if (guard > 64) return null;
  }
  return node;
}

export function pathTo(prev: Record<NodeId, NodeId | null>, source: NodeId, dest: NodeId): NodeId[] | null {
  const path: NodeId[] = [dest];
  let node: NodeId | null = dest;
  let guard = 0;
  while (node && node !== source) {
    node = prev[node] ?? null;
    if (node) path.unshift(node);
    guard += 1;
    if (guard > 64) return null;
  }
  return node === source ? path : null;
}
