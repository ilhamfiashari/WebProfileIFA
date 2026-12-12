"use client";

import { formatVlanList } from "@/lib/labs/net-cli";
import { type Device, type DeviceId, type Network, type SimEvent, abbr, networkOf, prefixOf } from "@/lib/labs/net-sim";
import type { ProtoMessage } from "@/lib/labs/route-sim";
import { startMotion } from "@/lib/labs/svg-motion";
import styles from "./VlanLab.module.css";

type Point = { x: number; y: number };

const VLAN_STYLE: Record<number, string> = {
  10: "fill-sky-100 stroke-sky-500 text-sky-800",
  20: "fill-amber-100 stroke-amber-500 text-amber-800",
};

function DeviceIcon({ device }: { device: Device }) {
  if (device.kind === "pc") {
    return (
      <g>
        <rect x={-27} y={-28} width={54} height={36} rx={4} className="fill-slate-600 stroke-slate-800 dark:fill-slate-500" strokeWidth={2} />
        <rect x={-22} y={-23} width={44} height={26} rx={1.5} className="fill-sky-200 dark:fill-sky-900" />
        <path d="M-12 -12h24M-12 -5h16" className="stroke-sky-500" strokeWidth={2} strokeLinecap="round" />
        <rect x={-7} y={8} width={14} height={6} className="fill-slate-500" />
        <rect x={-22} y={14} width={44} height={7} rx={2} className="fill-slate-400 stroke-slate-600 dark:fill-slate-600" strokeWidth={1.5} />
      </g>
    );
  }
  const arrows = (
    <g className="stroke-white" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M-22 -4h44M16 -10l6 6-6 6" />
      <path d="M22 6h-44M-16 0l-6 6 6 6" />
    </g>
  );
  if (device.kind === "router") {
    return (
      <g>
        <circle r={32} className="fill-sky-600 stroke-sky-900" strokeWidth={2.5} />
        <g className="stroke-white" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M-18 0h36M12 -6l6 6-6 6M-12 -6l-6 6 6 6" />
          <path d="M0 -18v36M-6 -12l6 -6 6 6M-6 12l6 6 6-6" />
        </g>
      </g>
    );
  }
  return (
    <g>
      <rect x={-46} y={-22} width={92} height={44} rx={7} className={`${device.layer3 ? "fill-indigo-600 stroke-indigo-900" : "fill-sky-600 stroke-sky-900"}`} strokeWidth={2.5} />
      {device.layer3 && <rect x={-46} y={-22} width={92} height={9} rx={5} className="fill-amber-400" />}
      {arrows}
      {device.layer3 && (
        <text y={-14.5} textAnchor="middle" fontSize={8.5} fontWeight={800} className="fill-slate-900">
          LAYER 3
        </text>
      )}
    </g>
  );
}

function along(a: Point, b: Point, distance: number): Point {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: a.x + ((b.x - a.x) / d) * distance, y: a.y + ((b.y - a.y) / d) * distance };
}

const PARALLEL_GAP = 26;

/** Sideways shift of a link, so that two cables between the same pair of devices are drawn side by side. */
function linkOffset(net: Network, linkId: string | number): number {
  const link = net.links.find((l) => l.id === linkId);
  if (!link) return 0;
  const same = net.links.filter((l) => (l.a.dev === link.a.dev && l.b.dev === link.b.dev) || (l.a.dev === link.b.dev && l.b.dev === link.a.dev));
  return (same.indexOf(link) - (same.length - 1) / 2) * PARALLEL_GAP;
}

function shift(a: Point, b: Point, offset: number): [Point, Point] {
  const nx = -(b.y - a.y);
  const ny = b.x - a.x;
  const len = Math.hypot(nx, ny) || 1;
  const dx = (nx / len) * offset;
  const dy = (ny / len) * offset;
  return [
    { x: a.x + dx, y: a.y + dy },
    { x: b.x + dx, y: b.y + dy },
  ];
}

