"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  FileDown,
  FileText,
  LayoutGrid,
  List as ListIcon,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { StatusBadge } from "../_components/StatusBadge";

export type BapDocumentItem = {
  id: string;
  name: string;
  status?: "Menunggu" | "Disetujui" | "Perlu Revisi";
  /** Raw ISO date, used for filtering/sorting — `dateLabel` is the display string. */
  date?: string;
  dateLabel?: string;
  downloadHref?: string;
  downloadLabel?: string;
  actionHref?: string;
  actionLabel?: string;
};

type StatusFilter = "all" | "Menunggu" | "Disetujui" | "Perlu Revisi";
type SortOrder = "newest" | "oldest";

function monthKey(value: string) {
  return value.slice(0, 7);
}

function formatMonthLabel(locale: Locale, key: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${key}-01T00:00:00.000Z`));
}

function FileTypeIcon() {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400">
      <FileText className="h-4 w-4" />
    </span>
  );
}

function DocumentAction({ item }: { item: BapDocumentItem }) {
  if (item.downloadHref) {
    return (
      <a
        href={item.downloadHref}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
      >
        <FileDown className="h-3.5 w-3.5" />
        {item.downloadLabel}
      </a>
    );
  }
  if (item.actionHref) {
    return (
      <a href={item.actionHref} className="text-xs font-semibold text-primary hover:underline">
        {item.actionLabel}
      </a>
    );
  }
  return <span className="text-xs text-muted-foreground">{item.actionLabel}</span>;
}

function DocumentRow({ item, t }: { item: BapDocumentItem; t: (source: string) => string }) {
  return (
    <tr className="border-b border-border last:border-0">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <FileTypeIcon />
          <span className="text-sm font-medium text-foreground">{item.name}</span>
        </div>
      </td>
      <td className="px-4 py-3 text-xs text-muted-foreground">{t("PDF")}</td>
      <td className="px-4 py-3">
        {item.status ? (
          <StatusBadge status={item.status} />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </td>
      <td className="px-4 py-3 text-xs text-muted-foreground">{item.dateLabel ?? "—"}</td>
      <td className="px-4 py-3 text-right">
        <DocumentAction item={item} />
      </td>
    </tr>
  );
}

function DocumentCard({ item }: { item: BapDocumentItem }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
      <div className="flex items-start justify-between gap-2">
        <FileTypeIcon />
        {item.status && <StatusBadge status={item.status} />}
      </div>
      <div>
        <p className="text-sm font-medium text-foreground">{item.name}</p>
        {item.dateLabel && <p className="mt-0.5 text-xs text-muted-foreground">{item.dateLabel}</p>}
      </div>
      <div className="mt-auto pt-1">
        <DocumentAction item={item} />
      </div>
    </div>
  );
}

export function DokumenBapManager({ items }: { items: BapDocumentItem[] }) {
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
    const keys = new Set(items.flatMap((item) => (item.date ? [monthKey(item.date)] : [])));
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
    for (const item of items) {
      if (item.status) counts[item.status] += 1;
    }
    return counts;
  }, [items]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const from = dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).getTime() : undefined;
    const to = dateTo ? new Date(`${dateTo}T23:59:59.999Z`).getTime() : undefined;

    const result = items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (month !== "all" && (!item.date || monthKey(item.date) !== month)) return false;
      if (item.date) {
        const createdAtMs = new Date(item.date).getTime();
        if (from !== undefined && createdAtMs < from) return false;
        if (to !== undefined && createdAtMs > to) return false;
      }
      if (needle && !item.name.toLowerCase().includes(needle)) return false;
      return true;
    });

    result.sort((a, b) => {
      if (!a.date || !b.date) return 0;
      const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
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
        <div className="relative min-w-55 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("Cari nama dokumen...")}
            className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground"
          />
        </div>
        <div className="flex shrink-0 overflow-hidden rounded-lg border border-border">
          <button
            type="button"
            onClick={() => setView("list")}
            aria-label={t("Tampilan daftar")}
            className={`flex h-10 w-10 items-center justify-center ${
              view === "list"
                ? "bg-primary text-primary-foreground"
                : "bg-background text-muted-foreground hover:bg-muted"
            }`}
          >
            <ListIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setView("grid")}
            aria-label={t("Tampilan grid")}
            className={`flex h-10 w-10 items-center justify-center border-l border-border ${
              view === "grid"
                ? "bg-primary text-primary-foreground"
                : "bg-background text-muted-foreground hover:bg-muted"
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
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {option.label}
            <span
              className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                statusFilter === option.value
                  ? "bg-background text-primary"
                  : "bg-background text-muted-foreground"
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
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {t("Bulan")}
          </label>
          <select
            id="dokumen-bap-month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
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
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {t("Dari tanggal")}
          </label>
          <input
            id="dokumen-bap-from"
            type="date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          />
        </div>
        <div>
          <label
            htmlFor="dokumen-bap-to"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {t("Sampai tanggal")}
          </label>
          <input
            id="dokumen-bap-to"
            type="date"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          />
        </div>
        <div>
          <label
            htmlFor="dokumen-bap-sort"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {t("Urutkan")}
          </label>
          <div className="flex overflow-hidden rounded-lg border border-border">
            <select
              id="dokumen-bap-sort"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
              className="h-10 border-0 bg-background px-3 text-sm text-foreground"
            >
              <option value="newest">{t("Terbaru")}</option>
              <option value="oldest">{t("Terlama")}</option>
            </select>
            <span className="flex items-center border-l border-border bg-muted px-2.5 text-muted-foreground">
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
            className="h-10 shrink-0 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground hover:bg-muted"
          >
            {t("Reset filter")}
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-3">
          <p className="text-sm font-semibold text-foreground">{t("Dokumen BAP")}</p>
          <p className="text-xs text-muted-foreground">
            {t("{count} dokumen", { count: filtered.length })}
          </p>
        </div>

        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            {t("Tidak ada dokumen yang cocok.")}
          </p>
        ) : view === "list" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">{t("Nama Dokumen")}</th>
                  <th className="px-4 py-3">{t("Jenis")}</th>
                  <th className="px-4 py-3">{t("Status")}</th>
                  <th className="px-4 py-3">{t("Tanggal")}</th>
                  <th className="px-4 py-3 text-right">{t("Aksi")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <DocumentRow key={item.id} item={item} t={t} />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2">
            {filtered.map((item) => (
              <DocumentCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
