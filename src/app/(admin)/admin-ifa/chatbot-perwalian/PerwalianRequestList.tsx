"use client";

import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminPerwalianRequest } from "@/lib/adminApi";
import { Calendar, Check, GraduationCap, Mail, Search, UserRound, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AdminTableEmptyRow,
  AdminTablePagination,
  useAdminTable,
} from "../_shared/AdminTableTools";

const STATUS_LABELS: Record<AdminPerwalianRequest["status"], string> = {
  Pending: msg("Menunggu"),
  Approved: msg("Disetujui"),
  Rejected: msg("Ditolak"),
};

const STATUS_TONE: Record<AdminPerwalianRequest["status"], string> = {
  Pending: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-orange-400",
  Approved: "bg-success-50 text-success-600 dark:bg-success-500/15",
  Rejected: "bg-error-50 text-error-500 dark:bg-error-500/15",
};

// No real "name" field on a request (only nim/email/angkatan/sks) — the
// initials badge is derived from the email's local part instead of
// inventing one, same identifier the row itself is built around.
function emailInitials(email: string) {
  const [local] = email.split("@");
  const parts = (local ?? "").split(/[._-]+/).filter(Boolean);
  const letters = (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "");
  return letters.toUpperCase() || "?";
}

export function PerwalianRequestList({ items }: { items: AdminPerwalianRequest[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [angkatanFilter, setAngkatanFilter] = useState<"all" | number>("all");
  // Newest-first, same as the table's own default sort below — so whatever
  // is pre-selected on load is actually the first row the table shows.
  const [selectedId, setSelectedId] = useState<string | null>(
    items.length
      ? [...items].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )[0].id
      : null,
  );

  const angkatanOptions = useMemo(
    () => Array.from(new Set(items.map((item) => item.angkatan))).sort((a, b) => b - a),
    [items],
  );

  const filteredItems = useMemo(
    () => items.filter((item) => angkatanFilter === "all" || item.angkatan === angkatanFilter),
    [items, angkatanFilter],
  );

  const table = useAdminTable({
    items: filteredItems,
    searchText: (item) => `${item.nim} ${item.email}`,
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
    new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "long", timeStyle: "short" }).format(
      new Date(value),
    );

  const decide = async (id: string, action: "approve" | "reject") => {
    if (action === "reject" && !window.confirm(t("Tolak pengajuan perwalian ini?"))) return;
    setBusy(id);
    setError("");
    try {
      const res = await fetch(`/api/admin/perwalian/requests/${id}/${action}`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal memproses pengajuan."));
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal memproses pengajuan."));
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="font-semibold text-gray-800 dark:text-white/90">
          {t("Pengajuan Akses Mahasiswa")}
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t("Daftar mahasiswa yang menunggu persetujuan untuk menggunakan chatbot perwalian.")}
        </p>
      </div>

      {error && <p className="text-sm text-error-500">{error}</p>}

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            role="searchbox"
            value={table.query}
            onChange={(event) => table.setQuery(event.target.value)}
            placeholder={t("Cari nama, NIM, atau email...")}
            className="h-10 w-full rounded-lg border border-gray-300 bg-transparent pl-9 pr-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
        <select
          value={angkatanFilter}
          onChange={(event) =>
            setAngkatanFilter(event.target.value === "all" ? "all" : Number(event.target.value))
          }
          aria-label={t("Filter angkatan")}
          className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        >
          <option value="all">{t("Semua Angkatan")}</option>
          {angkatanOptions.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            table.setQuery("");
            setAngkatanFilter("all");
          }}
          className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          <X className="size-4" />
          {t("Reset")}
        </button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
          <div className="overflow-x-auto">
            <Table className="table-fixed">
              <TableHeader className="border-b border-gray-100 dark:border-gray-800">
                <TableRow>
                  <TableCell
                    isHeader
                    className="w-56 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    {t("Mahasiswa")}
                  </TableCell>
                  <TableCell
                    isHeader
                    className="w-24 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    {t("Angkatan")}
                  </TableCell>
                  <TableCell
                    isHeader
                    className="w-32 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    {t("Tanggal Pengajuan")}
                  </TableCell>
                  <TableCell
                    isHeader
                    className="w-24 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    {t("Status")}
                  </TableCell>
                  <TableCell isHeader className="w-28 px-3 py-2">
                    <span className="sr-only">{t("Aksi")}</span>
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                {table.visibleItems.length === 0 && (
                  <AdminTableEmptyRow colSpan={5} filtered={items.length > 0} />
                )}
                {table.visibleItems.map((item) => (
                  <TableRow
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedId === item.id
                        ? "bg-brand-50 dark:bg-brand-500/10"
                        : "hover:bg-gray-50 dark:hover:bg-white/3"
                    }`}
                  >
                    <TableCell className="px-3 py-3 text-sm">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                          {emailInitials(item.email)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-gray-800 dark:text-white/90">
                            {item.email}
                          </p>
                          <p className="truncate text-xs text-gray-400">{item.nim}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {item.angkatan}
                    </TableCell>
                    <TableCell className="px-3 py-3 text-xs text-gray-500 dark:text-gray-400">
                      {formatDate(item.createdAt)}
                    </TableCell>
                    <TableCell className="px-3 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[item.status]}`}
                      >
                        {t(STATUS_LABELS[item.status])}
                      </span>
                    </TableCell>
                    <TableCell className="px-3 py-3" onClick={(event) => event.stopPropagation()}>
                      {item.status === "Pending" ? (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => decide(item.id, "approve")}
                            disabled={busy === item.id}
                            title={t("Setujui")}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-success-600 hover:bg-success-50 disabled:opacity-50 dark:hover:bg-success-500/15"
                          >
                            <Check className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => decide(item.id, "reject")}
                            disabled={busy === item.id}
                            title={t("Tolak")}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-error-500 hover:bg-error-50 disabled:opacity-50 dark:hover:bg-error-500/15"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="sr-only">{t(STATUS_LABELS[item.status])}</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <AdminTablePagination state={table} />
        </div>

        {/* Detail panel — same approve/reject actions as the row buttons,
         * just full-size and with the whole record visible at once. */}
        <div className="h-fit rounded-xl border border-gray-200 p-5 dark:border-gray-800">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-semibold text-gray-800 dark:text-white/90">
              {t("Detail Pengajuan")}
            </h3>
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
                <UserRound className="size-7" />
              </span>
              <p className="mt-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("Pilih pengajuan untuk melihat detail.")}
              </p>
              <p className="text-xs text-gray-400">
                {t("Klik salah satu baris pada daftar pengajuan di sebelah kiri.")}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                  {emailInitials(selected.email)}
                </span>
                <div className="min-w-0">
                  <p className="break-words font-semibold text-gray-800 dark:text-white/90">
                    {selected.email}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-400">{selected.nim}</p>
                </div>
              </div>

              <dl className="flex flex-col gap-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 size-4 shrink-0 text-gray-400" />
                  <div className="min-w-0">
                    <dt className="text-xs text-gray-400">{t("Email")}</dt>
                    <dd className="break-words font-medium text-gray-800 dark:text-white/90">
                      {selected.email}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <GraduationCap className="mt-0.5 size-4 shrink-0 text-gray-400" />
                  <div className="min-w-0">
                    <dt className="text-xs text-gray-400">{t("Angkatan")}</dt>
                    <dd className="font-medium text-gray-800 dark:text-white/90">
                      {selected.angkatan}
                    </dd>
                  </div>
                </div>
                {selected.sks != null && (
                  <div className="flex items-start gap-2.5">
                    <GraduationCap className="mt-0.5 size-4 shrink-0 text-gray-400" />
                    <div className="min-w-0">
                      <dt className="text-xs text-gray-400">{t("SKS")}</dt>
                      <dd className="font-medium text-gray-800 dark:text-white/90">
                        {selected.sks}
                      </dd>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 size-4 shrink-0 text-gray-400" />
                  <div className="min-w-0">
                    <dt className="text-xs text-gray-400">{t("Tanggal Pengajuan")}</dt>
                    <dd className="font-medium text-gray-800 dark:text-white/90">
                      {formatDate(selected.createdAt)}
                    </dd>
                  </div>
                </div>
                {selected.status === "Rejected" && selected.rejectionReason && (
                  <div className="rounded-lg bg-error-50 p-3 text-xs text-error-600 dark:bg-error-500/10 dark:text-error-400">
                    {selected.rejectionReason}
                  </div>
                )}
              </dl>

              {selected.status === "Pending" ? (
                <div className="flex flex-col gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
                  <button
                    type="button"
                    onClick={() => decide(selected.id, "approve")}
                    disabled={busy === selected.id}
                    className="flex h-10 items-center justify-center gap-2 rounded-lg bg-success-500 text-sm font-semibold text-white hover:bg-success-600 disabled:opacity-50"
                  >
                    <Check className="size-4" />
                    {t("Setujui Akses")}
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(selected.id, "reject")}
                    disabled={busy === selected.id}
                    className="flex h-10 items-center justify-center gap-2 rounded-lg bg-error-500 text-sm font-semibold text-white hover:bg-error-600 disabled:opacity-50"
                  >
                    <X className="size-4" />
                    {t("Tolak Akses")}
                  </button>
                </div>
              ) : (
                <div className="border-t border-gray-100 pt-4 dark:border-gray-800">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_TONE[selected.status]}`}
                  >
                    {t(STATUS_LABELS[selected.status])}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
