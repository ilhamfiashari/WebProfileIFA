"use client";

import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminPerwalianIssue } from "@/lib/adminApi";
import { AlertTriangle, Download, Info, Paperclip, Search, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminTablePagination, useAdminTable } from "../_shared/AdminTableTools";

type Status = AdminPerwalianIssue["status"];

const STATUS_LABELS: Record<Status, string> = {
  Baru: msg("Baru"),
  Diproses: msg("Diproses"),
  Selesai: msg("Selesai"),
};
const STATUSES = Object.keys(STATUS_LABELS) as Status[];

const STATUS_TONE: Record<Status, string> = {
  Baru: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-orange-400",
  Diproses: "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15",
  Selesai: "bg-success-50 text-success-600 dark:bg-success-500/15",
};

const CATEGORY_LABELS: Record<string, string> = {
  krs: msg("KRS"),
  schedule: msg("Jadwal"),
  lecturer: msg("Dosen"),
  system: msg("Sistem"),
  administration: msg("Administrasi"),
};

const PRIORITY_LABELS: Record<string, string> = {
  low: msg("Rendah"),
  medium: msg("Sedang"),
  high: msg("Tinggi"),
};

type Filter = "open" | Status | "all";

/** Wraps a CSV field in quotes and escapes embedded quotes, per RFC 4180 —
 * needed since descriptions are free text and can contain commas/newlines. */
