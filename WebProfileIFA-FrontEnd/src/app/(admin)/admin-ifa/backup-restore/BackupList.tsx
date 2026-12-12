"use client";

import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminBackup } from "@/lib/adminApi";
import {
  Database,
  Download,
  Eye,
  HardDrive,
  Package,
  RotateCcw,
  Shield,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  type AdminSortOption,
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "../_shared/AdminTableTools";
import { RestoreConfirmDialog } from "./RestoreConfirmDialog";

function backupKind(b: AdminBackup): "Full System" | "Database" | "File" {
  if (b.includesDatabase && b.includesFiles) return "Full System";
  if (b.includesDatabase) return "Database";
  return "File";
}

const KIND_META: Record<ReturnType<typeof backupKind>, { color: "primary" | "info" | "warning"; icon: typeof Database }> = {
  Database: { color: "primary", icon: Database },
  "Full System": { color: "info", icon: Package },
  File: { color: "warning", icon: HardDrive },
};

const STATUS_COLOR = {
  success: "success",
  partial: "warning",
  failed: "error",
} as const;

const STATUS_LABEL: Record<AdminBackup["status"], string> = {
  success: msg("Berhasil"),
  partial: msg("Sebagian"),
  failed: msg("Gagal"),
};

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[i]}`;
}

function totalSize(b: AdminBackup): number {
  return (b.dbSizeBytes ?? 0) + (b.filesSizeBytes ?? 0);
}

const SORTS: AdminSortOption<AdminBackup>[] = [
  { value: "date-desc", label: msg("Terbaru dahulu"), compare: (a, b) => b.createdAt.localeCompare(a.createdAt) },
  { value: "date-asc", label: msg("Terlama dahulu"), compare: (a, b) => a.createdAt.localeCompare(b.createdAt) },
  { value: "size-desc", label: msg("Ukuran terbesar"), compare: (a, b) => totalSize(b) - totalSize(a) },
];

const backupSearchText = (item: AdminBackup) => [item.id, item.triggeredBy, backupKind(item)].join(" ");

export function BackupList({ initial }: { initial: AdminBackup[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [kindFilter, setKindFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(initial[0]?.id ?? null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<AdminBackup | null>(null);

  const filtered = initial.filter(
    (b) =>
      (kindFilter === "all" || backupKind(b) === kindFilter) &&
      (statusFilter === "all" || b.status === statusFilter),
  );
  const table = useAdminTable({
    items: filtered,
    searchText: backupSearchText,
    sortOptions: SORTS,
    initialSort: "date-desc",
  });

  const selected = initial.find((b) => b.id === selectedId);

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(iso),
    );

  const handleDelete = async (item: AdminBackup) => {
    if (!window.confirm(t('Hapus backup "{id}"? Tindakan ini tidak dapat dibatalkan.', { id: item.id })))
      return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/backups/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to delete backup");
      }
      if (selectedId === item.id) setSelectedId(null);
      router.refresh();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : t("Failed to delete backup"));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
          <AdminTableToolbar
            state={table}
            sortOptions={SORTS}
            placeholder={t("Cari backup...")}
            extraFilter={
              <>
                <select
                  value={kindFilter}
                  onChange={(e) => setKindFilter(e.target.value)}
                  className="h-10 min-w-36 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                >
                  <option value="all">{t("Semua Tipe")}</option>
                  <option value="Database">{t("Database")}</option>
                  <option value="Full System">{t("Full System")}</option>
                  <option value="File">{t("File")}</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 min-w-36 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                >
                  <option value="all">{t("Semua Status")}</option>
                  <option value="success">{t("Berhasil")}</option>
                  <option value="partial">{t("Sebagian")}</option>
                  <option value="failed">{t("Gagal")}</option>
                </select>
              </>
            }
          />
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-gray-800">
                <TableRow>
                  <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Nama Backup")}
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Jenis")}
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Ukuran")}
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Tanggal")}
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Status")}
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3">
                    <span className="sr-only">{t("Actions")}</span>
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                {table.visibleItems.length === 0 && (
                  <AdminTableEmptyRow colSpan={6} filtered={Boolean(table.query)} />
                )}
                {table.visibleItems.map((item) => {
                  const kind = backupKind(item);
                  const kindMeta = KIND_META[kind];
                  const KindIcon = kindMeta.icon;
                  return (
                    <TableRow
                      key={item.id}
                      className={item.id === selectedId ? "bg-brand-50/60 dark:bg-brand-500/10" : ""}
                    >
                      <TableCell className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <KindIcon className="h-4 w-4 shrink-0 text-gray-400" />
                          <span className="font-mono text-sm font-medium text-gray-800 dark:text-white/90">
                            {item.id}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="px-5 py-4">
                        <Badge size="sm" color={kindMeta.color}>
                          {t(kind)}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-5 py-4 text-sm text-gray-600 dark:text-gray-300">
                        {formatBytes(totalSize(item))}
                      </TableCell>
                      <TableCell className="px-5 py-4 text-sm text-gray-500 dark:text-gray-400">
                        {formatDate(item.createdAt)}
                      </TableCell>
                      <TableCell className="px-5 py-4">
                        <Badge size="sm" color={STATUS_COLOR[item.status]}>
                          {t(STATUS_LABEL[item.status])}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedId(item.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-brand-600 dark:text-gray-400 dark:hover:bg-white/5"
                            title={t("Lihat detail")}
                          >
                            <Eye className="size-4" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            disabled={busyId === item.id}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-400 dark:hover:bg-error-500/10"
                            title={t("Delete")}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <AdminTablePagination state={table} />
        </div>

        {selected ? (
          <div className="flex h-full flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Database className="h-5 w-5 text-brand-500" />
                <h3 className="font-mono text-sm font-bold text-gray-800 dark:text-white/90">
                  {selected.id}
                </h3>
                <Badge size="sm" color={STATUS_COLOR[selected.status]}>
                  {t(STATUS_LABEL[selected.status])}
                </Badge>
              </div>
            </div>

            {selected.error && (
              <p className="rounded-lg bg-error-50 p-3 text-xs text-error-600 dark:bg-error-500/10 dark:text-error-400">
                {selected.error}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">{t("Jenis Backup")}</p>
                <p className="mt-0.5 text-gray-700 dark:text-gray-300">{t(backupKind(selected))}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">{t("Lokasi Penyimpanan")}</p>
                <p className="mt-0.5 text-gray-700 dark:text-gray-300">{t("Local Storage")}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">{t("Ukuran Database")}</p>
                <p className="mt-0.5 text-gray-700 dark:text-gray-300">{formatBytes(selected.dbSizeBytes)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">{t("Ukuran File")}</p>
                <p className="mt-0.5 text-gray-700 dark:text-gray-300">{formatBytes(selected.filesSizeBytes)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">{t("Tanggal Dibuat")}</p>
                <p className="mt-0.5 text-gray-700 dark:text-gray-300">{formatDate(selected.createdAt)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">{t("Dibuat Oleh")}</p>
                <p className="mt-0.5 truncate text-gray-700 dark:text-gray-300">{selected.triggeredBy}</p>
              </div>
            </div>

            <div className="flex gap-2">
              {selected.includesDatabase && selected.dbSizeBytes !== null && (
                <a
                  href={`/api/admin/backups/${encodeURIComponent(selected.id)}/database/download`}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t("Unduh Database")}
                </a>
              )}
              {selected.includesFiles && selected.filesSizeBytes !== null && (
                <a
                  href={`/api/admin/backups/${encodeURIComponent(selected.id)}/files/download`}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t("Unduh File")}
                </a>
              )}
            </div>

            <div className="rounded-xl border border-gray-100 p-3 dark:border-gray-800">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300">
                <Shield className="h-3.5 w-3.5" />
                {t("Pengaman otomatis")}
              </p>
              <p className="text-xs text-gray-400">
                {t(
                  "Setiap restore otomatis membuat backup pengaman dari kondisi saat ini terlebih dahulu, sehingga restore yang salah tetap bisa dibatalkan.",
                )}
              </p>
            </div>

            <button
              type="button"
              disabled={selected.status === "failed"}
              onClick={() => setRestoreTarget(selected)}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              {t("Restore dari Backup Ini")}
            </button>
          </div>
        ) : (
          <div className="flex h-full min-h-64 items-center justify-center rounded-2xl border border-dashed border-gray-200 p-8 text-center text-sm text-gray-400 dark:border-gray-700">
            {t("Pilih backup untuk melihat detail.")}
          </div>
        )}
      </div>

      {restoreTarget && (
        <RestoreConfirmDialog
          backup={restoreTarget}
          onClose={() => setRestoreTarget(null)}
          onDone={() => {
            setRestoreTarget(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
