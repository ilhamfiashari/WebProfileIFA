"use client";

import { Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { LOCALES, LOCALE_LABELS, type Locale } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../_components/ui/dropdown-menu";
import { SettingsRowContent, settingsRowClassName } from "./SettingsRow";

export function LanguagePreference() {
  const t = useT();
  const router = useRouter();
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const choose = async (next: Locale) => {
    if (next === locale || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      setError(t("Gagal menyimpan bahasa. Coba lagi."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            disabled={busy}
            className={settingsRowClassName({ interactive: true })}
          >
            <SettingsRowContent
              icon={Globe}
              title={t("Bahasa")}
              description={t("Pilih bahasa tampilan, email, dan notifikasi.")}
              chevron
              trailing={
                <span className="text-xs text-muted-foreground">
                  {t("Saat ini: {value}", { value: LOCALE_LABELS[locale] })}
                </span>
              }
            />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {LOCALES.map((code) => (
            <DropdownMenuItem key={code} onSelect={() => choose(code)}>
              {LOCALE_LABELS[code]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {error ? (
        <p role="alert" className="px-1 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </>
  );
}
