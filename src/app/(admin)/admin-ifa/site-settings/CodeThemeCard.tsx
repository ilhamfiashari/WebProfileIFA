"use client";

import Alert from "@/components/ui/alert/Alert";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { useState } from "react";

// Mirrors the backend's CODE_THEMES (site-settings/code-themes.ts) — keep
// both lists in sync. Colors here are just a rough swatch preview, not a
// pixel-perfect readout of each theme's real palette.
const CODE_THEME_OPTIONS: {
  value: string;
  label: string;
  mode: "Dark" | "Light";
  bg: string;
  colors: string[];
}[] = [
  {
    value: "github-dark",
    label: msg("GitHub Dark"),
    mode: "Dark",
    bg: "#0d1117",
    colors: ["#79b8ff", "#f97583", "#b392f0"],
  },
  {
    value: "github-light",
    label: msg("GitHub Light"),
    mode: "Light",
    bg: "#ffffff",
    colors: ["#005cc5", "#d73a49", "#6f42c1"],
  },
  {
    value: "dracula",
    label: msg("Dracula"),
    mode: "Dark",
    bg: "#282a36",
    colors: ["#ff79c6", "#50fa7b", "#8be9fd"],
  },
  {
    value: "nord",
    label: msg("Nord"),
    mode: "Dark",
    bg: "#2e3440",
    colors: ["#88c0d0", "#81a1c1", "#a3be8c"],
  },
  {
    value: "one-dark-pro",
    label: msg("One Dark Pro"),
    mode: "Dark",
    bg: "#282c34",
    colors: ["#61afef", "#c678dd", "#98c379"],
  },
  {
    value: "monokai",
    label: msg("Monokai"),
    mode: "Dark",
    bg: "#272822",
    colors: ["#f92672", "#a6e22e", "#66d9ef"],
  },
  {
    value: "catppuccin-mocha",
    label: msg("Catppuccin Mocha"),
    mode: "Dark",
    bg: "#1e1e2e",
    colors: ["#cba6f7", "#a6e3a1", "#89dceb"],
  },
  {
    value: "synthwave-84",
    label: msg("Synthwave '84"),
    mode: "Dark",
    bg: "#262335",
    colors: ["#ff7edb", "#36f9f6", "#f97e72"],
  },
  {
    value: "tokyo-night",
    label: msg("Tokyo Night"),
    mode: "Dark",
    bg: "#1a1b26",
    colors: ["#7aa2f7", "#bb9af7", "#9ece6a"],
  },
  {
    value: "night-owl",
    label: msg("Night Owl"),
    mode: "Dark",
    bg: "#011627",
    colors: ["#82aaff", "#c792ea", "#addb67"],
  },
];

export function CodeThemeCard({ initial }: { initial: string }) {
  const t = useT();
  const [theme, setTheme] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const selectTheme = async (value: string) => {
    if (value === theme) return;
    const previous = theme;
    setTheme(value);
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/site-settings/code-theme", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: value }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan tema kode."));
      }
    } catch (err) {
      setTheme(previous);
      setError(err instanceof Error ? err.message : t("Gagal menyimpan tema kode."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div>
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">{t("Tema Kode")}</p>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t(
            "Tema syntax highlighting untuk blok kode di semua post blog. Berlaku sama rata, terlepas dari tema tampilan situs yang dipilih pengunjung.",
          )}
        </p>
      </div>

      {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {CODE_THEME_OPTIONS.map((option) => {
          const selected = option.value === theme;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => selectTheme(option.value)}
              disabled={saving}
              className={`flex flex-col gap-2 rounded-lg border p-3 text-left transition disabled:opacity-60 ${
                selected
                  ? "border-brand-500 ring-2 ring-brand-500/30"
                  : "border-gray-200 hover:border-gray-300 dark:border-gray-800 dark:hover:border-gray-700"
              }`}
            >
              <div
                className="flex h-10 items-center gap-1.5 rounded-md px-2"
                style={{ backgroundColor: option.bg }}
              >
                {option.colors.map((c) => (
                  <span key={c} className="h-2 w-2 rounded-full" style={{ backgroundColor: c }} />
                ))}
              </div>
              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  {t(option.label)}
                </p>
                <p className="text-xs text-gray-400">{option.mode}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
