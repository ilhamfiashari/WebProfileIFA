"use client";

import { Sun } from "lucide-react";
import { useEffect, useState } from "react";

import { useTheme } from "../../../_components/common/theme-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../../_components/ui/dropdown-menu";
import { SettingsRowContent, settingsRowClassName } from "./SettingsRow";
import { useT } from "@/i18n/client";

const THEME_LABELS: Record<string, string> = {
  light: "Terang",
  dark: "Gelap",
  retro: "Retro",
  cyberpunk: "Cyberpunk",
  paper: "Paper",
  aurora: "Aurora",
  synthwave: "Synthwave",
  system: "Sistem",
};

const CHOICES = ["light", "dark", "retro", "cyberpunk", "paper", "aurora", "synthwave"] as const;

export function ThemePreference() {
  const t = useT();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // The stored theme is only known in the browser; render a neutral label
  // until then so server and client HTML agree.
  useEffect(() => setMounted(true), []);

  const current = mounted ? t(THEME_LABELS[theme] ?? theme) : "…";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={settingsRowClassName({ interactive: true })}>
          <SettingsRowContent
            icon={Sun}
            title={t("Mode Tampilan")}
            description={t("Pilih tema tampilan aplikasi.")}
            chevron
            trailing={
              <span className="text-xs text-muted-foreground">
                {t("Saat ini: {value}", { value: current })}
              </span>
            }
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {CHOICES.map((choice) => (
          <DropdownMenuItem key={choice} onSelect={() => setTheme(choice)}>
            {t(THEME_LABELS[choice])}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setTheme("system")}>
          {t(THEME_LABELS.system)}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
