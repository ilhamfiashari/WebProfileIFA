"use client";

import { merkleLevels, merkleProof, sha256Hex, sha256OfHex, verifyProof } from "@/lib/labs/chain-engine";
import { useMemo, useState } from "react";
import { HashText, Note, Panel, buttonClass, inputClass } from "./bc-ui";

const START = ["Alice → Bob: 25", "Bob → Carol: 10", "Carol → Alice: 15", "Alice → Carol: 5", "Bob → Alice: 8", "Dave → Eve: 3"];

/** A Merkle tree you can edit: change one transaction and watch the change climb to the root, or pick one and see its inclusion proof. */
export function MerklePanel() {
  const [texts, setTexts] = useState<string[]>(START);
  const [selected, setSelected] = useState(0);

  const leaves = useMemo(() => texts.map(sha256Hex), [texts]);
  const original = useMemo(() => merkleLevels(START.slice(0, texts.length).map(sha256Hex)), [texts.length]);
  const levels = useMemo(() => merkleLevels(leaves), [leaves]);
  const index = Math.min(selected, leaves.length - 1);
  const root = levels[levels.length - 1][0];
  const proof = useMemo(() => merkleProof(leaves, index), [leaves, index]);
  const valid = verifyProof(leaves[index], proof, root);

  // which node of each level lies on the way from the chosen leaf to the root, and which is its sibling
  const path = levels.map((_, l) => Math.floor(index / 2 ** l));
  const sibling = levels.map((level, l) => {
    const i = path[l];
    return l === levels.length - 1 ? -1 : i % 2 === 0 ? Math.min(i + 1, level.length - 1) : i - 1;
  });

  const steps = useMemo(() => {
    const out: { from: string; step: (typeof proof)[number]; to: string }[] = [];
    let hash = leaves[index];
    for (const step of proof) {
      const next = sha256OfHex(step.side === "right" ? hash + step.hash : step.hash + hash);
      out.push({ from: hash, step, to: next });
      hash = next;
    }
    return out;
  }, [leaves, proof, index]);

  const changedAny = levels[levels.length - 1][0] !== original[original.length - 1]?.[0];
  const update = (i: number, value: string) => setTexts((t) => t.map((x, k) => (k === i ? value.slice(0, 40) : x)));

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-3">
        <Panel
          title="Pohon Merkle dari transaksi satu blok"
          aside={
            <span className={changedAny ? "font-semibold text-amber-700 dark:text-amber-300" : ""}>
              {changedAny ? "akar berubah dari aslinya" : "sama seperti aslinya"}
            </span>
          }
        >
          <div className="overflow-x-auto">
            <div className="min-w-[560px] space-y-2">
              {[...levels].reverse().map((level, r) => {
                const l = levels.length - 1 - r;
                return (
                  <div key={l} className="grid items-stretch gap-1.5" style={{ gridTemplateColumns: `repeat(${leaves.length}, minmax(0, 1fr))` }}>
                    {level.map((hash, i) => {
                      const onPath = path[l] === i;
                      const isSibling = sibling[l] === i && l < levels.length - 1;
                      const changed = original[l]?.[i] !== hash;
                      const start = i * 2 ** l + 1;
                      const span = Math.min(2 ** l, leaves.length - i * 2 ** l);
                      const tone = onPath ? "border-sky-500 bg-sky-500/10" : isSibling ? "border-emerald-500 bg-emerald-500/10" : changed ? "border-amber-500 bg-amber-400/15" : "border-border bg-background";
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => l === 0 && setSelected(i)}
                          style={{ gridColumn: `${start} / span ${span}` }}
                          className={`rounded-md border px-1.5 py-1 text-center ${tone} ${l === 0 ? "cursor-pointer" : "cursor-default"}`}
                          title={hash}
                          aria-label={l === levels.length - 1 ? `Akar Merkle ${hash}` : l === 0 ? `Transaksi ${i + 1}` : `Simpul tingkat ${l}`}
                        >
                          <div className="text-[10px] text-muted-foreground">{l === levels.length - 1 ? "akar (Merkle root)" : l === 0 ? `tx ${i + 1}` : `hash ${i + 1}`}</div>
                          <div className="font-mono text-[11.5px] text-foreground">{hash.slice(0, 8)}</div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-sky-500" />jalur dari transaksi terpilih ke akar</span>
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" />hash pendamping yang dibutuhkan bukti</span>
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-400" />berubah dari aslinya</span>
          </div>
          {leaves.length % 2 === 1 && <p className="mt-2 text-[12px] text-muted-foreground">Jumlah transaksi ganjil: hash terakhir di tiap tingkat digandakan supaya bisa dipasangkan, seperti di Bitcoin.</p>}
        </Panel>
        <Panel
          title="Transaksi (ubah teksnya)"
          aside={
            <span className="flex gap-2">
              <button type="button" className="underline disabled:no-underline disabled:opacity-40" disabled={texts.length >= 8} onClick={() => setTexts((t) => [...t, `Transaksi baru ${t.length + 1}`])}>
                tambah
              </button>
              <button type="button" className="underline disabled:no-underline disabled:opacity-40" disabled={texts.length <= 2} onClick={() => setTexts((t) => t.slice(0, -1))}>
                kurangi
              </button>
              <button type="button" className="underline" onClick={() => setTexts(START)}>
                reset
              </button>
            </span>
          }
        >
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {texts.map((t, i) => (
              <li key={i} className="flex items-center gap-2">
                <button type="button" onClick={() => setSelected(i)} className={`h-8 w-8 shrink-0 rounded-md border text-xs ${i === index ? "border-sky-500 bg-sky-500/10 font-bold" : "border-border"}`} aria-label={`Pilih transaksi ${i + 1}`}>
                  {i + 1}
                </button>
                <input value={t} onChange={(e) => update(i, e.target.value)} className={`${inputClass} h-8 min-w-0 flex-1`} aria-label={`Teks transaksi ${i + 1}`} />
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <Panel title={`Bukti keanggotaan transaksi ${index + 1}`} aside={<span className={valid ? "font-semibold text-emerald-600 dark:text-emerald-400" : "font-semibold text-red-600"}>{valid ? "✓ terbukti ada di blok" : "✗ gagal"}</span>}>
          <p className="mb-2 text-[13px] text-muted-foreground">
            Untuk membuktikan satu transaksi ada di blok, kita tidak perlu seluruh transaksi: cukup {proof.length} hash pendamping (log₂ dari {leaves.length} dibulatkan ke atas), lalu hitung naik sampai ke akar yang tercatat di header blok.
          </p>
          <div className="mb-2">
            <div className="text-[11px] text-muted-foreground">hash transaksi: SHA-256(“{texts[index]}”)</div>
            <HashText hash={leaves[index]} zeros={false} />
          </div>
          <ol className="space-y-2">
            {steps.map((s, i) => (
              <li key={i} className="rounded-md border border-border p-2">
                <div className="text-[11px] text-muted-foreground">
                  langkah {i + 1}: gabung dengan pendamping di <b>{s.step.side === "right" ? "kanan" : "kiri"}</b>
                </div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-300">pendamping: <span className="font-mono">{s.step.hash.slice(0, 16)}…</span></div>
                <div className="text-[11px] text-muted-foreground">
                  hasil: <span className="font-mono text-foreground">{s.to.slice(0, 16)}…</span>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-2 text-[12px]">
            <span className="text-muted-foreground">akar di header blok: </span>
            <span className="font-mono">{root.slice(0, 16)}…</span>
            <span className={valid ? " text-emerald-600" : " text-red-600"}>{valid ? " = cocok" : " ≠ tidak cocok"}</span>
          </div>
        </Panel>
        <Note>Dompet ringan (light client) memakai bukti ini: mereka hanya menyimpan header blok yang kecil, lalu meminta bukti Merkle dari node penuh untuk transaksi yang mereka pedulikan, tanpa mengunduh seluruh blok.</Note>
        <button type="button" className={buttonClass} onClick={() => update(index, `${texts[index]} (diubah)`)}>
          Ubah transaksi {index + 1} dan lihat akar berubah
        </button>
      </div>
    </div>
  );
}
