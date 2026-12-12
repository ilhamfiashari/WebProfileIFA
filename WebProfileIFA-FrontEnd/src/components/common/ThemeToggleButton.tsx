"use client";

import { useT } from "@/i18n/client";
import {
  Laptop,
  type LucideIcon,
  Moon,
  Music,
  Palette,
  Scroll,
  Sparkles,
  SunMedium,
  Zap,
} from "lucide-react";
import type React from "react";
import { useState } from "react";
import { ADMIN_THEMES, type AdminTheme, useTheme } from "../../context/ThemeContext";
import { Dropdown } from "../ui/dropdown/Dropdown";
import { DropdownItem } from "../ui/dropdown/DropdownItem";

const THEME_ICON: Record<AdminTheme, LucideIcon> = {
  light: SunMedium,
  dark: Moon,
  retro: Palette,
  cyberpunk: Zap,
  aurora: Sparkles,
  synthwave: Music,
  paper: Scroll,
};

const THEME_LABEL: Record<AdminTheme, string> = {
  light: "Light",
  dark: "Dark",
  retro: "Retro",
  cyberpunk: "Cyberpunk",
  aurora: "Aurora",
  synthwave: "Synthwave",
  paper: "Paper",
};

const itemClassName =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5";
const activeItemClassName = "bg-brand-50 text-brand-500 dark:bg-brand-500/12 dark:text-brand-400";

export const ThemeToggleButton: React.FC = () => {
  const t = useT();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  const ActiveIcon = THEME_ICON[resolvedTheme];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label={t("Ganti tema")}
        className="dropdown-toggle flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white"
      >
        <ActiveIcon className="h-[1.15rem] w-[1.15rem]" strokeWidth={1.75} />
      </button>
      <Dropdown isOpen={isOpen} onClose={() => setIsOpen(false)} className="w-52 p-2">
        <div className="flex flex-col gap-0.5">
          {ADMIN_THEMES.map((name) => {
            const Icon = THEME_ICON[name];
            const isActive = theme === name;
            return (
              <DropdownItem
                key={name}
                onClick={() => {
                  setTheme(name);
                  setIsOpen(false);
                }}
                baseClassName={itemClassName}
                className={isActive ? activeItemClassName : ""}
              >
                <Icon className="h-4 w-4" strokeWidth={1.75} />
                {THEME_LABEL[name]}
              </DropdownItem>
            );
          })}
          <div className="my-1 border-t border-gray-100 dark:border-gray-800" />
          <DropdownItem
            onClick={() => {
              setTheme("system");
              setIsOpen(false);
            }}
            baseClassName={itemClassName}
            className={theme === "system" ? activeItemClassName : ""}
          >
            <Laptop className="h-4 w-4" strokeWidth={1.75} />
            {t("Sesuai perangkat")}
          </DropdownItem>
        </div>
      </Dropdown>
    </div>
  );
};
