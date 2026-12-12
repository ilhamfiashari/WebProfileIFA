"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { type TFunction, msg } from "@/i18n/translate";
import { translateActivityMessage } from "@/lib/activity-message";
import type { AdminActivityItem } from "@/lib/adminApi";
import { CalendarClock, CheckCircle2, Clock, FileText } from "lucide-react";
import { useMemo, useState } from "react";
import {
  type AdminSortOption,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "../../_shared/AdminTableTools";

const ACTIVITY_ICON: Record<string, { icon: React.ElementType; className: string }> = {
  document: { icon: FileText, className: "text-brand-500" },
  booking: { icon: CalendarClock, className: "text-warning-500" },
  progress: { icon: Clock, className: "text-blue-light-500" },
  completed: { icon: CheckCircle2, className: "text-success-500" },
};

const TYPE_FILTERS: { value: "all" | AdminActivityItem["type"]; label: string }[] = [
  { value: "all", label: msg("Semua") },
  { value: "progress", label: msg("Progress") },
  { value: "completed", label: msg("Disetujui") },
  { value: "document", label: msg("Dokumen") },
  { value: "booking", label: msg("Jadwal") },
];

const SORTS: AdminSortOption<AdminActivityItem>[] = [
  {
    value: "at-desc",
    label: msg("Terbaru"),
    compare: (a, b) => b.at.localeCompare(a.at),
  },
  {
    value: "at-asc",
    label: msg("Terlama"),
    compare: (a, b) => a.at.localeCompare(b.at),
  },
];

const activitySearchText = (item: AdminActivityItem) => [item.studentName, item.message].join(" ");

function formatWhen(t: TFunction, locale: Locale, value: string) {
  const date = new Date(value);
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60_000);
  const relative =
    minutes < 1
      ? t("Baru saja")
      : minutes < 60
        ? t("{count} menit lalu", { count: minutes })
        : minutes < 1440
          ? t("{count} jam lalu", { count: Math.floor(minutes / 60) })
          : t("{count} hari lalu", { count: Math.floor(minutes / 1440) });
  const absolute = new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  return { relative, absolute };
}

export function ActivityFeedList({ items }: { items: AdminActivityItem[] }) {
  const t = useT();
  const locale = useLocale();
  const [typeFilter, setTypeFilter] = useState<"all" | AdminActivityItem["type"]>("all");

  const scopedItems = useMemo(
    () => (typeFilter === "all" ? items : items.filter((item) => item.type === typeFilter)),
    [items, typeFilter],
  );

  const table = useAdminTable({
    items: scopedItems,
    searchText: activitySearchText,
    sortOptions: SORTS,
    initialSort: "at-desc",
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {TYPE_FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setTypeFilter(option.value)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              typeFilter === option.value
                ? "bg-brand-500 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
            }`}
          >
            {t(option.label)}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
        <AdminTableToolbar
          state={table}
          sortOptions={SORTS}
          placeholder={t("Cari mahasiswa atau aktivitas...")}
        />
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {table.visibleItems.length === 0 && (
            <li className="px-5 py-14 text-center text-sm text-gray-500 dark:text-gray-400">
              {table.query ? t("Data tidak ditemukan.") : t("Belum ada aktivitas.")}
            </li>
          )}
          {table.visibleItems.map((item, index) => {
            const activityIcon = ACTIVITY_ICON[item.type] ?? ACTIVITY_ICON.progress;
            const ActivityIcon = activityIcon.icon;
            const when = formatWhen(t, locale, item.at);
            return (
              <li key={`${item.at}-${index}`} className="flex items-start gap-3 px-5 py-4">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-white/5">
                  <ActivityIcon className={`h-4 w-4 ${activityIcon.className}`} strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                    {item.studentName}
                  </p>
                  <p className="text-xs text-gray-500">
                    {translateActivityMessage(t, item.message)}
                  </p>
                </div>
                <span className="shrink-0 text-right text-xs text-gray-400" title={when.absolute}>
                  {when.relative}
                </span>
              </li>
            );
          })}
        </ul>
        {table.visibleItems.length > 0 && <AdminTablePagination state={table} />}
      </div>
    </div>
  );
}
