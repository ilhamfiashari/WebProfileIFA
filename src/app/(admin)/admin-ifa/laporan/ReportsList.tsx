"use client";

import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import { TrashBinIcon } from "@/icons";
import type { AdminFeedbackReport } from "@/lib/adminApi";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  type AdminSortOption,
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "../_shared/AdminTableTools";

const STATUSES = [msg("Baru"), msg("Ditinjau"), msg("Selesai")] as const;

const STATUS_BADGE: Record<string, string> = {
  Baru: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
  Ditinjau:
    "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-400",
  Selesai: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
};

const TYPE_BADGE: Record<string, string> = {
  Bug: "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400",
  "Saran Fitur": "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400",
};

const SORTS: AdminSortOption<AdminFeedbackReport>[] = [
  {
    value: "newest",
    label: msg("Laporan terbaru"),
    compare: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  },
  {
    value: "oldest",
    label: msg("Laporan terlama"),
    compare: (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  },
];
const reportSearchText = (item: AdminFeedbackReport) =>
  [item.studentName, item.studentEmail, item.type, item.message].join(" ");

export function ReportsList({ reports }: { reports: AdminFeedbackReport[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const table = useAdminTable({
    items: reports,
    searchText: reportSearchText,
    sortOptions: SORTS,
    initialSort: "newest",
  });

  const handleStatusChange = async (report: AdminFeedbackReport, status: string) => {
    setBusyId(report.id);
    try {
      const res = await fetch(`/api/admin/feedback-reports/${encodeURIComponent(report.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert(t("Gagal mengubah status. Coba lagi."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (report: AdminFeedbackReport) => {
    if (
      !window.confirm(
        t("Hapus laporan dari {v}?", { v: report.studentName || report.studentEmail }),
      )
    )
      return;
    setBusyId(report.id);
    try {
      const res = await fetch(`/api/admin/feedback-reports/${encodeURIComponent(report.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert(t("Gagal menghapus laporan. Coba lagi."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <AdminTableToolbar state={table} sortOptions={SORTS} placeholder={t("Cari laporan...")} />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="border-b border-gray-100 dark:border-gray-800">
            <TableRow>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                {t("Pelapor")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                {t("Jenis")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                {t("Pesan")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                {t("Waktu")}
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
              <AdminTableEmptyRow colSpan={6} filtered={Boolean(table.query)} />
            )}
            {table.visibleItems.map((report) => (
              <TableRow key={report.id}>
                <TableCell className="px-5 py-4">
                  <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                    {report.studentName || "-"}
                  </p>
                  <p className="text-xs text-gray-500">{report.studentEmail}</p>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TYPE_BADGE[report.type] ?? ""}`}
                  >
                    {t(report.type)}
                  </span>
                </TableCell>
                <TableCell className="max-w-xl px-5 py-4 text-sm text-gray-700 dark:text-gray-300">
                  <p className="whitespace-pre-wrap">{report.message}</p>
                  {report.screenshotName && (
                    <a
                      href={`/api/admin/feedback-reports/${encodeURIComponent(report.id)}/screenshot`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-xs font-semibold text-brand-500 hover:underline"
                    >
                      {t("Lihat screenshot →")}
                    </a>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap px-5 py-4 text-xs text-gray-500">
                  {new Date(report.createdAt).toLocaleString(intlTag(locale), {
                    timeZone: "Asia/Jakarta",
                  })}
                </TableCell>
                <TableCell className="px-5 py-4">
                  <select
                    value={report.status}
                    onChange={(event) => handleStatusChange(report, event.target.value)}
                    disabled={busyId === report.id}
                    className={`rounded-lg border-0 px-2 py-1 text-xs font-semibold disabled:opacity-50 ${STATUS_BADGE[report.status] ?? ""}`}
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {t(status)}
                      </option>
                    ))}
                  </select>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <button
                    type="button"
                    onClick={() => handleDelete(report)}
                    disabled={busyId === report.id}
                    className="ml-auto flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-50"
                    title={t("Hapus")}
                  >
                    <TrashBinIcon className="size-4" />
                  </button>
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
