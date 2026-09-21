"use client";

import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import { EyeIcon } from "@/icons";
import type { AdminBimbinganBooking } from "@/lib/adminApi";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  type AdminSortOption,
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "../../_shared/AdminTableTools";

const SORTS: AdminSortOption<AdminBimbinganBooking>[] = [
  {
    value: "date-asc",
    label: msg("Tanggal terdekat"),
    compare: (a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime),
  },
  {
    value: "date-desc",
    label: msg("Tanggal terbaru"),
    compare: (a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime),
  },
  {
    value: "name-asc",
    label: msg("Mahasiswa A–Z"),
    compare: (a, b) => a.studentName.localeCompare(b.studentName, "id"),
  },
];

const bookingSearchText = (item: AdminBimbinganBooking) =>
  [item.studentName, item.topic, item.chapter].filter(Boolean).join(" ");

function formatDate(locale: Locale, value: string, todayKey: string, tomorrowKey: string) {
  const weekday = new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(value));
  const full = new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
  let tag: string | null = null;
  if (value === todayKey) tag = msg("Hari ini");
  else if (value === tomorrowKey) tag = msg("Besok");
  return { label: `${weekday}, ${full}`, tag };
}

export function BimbinganScheduleTable({
  bookings,
  todayKey,
  tomorrowKey,
}: {
  bookings: AdminBimbinganBooking[];
  todayKey: string;
  tomorrowKey: string;
}) {
  const t = useT();
  const locale = useLocale();
  const [scope, setScope] = useState<"upcoming" | "past">("upcoming");

  const scopedItems = useMemo(() => {
    if (scope === "upcoming") return bookings.filter((item) => item.date >= todayKey);
    return bookings.filter((item) => item.date < todayKey);
  }, [bookings, scope, todayKey]);

  const table = useAdminTable({
    items: scopedItems,
    searchText: bookingSearchText,
    sortOptions: SORTS,
    initialSort: scope === "upcoming" ? "date-asc" : "date-desc",
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setScope("upcoming")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            scope === "upcoming"
              ? "bg-brand-500 text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
          }`}
        >
          {t("Mendatang")}
        </button>
        <button
          type="button"
          onClick={() => setScope("past")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            scope === "past"
              ? "bg-brand-500 text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
          }`}
        >
          {t("Riwayat")}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
        <AdminTableToolbar
          state={table}
          sortOptions={SORTS}
          placeholder={t("Cari mahasiswa, topik, atau bab...")}
        />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="border-b border-gray-100 dark:border-gray-800">
              <TableRow>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Tanggal")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Waktu")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Mahasiswa")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Urutan")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Topik")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Bab")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Riwayat")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-right text-xs text-gray-500">
                  {t("Aksi")}
                </TableCell>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
              {table.visibleItems.length === 0 && (
                <AdminTableEmptyRow colSpan={7} filtered={Boolean(table.query)} />
              )}
              {table.visibleItems.map((item) => {
                const { label, tag } = formatDate(locale, item.date, todayKey, tomorrowKey);
                return (
                  <TableRow
                    key={item.bookingId}
                    className={item.date === todayKey ? "bg-brand-50/50 dark:bg-brand-500/5" : ""}
                  >
                    <TableCell className="whitespace-nowrap px-5 py-4 text-sm text-gray-600 dark:text-gray-300">
                      <div className="flex items-center gap-2">
                        <span>{label}</span>
                        {tag && (
                          <Badge size="sm" color={tag === msg("Hari ini") ? "primary" : "info"}>
                            {t(tag)}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-5 py-4 text-sm text-gray-500">
                      {item.startTime} - {item.endTime}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white/90">
                      <Link
                        href={`/admin-ifa/bimbingan/${encodeURIComponent(item.studentId)}/riwayat`}
                        className="hover:text-brand-600 hover:underline"
                      >
                        {item.studentName}
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-5 py-4 text-sm text-gray-500">
                      {item.quota != null
                        ? t("Ke-{order} dari {quota}", { order: item.order, quota: item.quota })
                        : t("Ke-{order}", { order: item.order })}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-sm text-gray-500">
                      {item.topic || "-"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-5 py-4 text-sm text-gray-500">
                      {item.chapter || "-"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-5 py-4">
                      <Badge size="sm" color={item.progressSubmitted ? "success" : "warning"}>
                        {item.progressSubmitted ? t("Sudah") : t("Belum")}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-5 py-4 text-right">
                      <Link
                        href={`/admin-ifa/bimbingan/${encodeURIComponent(item.studentId)}/riwayat`}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-white/5"
                        title={t("Lihat riwayat bimbingan dan dokumen mahasiswa")}
                      >
                        <EyeIcon className="size-4" />
                        {t("Lihat")}
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <AdminTablePagination state={table} />
      </div>
    </div>
  );
}
