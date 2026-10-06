"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import type { AdminPlagiarismCheck } from "@/lib/adminApi";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  Download,
  FileText,
  LayoutGrid,
  List as ListIcon,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";

type StatusFilter = "all" | AdminPlagiarismCheck["status"];
type SortOrder = "newest" | "oldest";

const STATUS_STYLES: Record<AdminPlagiarismCheck["status"], string> = {
  Menunggu: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  Disetujui: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200",
  "Perlu Revisi": "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200",
};

function monthKey(value: string) {
  return value.slice(0, 7);
}

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function formatMonthLabel(locale: Locale, key: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${key}-01T00:00:00.000Z`));
}

function StatusPill({ status, label }: { status: AdminPlagiarismCheck["status"]; label: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status]}`}
    >
      {label}
    </span>
  );
}

function FileTypeIcon() {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300">
      <FileText className="h-4 w-4" />
    </span>
  );
}

export function DokumenBapFileManager({ items }: { items: AdminPlagiarismCheck[] }) {
  const t = useT();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"list" | "grid">("list");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [month, setMonth] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");

  const months = useMemo(() => {
    const keys = new Set(items.map((item) => monthKey(item.createdAt)));
    return Array.from(keys)
      .sort((a, b) => b.localeCompare(a))
      .map((key) => ({ key, label: formatMonthLabel(locale, key) }));
  }, [items, locale]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: items.length,
      Menunggu: 0,
      Disetujui: 0,
      "Perlu Revisi": 0,
    };
    for (const item of items) counts[item.status] += 1;
    return counts;
  }, [items]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const from = dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).getTime() : undefined;
    const to = dateTo ? new Date(`${dateTo}T23:59:59.999Z`).getTime() : undefined;

    const result = items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (month !== "all" && monthKey(item.createdAt) !== month) return false;
      const createdAtMs = new Date(item.createdAt).getTime();
      if (from !== undefined && createdAtMs < from) return false;
      if (to !== undefined && createdAtMs > to) return false;
      if (needle) {
        const haystack =
          `${item.thesisStudent.name ?? ""} ${item.thesisStudent.nim} ${item.bapDocumentName}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });

    result.sort((a, b) => {
      const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return sortOrder === "newest" ? -diff : diff;
    });
    return result;
  }, [items, query, statusFilter, month, dateFrom, dateTo, sortOrder]);

  const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: "all", label: t("Semua") },
    { value: "Menunggu", label: t("Menunggu") },
    { value: "Perlu Revisi", label: t("Perlu Revisi") },
    { value: "Disetujui", label: t("Disetujui") },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-65 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("Cari nama mahasiswa, NIM, atau nama file...")}
            className="h-10 w-full rounded-lg border border-gray-200 bg-white pl-9 pr-3 text-sm text-gray-900 dark:border-gray-800 dark:bg-gray-900 dark:text-white"
          />
        </div>
        <div className="flex shrink-0 overflow-hidden rounded-lg border border-gray-200 dark:border-gray-800">
          <button
            type="button"
            onClick={() => setView("list")}
            aria-label={t("Tampilan daftar")}
            className={`flex h-10 w-10 items-center justify-center ${
              view === "list"
                ? "bg-brand-500 text-white"
                : "bg-white text-gray-500 hover:bg-gray-50 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800"
            }`}
          >
            <ListIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setView("grid")}
            aria-label={t("Tampilan grid")}
            className={`flex h-10 w-10 items-center justify-center border-l border-gray-200 dark:border-gray-800 ${
              view === "grid"
                ? "bg-brand-500 text-white"
                : "bg-white text-gray-500 hover:bg-gray-50 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800"
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {STATUS_FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setStatusFilter(option.value)}
            aria-pressed={statusFilter === option.value}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors ${
              statusFilter === option.value
                ? "bg-brand-500 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
            }`}
          >
            {option.label}
            <span
              className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                statusFilter === option.value
                  ? "bg-white text-brand-500"
                  : "bg-white text-gray-600 dark:bg-gray-700 dark:text-gray-200"
              }`}
            >
              {statusCounts[option.value]}
            </span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label
            htmlFor="dokumen-bap-month"
            className="mb-1 block text-xs font-semibold text-gray-500 dark:text-gray-400"
          >
            {t("Bulan")}
          </label>
          <select
            id="dokumen-bap-month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className="h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 dark:border-gray-800 dark:bg-gray-900 dark:text-white"
          >
            <option value="all">{t("Semua bulan")}</option>
            {months.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="dokumen-bap-from"
            className="mb-1 block text-xs font-semibold text-gray-500 dark:text-gray-400"
          >
            {t("Dari tanggal")}
          </label>
          <input
            id="dokumen-bap-from"
            type="date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
            className="h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 dark:border-gray-800 dark:bg-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label
            htmlFor="dokumen-bap-to"
            className="mb-1 block text-xs font-semibold text-gray-500 dark:text-gray-400"
          >
            {t("Sampai tanggal")}
          </label>
          <input
            id="dokumen-bap-to"
            type="date"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
            className="h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 dark:border-gray-800 dark:bg-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label
            htmlFor="dokumen-bap-sort"
            className="mb-1 block text-xs font-semibold text-gray-500 dark:text-gray-400"
          >
            {t("Urutkan")}
          </label>
          <div className="flex overflow-hidden rounded-lg border border-gray-200 dark:border-gray-800">
            <select
              id="dokumen-bap-sort"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
              className="h-10 border-0 bg-white px-3 text-sm text-gray-900 dark:bg-gray-900 dark:text-white"
            >
              <option value="newest">{t("Terbaru")}</option>
              <option value="oldest">{t("Terlama")}</option>
            </select>
            <span className="flex items-center border-l border-gray-200 bg-gray-50 px-2.5 text-gray-400 dark:border-gray-800 dark:bg-gray-800/60">
              {sortOrder === "newest" ? (
                <ArrowDownAZ className="h-4 w-4" />
              ) : (
                <ArrowUpAZ className="h-4 w-4" />
              )}
            </span>
          </div>
        </div>
        {(statusFilter !== "all" || month !== "all" || dateFrom || dateTo || query) && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatusFilter("all");
              setMonth("all");
              setDateFrom("");
              setDateTo("");
            }}
            className="h-10 shrink-0 rounded-lg border border-gray-200 px-3 text-xs font-semibold text-gray-600 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            {t("Reset filter")}
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
        <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-gray-800/40">
          <p className="text-sm font-semibold text-gray-900 dark:text-white">{t("Dokumen BAP")}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t("{count} dokumen", { count: filtered.length })}
          </p>
        </div>

        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
            {t("Tidak ada dokumen yang cocok.")}
          </p>
        ) : view === "list" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-200 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:text-gray-400">
                  <th className="px-4 py-3">{t("Mahasiswa")}</th>
                  <th className="px-4 py-3">{t("Dokumen")}</th>
                  <th className="px-4 py-3">{t("Status")}</th>
                  <th className="px-4 py-3">{t("Tanggal")}</th>
                  <th className="px-4 py-3 text-right">{t("Aksi")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-gray-100 last:border-0 dark:border-gray-800"
                  >
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {item.thesisStudent.name || item.thesisStudent.nim}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {item.thesisStudent.nim}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <FileTypeIcon />
                        <span className="text-sm text-gray-900 dark:text-white">
                          {item.bapDocumentName}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={item.status} label={t(item.status)} />
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">
                      {formatDate(locale, item.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <a
                        href={`/api/admin/plagiarism-checks/${item.id}/file`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-500 hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {t("Unduh")}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4 dark:border-gray-800"
              >
                <div className="flex items-start justify-between gap-2">
                  <FileTypeIcon />
                  <StatusPill status={item.status} label={t(item.status)} />
                </div>
                <div>
                  <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                    {item.bapDocumentName}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    {item.thesisStudent.name || item.thesisStudent.nim} · {item.thesisStudent.nim}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    {formatDate(locale, item.createdAt)}
                  </p>
                </div>
                <div className="mt-auto pt-1">
                  <a
                    href={`/api/admin/plagiarism-checks/${item.id}/file`}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t("Unduh")}
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
