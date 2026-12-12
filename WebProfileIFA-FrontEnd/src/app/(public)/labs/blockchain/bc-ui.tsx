"use client";

import type { ReactNode } from "react";

export const cardClass = "rounded-md border border-border bg-background";
export const buttonClass = "h-9 rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50";
export const primaryButtonClass = "h-9 rounded-md bg-sky-600 px-3 text-sm font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50";
export const inputClass = "h-9 rounded-md border border-border bg-background px-2.5 text-sm text-foreground";

/** A hash in monospace: leading zeros in green, and digits that differ from `against` marked. */
export function HashText({ hash, against, zeros = true, className = "" }: { hash: string; against?: string; zeros?: boolean; className?: string }) {
  const lead = zeros ? (hash.match(/^0*/)?.[0].length ?? 0) : 0;
  return (
    <span className={`break-all font-mono text-[12px] leading-5 ${className}`}>
      {hash.split("").map((digit, i) => {
        const differs = against !== undefined && against[i] !== digit;
        const tone = differs ? "bg-amber-300/70 text-slate-900 dark:bg-amber-400/60" : i < lead ? "font-bold text-emerald-600 dark:text-emerald-400" : "";
        return (
          <span key={i} className={tone}>
            {digit}
          </span>
        );
      })}
    </span>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      <span>{label}</span>
      {children}
      {hint && <span className="text-[11px]">{hint}</span>}
    </label>
  );
}

export function Panel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className={`${cardClass} overflow-hidden`}>
      <div className="flex items-center justify-between gap-3 border-b border-border bg-muted px-3 py-1.5">
        <h2 className="text-xs font-semibold text-foreground">{title}</h2>
        {aside && <div className="text-xs text-muted-foreground">{aside}</div>}
      </div>
      <div className="p-3">{children}</div>
    </section>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="text-[13px] leading-relaxed text-muted-foreground">{children}</p>;
}

export const short = (hash: string, n = 8) => (hash.length > n * 2 + 1 ? `${hash.slice(0, n)}…${hash.slice(-4)}` : hash);
export const shortAddress = (address: string) => (address.startsWith("0x") ? `${address.slice(0, 6)}…${address.slice(-4)}` : address);
