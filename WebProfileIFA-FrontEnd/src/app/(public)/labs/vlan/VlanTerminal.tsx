"use client";

import type { DeviceId } from "@/lib/labs/net-sim";
import { type ReactNode, useEffect, useRef } from "react";
import styles from "./VlanLab.module.css";

export type TermLine = { text: string; kind: "cmd" | "out" | "sys" };

export function VlanTerminal({
  tabs,
  active,
  onTab,
  title,
  lines,
  prompt,
  input,
  onInput,
  onSubmit,
  onHistory,
  onTab2,
  disabled,
  busyNote,
  hidePrompt,
  inputRef,
}: {
  tabs: { id: DeviceId; label: string }[];
  active: DeviceId;
  onTab: (id: DeviceId) => void;
  title: string;
  lines: TermLine[];
  prompt: string;
  input: string;
  onInput: (value: string) => void;
  onSubmit: () => void;
  onHistory: (direction: -1 | 1) => void;
  onTab2: () => void;
  disabled: boolean;
  busyNote?: ReactNode;
  hidePrompt?: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length, input, active]);

  return (
    <div className="overflow-hidden rounded-md border border-border bg-zinc-950">
      <div role="tablist" aria-label="Perangkat" className="flex flex-wrap gap-px border-b border-zinc-800 bg-zinc-900">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === active}
            onClick={() => onTab(tab.id)}
            className={`px-3 py-1.5 font-mono text-[12px] ${tab.id === active ? "bg-zinc-950 text-emerald-300" : "text-zinc-400 hover:text-zinc-200"}`}
          >
            {tab.label}
          </button>
        ))}
        <span className="ml-auto px-3 py-1.5 font-mono text-[11px] text-zinc-500">{title}</span>
      </div>
      <div
        ref={box}
        onClick={() => inputRef.current?.focus()}
        className="h-72 cursor-text overflow-auto px-3 py-2 font-mono text-[12.5px] leading-[1.35] text-zinc-100"
        aria-live="polite"
      >
        {lines.map((line, i) => (
          <div
            // biome-ignore lint: an append-only terminal has no better key than its position
            key={i}
            className={`whitespace-pre-wrap break-words ${line.kind === "sys" ? "text-zinc-500" : line.kind === "cmd" ? "text-zinc-100" : "text-zinc-300"}`}
          >
            {line.text}
          </div>
        ))}
        <div className={`flex ${hidePrompt ? "hidden" : ""}`}>
          <span className="shrink-0 whitespace-pre text-emerald-300">{prompt}</span>
          <div className="relative min-w-0 flex-1">
            <input
              ref={inputRef}
              value={input}
              disabled={disabled}
              maxLength={200}
              onChange={(e) => onInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onSubmit();
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  onHistory(-1);
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  onHistory(1);
                } else if (e.key === "Tab") {
                  e.preventDefault();
                  onTab2();
                }
              }}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              aria-label={`Perintah untuk ${title}`}
              className="w-full bg-transparent text-zinc-100 caret-emerald-300 outline-none disabled:opacity-100"
            />
          </div>
        </div>
        {busyNote && <div className={`mt-1 text-[11px] text-amber-300 ${styles.blink}`}>{busyNote}</div>}
      </div>
    </div>
  );
}