function Envelope({ event, from, to, ms, offset }: { event: SimEvent; from: Point; to: Point; ms: number; offset: number }) {
  const [shiftedFrom, shiftedTo] = shift(from, to, offset);
  const start = along(shiftedFrom, shiftedTo, 40);
  const end = along(shiftedTo, shiftedFrom, 40);
  const tone = !event.ok
    ? "fill-red-100 stroke-red-600"
    : event.outcome === "ignore"
      ? "fill-slate-100 stroke-slate-400"
      : event.type === "ARP"
        ? "fill-amber-100 stroke-amber-500"
        : "fill-emerald-100 stroke-emerald-600";
  const chip = event.tag;
  return (
    <g>
      <g>
        <animateMotion ref={startMotion} dur={`${ms}ms`} begin="indefinite" fill="freeze" path={`M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`} />
        <rect x={-14} y={-10} width={28} height={20} rx={3} className={tone} strokeWidth={2} />
        <path d="M-14 -10l14 11 14-11" fill="none" className={tone.split(" ")[1]} strokeWidth={1.6} />
        <g transform="translate(0 -20)">
          <rect x={-(chip.length * 3.1 + 6)} y={-9} width={chip.length * 6.2 + 12} height={15} rx={4} className="fill-background stroke-border" />
          <text textAnchor="middle" y={2} fontSize={10.5} fontWeight={600} className="fill-foreground">
            {chip}
          </text>
        </g>
      </g>
    </g>
  );
}

const PROTO_TONE: Record<ProtoMessage["proto"], string> = {
  RIP: "fill-violet-100 stroke-violet-600",
  OSPF: "fill-cyan-100 stroke-cyan-600",
  BGP: "fill-rose-100 stroke-rose-600",
};

/** A routing-protocol message on its way along a cable. */
function ProtoFlyer({ message, from, to, ms, offset }: { message: ProtoMessage; from: Point; to: Point; ms: number; offset: number }) {
  const [shiftedFrom, shiftedTo] = shift(from, to, offset);
  const start = along(shiftedFrom, shiftedTo, 44);
  const end = along(shiftedTo, shiftedFrom, 44);
  const tone = PROTO_TONE[message.proto];
  const width = message.label.length * 6.4 + 14;
  return (
    <g>
      <animateMotion ref={startMotion} dur={`${ms}ms`} begin="indefinite" fill="freeze" path={`M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`} />
      <rect x={-width / 2} y={-10} width={width} height={20} rx={10} className={tone} strokeWidth={2} />
      <text textAnchor="middle" y={3.8} fontSize={10.5} fontWeight={700} className="fill-slate-800">
        {message.label}
      </text>
    </g>
  );
}

