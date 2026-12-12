"use client";

import { LINKS, type ChainNet, type NodeId } from "@/lib/labs/chain-net";
import { startMotion } from "@/lib/labs/svg-motion";
import styles from "./BlockchainLab.module.css";

export const POS: Record<NodeId, { x: number; y: number }> = {
  A: { x: 300, y: 55 },
  B: { x: 440, y: 135 },
  C: { x: 440, y: 270 },
  D: { x: 300, y: 350 },
  E: { x: 160, y: 270 },
  F: { x: 160, y: 135 },
};

/** Nodes on the same chain tip share a colour, so a fork shows up as two colours side by side. */
export const hueOf = (hash: string) => Number.parseInt(hash.slice(0, 4), 16) % 360;

const KIND_TONE = { tx: "fill-amber-100 stroke-amber-500", block: "fill-sky-100 stroke-sky-600", chain: "fill-violet-100 stroke-violet-600" } as const;

export function NetworkGraph({ net, selected, onPick, tickMs, version }: { net: ChainNet; selected: NodeId; onPick: (id: NodeId) => void; tickMs: number; version: number }) {
  return (
    <svg viewBox="0 0 600 410" role="img" aria-label="Jaringan peer-to-peer enam node" data-version={version} className={`${styles.grid} block h-auto w-full rounded-md border border-border bg-slate-50 dark:bg-slate-900/60`}>
      {LINKS.map(([a, b, d]) => (
        <g key={`${a}${b}`}>
          <line x1={POS[a].x} y1={POS[a].y} x2={POS[b].x} y2={POS[b].y} className="stroke-slate-400 dark:stroke-slate-500" strokeWidth={2} strokeDasharray={d >= 3 ? "7 5" : undefined} />
          <text x={(POS[a].x + POS[b].x) / 2} y={(POS[a].y + POS[b].y) / 2 - 5} textAnchor="middle" fontSize={10} className="fill-slate-500">
            {d} tick
          </text>
        </g>
      ))}

      {net.order.map((id) => {
        const node = net.nodes[id];
        const tip = node.chain[node.chain.length - 1];
        const p = POS[id];
        const hue = hueOf(tip.hash);
        const mining = net.consensus === "pow" ? node.hashPower > 0 : false;
        return (
          <g key={id} transform={`translate(${p.x} ${p.y})`} role="button" tabIndex={0} aria-label={`${node.name}, tinggi ${tip.index}, ${node.mempool.length} transaksi menunggu`} onClick={() => onPick(id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onPick(id)} className="cursor-pointer outline-none">
            {mining && <circle r={44} fill="none" strokeWidth={3} className={`${styles.pulse} stroke-sky-400`} style={{ opacity: Math.min(0.9, 0.25 + node.hashPower / 10) }} />}
            {node.withhold && <circle r={47} fill="none" strokeWidth={2.5} strokeDasharray="5 4" className="stroke-red-500" />}
            {selected === id && <circle r={40} fill="none" strokeWidth={2.5} className="stroke-slate-900 dark:stroke-white" />}
            <circle r={34} style={{ fill: `hsl(${hue} 70% 62%)` }} className="stroke-slate-800" strokeWidth={2} />
            <text y={-4} textAnchor="middle" fontSize={17} fontWeight={800} className="fill-slate-900">
              {id}
            </text>
            <text y={13} textAnchor="middle" fontSize={11} fontWeight={600} className="fill-slate-900">
              #{tip.index}
            </text>
            <g transform="translate(0 52)">
              <text textAnchor="middle" fontSize={10.5} className="fill-slate-600 dark:fill-slate-300">
                {node.withhold ? "rahasia · " : ""}
                {node.mempool.length > 0 ? `${node.mempool.length} menunggu` : "mempool kosong"}
              </text>
            </g>
          </g>
        );
      })}

      {net.inFlight.map((m) => {
        const from = POS[m.from];
        const to = POS[m.to];
        const remaining = Math.max(0.2, m.deliverAt - net.tick) * tickMs;
        const done = (net.tick - m.sentAt) / Math.max(1, m.deliverAt - m.sentAt);
        // flights begin and end at the rim of the nodes so the letters stay readable
        const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
        const rim = 42 / length;
        const progress = rim + (1 - 2 * rim) * Math.min(0.95, done);
        const sx = from.x + (to.x - from.x) * progress;
        const sy = from.y + (to.y - from.y) * progress;
        const ex = to.x - (to.x - from.x) * rim;
        const ey = to.y - (to.y - from.y) * rim;
        const w = m.label.length * 5.6 + 12;
        return (
          <g key={m.id}>
            <animateMotion ref={startMotion} begin="indefinite" dur={`${remaining}ms`} fill="freeze" path={`M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`} />
            <rect x={-w / 2} y={-9} width={w} height={18} rx={9} className={KIND_TONE[m.kind]} strokeWidth={1.8} />
            <text textAnchor="middle" y={3.6} fontSize={9.5} fontWeight={700} className="fill-slate-800">
              {m.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
