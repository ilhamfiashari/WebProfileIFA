"use client";

import { List } from "lucide-react";
import { useEffect, useState } from "react";
import type { TocItem } from "../../../../_lib/toc";
import { useLocale } from "@/i18n/client";

export function TableOfContentsCard({ items }: { items: TocItem[] }) {
  const locale = useLocale();
  const isId = locale === "id";
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");

  useEffect(() => {
    if (items.length === 0) return;

    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const onScroll = () => {
      const offset = 132;
      let current = elements[0].id;
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= offset) {
          current = el.id;
        } else {
          break;
        }
      }
      setActiveId(current);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [items]);

  if (items.length === 0) return null;

  return (
    <nav
      aria-labelledby="sidebar-toc-heading"
      className="rounded-2xl border border-border bg-card p-5 shadow-xs"
    >
      <div className="mb-3.5 flex items-center gap-2">
        <List className="h-4 w-4 text-foreground" aria-hidden="true" />
        <h2 id="sidebar-toc-heading" className="text-sm font-bold text-foreground">
          {isId ? "Daftar Isi" : "Table of Contents"}
        </h2>
      </div>

      <div className="relative pl-1">
        {/* Continuous vertical timeline rail behind dots */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-[11px] top-3 w-px bg-border"
        />

        <ol className="space-y-1">
          {items.map((item) => {
            const active = item.id === activeId;
            return (
              <li key={item.id} className="relative">
                <a
                  href={`#${item.id}`}
                  onClick={(event) => {
                    const target = document.getElementById(item.id);
                    if (!target) return;
                    event.preventDefault();
                    setActiveId(item.id);
                    const y = target.getBoundingClientRect().top + window.scrollY - 96;
                    window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
                    window.history.replaceState(null, "", `#${item.id}`);
                  }}
                  aria-current={active ? "location" : undefined}
                  className={`group flex items-center gap-2.5 rounded-lg py-1.5 pr-2.5 text-xs leading-snug transition-colors ${
                    item.level === 3 ? "pl-5" : "pl-1"
                  } ${
                    active
                      ? "bg-blue-600/10 font-semibold text-blue-600 dark:bg-blue-500/15 dark:text-blue-400"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`relative z-10 h-2.5 w-2.5 shrink-0 rounded-full border-2 transition-colors ${
                      active
                        ? "border-blue-600 bg-blue-600 dark:border-blue-400 dark:bg-blue-400"
                        : "border-border bg-card group-hover:border-blue-500/60"
                    }`}
                  />
                  <span className="line-clamp-2">{item.text}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
