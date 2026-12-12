"use client";

import { meetsTarget, sha256Hex, targetHex } from "@/lib/labs/chain-engine";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Field, HashText, Note, Panel, buttonClass, inputClass, primaryButtonClass } from "./bc-ui";

const PREV = sha256Hex("hash blok sebelumnya");
const CHUNK = 3000;

type Run = { tries: number; nonce: number; last: string; best: number; found: { nonce: number; hash: string } | null; startedAt: number; elapsed: number; zeros: number[] };
const blank = (): Run => ({ tries: 0, nonce: 0, last: "", best: 0, found: null, startedAt: 0, elapsed: 0, zeros: Array.from({ length: 7 }, () => 0) });

/** Proof of work by hand and by machine: try nonces until the hash starts with enough zeros. */
export function MiningPanel() {
  const [difficulty, setDifficulty] = useState(4);
  const [data, setData] = useState("Alice → Bob: 25; Bob → Carol: 10");
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<Run>(blank);
  const [manual, setManual] = useState(0);
  const state = useRef<Run>(blank());

  const merkle = useMemo(() => sha256Hex(data), [data]);
  const base = `5|${PREV}|${merkle}|1700000000|${difficulty}|`;
  const baseRef = useRef(base);
  const diffRef = useRef(difficulty);

  useEffect(() => {
    baseRef.current = base;
    diffRef.current = difficulty;
  }, [base, difficulty]);

  const reset = useCallback(() => {
    setRunning(false);
    state.current = blank();
    setRun(blank());
  }, []);

  useEffect(() => {
    reset();
  }, [difficulty, data, reset]);

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    state.current = { ...state.current, startedAt: performance.now() - state.current.elapsed };
    const loop = () => {
      const s = state.current;
      const zeros = "0".repeat(diffRef.current);
      for (let i = 0; i < CHUNK; i += 1) {
        const hash = sha256Hex(baseRef.current + s.nonce);
        const lead = Math.min(6, hash.match(/^0*/)?.[0].length ?? 0);
        s.zeros[lead] += 1;
        if (lead > s.best) s.best = lead;
        s.last = hash;
        s.tries += 1;
        if (hash.startsWith(zeros)) {
          s.found = { nonce: s.nonce, hash };
          s.elapsed = performance.now() - s.startedAt;
          setRun({ ...s, zeros: [...s.zeros] });
          setRunning(false);
          return;
        }
        s.nonce += 1;
      }
      s.elapsed = performance.now() - s.startedAt;
      setRun({ ...s, zeros: [...s.zeros] });
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  const expected = 16 ** difficulty;
  const rate = run.elapsed > 0 ? Math.round((run.tries / run.elapsed) * 1000) : 0;
  const manualHash = useMemo(() => sha256Hex(base + manual), [base, manual]);
  const maxBar = Math.max(1, ...run.zeros);

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <Panel title="Header blok yang ditambang">
          <div className="grid gap-3 text-xs">
            <Field label="Data blok (menentukan Merkle root)">
              <input value={data} onChange={(e) => setData(e.target.value.slice(0, 80))} className={`${inputClass} font-mono`} />
            </Field>
            <dl className="space-y-1.5 text-[11px] text-muted-foreground">
              <div>
                <dt>prevHash</dt>
                <dd><HashText hash={PREV} zeros={false} /></dd>
              </div>
              <div>
                <dt>Merkle root = SHA-256(data)</dt>
                <dd><HashText hash={merkle} zeros={false} /></dd>
              </div>
              <div className="font-mono text-[12px] text-foreground">tinggi 5 · waktu 1700000000 · kesulitan {difficulty}</div>
            </dl>
            <Field label={`Kesulitan: hash harus diawali ${difficulty} digit nol (harapan ${expected.toLocaleString("id-ID")} percobaan)`}>
              <input type="range" min={1} max={5} value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))} className="accent-foreground" />
            </Field>
            <div className="text-[11px] text-muted-foreground">
              target: <span className="font-mono"><b className="text-emerald-600">{"0".repeat(difficulty)}</b>{targetHex(difficulty).slice(difficulty, 24)}…</span> (hash harus lebih kecil atau sama)
            </div>
          </div>
        </Panel>
        <Panel title="Coba satu nonce sendiri">
          <div className="flex items-center gap-2">
            <input type="number" min={0} value={manual} onChange={(e) => setManual(Math.max(0, Math.floor(Number(e.target.value) || 0)))} className={`${inputClass} w-32 font-mono`} aria-label="Nonce" />
            <button type="button" className={buttonClass} onClick={() => setManual((m) => m + 1)}>+1</button>
            <button type="button" className={buttonClass} onClick={() => setManual(Math.floor(Math.random() * 1_000_000))}>acak</button>
            <span className={`text-sm font-semibold ${meetsTarget(manualHash, difficulty) ? "text-emerald-600" : "text-muted-foreground"}`}>{meetsTarget(manualHash, difficulty) ? "✓ memenuhi target" : "belum"}</span>
          </div>
          <div className="mt-2"><HashText hash={manualHash} /></div>
          <div className="mt-2"><Note>Hash dihitung dari header di atas ditambah nonce. Tidak ada cara menghitung nonce yang benar; satu-satunya jalan adalah mencoba, itulah “kerja” dalam proof of work.</Note></div>
        </Panel>
      </div>

      <Panel title="Penambangan otomatis" aside={<span className="font-mono">{rate.toLocaleString("id-ID")} hash/detik</span>}>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={primaryButtonClass} disabled={Boolean(run.found)} onClick={() => setRunning((r) => !r)}>
            {running ? "⏸ Jeda" : run.tries > 0 && !run.found ? "▶ Lanjutkan" : "▶ Mulai menambang"}
          </button>
          <button type="button" className={buttonClass} onClick={reset}>Ulangi</button>
          <span className="ml-auto text-xs text-muted-foreground">{(run.elapsed / 1000).toFixed(1)} detik</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            ["nonce sekarang", run.nonce.toLocaleString("id-ID")],
            ["percobaan", run.tries.toLocaleString("id-ID")],
            ["terbaik sejauh ini", `${run.best} nol`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-md border border-border px-2 py-1.5">
              <div className="text-[11px] text-muted-foreground">{k}</div>
              <div className="font-mono text-sm text-foreground">{v}</div>
            </div>
          ))}
        </div>
        <div className="mt-3">
          <div className="text-[11px] text-muted-foreground">hash terakhir yang dicoba</div>
          <div className="min-h-[2.5rem]">{run.last ? <HashText hash={run.last} /> : <span className="text-xs text-muted-foreground">belum mulai</span>}</div>
        </div>
        <div className="mt-3">
          <div className="mb-1 text-[11px] text-muted-foreground">berapa hash yang diawali n nol (tiap tambahan nol kira-kira 16× lebih langka)</div>
          <div className="flex items-end gap-1.5" role="img" aria-label="Histogram jumlah nol di depan hash">
            {run.zeros.map((n, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-0.5">
                <span className="font-mono text-[10px] text-muted-foreground">{n}</span>
                <div className={`w-full rounded-t ${i >= difficulty ? "bg-emerald-500" : "bg-sky-500/70"}`} style={{ height: `${Math.max(2, (Math.log10(n + 1) / Math.log10(maxBar + 1)) * 64)}px` }} />
                <span className="font-mono text-[10px] text-foreground">{i}{i === 6 ? "+" : ""}</span>
              </div>
            ))}
          </div>
        </div>
        {run.found && (
          <div className="mt-3 rounded-md border-2 border-emerald-500 bg-emerald-500/10 p-3">
            <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Blok ditemukan! nonce {run.found.nonce.toLocaleString("id-ID")}</div>
            <div className="mt-1"><HashText hash={run.found.hash} /></div>
            <p className="mt-2 text-[12px] text-muted-foreground">
              {run.tries.toLocaleString("id-ID")} percobaan dari harapan {expected.toLocaleString("id-ID")} ({(run.tries / expected).toFixed(2)}×). Penambang lain bisa memverifikasinya dengan <b>satu</b> kali hash. Menemukan butuh jutaan percobaan, memeriksa hanya satu.
            </p>
          </div>
        )}
      </Panel>
    </div>
  );
}