export function VlanTopology({
  net,
  scenario,
  flying,
  stepKey,
  flightMs,
  active,
  onPick,
  drops,
  variant = "vlan",
  proto = [],
  onToggleLink,
}: {
  net: Network;
  scenario: { layout: Record<DeviceId, Point>; width: number; height: number };
  flying: SimEvent[];
  stepKey: number;
  flightMs: number;
  active: DeviceId;
  onPick: (id: DeviceId) => void;
  drops: DeviceId[];
  variant?: "vlan" | "routing";
  proto?: ProtoMessage[];
  onToggleLink?: (linkId: string) => void;
}) {
  const pos = scenario.layout;
  const vlanOfPc = (pc: Device): number | null => {
    if (pc.kind !== "pc") return null;
    const link = net.links.find((l) => l.a.dev === pc.id || l.b.dev === pc.id);
    if (!link) return null;
    const far = link.a.dev === pc.id ? link.b : link.a;
    const sw = net.devices[far.dev];
    if (sw.kind !== "switch") return null;
    return net.effectiveMode(sw, far.port) === "access" ? sw.ports[far.port].accessVlan : null;
  };

  return (
    <svg viewBox={`0 0 ${scenario.width} ${scenario.height}`} role="img" aria-label="Topologi jaringan" className={`${styles.grid} block h-auto w-full rounded-md border border-border bg-slate-50 dark:bg-slate-900/60`}>
      {/* links */}
      {net.links.map((link) => {
        const offset = linkOffset(net, link.id);
        const [a, b] = shift(pos[link.a.dev], pos[link.b.dev], offset);
        const devA = net.devices[link.a.dev];
        const devB = net.devices[link.b.dev];
        const up = net.linkUp(link.a.dev, link.a.port);
        const trunk =
          variant === "vlan" &&
          ((devA.kind === "switch" && devB.kind !== "pc" && net.effectiveMode(devA, link.a.port) === "trunk") ||
          (devB.kind === "switch" && devA.kind !== "pc" && net.effectiveMode(devB, link.b.port) === "trunk"));
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const nx = -(b.y - a.y);
        const ny = b.x - a.x;
        const len = Math.hypot(nx, ny) || 1;
        // switches and routers carry a caption under the icon, so their port labels sit further out
        const label = (port: string, from: Point, to: Point, device: Device) => {
          const p = along(from, to, device.kind === "pc" ? 62 : 84);
          const side = offset === 0 ? 1 : Math.sign(offset);
          return { x: p.x + (nx / len) * 11 * side, y: p.y + (ny / len) * 11 * side, text: abbr(port) };
        };
        const routed = variant === "routing" && devA.kind === "router" && devB.kind === "router";
        const tail = (dev: Device, port: string) => (variant === "routing" && dev.kind === "router" && dev.ifaces[port]?.ip ? ` .${dev.ifaces[port].ip!.split(".")[3]}` : "");
        const la = label(`${link.a.port}`, a, b, devA);
        const lb = label(`${link.b.port}`, b, a, devB);
        la.text += tail(devA, link.a.port);
        lb.text += tail(devB, link.b.port);
        const ifA = devA.kind === "router" ? devA.ifaces[link.a.port] : null;
        const subnet = ifA?.ip && ifA.mask ? `${networkOf(ifA.ip, ifA.mask)}/${prefixOf(ifA.mask)}` : "";
        const dotA = along(a, b, 46);
        const dotB = along(b, a, 46);
        let trunkText = "";
        if (trunk) {
          const sw = devA.kind === "switch" && net.effectiveMode(devA, link.a.port) === "trunk" ? devA : (devB as Extract<Device, { kind: "switch" }>);
          const port = sw === devA ? link.a.port : link.b.port;
          trunkText = `trunk 802.1Q · VLAN ${formatVlanList(net.activeVlans(sw, port))}`;
        }
        return (
          <g key={link.id}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={up ? (trunk ? "stroke-slate-800 dark:stroke-slate-300" : "stroke-slate-600 dark:stroke-slate-400") : "stroke-slate-400"} strokeWidth={trunk ? 4 : 2.5} strokeDasharray={up ? undefined : "6 6"} />
            {[la, lb].map((l, i) => (
              <text key={i === 0 ? "port-a" : "port-b"} x={l.x} y={l.y} textAnchor="middle" fontSize={10.5} className="fill-slate-600 dark:fill-slate-300">
                {l.text}
              </text>
            ))}
            {[dotA, dotB].map((d, i) => (
              <circle key={i === 0 ? "a" : "b"} cx={d.x} cy={d.y} r={4.5} className={`${up ? "fill-emerald-500" : "fill-red-500"} stroke-white dark:stroke-slate-900`} strokeWidth={1.5} />
            ))}
            {routed && (
              <g
                transform={`translate(${mid.x} ${mid.y})`}
                role="button"
                tabIndex={0}
                aria-label={link.cut ? `Sambungkan kembali kabel ${devA.id} ke ${devB.id}` : `Cabut kabel ${devA.id} ke ${devB.id}`}
                onClick={() => onToggleLink?.(link.id)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onToggleLink?.(link.id)}
                className="cursor-pointer outline-none"
              >
                <title>{link.cut ? "Klik untuk menyambung kembali kabel" : "Klik untuk mencabut kabel"}</title>
                <rect x={-47} y={-11} width={94} height={22} rx={11} className={link.cut ? "fill-red-100 stroke-red-500" : "fill-white stroke-slate-400 dark:fill-slate-800"} strokeWidth={1.5} />
                <text textAnchor="middle" y={4} fontSize={10.5} fontWeight={600} className={link.cut ? "fill-red-700" : "fill-slate-700 dark:fill-slate-200"}>
                  {link.cut ? "✖ terputus" : `${subnet} ✂`}
                </text>
              </g>
            )}
            {trunk && (
              <g transform={`translate(${mid.x + (nx / len) * 26} ${mid.y + (ny / len) * 26})`}>
                <rect x={-(trunkText.length * 2.9 + 8)} y={-11} width={trunkText.length * 5.8 + 16} height={20} rx={10} className="fill-slate-800 dark:fill-slate-200" />
                <text textAnchor="middle" y={3.5} fontSize={10.5} fontWeight={700} className="fill-white dark:fill-slate-900">
                  {trunkText}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* devices */}
      {Object.values(net.devices).map((device) => {
        const p = pos[device.id];
        const vlan = variant === "vlan" ? vlanOfPc(device) : null;
        const isActive = active === device.id;
        return (
          <g
            key={device.id}
            transform={`translate(${p.x} ${p.y})`}
            role="button"
            tabIndex={0}
            aria-label={`Buka terminal ${device.hostname}`}
            onClick={() => onPick(device.id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onPick(device.id)}
            className="cursor-pointer outline-none"
          >
            {isActive && <circle r={52} className="fill-sky-400/15 stroke-sky-500" strokeWidth={2} strokeDasharray="5 5" />}
            <DeviceIcon device={device} />
            <text y={device.kind === "pc" ? 42 : 46} textAnchor="middle" fontSize={13} fontWeight={700} className="fill-foreground">
              {device.hostname === "Switch" || device.hostname === "Router" ? device.id : device.hostname}
            </text>
            {device.kind === "pc" && (
              <text y={57} textAnchor="middle" fontSize={11} className="fill-muted-foreground">
                {device.ip ? `${device.ip}/${device.mask.split(".").reduce((n, o) => n + Number(o).toString(2).replace(/0/g, "").length, 0)}` : "IP belum diatur"}
              </text>
            )}
            {device.kind === "switch" && variant === "vlan" && (
              <text y={60} textAnchor="middle" fontSize={10.5} className="fill-muted-foreground">
                {device.layer3 ? "multilayer switch" : "switch layer 2"}
              </text>
            )}
            {device.kind === "router" && (
              <text y={60} textAnchor="middle" fontSize={10.5} className="fill-muted-foreground">
                router
              </text>
            )}
            {vlan !== null && (
              <g transform="translate(0 -44)">
                <rect x={-26} y={-10} width={52} height={19} rx={9.5} className={`${VLAN_STYLE[vlan]?.split(" ").slice(0, 2).join(" ") ?? "fill-slate-100 stroke-slate-400"}`} strokeWidth={1.5} />
                <text textAnchor="middle" y={3.5} fontSize={10.5} fontWeight={700} className="fill-slate-800">
                  VLAN {vlan}
                </text>
              </g>
            )}
            {drops.includes(device.id) && (
              <g className={styles.drop} transform="translate(30 -30)">
                <circle r={12} className="fill-red-600" />
                <path d="M-5 -5l10 10M5 -5l-10 10" className="stroke-white" strokeWidth={3} strokeLinecap="round" />
              </g>
            )}
          </g>
        );
      })}

      {/* routing messages in flight */}
      {proto.map((message) => {
        const link = net.links.find((l) => (l.a.dev === message.from && l.a.port === message.fromPort) || (l.b.dev === message.from && l.b.port === message.fromPort));
        return <ProtoFlyer key={`${stepKey}-p${message.id}`} message={message} from={pos[message.from]} to={pos[message.to]} ms={flightMs} offset={link ? linkOffset(net, link.id) : 0} />;
      })}

      {/* PDUs in flight */}
      {flying.map((event) => {
        const link = net.links.find((l) => (l.a.dev === event.from && l.a.port === event.fromPort) || (l.b.dev === event.from && l.b.port === event.fromPort));
        return <Envelope key={`${stepKey}-${event.id}`} event={event} from={pos[event.from]} to={pos[event.at]} ms={flightMs} offset={link ? linkOffset(net, link.id) : 0} />;
      })}
    </svg>
  );
}
