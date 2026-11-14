"use client";

import {
  type Block,
  type KeyPair,
  REWARD,
  type Tx,
  addressOf,
  blockHash,
  brokenLinks,
  coinbaseTx,
  genesisBlock,
  keyPairFromSeed,
  mine,
  newBlock,
  signTx,
  txId,
  txRoot,
  validateChain,
} from "@/lib/labs/chain-engine";
import { useMemo, useState } from "react";
import styles from "./BlockchainLab.module.css";
import { HashText, Note, Panel, buttonClass, shortAddress } from "./bc-ui";

const DIFFICULTY = 3;

const USERS = ["Alice", "Bob", "Carol"].map((n) => keyPairFromSeed(n, `pengguna-${n.toLowerCase()}`));
const MINER = keyPairFromSeed("Penambang", "penambang-demo");
const nameOf = (address: string) => USERS.find((u) => u.address === address)?.name ?? (address === MINER.address ? "Penambang" : shortAddress(address));

function mined(prev: Block, txs: Tx[], timestamp: number): Block {
  const fees = txs.reduce((n, t) => n + t.fee, 0);
  const block = newBlock(prev, [coinbaseTx(MINER.address, REWARD + fees, prev.index + 1), ...txs], MINER.address, timestamp, DIFFICULTY);
  const found = mine(block, 0, 5_000_000)!;
  return { ...block, nonce: found.nonce, hash: found.hash };
}

function buildChain(): Block[] {
  const [alice, bob, carol] = USERS;
  const genesis = genesisBlock(USERS.map((u) => ({ address: u.address, amount: u.name === "Alice" ? 100 : 50 })));
  const b1 = mined(genesis, [signTx(alice, bob.address, 25, 1, 0), signTx(bob, carol.address, 10, 0, 0)], 10);
  const b2 = mined(b1, [signTx(carol, alice.address, 15, 1, 0)], 20);
  const b3 = mined(b2, [signTx(alice, carol.address, 5, 0, 1)], 30);
  const b4 = mined(b3, [signTx(bob, alice.address, 8, 1, 1)], 40);
  return [genesis, b1, b2, b3, b4];
}

