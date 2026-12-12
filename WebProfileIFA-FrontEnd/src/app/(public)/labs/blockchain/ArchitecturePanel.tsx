"use client";

import { useState } from "react";
import { Note, Panel, buttonClass } from "./bc-ui";

export type TabId = "arsitektur" | "hash" | "rantai" | "merkle" | "mining" | "wallet" | "jaringan";

const LAYERS: { id: string; title: string; subtitle: string; tab: TabId; tone: string; does: string; data: string; algo: string; breaks: string }[] = [
  {
    id: "app",
    title: "Aplikasi dan dompet",
    subtitle: "tempat pengguna memegang kunci",
    tab: "wallet",
    tone: "border-sky-500 bg-sky-500/10",
    does: "Membuat pasangan kunci, menyusun transaksi, dan menandatanganinya dengan kunci privat. Dompet tidak menyimpan koin; ia menyimpan kunci yang membuktikan siapa pemilik koin di buku besar.",
    data: "kunci privat (256 bit), kunci publik, alamat",
    algo: "ECDSA pada kurva secp256k1; alamat dari SHA-256 kunci publik",
    breaks: "kunci privat bocor atau hilang: tidak ada yang bisa memulihkannya",
  },
  {
    id: "net",
    title: "Jaringan peer-to-peer",
    subtitle: "node yang saling bergosip",
    tab: "jaringan",
    tone: "border-cyan-500 bg-cyan-500/10",
    does: "Setiap node menerima transaksi dan blok dari tetangganya, memeriksanya sendiri, lalu meneruskannya. Tidak ada server pusat; setiap node menyimpan salinan penuh dan mempool berisi transaksi yang menunggu.",
    data: "daftar tetangga, mempool, salinan rantai",
    algo: "gosip (flooding) dengan penolakan duplikat; transaksi dan blok diverifikasi sebelum diteruskan",
    breaks: "latensi membuat node sementara berbeda pendapat, itulah asal fork",
  },
  {
    id: "consensus",
    title: "Konsensus",
    subtitle: "siapa yang berhak menambah blok",
    tab: "mining",
    tone: "border-violet-500 bg-violet-500/10",
    does: "Seluruh node harus sepakat blok mana yang berikutnya tanpa saling percaya. Proof of Work memilih lewat siapa yang pertama menemukan nonce; proof of stake memilih lewat undian berbobot stake. Kalau ada dua rantai, yang terpanjang yang sah menang.",
    data: "nonce, target kesulitan, stake validator",
    algo: "Proof of Work (cari hash di bawah target), Proof of Stake (undian berbobot), aturan rantai terpanjang",
    breaks: "satu pihak menguasai lebih dari separuh daya hash (serangan 51%) atau separuh stake",
  },
  {
    id: "data",
    title: "Struktur data",
    subtitle: "blok, rantai, dan keadaan saldo",
    tab: "rantai",
    tone: "border-emerald-500 bg-emerald-500/10",
    does: "Transaksi dikelompokkan ke blok. Header blok memuat hash blok sebelumnya dan Merkle root dari transaksinya, sehingga mengubah satu transaksi lama mengubah semua hash sesudahnya. Saldo setiap akun adalah hasil memutar ulang semua transaksi dari genesis.",
    data: "header (prevHash, Merkle root, waktu, kesulitan, nonce), daftar transaksi, state akun",
    algo: "pohon Merkle dengan bukti keanggotaan; validasi blok dan rantai",
    breaks: "mengubah data lama: hash tidak cocok dan pekerjaan penambangan harus diulang",
  },
  {
    id: "crypto",
    title: "Kriptografi",
    subtitle: "dasar dari semuanya",
    tab: "hash",
    tone: "border-amber-500 bg-amber-400/10",
    does: "Fungsi hash memberi sidik jari ukuran tetap untuk data apa pun dan mustahil dibalik. Tanda tangan digital membuktikan bahwa pemilik kunci menyetujui persis data itu, tanpa membuka kuncinya.",
    data: "hash 256 bit, tanda tangan (r, s)",
    algo: "SHA-256, ECDSA secp256k1",
    breaks: "tabrakan hash atau pemecahan logaritma diskret (belum ada yang praktis)",
  },
];

