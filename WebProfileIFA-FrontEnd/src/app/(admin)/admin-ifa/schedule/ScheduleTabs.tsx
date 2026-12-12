"use client";

import { useT } from "@/i18n/client";
import { CalendarDays, ListTodo, UploadCloud } from "lucide-react";
import { useState } from "react";
import MonthlyCalendar from "../../../(public)/_components/calendar/monthly-calendar";
import { ImportSeminarCard } from "./ImportSeminarCard";
import { ScheduleTable } from "./ScheduleTable";

type Tab = "calendar" | "list" | "import";

export function ScheduleTabs({
  calendarKey,
  calendarProps,
  scheduleItems,
}: {
  calendarKey: string;
  calendarProps: React.ComponentProps<typeof MonthlyCalendar>;
  scheduleItems: React.ComponentProps<typeof ScheduleTable>["items"];
}) {
  const t = useT();
  const [tab, setTab] = useState<Tab>("calendar");

  const tabs: { key: Tab; icon: React.ElementType; title: string; description: string }[] = [
    {
      key: "calendar",
      icon: CalendarDays,
      title: t("Kalender Bulanan"),
      description: t("Lihat jadwal dalam tampilan kalender"),
    },
    {
      key: "list",
      icon: ListTodo,
      title: t("Daftar Jadwal"),
      description: t("Lihat dan kelola seluruh jadwal kegiatan"),
    },
    {
      key: "import",
      icon: UploadCloud,
      title: t("Import Seminar TA"),
      description: t("Upload jadwal seminar dari file Excel"),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-3">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              aria-pressed={active}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                active
                  ? "border-brand-500 bg-brand-50 dark:border-brand-500 dark:bg-brand-500/10"
                  : "border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-800 dark:bg-white/3 dark:hover:bg-white/5"
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  active
                    ? "bg-brand-500 text-white"
                    : "bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400"
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                  {item.title}
                </p>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                  {item.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {tab === "calendar" && (
        // Same interactive admin calendar used on the public /calendar page —
        // click a date to add a one-off activity, cancel/override an
        // occurrence, or manage that date's bimbingan bookings.
        <MonthlyCalendar key={calendarKey} {...calendarProps} />
      )}
      {tab === "list" && <ScheduleTable items={scheduleItems} />}
      {tab === "import" && <ImportSeminarCard />}
    </div>
  );
}
