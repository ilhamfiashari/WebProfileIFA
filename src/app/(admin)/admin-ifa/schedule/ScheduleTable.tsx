"use client";

import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import { PencilIcon, TrashBinIcon } from "@/icons";
import type { AdminScheduleActivity } from "@/lib/adminApi";
import {
  DEFAULT_SESSION_REMINDER_HOURS,
  parseSessionReminderValue,
} from "@/lib/bimbingan-mode";
import { Eye } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  type AdminSortOption,
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "../_shared/AdminTableTools";

const DAYS = [
  "",
  msg("Senin"),
  msg("Selasa"),
  msg("Rabu"),
  msg("Kamis"),
  msg("Jumat"),
  msg("Sabtu"),
  msg("Minggu"),
];

const SORTS: AdminSortOption<AdminScheduleActivity>[] = [
  {
    value: "schedule",
    label: msg("Hari & waktu"),
    compare: (a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime),
  },
  {
    value: "title-asc",
    label: msg("Kegiatan A–Z"),
    compare: (a, b) => a.title.localeCompare(b.title, "id"),
  },
  {
    value: "title-desc",
    label: msg("Kegiatan Z–A"),
    compare: (a, b) => b.title.localeCompare(a.title, "id"),
  },
  {
    value: "category",
    label: msg("Kategori"),
    compare: (a, b) => a.category.localeCompare(b.category, "id"),
  },
  {
    value: "published",
    label: msg("Tayang dahulu"),
    compare: (a, b) => Number(b.published) - Number(a.published),
  },
];
const scheduleSearchText = (item: AdminScheduleActivity) =>
  [item.title, item.category, DAYS[item.dayOfWeek], item.className, item.location]
    .filter(Boolean)
    .join(" ");

function categoryBadgeColor(category: AdminScheduleActivity["category"]) {
  if (category === "Rapat") return "success" as const;
  if (category === "Bimbingan" || category === "Seminar TA") return "warning" as const;
  if (category === "Perkuliahan" || category === "Praktikum") return "primary" as const;
  return "light" as const;
}

const BIMBINGAN_MODE_LABELS = {
  async: msg("Asynchronous"),
  sync_luring: msg("Sync Luring"),
  sync_daring: msg("Sync Daring"),
  hybrid: msg("Hybrid"),
} as const;

export function ScheduleTable({ items }: { items: AdminScheduleActivity[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const table = useAdminTable({
    items,
    searchText: scheduleSearchText,
    sortOptions: SORTS,
    initialSort: "schedule",
  });

  const handleDelete = async (item: AdminScheduleActivity) => {
    if (!window.confirm(t('Hapus kegiatan "{title}"?', { title: item.title }))) return;
    setBusyId(item.id);
    try {
      const response = await fetch(`/api/admin/schedule/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert(t("Kegiatan gagal dihapus. Silakan coba lagi."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <AdminTableToolbar state={table} sortOptions={SORTS} placeholder={t("Cari kegiatan...")} />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="border-b border-gray-100 dark:border-gray-800">
            <TableRow>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                {t("Kegiatan")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                {t("Jadwal")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                {t("Periode")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                {t("Status")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3">
                <span className="sr-only">{t("Aksi")}</span>
              </TableCell>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {table.visibleItems.length === 0 && (
              <AdminTableEmptyRow colSpan={5} filtered={Boolean(table.query)} />
            )}
            {table.visibleItems.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="px-5 py-4">
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                    {item.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Badge size="sm" color={categoryBadgeColor(item.category)}>
                      {t(item.category)}
                    </Badge>
                    {item.category === "Bimbingan" &&
                      item.bimbinganMode &&
                      (item.bimbinganMode === "hybrid" ? (
                        // Badge has no teal tone, and hybrid needs one distinct from
                        // the other three modes, so it borrows Badge's light styling.
                        <span className="inline-flex items-center justify-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-theme-xs font-medium text-teal-700 dark:bg-teal-500/15 dark:text-teal-400">
                          {t(BIMBINGAN_MODE_LABELS.hybrid)}
                        </span>
                      ) : (
                        <Badge
                          size="sm"
                          color={
                            item.bimbinganMode === "async"
                              ? "info"
                              : item.bimbinganMode === "sync_daring"
                                ? "success"
                                : "primary"
                          }
                        >
                          {t(BIMBINGAN_MODE_LABELS[item.bimbinganMode])}
                        </Badge>
                      ))}
                    {item.className && (
                      <span className="text-xs text-gray-500">
                        {t("Kelas {name}", { name: item.className })}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="px-5 py-4 text-sm text-gray-600 dark:text-gray-300">
                  <p>{t(DAYS[item.dayOfWeek])}</p>
                  <p className="text-xs text-gray-500">
                    {item.startTime}–{item.endTime}
                    {item.location ? ` · ${item.location}` : ""}
                  </p>
                  {item.category === "Bimbingan" && item.bimbinganMode === "hybrid" && (
                    <p className="text-xs text-gray-500">
                      {t("Luring {luring} · Async {asyncSeats}", {
                        luring: item.quota ?? "-",
                        asyncSeats: item.asyncQuota ?? "-",
                      })}
                    </p>
                  )}
                  {item.category === "Bimbingan" &&
                    (() => {
                      const deadline = item.fillDeadlineHours ?? 24;
                      const reminders = parseSessionReminderValue(
                        item.sessionReminderHours,
                        deadline > 1 ? DEFAULT_SESSION_REMINDER_HOURS : [],
                      );
                      return (
                        <p className="text-xs text-gray-500">
                          {reminders.length > 0
                            ? t("Batas riwayat H-{deadline}j · Reminder {reminders}", {
                                deadline,
                                reminders: reminders.map((hours) => `H-${hours}j`).join(", "),
                              })
                            : t("Batas riwayat H-{deadline}j · Tanpa reminder", {
                                deadline,
                              })}
                        </p>
                      );
                    })()}
                </TableCell>
                <TableCell className="px-5 py-4 text-sm text-gray-600 dark:text-gray-300">
                  <p>
                    {new Date(item.startDate).toLocaleDateString(intlTag(locale), {
                      timeZone: "Asia/Jakarta",
                    })}
                  </p>
                  <p className="text-xs text-gray-500">
                    {t("{count} minggu", { count: item.recurrenceWeeks })}
                  </p>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <Badge size="sm" color={item.published ? "success" : "warning"}>
                    {item.published ? t("Tampil") : t("Disembunyikan")}
                  </Badge>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <div className="flex items-center justify-end gap-1">
                    <Link
                      href={`/admin-ifa/schedule/${encodeURIComponent(item.id)}/bookings`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
                      title={t("Lihat mahasiswa terdaftar")}
                    >
                      <Eye className="h-4 w-4" strokeWidth={1.75} />
                    </Link>
                    <Link
                      href={`/admin-ifa/schedule/${encodeURIComponent(item.id)}/edit`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
                      title={t("Edit")}
                    >
                      <PencilIcon className="size-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      disabled={busyId === item.id}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-50"
                      title={t("Hapus")}
                    >
                      <TrashBinIcon className="size-4" />
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <AdminTablePagination state={table} />
    </div>
  );
}
