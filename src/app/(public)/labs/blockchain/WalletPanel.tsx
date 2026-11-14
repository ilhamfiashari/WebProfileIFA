"use client";

import {
  type KeyPair,
  type State,
  type Tx,
  addressOf,
  applyTx,
  cloneState,
  genesisBlock,
  keyPairFromSeed,
  signHash,
  signatureValid,
  stateOfGenesis,
  txError,
  txId,
  txPayload,
  txSigningHash,
} from "@/lib/labs/chain-engine";
import { useMemo, useState } from "react";
import { Field, HashText, Note, Panel, buttonClass, inputClass, primaryButtonClass, shortAddress } from "./bc-ui";

const USERS: KeyPair[] = ["Alice", "Bob", "Carol"].map((n) => keyPairFromSeed(n, `pengguna-${n.toLowerCase()}`));
const GENESIS = genesisBlock(USERS.map((u) => ({ address: u.address, amount: u.name === "Alice" ? 100 : 50 })));

type Result = { id: string; ok: boolean; text: string };

/** Keys, addresses and signatures: build a payment, sign it, break it on purpose, and see what the network says. */
export function WalletPanel() {
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(1);
  const [amount, setAmount] = useState(25);
  const [fee, setFee] = useState(1);
  const [signer, setSigner] = useState<number | "same">("same");
  const [tampered, setTampered] = useState<number | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [state, setState] = useState<State>(() => stateOfGenesis(GENESIS));
  const [results, setResults] = useState<Result[]>([]);
  const [signed, setSigned] = useState<Tx | null>(null);

  const sender = USERS[from];
  const receiver = USERS[to];
  const nonce = state[sender.address]?.nonce ?? 0;
  const body = { from: sender.address, to: receiver.address, amount, fee, nonce };
  const payload = txPayload(body);
  const hash = txSigningHash(body);
  const signingKey = signer === "same" ? sender : USERS[signer];

  const current: Tx | null = useMemo(() => {
    if (!signed) return null;
    return tampered === null ? signed : { ...signed, amount: tampered };
  }, [signed, tampered]);

  const verdict = current ? txError(state, current) : null;
  const signatureOk = current ? signatureValid(current) : false;

  const sign = () => {
    const sig = signHash(signingKey.privateKey, hash);
    setSigned({ ...body, publicKey: signingKey.publicKey, sig });
    setTampered(null);
  };

  const send = () => {
    if (!current) return;
    const error = txError(state, current);
    const id = txId(current).slice(0, 8);
    if (error) {
      setResults((r) => [{ id, ok: false, text: `ditolak: ${error}` }, ...r].slice(0, 6));
      return;
    }
    const next = cloneState(state);
    applyTx(next, current);
    setState(next);
    setResults((r) => [{ id, ok: true, text: `diterima: ${current.amount} dari ${shortAddress(current.from)} ke ${shortAddress(current.to)}` }, ...r].slice(0, 6));
  };

  const reset = () => {
    setState(stateOfGenesis(GENESIS));
    setResults([]);
    setSigned(null);
    setTampered(null);
  };

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <Panel title="1. Kunci dan alamat" aside={<button type="button" className="underline" onClick={() => setShowKey((v) => !v)}>{showKey ? "sembunyikan" : "tampilkan"} kunci privat</button>}>
          <div className="mb-2 flex gap-2">
            {USERS.map((u, i) => (
              <button key={u.name} type="button" onClick={() => { setFrom(i); setSigned(null); }} className={`${buttonClass} h-8 flex-1 ${i === from ? "border-sky-500 bg-sky-500/10" : ""}`}>
                {u.name}
              </button>
            ))}
          </div>
          <dl className="space-y-2 text-[11px] text-muted-foreground">
            <div>
              <dt>kunci privat (rahasia, 256 bit): siapa yang memegangnya, dialah pemilik</dt>
              <dd className="font-mono text-[12px] text-foreground">{showKey ? sender.privateKey : `${"•".repeat(48)}`}</dd>
            </div>
            <div>
              <dt>kunci publik = kunci privat × titik G di kurva secp256k1 (boleh dibagikan)</dt>
              <dd className="break-all font-mono text-[12px] text-foreground">{sender.publicKey}</dd>
            </div>
            <div>
              <dt>alamat = 40 digit pertama SHA-256(kunci publik)</dt>
              <dd className="break-all font-mono text-[12px] text-foreground">{sender.address}</dd>
            </div>
          </dl>
          <div className="mt-2"><Note>Dari kunci privat ke kunci publik mudah dihitung; sebaliknya tidak ada cara praktis. Itu sebabnya kunci publik bisa dibagikan tanpa membuka kunci privat.</Note></div>
        </Panel>

        <Panel title="2. Susun transaksi">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Penerima">
              <select value={to} onChange={(e) => { setTo(Number(e.target.value)); setSigned(null); }} className={inputClass}>
                {USERS.map((u, i) => <option key={u.name} value={i} disabled={i === from}>{u.name}</option>)}
              </select>
            </Field>
            <Field label={`Nonce (transaksi ke-${nonce + 1} milik ${sender.name})`}>
              <input readOnly value={nonce} className={`${inputClass} bg-muted font-mono`} />
            </Field>
            <Field label="Jumlah">
              <input type="number" min={1} max={500} value={amount} onChange={(e) => { setAmount(Math.max(1, Math.floor(Number(e.target.value) || 1))); setSigned(null); }} className={inputClass} />
            </Field>
            <Field label="Biaya (fee) untuk penambang">
              <input type="number" min={0} max={20} value={fee} onChange={(e) => { setFee(Math.max(0, Math.floor(Number(e.target.value) || 0))); setSigned(null); }} className={inputClass} />
            </Field>
          </div>
          <div className="mt-3 text-[11px] text-muted-foreground">
            data yang ditandatangani: <span className="break-all font-mono text-foreground">{shortAddress(sender.address)}|{shortAddress(receiver.address)}|{amount}|{fee}|{nonce}</span>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">SHA-256 dari data itu:</div>
          <HashText hash={hash} zeros={false} />
          <span className="sr-only">{payload}</span>
        </Panel>
      </div>

      <div className="flex flex-col gap-3">
        <Panel title="3. Tanda tangan digital (ECDSA)">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Ditandatangani dengan kunci milik">
              <select value={signer === "same" ? "same" : String(signer)} onChange={(e) => { setSigner(e.target.value === "same" ? "same" : Number(e.target.value)); setSigned(null); }} className={inputClass}>
                <option value="same">{sender.name} (pemilik sah)</option>
                {USERS.map((u, i) => i !== from && <option key={u.name} value={i}>{u.name} (menyamar sebagai {sender.name})</option>)}
              </select>
            </Field>
            <button type="button" className={primaryButtonClass} onClick={sign}>✍ Tanda tangani</button>
          </div>
          {current?.sig ? (
            <dl className="mt-3 space-y-1.5 text-[11px] text-muted-foreground">
              <div><dt>r</dt><dd><HashText hash={current.sig.r} zeros={false} /></dd></div>
              <div><dt>s</dt><dd><HashText hash={current.sig.s} zeros={false} /></dd></div>
              <div><dt>ID transaksi = SHA-256(data + kunci publik + tanda tangan)</dt><dd><HashText hash={txId(current)} zeros={false} /></dd></div>
            </dl>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">Belum ditandatangani. Tekan tombolnya; menghitung tanda tangan butuh beberapa milidetik.</p>
          )}
        </Panel>

        <Panel title="4. Verifikasi oleh node mana pun" aside={current ? <span className={verdict ? "font-semibold text-red-600" : "font-semibold text-emerald-600 dark:text-emerald-400"}>{verdict ? "✗ ditolak" : "✓ sah"}</span> : null}>
          {current ? (
            <div className="space-y-2 text-[13px]">
              <ul className="space-y-1">
                <li className={addressOf(current.publicKey) === current.from ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}>
                  {addressOf(current.publicKey) === current.from ? "✓" : "✗"} alamat pengirim = hash dari kunci publik yang dilampirkan
                </li>
                <li className={signatureOk ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}>{signatureOk ? "✓" : "✗"} tanda tangan cocok dengan data dan kunci publik</li>
                <li className={verdict && /nonce/.test(verdict) ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300"}>{verdict && /nonce/.test(verdict) ? "✗" : "✓"} nonce sesuai urutan (mencegah pengiriman ulang)</li>
                <li className={verdict && /saldo/.test(verdict) ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300"}>{verdict && /saldo/.test(verdict) ? "✗" : "✓"} saldo cukup untuk jumlah + biaya</li>
              </ul>
              {verdict && <p className="rounded-md bg-red-500/10 px-2 py-1.5 text-[12px] text-red-700 dark:text-red-300">Alasan: {verdict}</p>}
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2">
                <Field label="Curang: ubah jumlah setelah ditandatangani">
                  <input type="number" min={1} value={tampered ?? current.amount} onChange={(e) => setTampered(Math.max(1, Math.floor(Number(e.target.value) || 1)))} className={`${inputClass} w-28`} />
                </Field>
                <button type="button" className={`${primaryButtonClass} mt-4`} onClick={send}>📡 Kirim ke jaringan</button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Tanda tangani transaksi dulu.</p>
          )}
        </Panel>

        <Panel title="Buku besar (disederhanakan: transaksi sah langsung berlaku)" aside={<button type="button" className="underline" onClick={reset}>reset</button>}>
          <table className="w-full text-left text-[12px]">
            <thead className="text-[11px] text-muted-foreground"><tr><th className="py-1 font-medium">Pemilik</th><th className="font-medium">Saldo</th><th className="font-medium">Nonce</th></tr></thead>
            <tbody className="divide-y divide-border">
              {USERS.map((u) => (
                <tr key={u.name}><td className="py-1">{u.name}</td><td className="font-mono">{state[u.address]?.balance ?? 0}</td><td className="font-mono">{state[u.address]?.nonce ?? 0}</td></tr>
              ))}
            </tbody>
          </table>
          {results.length > 0 && (
            <ul className="mt-2 space-y-1 border-t border-border pt-2 text-[12px]">
              {results.map((r, i) => (
                <li key={`${r.id}-${i}`} className={r.ok ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}>
                  <span className="font-mono">{r.id}</span> {r.text}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2"><Note>Kirim transaksi yang sama dua kali: yang kedua ditolak karena nonce-nya sudah terpakai. Kirim dengan jumlah melebihi saldo, atau ubah jumlah setelah ditandatangani, dan simpul mana pun menolaknya tanpa perlu percaya pada siapa pun.</Note></div>
        </Panel>
      </div>
    </div>
  );
}
