"use client";

import { ADMIN_FOCUS_MODE_KEY } from "@/context/focusMode";
import { ADMIN_THEMES, type AdminTheme, useTheme } from "@/context/ThemeContext";
import { useSidebar } from "@/context/SidebarContext";
import { useT } from "@/i18n/client";
import { CalendarDays } from "lucide-react";
import { useEffect, useState } from "react";
import { SettingRow, SettingSwitch } from "./SettingSwitch";

const THEME_LABEL: Record<AdminTheme, string> = {
  light: "Light",
  dark: "Dark",
  retro: "Retro",
  cyberpunk: "Cyberpunk",
  aurora: "Aurora",
  synthwave: "Synthwave",
  paper: "Paper",
};

export function AppPreferencesCard() {
  const t = useT();
  const { theme, setTheme } = useTheme();
  const { setIsExpanded } = useSidebar();
  const [mounted, setMounted] = useState(false);
  const [focus, setFocus] = useState(false);

  // Theme and focus mode live in the browser, so render neutral values until mounted.
  useEffect(() => {
    setMounted(true);
    try {
      setFocus(window.localStorage.getItem(ADMIN_FOCUS_MODE_KEY) === "1");
    } catch {
      // Storage blocked: the switch just starts off.
    }
  }, []);

  const toggleFocus = (on: boolean) => {
    setFocus(on);
    try {
      window.localStorage.setItem(ADMIN_FOCUS_MODE_KEY, on ? "1" : "0");
    } catch {
      // Still applies for this session even if it can't be remembered.
    }
    setIsExpanded(!on);
  };

  const divider = "divide-y divide-gray-100 dark:divide-gray-800";

  return (
    <div className={`flex flex-col ${divider}`}>
      <SettingRow
        id="admin-pref-theme"
        title={t("Theme")}
        description={t("Choose how the admin panel looks.")}
      >
        <select
          aria-labelledby="admin-pref-theme"
          value={mounted ? theme : "system"}
          onChange={(event) => setTheme(event.target.value as AdminTheme | "system")}
          className="h-10 shrink-0 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
        >
          {ADMIN_THEMES.map((name) => (
            <option key={name} value={name}>
              {t(THEME_LABEL[name])}
            </option>
          ))}
          <option value="system">{t("System")}</option>
        </select>
      </SettingRow>

      <SettingRow
        id="admin-pref-focus"
        title={t("Focus mode")}
        description={t("Collapses the side menu to icons so the workspace has more room.")}
      >
        <SettingSwitch labelledBy="admin-pref-focus" checked={focus} onChange={toggleFocus} />
      </SettingRow>

      <SettingRow
        id="admin-pref-calendar"
        title={t("Calendar export")}
        description={t(
          "Download every published class and mentoring schedule as a calendar file (.ics) with a 30-minute reminder. Import it into Google Calendar, Outlook, or Apple Calendar.",
        )}
      >
        <a
          href="/api/admin/calendar.ics"
          download
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-400 dark:ring-gray-700 dark:hover:bg-white/3 dark:hover:text-gray-300"
        >
          <CalendarDays className="h-4 w-4" aria-hidden />
          {t("Download .ics")}
        </a>
      </SettingRow>
    </div>
  );
}
