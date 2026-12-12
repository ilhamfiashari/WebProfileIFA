"use client";

import { type Tx, signTx, txId } from "@/lib/labs/chain-engine";
import { ChainNet, type Consensus, type LogEntry, NODE_IDS, type NodeId, type Stage, TRIES_PER_POWER } from "@/lib/labs/chain-net";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NetworkGraph, hueOf } from "./NetworkGraph";
import { Field, HashText, Note, Panel, buttonClass, inputClass, primaryButtonClass, shortAddress } from "./bc-ui";

const STAGE: Record<Stage, { label: string; tone: string }> = {
  tx: { label: "transaksi", tone: "bg-amber-400/80 text-slate-900" },
  broadcast: { label: "siar", tone: "bg-amber-300/80 text-slate-900" },
  mempool: { label: "mempool", tone: "bg-orange-300/80 text-slate-900" },
  mining: { label: "menambang", tone: "bg-sky-300/80 text-slate-900" },
  block: { label: "blok", tone: "bg-sky-500 text-white" },
  propagate: { label: "diterima", tone: "bg-cyan-400/80 text-slate-900" },
  confirm: { label: "konfirmasi", tone: "bg-emerald-500 text-white" },
  fork: { label: "fork", tone: "bg-fuchsia-500 text-white" },
  reorg: { label: "reorg", tone: "bg-violet-600 text-white" },
  reject: { label: "ditolak", tone: "bg-red-500 text-white" },
  attack: { label: "serangan", tone: "bg-red-700 text-white" },
};

const TICK_MS = 700;

