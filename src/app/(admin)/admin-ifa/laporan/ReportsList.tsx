"use client";

import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminFeedbackReport } from "@/lib/adminApi";
import {
  Bug,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Lightbulb,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AdminTableEmptyRow, AdminTablePagination, useAdminTable } from "../_shared/AdminTableTools";

type Status = "Baru" | "Ditinjau" | "Selesai";
const STATUSES: Status[] = [msg("Baru"), msg("Ditinjau"), msg("Selesai")] as Status[];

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

const TYPE_ICON: Record<string, typeof Bug> = {
  Bug: Bug,
  "Saran Fitur": Lightbulb,
};

type QuickFilter = "all" | "Bug" | "Saran Fitur" | "Selesai" | "Ditinjau";

function reporterInitials(report: AdminFeedbackReport) {
  const source = report.studentName?.trim() || report.studentEmail;
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const letters = (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "");
  return letters.toUpperCase() || "?";
}

/** The real data is one free-text message — "Judul" splits its first line
 * off as a heading (truncated if that line alone is very long) rather than
 * inventing a separate title the report was never submitted with. */
function splitTitle(message: string, limit = 60) {
  const firstLine = message.split("\n")[0]?.trim() || message.trim();
  if (firstLine.length <= limit) return { title: firstLine || "-", rest: message.slice(firstLine.length).trim() };
  return { title: `${firstLine.slice(0, limit)}…`, rest: "" };
}

