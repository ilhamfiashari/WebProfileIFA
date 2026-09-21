"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { LOCALES, LOCALE_LABELS, type Locale } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";
import { cn } from "../../_lib/utils";

/** Compact "ID | EN" toggle; also usable before login (cookie only). */
export function LocaleSwitcher({ className }: { className?: string }) {
  const router = useRouter();
  const locale = useLocale();
  const t = useT();
  const [busy, setBusy] = useState<Locale | null>(null);

  const choose = async (next: Locale) => {
    if (next === locale || busy) return;
    setBusy(next);
    try {
      const response = await fetch("/api/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      });
      if (response.ok) router.refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      role="group"
      aria-label={t("Bahasa")}
      className={cn(
        "inline-flex rounded-lg border border-border p-0.5 text-xs font-semibold",
        className,
      )}
    >
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => choose(code)}
          disabled={busy !== null}
          aria-pressed={locale === code}
          title={LOCALE_LABELS[code]}
          className={cn(
            "rounded-md px-2 py-1 uppercase transition-colors disabled:opacity-60",
            locale === code
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {code}
        </button>
      ))}
    </div>
  );
}
