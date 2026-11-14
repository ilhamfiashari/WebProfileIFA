"use client";

import type { DeviceId, Network } from "@/lib/labs/net-sim";
import { type ProtoMessage, ageOf } from "@/lib/labs/route-sim";
import { useEffect, useRef } from "react";

const CODE_TONE: Record<string, string> = {
  C: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100",
  S: "bg-amber-200 text-amber-900",
  R: "bg-violet-200 text-violet-900",
  O: "bg-cyan-200 text-cyan-900",
  B: "bg-rose-200 text-rose-900",
};
const PROTO_TONE: Record<ProtoMessage["proto"], string> = {
  RIP: "bg-violet-500",
  OSPF: "bg-cyan-500",
  BGP: "bg-rose-500",
};

/** The selected router's routing table, live, the way `show ip route` would list it. */
export function RibPanel({ net, device }: { net: Network; device: DeviceId }) {
  const d = net.devices[device];
  if (!d || d.kind !== "router") {
    return (
      <section className="rounded-md border border-border" aria-label="Tabel routing">
        <div className="border-b border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground">Tabel routing</div>
        <p className="px-3 py-3 text-xs text-muted-foreground">Pilih sebuah router (R1, R2, atau R3) di topologi atau di tab terminal untuk melihat tabel routingnya.</p>
      </section>
    );
  }
  return (
    <section className="rounded-md border border-border" aria-label={`Tabel routing ${d.id}`}>
      <div className="flex items-center justify-between border-b border-border bg-muted px-3 py-1.5">
        <h2 className="text-xs font-semibold text-foreground">Tabel routing {d.id}</h2>
        <span className="font-mono text-xs text-muted-foreground">{d.rib.length} rute</span>
      </div>
      <div className="max-h-56 overflow-auto">
        <table className="w-full min-w-[420px] text-left text-[12px]">
          <thead className="sticky top-0 bg-background text-[11px] text-muted-foreground">
            <tr>
              <th className="px-3 py-1 font-medium">Kode</th>
              <th className="px-2 py-1 font-medium">Jaringan</th>
              <th className="px-2 py-1 font-medium">[AD/metrik]</th>
              <th className="px-2 py-1 font-medium">Lewat</th>
              <th className="px-2 py-1 font-medium">Antarmuka</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-mono">
            {d.rib.map((e) => (
              <tr key={`${e.proto}-${e.net}-${e.prefix}-${e.nextHop}-${e.iface}`}>
                <td className="px-3 py-1">
                  <span className={`inline-block w-5 rounded text-center text-[11px] font-bold ${CODE_TONE[e.proto]}`}>{e.proto}</span>
                </td>
                <td className="px-2 py-1">
                  {e.net}/{e.prefix}
                </td>
                <td className="px-2 py-1 text-muted-foreground">
                  [{e.ad}/{e.metric}]
                </td>
                <td className="px-2 py-1">{e.nextHop ?? "langsung"}</td>
                <td className="px-2 py-1 text-muted-foreground" title={e.proto === "C" ? "terhubung langsung" : `dipasang ${ageOf(net, e.since)} yang lalu`}>
                  {e.iface.replace("GigabitEthernet", "Gi")}
                </td>
              </tr>
            ))}
            {d.rib.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-3 font-sans text-muted-foreground">
                  Belum ada rute. Nyalakan antarmuka dan beri alamat IP.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="border-t border-border px-3 py-1.5 text-[11px] text-muted-foreground">C terhubung langsung · S static · R RIP · O OSPF · B BGP</p>
    </section>
  );
}

/** Every routing message that crossed a cable, with what was inside it. */
export function ProtoPanel({
  messages,
  selectedId,
  onSelect,
  onClear,
}: {
  messages: ProtoMessage[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onClear: () => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const selected = messages.find((m) => m.id === selectedId) ?? null;
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);
  return (
    <section className="overflow-hidden rounded-md border border-border" aria-label="Pesan protokol routing">
      <div className="flex items-center justify-between border-b border-border bg-muted px-3 py-1.5">
        <h2 className="text-xs font-semibold text-foreground">Pesan protokol routing</h2>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-muted-foreground">{messages.length} pesan</span>
          <button type="button" onClick={onClear} disabled={messages.length === 0} className="text-xs text-muted-foreground underline disabled:no-underline disabled:opacity-40">
            Bersihkan
          </button>
        </div>
      </div>
      <div ref={list} className="max-h-44 overflow-auto">
        {messages.length === 0 ? (
          <p className="px-3 py-3 text-xs text-muted-foreground">Belum ada pesan. Konfigurasikan protokol di dua router yang bertetangga, atau cabut dan sambung kembali sebuah kabel.</p>
        ) : (
          <ul className="divide-y divide-border text-[12px]">
            {messages.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => onSelect(m.id)} className={`flex w-full items-center gap-2 px-3 py-1 text-left hover:bg-muted ${m.id === selectedId ? "bg-muted" : ""}`}>
                  <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${PROTO_TONE[m.proto]}`} aria-hidden="true" />
                  <span className="w-11 shrink-0 font-mono text-[11px] text-muted-foreground">{m.proto}</span>
                  <span className="w-20 shrink-0 font-mono">
                    {m.from}→{m.to}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{m.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {selected && (
        <div className="border-t border-border bg-background px-3 py-2 text-[12px] leading-relaxed">
          <div className="mb-1 font-semibold text-foreground">
            {selected.phaseTitle} · {selected.from} ({selected.fromPort.replace("GigabitEthernet", "Gi")}) → {selected.to} ({selected.toPort.replace("GigabitEthernet", "Gi")})
          </div>
          <ul className="space-y-0.5 text-muted-foreground">
            {selected.detail.map((line, i) => (
              <li key={`${selected.id}-${i}`} className="whitespace-pre font-mono text-[11.5px]">
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
