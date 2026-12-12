"use client";

import { bitDifference, sha256Hex } from "@/lib/labs/chain-engine";
import { useMemo, useState } from "react";
import { HashText, Note, Panel, buttonClass, inputClass } from "./bc-ui";

const PRESETS = ["Halo blockchain", "Alice membayar Bob 10 koin", "a", ""];

/** SHA-256 as a playground: type anything, change a single character, watch how many bits flip. */
export function HashPanel() {
  const [text, setText] = useState("Halo blockchain");
  const [other, setOther] = useState("Halo blockchaiN");
  const a = useMemo(() => sha256Hex(text), [text]);
  const b = useMemo(() => sha256Hex(other), [other]);
  const diff = useMemo(() => bitDifference(a, b), [a, b]);

  const bits = useMemo(() => {
    const cells: boolean[] = [];
    for (let i = 0; i < 64; i += 1) {
      const x = Number.parseInt(a[i], 16) ^ Number.parseInt(b[i], 16);
      for (let k = 3; k >= 0; k -= 1) cells.push(((x >> k) & 1) === 1);
    }
    return cells;
  }, [a, b]);

  const flipOne = () => {
    const i = Math.max(0, text.length - 1);
    const next = text.length === 0 ? "a" : text.slice(0, i) + String.fromCharCode(text.charCodeAt(i) ^ 1) + text.slice(i + 1);
    setOther(next);
  };

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <Panel title="1. Masukan (apa saja, sepanjang apa saja)">
          <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 2000))} rows={3} className={`${inputClass} h-auto w-full py-2 font-mono`} aria-label="Teks masukan" />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => setText(p)} className="rounded-full border border-border px-2.5 py-1 text-xs hover:bg-muted">
                {p === "" ? "(kosong)" : p}
              </button>
            ))}
          </div>
          <div className="mt-3 text-xs text-muted-foreground">
            {new TextEncoder().encode(text).length} byte masuk → selalu <b className="text-foreground">32 byte (64 digit hex)</b> keluar
          </div>
        </Panel>
        <Panel title="2. Keluaran SHA-256">
          <HashText hash={a} zeros={false} className="text-[13px]" />
          <div className="mt-3">
            <Note>
              Masukan yang sama selalu memberi hash yang sama (deterministik), tetapi tidak ada cara menebak masukan dari hash selain mencoba satu per satu (satu arah). Tabrakan, dua masukan dengan hash sama, belum pernah ditemukan.
            </Note>
          </div>
        </Panel>
      </div>

      <Panel title="3. Efek longsor: ubah satu huruf" aside={<span className="font-mono">{diff}/256 bit berbeda ({Math.round((diff / 256) * 100)}%)</span>}>
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <input value={other} onChange={(e) => setOther(e.target.value.slice(0, 2000))} className={`${inputClass} min-w-0 flex-1 font-mono`} aria-label="Teks pembanding" />
            <button type="button" onClick={flipOne} className={buttonClass} title="Membalik satu bit pada huruf terakhir masukan di atas">
              Ubah 1 bit
            </button>
          </div>
          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">hash masukan 1</div>
            <HashText hash={a} against={b} zeros={false} />
          </div>
          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">hash masukan 2 (digit yang berbeda ditandai)</div>
            <HashText hash={b} against={a} zeros={false} />
          </div>
          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">256 bit hash: kotak oranye = bit yang berubah</div>
            <div className="grid grid-cols-[repeat(32,minmax(0,1fr))] gap-[2px]" role="img" aria-label={`${diff} dari 256 bit berbeda`}>
              {bits.map((changed, i) => (
                <span key={i} className={`aspect-square rounded-[2px] ${changed ? "bg-amber-400" : "bg-muted"}`} />
              ))}
            </div>
          </div>
          <Note>
            Mengubah satu bit saja membalik kira-kira separuh bit hash, dan tidak ada pola yang bisa ditebak. Inilah yang membuat sidik jari blok tidak bisa disesuaikan sedikit demi sedikit: penambang hanya bisa mencoba lagi dari awal.
          </Note>
        </div>
      </Panel>
    </div>
  );
}