/** The whole network: a transaction travels from a wallet to a mempool, into a block, across the nodes, and gets buried under more blocks. */
export function NetworkPanel() {
  const [consensus, setConsensus] = useState<Consensus>("pow");
  const [net, setNet] = useState(() => new ChainNet({ consensus: "pow" }));
  const [, setVersion] = useState(0);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selected, setSelected] = useState<NodeId>("A");
  const [log, setLog] = useState<LogEntry[]>([]);
  const [last, setLast] = useState<{ id: string; label: string } | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({ from: 0, to: 1, amount: 20, fee: 1, entry: "A" as NodeId });
  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const reset = useCallback(
    (kind: Consensus) => {
      setRunning(false);
      setConsensus(kind);
      setNet(new ChainNet({ consensus: kind }));
      setLog([]);
      setLast(null);
      setPaymentId(null);
      setMessage(null);
      setSelected("A");
    },
    [],
  );

  const step = useCallback(() => {
    const entries = net.step();
    if (entries.length > 0) setLog((l) => [...l, ...entries].slice(-120));
    bump();
  }, [net, bump]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(step, TICK_MS / speed);
    return () => window.clearInterval(timer);
  }, [running, speed, step]);

  const node = net.nodes[selected];
  const tip = node.chain[node.chain.length - 1];
  const agreed = net.agreedHeight();
  const names = useMemo(() => Object.fromEntries(net.order.map((id) => [net.nodes[id].wallet.address, id])), [net]);
  const wallet = (i: number) => net.wallets[i];

  const send = () => {
    const sender = wallet(form.from);
    const entry = net.nodes[form.entry];
    const pending = entry.mempool.filter((t) => t.from === sender.address).length;
    const nonce = (entry.state[sender.address]?.nonce ?? 0) + pending;
    const tx = signTx(sender, wallet(form.to).address, form.amount, form.fee, nonce);
    const error = net.submit(form.entry, tx);
    setLast({ id: txId(tx), label: `${sender.name} → ${wallet(form.to).name}: ${form.amount}` });
    setMessage(error ? `Ditolak oleh ${entry.name}: ${error}` : null);
    setLog(net.log.slice(-120));
    bump();
  };

  const doubleSpend = () => {
    const sender = wallet(form.from);
    const nonce = net.nodes[form.entry].state[sender.address]?.nonce ?? 0;
    const others = net.wallets.map((_, i) => i).filter((i) => i !== form.from);
    const ids: readonly NodeId[] = NODE_IDS;
    const farNode = ids[(ids.indexOf(form.entry) + 3) % ids.length];
    const a = signTx(sender, wallet(others[0]).address, Math.floor(form.amount), form.fee, nonce);
    const b = signTx(sender, wallet(others[1]).address, Math.floor(form.amount), form.fee, nonce);
    net.submit(form.entry, a);
    net.submit(farNode, b);
    setLast({ id: txId(a), label: `${sender.name} → ${wallet(others[0]).name}: ${form.amount} (versi 1 di Node ${form.entry})` });
    setMessage(`Dua pembayaran dengan nonce ${nonce} dikirim ke Node ${form.entry} dan Node ${farNode}. Hanya satu yang akan masuk rantai.`);
    setLog(net.log.slice(-120));
    bump();
  };

  // ---- the 51% attack, in three steps --------------------------------------------------------------------
  const eve = net.wallets[4];
  const bob = net.wallets[1];
  const carol = net.wallets[2];
  const attacker = net.nodes.F;
  const honestPower = NODE_IDS.filter((id) => id !== "F").reduce((n, id) => n + net.nodes[id].hashPower, 0);
  const share = Math.round((attacker.hashPower / Math.max(1, attacker.hashPower + honestPower)) * 100);
  const paymentConf = paymentId ? net.confirmations("B", paymentId) : 0;
  const publicLength = Math.max(...NODE_IDS.filter((id) => id !== "F").map((id) => net.nodes[id].chain.length));

  const payBob = () => {
    const nonce = net.nodes.A.state[eve.address]?.nonce ?? 0;
    const tx = signTx(eve, bob.address, 40, 1, nonce);
    const error = net.submit("A", tx);
    setPaymentId(error ? null : txId(tx));
    setLast({ id: txId(tx), label: "Eve → Bob: 40" });
    setMessage(error ? `Ditolak: ${error}` : "Eve membayar Bob 40 lewat Node A. Tunggu sampai Bob melihat beberapa konfirmasi.");
    setLog(net.log.slice(-120));
    bump();
  };
  const startAttack = () => {
    if (!paymentId) return;
    const nonce = net.nodes.F.state[eve.address]?.nonce ?? 0;
    const confirmations = net.confirmations("F", paymentId);
    const conflicting = signTx(eve, carol.address, 40, 1, Math.max(0, nonce - (confirmations > 0 ? 1 : 0)));
    net.startWithhold("F", [eve.address], [conflicting], confirmations);
    setLog(net.log.slice(-120));
    bump();
  };
  const release = () => {
    net.release("F");
    setLog(net.log.slice(-120));
    bump();
  };

  // ---- the flow of the last transaction ------------------------------------------------------------------------
  const flow = (() => {
    if (!last) return null;
    const holding = net.order.filter((id) => net.nodes[id].mempool.some((t) => txId(t) === last.id) || net.confirmations(id, last.id) > 0).length;
    const best = Math.max(...net.order.map((id) => net.confirmations(id, last.id)));
    const here = net.confirmations(selected, last.id);
    return { holding, best, here };
  })();

  const stages = flow
    ? [
        { label: "Dibuat dan ditandatangani", done: true, detail: last?.label ?? "" },
        { label: "Disiarkan ke tetangga", done: flow.holding > 0, detail: `${flow.holding}/6 node memegangnya` },
        { label: "Dipilih penambang masuk blok", done: flow.best > 0, detail: flow.best > 0 ? "ada di sebuah blok" : "menunggu di mempool" },
        { label: "Blok disebarkan dan diverifikasi", done: flow.here > 0, detail: flow.here > 0 ? `Node ${selected} sudah menerimanya` : `Node ${selected} belum menerima` },
        { label: "Terkonfirmasi (3 blok di atasnya)", done: flow.here >= 3, detail: `${flow.here} konfirmasi di Node ${selected}` },
      ]
    : null;

  const users = net.wallets.map((w, i) => ({ w, i, balance: node.state[w.address]?.balance ?? 0 }));
  const orphans = net.orphans(selected);
  const chainView = node.chain.slice(-10);
  const nextProposer = consensus === "pos" ? net.proposerFor(tip.hash, tip.index + 1) : null;
  const totalStake = NODE_IDS.reduce((n, id) => n + net.nodes[id].stake, 0);

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Konsensus" className="flex overflow-hidden rounded-md border border-border">
            {(["pow", "pos"] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={consensus === k} onClick={() => reset(k)} className={`h-9 px-3 text-sm font-medium ${consensus === k ? "bg-foreground text-background" : "bg-background text-foreground hover:bg-muted"}`}>
                {k === "pow" ? "Proof of Work" : "Proof of Stake"}
              </button>
            ))}
          </div>
          <button type="button" className={primaryButtonClass} onClick={() => setRunning((r) => !r)}>{running ? "⏸ Jeda" : "▶ Jalankan"}</button>
          <button type="button" className={buttonClass} disabled={running} onClick={step}>Satu tick</button>
          <button type="button" className={buttonClass} onClick={() => reset(consensus)}>Reset</button>
          <label className="ml-auto flex items-center gap-2 text-[11px] text-muted-foreground">
            Kecepatan {speed}×
            <input type="range" min={1} max={4} step={1} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-24 accent-foreground" />
          </label>
        </div>
        <NetworkGraph net={net} selected={selected} onPick={setSelected} tickMs={TICK_MS / speed} version={net.tick} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>tick {net.tick}</span>
          <span>semua node sepakat sampai blok <b className="text-foreground">#{agreed}</b></span>
          <span>warna node = ujung rantainya; dua warna berarti fork</span>
        </div>

        {stages && (
          <Panel title="Alur transaksi terakhir">
            <ol className="grid gap-2 sm:grid-cols-5">
              {stages.map((s, i) => (
                <li key={s.label} className={`rounded-md border px-2 py-1.5 ${s.done ? "border-emerald-500 bg-emerald-500/10" : "border-border"}`}>
                  <div className="text-[11px] font-semibold text-foreground">{i + 1}. {s.label}</div>
                  <div className="text-[11px] text-muted-foreground">{s.done ? "✓ " : "… "}{s.detail}</div>
                </li>
              ))}
            </ol>
          </Panel>
        )}

        <Panel title="Log kejadian" aside={<span>{log.length} entri</span>}>
          <LogList log={log} />
        </Panel>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <Panel title="Kirim transaksi">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Dari">
              <select value={form.from} onChange={(e) => setForm({ ...form, from: Number(e.target.value) })} className={inputClass}>{net.wallets.map((w, i) => <option key={w.name} value={i}>{w.name}</option>)}</select>
            </Field>
            <Field label="Ke">
              <select value={form.to} onChange={(e) => setForm({ ...form, to: Number(e.target.value) })} className={inputClass}>{net.wallets.map((w, i) => <option key={w.name} value={i} disabled={i === form.from}>{w.name}</option>)}</select>
            </Field>
            <Field label="Jumlah"><input type="number" min={1} max={200} value={form.amount} onChange={(e) => setForm({ ...form, amount: Math.max(1, Math.floor(Number(e.target.value) || 1)) })} className={inputClass} /></Field>
            <Field label="Biaya (fee)"><input type="number" min={0} max={20} value={form.fee} onChange={(e) => setForm({ ...form, fee: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className={inputClass} /></Field>
            <Field label="Masuk lewat node"><select value={form.entry} onChange={(e) => setForm({ ...form, entry: e.target.value as NodeId })} className={inputClass}>{NODE_IDS.map((id) => <option key={id} value={id}>Node {id}</option>)}</select></Field>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={primaryButtonClass} disabled={form.from === form.to} onClick={send}>Tandatangani dan kirim</button>
            <button type="button" className={buttonClass} onClick={doubleSpend} title="Dua pembayaran dengan nonce yang sama dikirim ke dua node berjauhan">Kirim dua yang bertabrakan</button>
          </div>
          {message && <p className="mt-2 rounded-md bg-muted px-2.5 py-1.5 text-[12px] text-foreground">{message}</p>}
        </Panel>

        <Panel title={`${node.name}: salinan buku besarnya`} aside={<span className="font-mono">tinggi #{tip.index}</span>}>
          <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1" aria-label={`Rantai ${node.name}`}>
            {chainView.map((b) => (
              <div key={b.hash} className="w-[88px] shrink-0 rounded-md border-2 px-1.5 py-1" style={{ borderColor: `hsl(${hueOf(b.hash)} 65% 50%)`, background: `hsl(${hueOf(b.hash)} 80% 50% / 0.1)` }} title={b.hash}>
                <div className="text-[11px] font-bold text-foreground">#{b.index}</div>
                <div className="font-mono text-[10px] text-muted-foreground">{b.hash.slice(0, 6)}</div>
                <div className="text-[10px] text-muted-foreground">{b.index === 0 ? "genesis" : `oleh ${names[consensus === "pos" ? (b.proposer ? net.nodes[b.proposer].wallet.address : b.miner) : b.miner] ?? "?"}`}</div>
                <div className="text-[10px] text-muted-foreground">{Math.max(0, b.txs.length - 1)} tx</div>
              </div>
            ))}
          </div>
          {orphans.length > 0 && (
            <div className="mt-2">
              <div className="text-[11px] text-muted-foreground">blok yatim (kalah dalam fork):</div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {orphans.slice(-6).map((b) => (
                  <span key={b.hash} className="rounded border border-dashed border-fuchsia-500 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">#{b.index} {b.hash.slice(0, 6)}</span>
                ))}
              </div>
            </div>
          )}
          <div className="mt-2 text-[11px] text-muted-foreground">ujung rantai: <HashText hash={tip.hash} /></div>
          <table className="mt-2 w-full text-left text-[12px]">
            <thead className="text-[11px] text-muted-foreground"><tr><th className="py-1 font-medium">Pemilik</th><th className="font-medium">Saldo di {node.name}</th><th className="font-medium">Nonce</th></tr></thead>
            <tbody className="divide-y divide-border">
              {users.map(({ w, balance }) => <tr key={w.name}><td className="py-1">{w.name} <span className="text-[10px] text-muted-foreground">{shortAddress(w.address)}</span></td><td className="font-mono">{balance}</td><td className="font-mono">{node.state[w.address]?.nonce ?? 0}</td></tr>)}
            </tbody>
          </table>
          <div className="mt-2 text-[11px] text-muted-foreground">mempool {node.name}: {node.mempool.length === 0 ? "kosong" : node.mempool.map((t: Tx) => `${t.amount} (${txId(t).slice(0, 6)})`).join(", ")}</div>
        </Panel>

        {consensus === "pow" ? (
          <Panel title="Daya hash dan serangan 51%" aside={<span className="font-mono">F memegang {share}%</span>}>
            <div className="grid grid-cols-3 gap-2">
              {NODE_IDS.map((id) => (
                <Field key={id} label={`Node ${id}: ${net.nodes[id].hashPower} (${Math.round(net.nodes[id].hashPower * TRIES_PER_POWER)} hash/tick)`}>
                  <input type="range" min={0} max={9} value={net.nodes[id].hashPower} onChange={(e) => { net.setPower(id, Number(e.target.value)); bump(); }} className="accent-foreground" />
                </Field>
              ))}
            </div>
            <ol className="mt-3 space-y-2 border-t border-border pt-3 text-[12.5px]">
              <li className="flex flex-wrap items-center gap-2">
                <button type="button" className={buttonClass} onClick={() => { net.setPower("F", attacker.hashPower >= 9 ? 1 : 9); bump(); }}>{attacker.hashPower >= 9 ? "Turunkan daya F" : "1. Beri F daya hash 9 (lebih dari separuh)"}</button>
                <span className="text-muted-foreground">penyerang butuh lebih dari 50% daya hash</span>
              </li>
              <li className="flex flex-wrap items-center gap-2">
                <button type="button" className={buttonClass} onClick={payBob}>2. Eve membayar Bob 40</button>
                <span className="text-muted-foreground">konfirmasi di Bob: <b className="text-foreground">{paymentConf}</b></span>
              </li>
              <li className="flex flex-wrap items-center gap-2">
                <button type="button" className={buttonClass} disabled={!paymentId || paymentConf < 1 || attacker.withhold} onClick={startAttack}>3. F menambang rantai rahasia</button>
                <span className="text-muted-foreground">mulai dari blok sebelum pembayaran, dengan pembayaran Eve ke Carol</span>
              </li>
              <li className="flex flex-wrap items-center gap-2">
                <button type="button" className={buttonClass} disabled={!attacker.withhold} onClick={release}>4. Rilis rantai rahasia</button>
                {attacker.withhold && <span className="text-muted-foreground">rahasia {attacker.chain.length} blok · publik {publicLength} blok {attacker.chain.length > publicLength ? "→ siap dirilis" : "→ belum cukup panjang"}</span>}
              </li>
            </ol>
          </Panel>
        ) : (
          <Panel title="Stake validator" aside={<span>penyusul blok berikutnya: <b className="text-foreground">Node {nextProposer}</b></span>}>
            <div className="grid grid-cols-3 gap-2">
              {NODE_IDS.map((id) => (
                <Field key={id} label={`Node ${id}: stake ${net.nodes[id].stake} (${Math.round((net.nodes[id].stake / Math.max(1, totalStake)) * 100)}%)`}>
                  <input type="range" min={0} max={50} step={5} value={net.nodes[id].stake} onChange={(e) => { net.setStake(id, Number(e.target.value)); bump(); }} className="accent-foreground" />
                </Field>
              ))}
            </div>
            <div className="mt-2"><Note>Tidak ada nonce yang dicari: tiap slot, satu validator diundi dengan peluang sebanding stake-nya, menyusun blok, dan menandatanganinya. Node lain memeriksa bahwa penyusunnya memang yang terpilih dan tanda tangannya sah.</Note></div>
          </Panel>
        )}
      </div>
    </div>
  );
}

function LogList({ log }: { log: LogEntry[] }) {
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log.length]);
  if (log.length === 0) return <p className="text-xs text-muted-foreground">Tekan Jalankan, lalu kirim sebuah transaksi.</p>;
  return (
    <ul ref={ref} className="max-h-60 space-y-1 overflow-y-auto text-[12px]">
      {log.slice(-80).map((e, i) => (
        <li key={`${e.tick}-${i}`} className="flex gap-2">
          <span className="w-9 shrink-0 text-right font-mono text-[11px] text-muted-foreground">{e.tick}</span>
          <span className={`h-fit shrink-0 rounded px-1.5 text-[10px] font-semibold ${STAGE[e.stage].tone}`}>{STAGE[e.stage].label}</span>
          <span className="min-w-0 text-foreground">{e.text}</span>
        </li>
      ))}
    </ul>
  );
}