const FLOW: { n: number; text: string; tab: TabId }[] = [
  { n: 1, text: "Dompet menyusun transaksi dan menandatanganinya dengan kunci privat", tab: "wallet" },
  { n: 2, text: "Node pertama memeriksa tanda tangan, nonce, dan saldo, lalu menyimpannya di mempool", tab: "wallet" },
  { n: 3, text: "Node menyiarkan transaksi ke tetangga; tiap tetangga memeriksa ulang dan meneruskan", tab: "jaringan" },
  { n: 4, text: "Penambang memilih transaksi dari mempool dan menyusun blok dengan Merkle root-nya", tab: "merkle" },
  { n: 5, text: "Penambang mencari nonce sampai hash header di bawah target (atau validator diundi di PoS)", tab: "mining" },
  { n: 6, text: "Blok disiarkan; setiap node memverifikasi hash, tautan, Merkle root, dan semua transaksi", tab: "rantai" },
  { n: 7, text: "Blok masuk ke rantai tiap node; transaksi keluar dari mempool; saldo diperbarui", tab: "jaringan" },
  { n: 8, text: "Blok baru menumpuk di atasnya; makin dalam, makin mahal dibatalkan. Jika terjadi fork, rantai terpanjang menang", tab: "jaringan" },
];

/** The layers of a blockchain and the journey of one transaction through them, each linked to the tab where it can be tried. */
export function ArchitecturePanel({ onGo }: { onGo: (tab: TabId) => void }) {
  const [open, setOpen] = useState("app");
  const layer = LAYERS.find((l) => l.id === open)!;
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <Panel title="Lima lapisan (klik untuk melihat isinya)">
          <ul className="space-y-2">
            {LAYERS.map((l, i) => (
              <li key={l.id}>
                <button type="button" onClick={() => setOpen(l.id)} className={`w-full rounded-md border-2 px-3 py-2 text-left ${l.id === open ? l.tone : "border-border hover:bg-muted"}`} aria-pressed={l.id === open}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">{i + 1}. {l.title}</span>
                    <span className="text-[11px] text-muted-foreground">{l.subtitle}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title={layer.title} aside={<button type="button" className="underline" onClick={() => onGo(layer.tab)}>coba di simulator →</button>}>
          <dl className="space-y-2 text-[13px] leading-relaxed">
            <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Tugasnya</dt><dd className="text-foreground">{layer.does}</dd></div>
            <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Data</dt><dd className="font-mono text-[12px] text-foreground">{layer.data}</dd></div>
            <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Algoritma</dt><dd className="text-foreground">{layer.algo}</dd></div>
            <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Yang bisa salah</dt><dd className="text-foreground">{layer.breaks}</dd></div>
          </dl>
        </Panel>
      </div>
      <div className="flex flex-col gap-3">
        <Panel title="Perjalanan satu transaksi, dari dompet sampai terkonfirmasi">
          <ol className="space-y-2">
            {FLOW.map((f) => (
              <li key={f.n} className="flex items-start gap-3 rounded-md border border-border px-3 py-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-bold text-background">{f.n}</span>
                <span className="min-w-0 flex-1 text-[13px] leading-snug text-foreground">{f.text}</span>
                <button type="button" onClick={() => onGo(f.tab)} className={`${buttonClass} h-7 shrink-0 px-2 text-[11px]`}>coba</button>
              </li>
            ))}
          </ol>
        </Panel>
        <Note>Semua yang ada di simulator ini dihitung sungguhan di browser Anda: SHA-256, tanda tangan ECDSA, pohon Merkle, penambangan, dan pemeriksaan blok. Tidak ada yang dikirim ke server.</Note>
      </div>
    </div>
  );
}