/** A short chain you can tamper with: change an amount and see which blocks stop agreeing, then see what repairing costs. */
export function ChainPanel() {
  const [chain, setChain] = useState<Block[]>(buildChain);
  const [resign, setResign] = useState(true);
  const [work, setWork] = useState<{ tries: number; blocks: number } | null>(null);
  const initial = useMemo(() => buildChain(), []);

  const broken = useMemo(() => brokenLinks(chain), [chain]);
  const check = useMemo(() => validateChain(chain), [chain]);
  const brokenAt = new Map(broken.map((b) => [b.index, b.reasons]));

  const edit = (blockIndex: number, txIndex: number, amount: number) => {
    setChain((current) =>
      current.map((b) => {
        if (b.index !== blockIndex) return b;
        const txs = b.txs.map((t, i) => {
          if (i !== txIndex) return t;
          const key: KeyPair | undefined = USERS.find((u) => u.address === t.from);
          const next = { ...t, amount };
          return resign && key ? signTx(key, t.to, amount, t.fee, t.nonce) : next;
        });
        return { ...b, txs };
      }),
    );
  };

  /** Fix one block's header for its current contents and mine it again. */
  const remine = (list: Block[], index: number): { list: Block[]; tries: number } => {
    const prev = list[index - 1];
    const block = list[index];
    const fees = block.txs.slice(1).reduce((n, t) => n + t.fee, 0);
    const txs = [coinbaseTx(MINER.address, REWARD + fees, index), ...block.txs.slice(1)];
    const header = { ...block, txs, prevHash: prev.hash, merkleRoot: txRoot(txs), nonce: 0 };
    const found = mine(header, 0, 5_000_000)!;
    const fixed = { ...header, nonce: found.nonce, hash: found.hash };
    const out = list.slice();
    out[index] = fixed;
    return { list: out, tries: found.nonce + 1 };
  };

  const remineOne = (index: number) => {
    const r = remine(chain, index);
    setChain(r.list);
    setWork({ tries: r.tries, blocks: 1 });
  };
  const repairFrom = (index: number) => {
    let list = chain;
    let tries = 0;
    for (let i = index; i < list.length; i += 1) {
      const r = remine(list, i);
      list = r.list;
      tries += r.tries;
    }
    setChain(list);
    setWork({ tries, blocks: list.length - index });
  };
  const reset = () => {
    setChain(initial);
    setWork(null);
  };

  const firstBroken = broken[0]?.index;

  return (
    <div className="flex flex-col gap-3">
      <Panel
        title="Rantai 4 blok (kesulitan 3: hash harus diawali tiga nol)"
        aside={
          check.valid ? (
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">✓ rantai sah</span>
          ) : (
            <span className="font-semibold text-red-600 dark:text-red-400">
              ✗ rantai rusak di blok #{check.brokenAt}
            </span>
          )
        }
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={resign} onChange={(e) => setResign(e.target.checked)} className="h-4 w-4 accent-foreground" />
            Tanda tangani ulang otomatis (seolah pemilik kunci yang mengubah)
          </label>
          <span className="ml-auto flex gap-2">
            <button type="button" className={buttonClass} onClick={reset}>
              Reset
            </button>
            <button type="button" className={buttonClass} disabled={firstBroken === undefined} onClick={() => firstBroken !== undefined && repairFrom(firstBroken)} title="Menambang ulang blok yang rusak dan semua blok sesudahnya">
              Perbaiki dari blok #{firstBroken ?? "-"} sampai akhir
            </button>
          </span>
        </div>
        {!check.valid && <p className="mt-2 text-[13px] text-red-700 dark:text-red-300">Alasan: {check.reason}</p>}
        {work && (
          <p className="mt-2 rounded-md bg-muted px-3 py-2 text-[13px] text-foreground">
            Memperbaiki {work.blocks} blok menghabiskan <b>{work.tries.toLocaleString("id-ID")} percobaan hash</b>. Di jaringan sungguhan itu dikerjakan sementara seluruh penambang lain terus menambang blok baru di ujung rantai.
          </p>
        )}
      </Panel>

      <div className="flex gap-3 overflow-x-auto pb-2" aria-label="Rantai blok">
        {chain.map((block, i) => {
          const reasons = brokenAt.get(i);
          const prev = chain[i - 1];
          return (
            <div key={block.index} className="flex shrink-0 items-stretch gap-3">
              {i > 0 && <div className="flex items-center text-xl text-muted-foreground" aria-hidden="true">←</div>}
              <article className={`w-[300px] rounded-md border-2 bg-background p-3 ${reasons ? "border-red-500" : "border-emerald-500/60"} ${styles.pop}`}>
                <header className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-foreground">{i === 0 ? "Genesis" : `Blok #${block.index}`}</h3>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${reasons ? "bg-red-500/15 text-red-700 dark:text-red-300" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"}`}>{reasons ? "rusak" : "sah"}</span>
                </header>
                <dl className="space-y-1.5 text-[11px] text-muted-foreground">
                  <div>
                    <dt>prevHash</dt>
                    <dd>
                      <HashText hash={block.prevHash} against={prev?.hash} zeros={false} />
                    </dd>
                  </div>
                  <div>
                    <dt>Merkle root</dt>
                    <dd>
                      <HashText hash={block.merkleRoot} against={txRoot(block.txs)} zeros={false} />
                    </dd>
                  </div>
                  <div className="flex gap-4">
                    <div>
                      <dt>nonce</dt>
                      <dd className="font-mono text-[12px] text-foreground">{block.nonce}</dd>
                    </div>
                    <div>
                      <dt>waktu</dt>
                      <dd className="font-mono text-[12px] text-foreground">{block.timestamp}</dd>
                    </div>
                  </div>
                  <div>
                    <dt>hash blok</dt>
                    <dd>
                      <HashText hash={block.hash} against={blockHash(block)} />
                    </dd>
                  </div>
                </dl>
                <div className="mt-2 border-t border-border pt-2">
                  <div className="mb-1 text-[11px] font-semibold text-foreground">Transaksi</div>
                  <ul className="space-y-1">
                    {block.txs.map((tx, t) => (
                      <li key={`${txId(tx)}-${t}`} className="flex items-center gap-1.5 text-[12px]">
                        <span className="min-w-0 flex-1 truncate text-muted-foreground">
                          {tx.from === "COINBASE" ? "hadiah →" : `${nameOf(tx.from)} →`} {nameOf(tx.to)}
                        </span>
                        {tx.from === "COINBASE" || i === 0 ? (
                          <span className="font-mono text-foreground">{tx.amount}</span>
                        ) : (
                          <input type="number" min={1} max={999} value={tx.amount} onChange={(e) => edit(block.index, t, Math.max(1, Math.min(999, Number(e.target.value) || 1)))} className="h-7 w-16 rounded border border-border bg-background px-1.5 text-right font-mono text-[12px] text-foreground" aria-label={`Jumlah transaksi ${t} di blok ${block.index}`} />
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
                {reasons && (
                  <ul className="mt-2 space-y-0.5 text-[11.5px] text-red-700 dark:text-red-300">
                    {reasons.map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                )}
                {i > 0 && (
                  <button type="button" onClick={() => remineOne(i)} className={`${buttonClass} mt-2 h-8 w-full text-xs`}>
                    Tambang ulang blok ini
                  </button>
                )}
              </article>
            </div>
          );
        })}
      </div>

      <Note>
        Ubah salah satu jumlah di atas. Isi blok itu berubah, jadi Merkle root dan hash-nya tidak lagi cocok. Menambang ulang blok itu memperbaiki hash-nya, tetapi hash baru itu bukan yang dicatat blok berikutnya, jadi seluruh blok sesudahnya ikut rusak dan harus ditambang ulang satu per satu. Makin dalam blok yang diubah, makin banyak pekerjaan yang harus diulang. Matikan kotak centang tanda tangan untuk melihat satu lapisan perlindungan lagi: tanpa kunci pemiliknya, transaksi yang diubah juga gagal diverifikasi. Alamat pada contoh ini: {USERS.map((u) => `${u.name} ${shortAddress(u.address)}`).join(", ")}; pemilik alamat {shortAddress(addressOf(USERS[0].publicKey))} adalah satu-satunya yang bisa menandatangani untuknya.
      </Note>
    </div>
  );
}
