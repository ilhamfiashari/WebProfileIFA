"use client";

import { useEffect, useRef, useState } from "react";
import { ArchitecturePanel, type TabId } from "./ArchitecturePanel";
import { ChainPanel } from "./ChainPanel";
import { HashPanel } from "./HashPanel";
import { MerklePanel } from "./MerklePanel";
import { MiningPanel } from "./MiningPanel";
import { NetworkPanel } from "./NetworkPanel";
import { WalletPanel } from "./WalletPanel";

const TABS: { id: TabId; label: string; blurb: string }[] = [
  { id: "arsitektur", label: "Arsitektur", blurb: "Lima lapisan blockchain dan perjalanan satu transaksi, dengan tautan ke bagian yang bisa dicoba." },
  { id: "hash", label: "1. Hash", blurb: "SHA-256: satu sidik jari untuk data apa pun, dan efek longsor saat satu bit berubah." },
  { id: "rantai", label: "2. Blok dan rantai", blurb: "Ubah isi sebuah blok dan lihat rantai di sesudahnya rusak. Lalu hitung ongkos memperbaikinya." },
  { id: "merkle", label: "3. Merkle tree", blurb: "Satu akar mewakili semua transaksi, dan bukti keanggotaan hanya butuh log₂(n) hash." },
  { id: "mining", label: "4. Mining (PoW)", blurb: "Cari nonce sampai hash memenuhi target: sulit dicari, mudah diperiksa." },
  { id: "wallet", label: "5. Wallet dan tanda tangan", blurb: "Kunci, alamat, tanda tangan ECDSA, dan apa yang dilakukan node pada transaksi curang." },
  { id: "jaringan", label: "6. Jaringan P2P", blurb: "Enam node, mempool, fork, rantai terpanjang, serangan 51%, dan proof of stake." },
];

export default function BlockchainLab({ embed = false }: { embed?: boolean }) {
  const [tab, setTab] = useState<TabId>("arsitektur");
  const root = useRef<HTMLDivElement>(null);
  const current = TABS.find((t) => t.id === tab)!;

  useEffect(() => {
    if (!embed || !root.current || window.parent === window) return;
    const element = root.current;
    const report = () => window.parent.postMessage({ type: "lab-height", height: element.getBoundingClientRect().height }, window.location.origin);
    const observer = new ResizeObserver(report);
    observer.observe(element);
    report();
    return () => observer.disconnect();
  }, [embed]);

  return (
    <div ref={root} className={embed ? "p-3" : "mx-auto max-w-[1400px] p-4 md:p-6"}>
      {!embed && (
        <header className="mb-3">
          <h1 className="font-heading text-2xl text-foreground">Simulator Blockchain: dari Hash sampai Konsensus</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Algoritma yang sungguhan, dihitung di browser: SHA-256, pohon Merkle, tanda tangan ECDSA, proof of work, dan jaringan peer-to-peer dengan fork, serangan 51%, dan proof of stake.
          </p>
        </header>
      )}
      <div role="tablist" aria-label="Bagian simulator" className="flex flex-wrap overflow-hidden rounded-md border border-border">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`h-9 px-3 text-sm font-medium ${tab === t.id ? "bg-foreground text-background" : "bg-background text-foreground hover:bg-muted"}`}>
            {t.label}
          </button>
        ))}
      </div>
      <p className="mb-3 mt-2 max-w-4xl text-[13px] leading-relaxed text-muted-foreground">{current.blurb}</p>

      {tab === "arsitektur" && <ArchitecturePanel onGo={setTab} />}
      {tab === "hash" && <HashPanel />}
      {tab === "rantai" && <ChainPanel />}
      {tab === "merkle" && <MerklePanel />}
      {tab === "mining" && <MiningPanel />}
      {tab === "wallet" && <WalletPanel />}
      {tab === "jaringan" && <NetworkPanel />}

      <p className="mt-4 max-w-4xl text-xs leading-relaxed text-muted-foreground">
        Ini model belajar, bukan perangkat lunak untuk uang sungguhan: satu SHA-256 (Bitcoin memakai dua), header berbentuk teks, nonce tanda tangan yang deterministik, dan kesulitan tetap yang rendah. Semuanya berjalan di browser dan tidak ada yang dikirim ke luar halaman.
      </p>
    </div>
  );
}
