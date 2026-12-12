"use client";

import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { useState } from "react";

export type PageThemeChoice = { enabled: string[]; default: string };
export type PageThemes = { home: PageThemeChoice; about: PageThemeChoice };

type PageKey = keyof PageThemes;

// Theme ids must match the backend's PAGE_THEME_IDS
// (site-settings/page-themes.ts). The order here is the order shown.
const SECTIONS: {
  page: PageKey;
  title: string;
  themes: { id: string; label: string }[];
}[] = [
  {
    page: "home",
    title: msg("Beranda"),
    themes: [
      { id: "classic", label: msg("Studio Klasik") },
      { id: "window", label: msg("Panorama Jendela") },
    ],
  },
  {
    page: "about",
    title: msg("Tentang Saya"),
    themes: [
      { id: "city", label: msg("Kota") },
      { id: "ocean", label: msg("Samudra") },
    ],
  },
];

const FALLBACK = msg("Gagal menyimpan tema halaman.");

const sameChoice = (a: PageThemeChoice, b: PageThemeChoice) =>
  a.default === b.default &&
  a.enabled.length === b.enabled.length &&
  a.enabled.every((id) => b.enabled.includes(id));

export function PageThemesCard({ initial }: { initial: PageThemes }) {
  const t = useT();
  const [themes, setThemes] = useState<PageThemes>(initial);
  const [saved, setSaved] = useState<PageThemes>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const update = (page: PageKey, next: PageThemeChoice) => {
    setDone(false);
    setThemes((current) => ({ ...current, [page]: next }));
  };

  const toggle = (page: PageKey, order: string[], id: string, on: boolean) => {
    const current = themes[page];
    // Keep the section's own order, whatever order the toggles were made in.
    const enabled = order.filter((theme) => (theme === id ? on : current.enabled.includes(theme)));
    // The last enabled theme can't be switched off.
    if (enabled.length === 0) return;
    update(page, {
      enabled,
      // Turning off the default hands it to the first theme still on.
      default: enabled.includes(current.default) ? current.default : enabled[0],
    });
  };

  const setDefault = (page: PageKey, id: string) => {
    const current = themes[page];
    // A disabled theme can't be the default.
    if (!current.enabled.includes(id)) return;
    update(page, { ...current, default: id });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    setDone(false);
    try {
      const response = await fetch("/api/admin/site-settings/page-themes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(themes),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
        throw new Error(t(message || FALLBACK));
      }
      setSaved(themes);
      setDone(true);
      setTimeout(() => setDone(false), 2500);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t(FALLBACK));
    } finally {
      setSaving(false);
    }
  };

  const changed = SECTIONS.some(({ page }) => !sameChoice(themes[page], saved[page]));

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div>
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">{t("Tema Halaman")}</p>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t(
            "Pilih tema yang boleh dipakai pengunjung di tiap halaman, dan tema yang tampil lebih dulu. Minimal satu tema harus tetap aktif, dan tema bawaan harus salah satu tema yang aktif.",
          )}
        </p>
      </div>

      {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}

      {SECTIONS.map(({ page, title, themes: options }) => {
        const choice = themes[page];
        const order = options.map((option) => option.id);
        const onlyOne = choice.enabled.length === 1;
        return (
          <fieldset
            key={page}
            disabled={saving}
            className="flex flex-col gap-2 rounded-lg border border-gray-100 p-4 dark:border-gray-800"
          >
            <legend className="px-1 text-sm font-medium text-gray-700 dark:text-gray-300">
              {t(title)}
            </legend>
            <div className="hidden items-center justify-end gap-6 px-1 text-xs font-medium text-gray-400 sm:flex">
              <span className="w-11 text-center">{t("Aktif")}</span>
              <span className="w-14 text-center">{t("Default")}</span>
            </div>
            {options.map((option) => {
              const enabled = choice.enabled.includes(option.id);
              const lastOn = enabled && onlyOne;
              return (
                <div
                  key={option.id}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg bg-gray-50 px-4 py-3 dark:bg-white/3"
                >
                  <span className="min-w-0 flex-1 text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t(option.label)}
                  </span>
                  <div className="flex items-center gap-6">
                    <label
                      className={`flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 ${
                        lastOn || saving ? "cursor-not-allowed" : "cursor-pointer"
                      }`}
                      title={lastOn ? t("Minimal satu tema harus tetap aktif.") : undefined}
                    >
                      <span className="sm:hidden">{t("Aktif")}</span>
                      <input
                        type="checkbox"
                        className="peer sr-only"
                        checked={enabled}
                        disabled={lastOn || saving}
                        aria-label={`${t(title)}: ${t(option.label)} - ${t("Aktif")}`}
                        onChange={(event) => toggle(page, order, option.id, event.target.checked)}
                      />
                      <span
                        aria-hidden
                        className={`relative block h-6 w-11 shrink-0 rounded-full transition duration-150 ease-linear peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500/40 ${
                          enabled ? "bg-brand-500" : "bg-gray-200 dark:bg-white/10"
                        } ${lastOn || saving ? "opacity-50" : ""}`}
                      >
                        <span
                          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-theme-sm transition duration-150 ease-linear ${
                            enabled ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </span>
                    </label>
                    <label
                      className={`flex w-auto items-center justify-center gap-2 text-xs text-gray-500 dark:text-gray-400 sm:w-14 ${
                        enabled && !saving ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                      }`}
                    >
                      <span className="sm:hidden">{t("Default")}</span>
                      <input
                        type="radio"
                        name={`default-${page}`}
                        className="size-4 accent-brand-500"
                        checked={choice.default === option.id}
                        disabled={!enabled || saving}
                        aria-label={`${t(title)}: ${t(option.label)} - ${t("Default")}`}
                        onChange={() => setDefault(page, option.id)}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </fieldset>
        );
      })}

      <div className="flex items-center gap-3">
        <Button size="sm" loading={saving} disabled={!changed} onClick={save}>
          {t("Simpan Tema")}
        </Button>
        {done && <span className="text-xs font-medium text-success-500">{t("Tersimpan ✓")}</span>}
      </div>
    </div>
  );
}
