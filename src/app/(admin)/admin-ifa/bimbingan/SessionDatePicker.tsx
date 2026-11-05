"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { ChevronLeft, ChevronRight } from "lucide-react";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Monday-first short weekday names (2024-01-01 is a Monday). */
const WEEKDAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
function weekdayLabels(locale: Locale): { key: string; label: string }[] {
  const formatter = new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "narrow",
    timeZone: "UTC",
  });
  return WEEKDAY_KEYS.map((key, index) => ({
    key,
    label: formatter.format(new Date(Date.UTC(2024, 0, 1 + index))),
  }));
}

const keyOf = (date: Date) => date.toISOString().slice(0, 10);

/** The 6x7 grid shown for `month` (YYYY-MM): from the Monday on or before the
 * 1st, 42 days. Its [start, end) also sizes the sessions request. */
export function monthGrid(month: string) {
  const first = new Date(`${month}-01T00:00:00.000Z`);
  const offset = (first.getUTCDay() + 6) % 7;
  const start = new Date(first.getTime() - offset * DAY_MS);
  const days = Array.from({ length: 42 }, (_, index) =>
    keyOf(new Date(start.getTime() + index * DAY_MS)),
  );
  return { days, from: days[0], to: keyOf(new Date(start.getTime() + 42 * DAY_MS)) };
}

export function shiftMonth(month: string, delta: number) {
  const [year, monthIndex] = month.split("-").map(Number);
  const next = new Date(Date.UTC(year, monthIndex - 1 + delta, 1));
  return next.toISOString().slice(0, 7);
}

/**
 * Compact month calendar for picking any date — past, today or future. Days
 * with Bimbingan sessions carry a dot (and the count in their label).
 */
export function SessionDatePicker({
  month,
  selected,
  todayKey,
  sessionCounts,
  loading,
  onMonthChange,
  onSelect,
}: {
  month: string;
  selected: string;
  todayKey: string;
  sessionCounts: Record<string, number>;
  loading: boolean;
  onMonthChange: (month: string) => void;
  onSelect: (date: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const { days } = monthGrid(month);
  const monthLabel = new Intl.DateTimeFormat(intlTag(locale), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00.000Z`));
  const dayLabel = (key: string) =>
    new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "full", timeZone: "UTC" }).format(
      new Date(`${key}T00:00:00.000Z`),
    );

  return (
    <div className="min-w-0 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onMonthChange(shiftMonth(month, -1))}
          aria-label={t("Bulan sebelumnya")}
          className="flex size-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
        >
          <ChevronLeft className="size-4" />
        </button>
        <p
          className="text-sm font-semibold capitalize text-gray-800 dark:text-white/90"
          aria-live="polite"
        >
          {monthLabel}
        </p>
        <button
          type="button"
          onClick={() => onMonthChange(shiftMonth(month, 1))}
          aria-label={t("Bulan berikutnya")}
          className="flex size-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 text-center text-[11px] font-medium text-gray-400">
        {weekdayLabels(locale).map(({ key, label }) => (
          <span key={key} aria-hidden="true">
            {label}
          </span>
        ))}
      </div>
      <div
        role="grid"
        aria-label={t("Pilih tanggal sesi")}
        aria-busy={loading}
        className="mt-1 grid grid-cols-7 gap-0.5"
      >
        {days.map((key) => {
          const inMonth = key.startsWith(month);
          const isSelected = key === selected;
          const isToday = key === todayKey;
          const count = sessionCounts[key] ?? 0;
          return (
            <button
              key={key}
              type="button"
              role="gridcell"
              data-date={key}
              aria-selected={isSelected}
              aria-label={
                count > 0
                  ? t("{date}, {count} sesi bimbingan", { date: dayLabel(key), count })
                  : dayLabel(key)
              }
              onClick={() => onSelect(key)}
              className={`relative flex h-9 flex-col items-center justify-center rounded-lg text-xs transition-colors ${
                isSelected
                  ? "bg-brand-500 font-semibold text-white"
                  : isToday
                    ? "font-semibold text-brand-600 ring-1 ring-inset ring-brand-300 hover:bg-brand-50 dark:text-brand-300 dark:ring-brand-500/40 dark:hover:bg-brand-500/10"
                    : inMonth
                      ? "text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/5"
                      : "text-gray-300 hover:bg-gray-50 dark:text-gray-600 dark:hover:bg-white/3"
              }`}
            >
              {Number(key.slice(8, 10))}
              {count > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-1 size-1 rounded-full ${isSelected ? "bg-white" : "bg-brand-500"}`}
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-gray-400">
        <span className="flex items-center gap-1">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-500" />
          {t("ada sesi bimbingan")}
        </span>
        <button
          type="button"
          onClick={() => {
            onMonthChange(todayKey.slice(0, 7));
            onSelect(todayKey);
          }}
          className="font-semibold text-brand-500 hover:text-brand-600"
        >
          {t("Hari ini")}
        </button>
      </div>
    </div>
  );
}