export function ReportsList({ reports }: { reports: AdminFeedbackReport[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | Status>("all");
  const [dateFilter, setDateFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const counts = {
    all: reports.length,
    Bug: reports.filter((r) => r.type === "Bug").length,
    "Saran Fitur": reports.filter((r) => r.type === "Saran Fitur").length,
    Selesai: reports.filter((r) => r.status === "Selesai").length,
    Ditinjau: reports.filter((r) => r.status === "Ditinjau").length,
  };

  const formatDateTime = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(value),
    );

  const quickFiltered = useMemo(() => {
    if (quickFilter === "all") return reports;
    if (quickFilter === "Bug" || quickFilter === "Saran Fitur") {
      return reports.filter((r) => r.type === quickFilter);
    }
    return reports.filter((r) => r.status === quickFilter);
  }, [reports, quickFilter]);

  const filtered = useMemo(
    () =>
      quickFiltered.filter((r) => {
        if (typeFilter !== "all" && r.type !== typeFilter) return false;
        if (statusFilter !== "all" && r.status !== statusFilter) return false;
        if (dateFilter) {
          const local = new Date(r.createdAt);
          const key = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, "0")}-${String(local.getDate()).padStart(2, "0")}`;
          if (key !== dateFilter) return false;
        }
        return true;
      }),
    [quickFiltered, typeFilter, statusFilter, dateFilter],
  );

  const table = useAdminTable({
    items: filtered,
    searchText: (r) => [r.studentName, r.studentEmail, r.type, r.message].join(" "),
    sortOptions: [
      {
        value: "newest",
        label: msg("Terbaru"),
        compare: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      },
    ],
    initialSort: "newest",
  });

  const selected = reports.find((r) => r.id === selectedId) ?? null;

  const resetFilters = () => {
    table.setQuery("");
    setQuickFilter("all");
    setTypeFilter("all");
    setStatusFilter("all");
    setDateFilter("");
  };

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
      if (selectedId === report.id) setSelectedId(null);
      router.refresh();
    } catch {
      window.alert(t("Gagal menghapus laporan. Coba lagi."));
    } finally {
      setBusyId(null);
    }
  };

  const quickFilters: { key: QuickFilter; label: string; icon: typeof Bug }[] = [
    { key: "all", label: t("Semua"), icon: FileText },
    { key: "Bug", label: t("Bug"), icon: Bug },
    { key: "Saran Fitur", label: t("Saran Fitur"), icon: Lightbulb },
    { key: "Selesai", label: t("Selesai"), icon: CheckCircle2 },
    { key: "Ditinjau", label: t("Ditinjau"), icon: Clock },
  ];
  const quickFilterCount = (key: QuickFilter) => (key === "all" ? counts.all : counts[key]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          icon={FileText}
          tone="bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15"
          label={t("Semua Laporan")}
          value={counts.all}
        />
        <StatCard
          icon={Bug}
          tone="bg-error-50 text-error-600 dark:bg-error-500/15"
          label={t("Laporan Bug")}
          value={counts.Bug}
        />
        <StatCard
          icon={Lightbulb}
          tone="bg-warning-50 text-warning-600 dark:bg-warning-500/15"
          label={t("Saran Fitur")}
          value={counts["Saran Fitur"]}
        />
        <StatCard
          icon={CheckCircle2}
          tone="bg-success-50 text-success-600 dark:bg-success-500/15"
          label={t("Selesai")}
          value={counts.Selesai}
        />
        <StatCard
          icon={Clock}
          tone="bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15"
          label={t("Ditinjau")}
          value={counts.Ditinjau}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            role="searchbox"
            value={table.query}
            onChange={(event) => table.setQuery(event.target.value)}
            placeholder={t("Cari nama pelapor, email, judul, atau isi laporan...")}
            className="h-10 w-full rounded-lg border border-gray-300 bg-transparent pl-9 pr-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value)}
          aria-label={t("Filter jenis laporan")}
          className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        >
          <option value="all">{t("Semua Jenis")}</option>
          <option value="Bug">{t("Bug")}</option>
          <option value="Saran Fitur">{t("Saran Fitur")}</option>
        </select>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
          aria-label={t("Filter status laporan")}
          className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        >
          <option value="all">{t("Semua Status")}</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(status)}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(event) => setDateFilter(event.target.value)}
          aria-label={t("Filter tanggal")}
          className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        />
        <button
          type="button"
          onClick={resetFilters}
          className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          <X className="size-4" />
          {t("Reset")}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {quickFilters.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setQuickFilter(key)}
            aria-pressed={quickFilter === key}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              quickFilter === key
                ? "bg-brand-500 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
            }`}
          >
            <Icon className="size-3.5" />
            {label} ({quickFilterCount(key)})
          </button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed">
              <thead className="border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="w-48 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Pelapor")}
                  </th>
                  <th className="w-24 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Jenis")}
                  </th>
                  <th className="px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Judul / Ringkasan")}
                  </th>
                  <th className="w-28 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Waktu")}
                  </th>
                  <th className="w-24 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Status")}
                  </th>
                  <th className="w-24 px-3 py-2">
                    <span className="sr-only">{t("Aksi")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {table.visibleItems.length === 0 && (
                  <AdminTableEmptyRow colSpan={6} filtered={reports.length > 0} />
                )}
                {table.visibleItems.map((report) => {
                  const { title, rest } = splitTitle(report.message);
                  return (
                    <tr
                      key={report.id}
                      onClick={() => setSelectedId(report.id)}
                      className={`cursor-pointer transition-colors ${
                        selectedId === report.id
                          ? "bg-brand-50 dark:bg-brand-500/10"
                          : "hover:bg-gray-50 dark:hover:bg-white/3"
                      }`}
                    >
                      <td className="px-3 py-3 text-sm">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                            {reporterInitials(report)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-gray-800 dark:text-white/90">
                              {report.studentName || "-"}
                            </p>
                            <p className="truncate text-xs text-gray-400">{report.studentEmail}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TYPE_BADGE[report.type] ?? ""}`}
                        >
                          {t(report.type)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-sm">
                        <p className="truncate font-medium text-gray-800 dark:text-white/90">
                          {title}
                        </p>
                        {rest && <p className="truncate text-xs text-gray-400">{rest}</p>}
                      </td>
                      <td className="px-3 py-3 text-xs text-gray-500 dark:text-gray-400">
                        {formatDateTime(report.createdAt)}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[report.status] ?? ""}`}
                        >
                          {t(report.status)}
                        </span>
                      </td>
                      <td className="px-3 py-3" onClick={(event) => event.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedId(report.id)}
                            title={t("Lihat Detail")}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                          >
                            <Eye className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedId(report.id)}
                            title={t("Ubah Status")}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                          >
                            <Pencil className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(report)}
                            disabled={busyId === report.id}
                            title={t("Hapus")}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-error-500/15"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <AdminTablePagination state={table} />
        </div>

        {/* Detail panel ----------------------------------------------- */}
        <div className="h-fit rounded-xl border border-gray-200 p-5 dark:border-gray-800">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-semibold text-gray-800 dark:text-white/90">{t("Detail Laporan")}</h3>
            {selected && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label={t("Tutup")}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {!selected ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/5">
                <FileText className="size-7" />
              </span>
              <p className="mt-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("Pilih laporan untuk melihat detail.")}
              </p>
              <p className="text-xs text-gray-400">
                {t("Klik salah satu baris pada daftar laporan di sebelah kiri.")}
              </p>
            </div>
          ) : (
            <DetailPanel
              report={selected}
              busy={busyId === selected.id}
              onStatusChange={(status) => handleStatusChange(selected, status)}
              onDelete={() => handleDelete(selected)}
              formatDateTime={formatDateTime}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  tone,
  label,
  value,
}: {
  icon: typeof Bug;
  tone: string;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${tone}`}>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs text-gray-500 dark:text-gray-400">{label}</p>
        <p className="text-xl font-bold text-gray-800 dark:text-white/90">{value}</p>
      </div>
    </div>
  );
}

function DetailPanel({
  report,
  busy,
  onStatusChange,
  onDelete,
  formatDateTime,
}: {
  report: AdminFeedbackReport;
  busy: boolean;
  onStatusChange: (status: string) => void;
  onDelete: () => void;
  formatDateTime: (value: string) => string;
}) {
  const t = useT();
  const { title } = splitTitle(report.message);
  const TypeIcon = TYPE_ICON[report.type];

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
          {reporterInitials(report)}
        </span>
        <div className="min-w-0">
          <p className="break-words font-semibold text-gray-800 dark:text-white/90">
            {report.studentName || "-"}
          </p>
          <p className="truncate text-xs text-gray-400">{report.studentEmail}</p>
          <p className="text-xs text-gray-400">{formatDateTime(report.createdAt)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${TYPE_BADGE[report.type] ?? ""}`}
        >
          {TypeIcon && <TypeIcon className="size-3.5" />}
          {t(report.type)}
        </span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[report.status] ?? ""}`}
        >
          {t(report.status)}
        </span>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">{t("Judul")}</p>
        <p className="mt-1 font-medium text-gray-800 dark:text-white/90">{title}</p>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
          {t("Deskripsi")}
        </p>
        <p className="mt-1 whitespace-pre-wrap break-words text-gray-700 dark:text-gray-300">
          {report.message}
        </p>
      </div>

      {report.screenshotName && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
            {t("Screenshot")}
          </p>
          <a
            href={`/api/admin/feedback-reports/${encodeURIComponent(report.id)}/screenshot`}
            target="_blank"
            rel="noreferrer"
            className="mt-2 block overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- admin-only file served by our own API, not a Next-optimizable asset */}
            <img
              src={`/api/admin/feedback-reports/${encodeURIComponent(report.id)}/screenshot`}
              alt={t("Screenshot laporan")}
              className="h-auto w-full object-cover"
            />
          </a>
        </div>
      )}

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
          {t("Tindak Lanjut")}
        </p>
        {report.reviewedAt ? (
          <p className="mt-1 flex items-center gap-2 text-gray-700 dark:text-gray-300">
            <CheckCircle2 className="size-4 shrink-0 text-success-500" />
            {t("Status terakhir diubah {date}", { date: formatDateTime(report.reviewedAt) })}
          </p>
        ) : (
          <p className="mt-1 text-gray-400">{t("Belum ada tindak lanjut.")}</p>
        )}
      </div>

      <label className="grid gap-1.5 text-xs font-medium text-gray-600 dark:text-gray-400">
        {t("Ubah Status")}
        <select
          value={report.status}
          onChange={(event) => onStatusChange(event.target.value)}
          disabled={busy}
          className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-800 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
        >
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(status)}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={onDelete}
        disabled={busy}
        className="flex h-10 items-center justify-center gap-2 rounded-lg border border-error-200 text-sm font-medium text-error-600 hover:bg-error-50 disabled:opacity-50 dark:border-error-500/30 dark:text-error-400 dark:hover:bg-error-500/10"
      >
        <Trash2 className="size-4" />
        {t("Hapus Laporan")}
      </button>
    </div>
  );
}
