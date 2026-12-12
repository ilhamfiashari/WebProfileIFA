"use client";

import { frameBytes, describeFrame, hexdump } from "@/lib/labs/net-wire";
import type { Network, SimEvent } from "@/lib/labs/net-sim";
import { useEffect, useRef, useState } from "react";
import styles from "./VlanLab.module.css";

function nameOf(net: Network, id: string) {
  const d = net.devices[id];
  return d.kind === "pc" ? d.hostname : d.id;
}

function Swatch({ event }: { event: SimEvent }) {
  const tone = !event.ok ? "bg-red-500" : event.outcome === "ignore" ? "bg-slate-400" : event.type === "ARP" ? "bg-amber-400" : "bg-emerald-500";
  return <span className={`inline-block h-3 w-3 rounded-[3px] ${tone}`} aria-hidden="true" />;
}

export function VlanSim({
  net,
  events,
  selectedId,
  onSelect,
}: {
  net: Network;
  events: SimEvent[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const [tab, setTab] = useState<"steps" | "fields" | "hex">("steps");
  const list = useRef<HTMLDivElement>(null);
  const selected = events.find((e) => e.id === selectedId) ?? null;

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [events.length]);

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-md border border-border">
        <div className="flex items-center justify-between border-b border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground">
          <span>Event list</span>
          <span className="font-normal text-muted-foreground">{events.length} event</span>
        </div>
        <div ref={list} className="max-h-60 overflow-auto">
          <table className="w-full min-w-[430px] border-collapse text-left text-[12px]">
            <thead className="sticky top-0 bg-background text-muted-foreground">
              <tr className="border-b border-border">
                <th className="w-8 px-2 py-1 font-normal">Vis.</th>
                <th className="px-2 py-1 font-normal">Waktu (s)</th>
                <th className="px-2 py-1 font-normal">Dari</th>
                <th className="px-2 py-1 font-normal">Ke</th>
                <th className="px-2 py-1 font-normal">Tipe</th>
                <th className="px-2 py-1 font-normal">Info</th>
              </tr>
            </thead>
            <tbody>
              {events.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-2 py-6 text-center text-muted-foreground">
                    Belum ada paket. Jalankan ping dari terminal salah satu PC, atau klik salah satu tombol ping di atas.
                  </td>
                </tr>
              )}
              {events.map((event) => (
                <tr
                  key={event.id}
                  onClick={() => onSelect(event.id)}
                  className={`cursor-pointer border-b border-border/60 align-top ${styles.rowIn} ${event.id === selectedId ? "bg-sky-100 dark:bg-sky-400/15" : "hover:bg-muted/60"}`}
                >
                  <td className="px-2 py-1">
                    <Swatch event={event} />
                  </td>
                  <td className="whitespace-nowrap px-2 py-1 font-mono">{event.time.toFixed(3)}</td>
                  <td className="px-2 py-1">{nameOf(net, event.from)}</td>
                  <td className="px-2 py-1 font-semibold">{nameOf(net, event.at)}</td>
                  <td className="px-2 py-1">{event.type}</td>
                  <td className={`px-2 py-1 ${event.ok ? "" : "text-red-700 dark:text-red-300"}`}>{event.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="overflow-hidden rounded-md border border-border">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-muted px-3 py-1.5">
          <span className="truncate text-xs font-semibold text-foreground">
            {selected ? `PDU di ${nameOf(net, selected.at)} · ${selected.type} · port ${selected.atPort.replace("FastEthernet", "Fa").replace("GigabitEthernet", "Gi")}` : "Informasi PDU"}
          </span>
          <div role="tablist" aria-label="Tampilan PDU" className="flex shrink-0 overflow-hidden rounded border border-border text-xs">
            {(
              [
                ["steps", "Penjelasan"],
                ["fields", "Header"],
                ["hex", "Hex"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`px-2.5 py-1 ${tab === id ? "bg-foreground text-background" : "bg-background text-foreground"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="max-h-72 overflow-auto p-3">
          {!selected && <p className="text-[13px] text-muted-foreground">Klik satu baris pada event list untuk melihat apa yang dilakukan perangkat terhadap paket itu.</p>}
          {selected && tab === "steps" && (
            <ol className="flex flex-col gap-1.5 text-[13px] leading-relaxed text-foreground">
              {selected.steps.map((step, i) => (
                <li key={step.slice(0, 40) + i} className={step.startsWith("  →") ? "pl-5 font-mono text-[12px] text-muted-foreground" : ""}>
                  {step.startsWith("  →") ? step : `${i + 1}. ${step}`}
                </li>
              ))}
              <li className={`mt-1 rounded px-2 py-1 text-[12px] font-semibold ${selected.ok ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-200" : "bg-red-50 text-red-800 dark:bg-red-400/10 dark:text-red-200"}`}>
                {selected.ok ? "Hasil: " : "Hasil: dibuang. "}
                {selected.summary}
              </li>
            </ol>
          )}
          {selected && tab === "fields" && (
            <div className="flex flex-col gap-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Frame yang diterima</p>
              {describeFrame(selected.frame).map((group) => (
                <div key={group.title}>
                  <h4 className="text-xs font-semibold text-foreground">{group.title}</h4>
                  <dl className="mt-1 grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-3 gap-y-0.5 font-mono text-[12px]">
                    {group.rows.map((row, i) => (
                      <div key={row.name + i} className="contents">
                        <dt className="text-muted-foreground">{row.name}</dt>
                        <dd className="break-words text-foreground">
                          {row.value}
                          {row.note && <span className="font-sans text-muted-foreground"> · {row.note}</span>}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
              {selected.out.length > 0 && (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Frame yang dikirim keluar</p>
                  <ul className="mt-1 font-mono text-[12px] text-foreground">
                    {selected.out.map((frame, i) => (
                      <li key={`${frame.dst}-${frame.vlan}-${i}`}>
                        {frame.src} → {frame.dst} · {frame.vlan === null ? "tanpa tag" : `802.1Q VLAN ${frame.vlan}`}
                        {frame.ip ? ` · TTL ${frame.ip.ttl}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          {selected && tab === "hex" && (
            <div>
              <p className="mb-1 text-[11px] text-muted-foreground">Frame yang diterima, {frameBytes(selected.frame).length} byte (tanpa FCS)</p>
              <pre className="font-mono text-[11px] leading-5 text-foreground">{hexdump(frameBytes(selected.frame)).join("\n")}</pre>
              {selected.frame.vlan !== null && <p className="mt-1 text-[11px] text-muted-foreground">Byte 13–16 (81 00 00 {selected.frame.vlan.toString(16).padStart(2, "0")}) adalah tag 802.1Q: TPID 0x8100 dan VLAN {selected.frame.vlan}.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