function csvField(value: string | number) {
  const text = String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Study issues ("kendala kuliah") reported by perwalian students, for the
 * admin to check and follow up: set a status and leave a note, both of which
 * the student sees on their own Kendala Kuliah page.
 */
export function PerwalianIssueList({ items }: { items: AdminPerwalianIssue[] }) {
  const t = useT();
  const locale = useLocale();
  const [filter, setFilter] = useState<Filter>("open");
  const [categoryFilter, setCategoryFilter] = useState<"all" | string>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const counts = {
    open: items.filter((item) => item.status !== "Selesai").length,
    Baru: items.filter((item) => item.status === "Baru").length,
    Diproses: items.filter((item) => item.status === "Diproses").length,
    Selesai: items.filter((item) => item.status === "Selesai").length,
    all: items.length,
  };
  const statusFiltered = items.filter((item) =>
    filter === "all" ? true : filter === "open" ? item.status !== "Selesai" : item.status === filter,
  );
  const categoryFiltered = statusFiltered.filter(
    (item) => categoryFilter === "all" || item.category === categoryFilter,
  );
  const filters: { key: Filter; label: string }[] = [
    { key: "open", label: t("Belum Selesai") },
    { key: "Baru", label: t("Baru") },
    { key: "Diproses", label: t("Diproses") },
    { key: "Selesai", label: t("Selesai") },
    { key: "all", label: t("Semua") },
  ];

  const table = useAdminTable({
    items: categoryFiltered,
    searchText: (item) => `${item.nim} ${item.studentEmail} ${item.title} ${item.description}`,
    sortOptions: [
      {
        value: "newest",
        label: msg("Terbaru"),
        compare: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      },
    ],
    initialSort: "newest",
  });

  const selected = items.find((item) => item.id === selectedId) ?? null;

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(value),
    );

  // Client-side export of exactly what's on screen (same status/category/
  // search filters) — no backend endpoint needed since the full filtered
  // list is already loaded.
  const exportCsv = () => {
    const header = [
      t("Mahasiswa"),
      "NIM",
      t("Kategori"),
      t("Prioritas"),
      t("Judul"),
      t("Deskripsi Kendala"),
      t("Tanggal"),
      t("Status"),
      t("Catatan Admin"),
    ];
    const rows = table.filteredCount
      ? categoryFiltered.map((item) => [
          item.studentEmail,
          item.nim,
          t(CATEGORY_LABELS[item.category] ?? item.category),
          t(PRIORITY_LABELS[item.priority] ?? item.priority),
          item.title,
          item.description,
          formatDate(item.createdAt),
          t(STATUS_LABELS[item.status]),
          item.adminNote ?? "",
        ])
      : [];
    const csv = [header, ...rows].map((row) => row.map(csvField).join(",")).join("\r\n");
    // BOM so Excel (incl. on Windows) opens UTF-8 Indonesian text correctly
    // instead of mangling accented/non-ASCII characters.
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kendala-mahasiswa-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-gray-800 dark:text-white/90">
            {t("Kendala Mahasiswa")}
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t("Kelola kendala yang dilaporkan mahasiswa dan berikan tindak lanjut.")}
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-gray-300 px-3.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          <Download className="size-4" />
          {t("Ekspor Data")}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              filter === key
                ? "bg-brand-500 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
            }`}
          >
            {label} ({counts[key]})
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            role="searchbox"
            value={table.query}
            onChange={(event) => table.setQuery(event.target.value)}
            placeholder={t("Cari nama mahasiswa, NIM, atau kata kunci kendala...")}
            className="h-10 w-full rounded-lg border border-gray-300 bg-transparent pl-9 pr-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          aria-label={t("Filter kategori kendala")}
          className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        >
          <option value="all">{t("Semua Kategori")}</option>
          {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {t(label)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed">
              <thead className="border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="w-56 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Mahasiswa")}
                  </th>
                  <th className="w-24 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Kategori")}
                  </th>
                  <th className="px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Deskripsi Kendala")}
                  </th>
                  <th className="w-28 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Tanggal")}
                  </th>
                  <th className="w-24 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Status")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {table.visibleItems.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-14">
                      <div className="flex flex-col items-center gap-2 text-center">
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-300 dark:bg-white/5">
                          <AlertTriangle className="size-6" />
                        </span>
                        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          {items.length === 0
                            ? t("Belum ada kendala yang dilaporkan mahasiswa.")
                            : t("Tidak ada kendala pada filter ini.")}
                        </p>
                        {items.length === 0 && (
                          <p className="text-xs text-gray-400">
                            {t(
                              "Kendala yang dilaporkan akan muncul di sini setelah mahasiswa mengirimkan laporan.",
                            )}
                          </p>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
                {table.visibleItems.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedId === item.id
                        ? "bg-brand-50 dark:bg-brand-500/10"
                        : "hover:bg-gray-50 dark:hover:bg-white/3"
                    }`}
                  >
                    <td className="px-3 py-3 text-sm">
                      <p className="truncate font-medium text-gray-800 dark:text-white/90">
                        {item.studentEmail}
                      </p>
                      <p className="truncate text-xs text-gray-400">{item.nim}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600 dark:bg-white/5 dark:text-gray-300">
                        {t(CATEGORY_LABELS[item.category] ?? item.category)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-600 dark:text-gray-300">
                      <p className="truncate font-medium text-gray-800 dark:text-white/90">
                        {item.title}
                      </p>
                      <p className="truncate text-xs text-gray-400">{item.description}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-500 dark:text-gray-400">
                      {formatDate(item.createdAt)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[item.status]}`}
                      >
                        {t(STATUS_LABELS[item.status])}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminTablePagination state={table} />
        </div>

        <IssueDetailPanel
          key={selected?.id ?? "empty"}
          item={selected}
          onClose={() => setSelectedId(null)}
        />
      </div>
    </div>
  );
}

function IssueDetailPanel({
  item,
  onClose,
}: {
  item: AdminPerwalianIssue | null;
  onClose: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [status, setStatus] = useState<Status>(item?.status ?? "Baru");
  const [note, setNote] = useState(item?.adminNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const dirty = item ? status !== item.status || note.trim() !== (item.adminNote ?? "") : false;

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(value),
    );

  const save = async () => {
    if (!item) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch(`/api/admin/perwalian/issues/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminNote: note }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan tindak lanjut."));
      }
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menyimpan tindak lanjut."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!item) return;
    if (!window.confirm(t("Hapus laporan kendala ini beserta lampirannya?"))) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/perwalian/issues/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menghapus laporan."));
      }
      onClose();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menghapus laporan."));
      setBusy(false);
    }
  };

  return (
    <div className="flex h-fit flex-col gap-4 rounded-xl border border-gray-200 p-5 dark:border-gray-800">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-gray-800 dark:text-white/90">{t("Detail Kendala")}</h3>
        {item && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Tutup")}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {!item ? (
        <>
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/5">
              <Search className="size-7" />
            </span>
            <p className="mt-2 text-sm font-medium text-gray-700 dark:text-gray-300">
              {t("Pilih kendala untuk melihat detail.")}
            </p>
            <p className="text-xs text-gray-400">
              {t("Klik salah satu baris pada daftar kendala mahasiswa di sebelah kiri.")}
            </p>
          </div>
          <div className="flex items-start gap-2.5 rounded-lg bg-blue-light-50 p-3 dark:bg-blue-light-500/10">
            <Info className="mt-0.5 size-4 shrink-0 text-blue-light-500" />
            <div className="text-xs text-blue-light-700 dark:text-blue-light-300">
              <p className="font-semibold">{t("Informasi")}</p>
              <p className="mt-1">
                {t(
                  "Kendala mahasiswa dapat berupa pertanyaan yang tidak terjawab, jawaban yang kurang relevan, atau isu lainnya terkait perwalian.",
                )}
              </p>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[item.status]}`}
            >
              {t(STATUS_LABELS[item.status])}
            </span>
            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600 dark:bg-white/5 dark:text-gray-300">
              {t(CATEGORY_LABELS[item.category] ?? item.category)}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                item.priority === "high"
                  ? "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400"
                  : "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-300"
              }`}
            >
              {t("Prioritas {level}", { level: t(PRIORITY_LABELS[item.priority] ?? item.priority) })}
            </span>
          </div>

          <div>
            <h4 className="font-semibold text-gray-800 dark:text-white/90">{item.title}</h4>
            <p className="mt-1 text-xs text-gray-400">
              {item.nim} · {item.studentEmail}
            </p>
            <p className="mt-0.5 text-xs text-gray-400">{formatDate(item.createdAt)}</p>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-700 dark:text-gray-300">
              {item.description}
            </p>
            {item.attachmentName && (
              <a
                href={`/api/admin/perwalian/issues/${item.id}/attachment`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex max-w-full items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-brand-600 hover:bg-gray-50 dark:border-gray-700 dark:text-brand-400 dark:hover:bg-white/5"
              >
                <Paperclip className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.attachmentName}</span>
              </a>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-lg bg-gray-50 p-3 dark:bg-white/3">
            <label className="grid gap-1.5 text-xs font-medium text-gray-600 dark:text-gray-400">
              {t("Status tindak lanjut")}
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as Status)}
                disabled={busy}
                className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {t(STATUS_LABELS[value])}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-xs font-medium text-gray-600 dark:text-gray-400">
              {t("Catatan untuk mahasiswa")}
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                disabled={busy}
                maxLength={2000}
                rows={3}
                placeholder={t("Contoh: Sudah diteruskan ke bagian akademik, cek lagi besok.")}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
            </label>
            {error && <p className="text-xs text-error-500">{error}</p>}
            {saved && !dirty && (
              <p className="text-xs text-success-600">{t("Tindak lanjut tersimpan.")}</p>
            )}
            <button
              type="button"
              onClick={save}
              disabled={busy || !dirty}
              className="flex h-10 items-center justify-center rounded-lg bg-brand-500 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
            >
              {busy ? t("Menyimpan…") : t("Simpan Tindak Lanjut")}
            </button>
            {item.reviewedAt && (
              <p className="text-[11px] text-gray-400">
                {t("Terakhir ditindaklanjuti {date}", { date: formatDate(item.reviewedAt) })}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="flex h-10 items-center justify-center gap-2 rounded-lg border border-error-200 text-sm font-medium text-error-600 hover:bg-error-50 disabled:opacity-50 dark:border-error-500/30 dark:text-error-400 dark:hover:bg-error-500/10"
          >
            <Trash2 className="size-4" />
            {t("Hapus Laporan")}
          </button>
        </>
      )}
    </div>
  );
}
