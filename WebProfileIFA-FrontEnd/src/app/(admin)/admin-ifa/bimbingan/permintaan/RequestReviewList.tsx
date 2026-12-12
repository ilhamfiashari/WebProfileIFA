"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminThesisStudentRequest } from "@/lib/adminApi";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  RotateCcw,
  Search,
  UserRound,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useMemo, useState } from "react";

type RequestStatus = AdminThesisStudentRequest["status"];
type StatusFilter = "all" | RequestStatus;

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: msg("Semua") },
  { value: "Pending", label: msg("Menunggu") },
  { value: "Approved", label: msg("Disetujui") },
  { value: "Rejected", label: msg("Ditolak") },
];

const STATUS_LABEL: Record<RequestStatus, string> = {
  Pending: msg("Menunggu"),
  Approved: msg("Disetujui"),
  Rejected: msg("Ditolak"),
};

const STATUS_BADGE: Record<RequestStatus, string> = {
  Pending:
    "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  Approved:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  Rejected: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300",
};

const AVATAR_COLORS = [
  "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
  "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300",
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
];

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatTime(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function submissionDay(value: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Jakarta",
  }).formatToParts(new Date(value));
  const part = (type: string) =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function StatusBadge({ status }: { status: RequestStatus }) {
  const t = useT();
  const Icon =
    status === "Approved"
      ? CheckCircle2
      : status === "Rejected"
        ? XCircle
        : Clock3;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${STATUS_BADGE[status]}`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {t(STATUS_LABEL[status])}
    </span>
  );
}

function RequestRow({
  item,
  number,
}: {
  item: AdminThesisStudentRequest;
  number: number;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleApprove = async () => {
    if (
      !window.confirm(
        t(
          'Setujui pendaftaran "{name}" ({nim})? Mahasiswa akan bisa login setelah ini.',
          {
            name: item.name,
            nim: item.nim,
          },
        ),
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/admin/thesis-students/requests/${item.id}/approve`,
        {
          method: "POST",
        },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyetujui permintaan."));
      }
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : t("Gagal menyetujui permintaan."),
      );
      setExpanded(true);
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/admin/thesis-students/requests/${item.id}/reject`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: reason.trim() || undefined }),
        },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menolak permintaan."));
      }
      setShowReject(false);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : t("Gagal menolak permintaan."),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Fragment>
      <tr className="border-t border-gray-100 text-sm text-gray-700 hover:bg-gray-50/80 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-white/3">
        <td className="px-4 py-3 text-center text-gray-500 dark:text-gray-400">
          {number}
        </td>
        <td className="px-3 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${AVATAR_COLORS[(number - 1) % AVATAR_COLORS.length]}`}
              aria-hidden="true"
            >
              {initials(item.name)}
            </span>
            <span
              className="max-w-56 truncate font-semibold text-gray-900 dark:text-white"
              title={item.name}
            >
              {item.name}
            </span>
          </div>
        </td>
        <td className="px-3 py-3 font-medium tabular-nums text-gray-600 dark:text-gray-300">
          {item.nim}
        </td>
        <td className="max-w-64 px-3 py-3">
          <span className="block truncate" title={item.thesisTitle}>
            {item.thesisTitle}
          </span>
        </td>
        <td className="px-3 py-3 whitespace-nowrap">
          <span className="block font-medium">
            {formatDate(locale, item.createdAt)}
          </span>
          <span className="block text-xs text-gray-500 dark:text-gray-400">
            {formatTime(locale, item.createdAt)} WIB
          </span>
        </td>
        <td className="px-3 py-3">
          <StatusBadge status={item.status} />
        </td>
        <td className="px-3 py-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-label={t("Lihat detail permintaan {name}", {
                name: item.name,
              })}
              aria-expanded={expanded}
              className="flex size-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition hover:border-brand-300 hover:text-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
            >
              <Eye className="size-4" />
            </button>
            {item.status === "Pending" && (
              <>
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={busy}
                  aria-label={t("Setujui permintaan {name}", {
                    name: item.name,
                  })}
                  className="flex size-9 items-center justify-center rounded-lg bg-emerald-500 text-white transition hover:bg-emerald-600 disabled:opacity-50"
                >
                  <Check className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowReject(true);
                    setExpanded(true);
                  }}
                  disabled={busy}
                  aria-label={t("Tolak permintaan {name}", { name: item.name })}
                  className="flex size-9 items-center justify-center rounded-lg bg-red-500 text-white transition hover:bg-red-600 disabled:opacity-50"
                >
                  <X className="size-4" />
                </button>
              </>
            )}
            {item.status === "Approved" && item.resultingStudentId && (
              <Link
                href={`/admin-ifa/bimbingan/${encodeURIComponent(item.resultingStudentId)}/edit`}
                aria-label={t("Buka profil mahasiswa {name}", {
                  name: item.name,
                })}
                className="flex size-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition hover:border-brand-300 hover:text-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
              >
                <UserRound className="size-4" />
              </Link>
            )}
          </div>
        </td>
      </tr>
      {(expanded || error) && (
        <tr className="border-t border-gray-100 bg-blue-50/40 dark:border-gray-800 dark:bg-brand-500/5">
          <td colSpan={7} className="px-5 py-4">
            {expanded && (
              <div className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
                <div>
                  <span className="block text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Mahasiswa")}
                  </span>
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {item.name} ({item.nim})
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Email")}
                  </span>
                  <span className="break-all text-gray-800 dark:text-gray-200">
                    {item.email}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Tanggal Pengajuan")}
                  </span>
                  <span className="text-gray-800 dark:text-gray-200">
                    {formatDate(locale, item.createdAt)},{" "}
                    {formatTime(locale, item.createdAt)} WIB
                  </span>
                </div>
                <div className="sm:col-span-2 xl:col-span-3">
                  <span className="block text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Judul Penelitian")}
                  </span>
                  <span className="text-gray-800 dark:text-gray-200">
                    {item.thesisTitle}
                  </span>
                </div>
                {item.status === "Rejected" && item.rejectionReason && (
                  <div className="sm:col-span-2 xl:col-span-3">
                    <span className="block text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t("Alasan penolakan")}
                    </span>
                    <span className="text-gray-800 dark:text-gray-200">
                      {item.rejectionReason}
                    </span>
                  </div>
                )}
              </div>
            )}
            {showReject && item.status === "Pending" && (
              <div className="mt-4 max-w-2xl space-y-2 border-t border-gray-200 pt-4 dark:border-gray-700">
                <label
                  htmlFor={`reject-reason-${item.id}`}
                  className="block text-xs font-semibold text-gray-600 dark:text-gray-300"
                >
                  {t("Alasan penolakan (opsional)")}
                </label>
                <textarea
                  id={`reject-reason-${item.id}`}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={1000}
                  rows={2}
                  placeholder={t("Alasan penolakan (opsional)...")}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleReject}
                    disabled={busy}
                    className="rounded-lg bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-600 disabled:opacity-50"
                  >
                    {busy ? t("Memproses…") : t("Konfirmasi Tolak")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReject(false)}
                    disabled={busy}
                    className="text-xs font-semibold text-gray-500 hover:text-gray-800 dark:hover:text-white"
                  >
                    {t("Batal")}
                  </button>
                </div>
              </div>
            )}
            {error && (
              <p
                role="alert"
                className="mt-2 text-xs text-red-600 dark:text-red-400"
              >
                {error}
              </p>
            )}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export function RequestReviewList({
  items,
}: {
  items: AdminThesisStudentRequest[];
}) {
  const t = useT();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const years = useMemo(
    () =>
      [
        ...new Set(
          items.map((item) => submissionDay(item.createdAt).slice(0, 4)),
        ),
      ]
        .sort()
        .reverse(),
    [items],
  );
  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("id");
    return items.filter((item) => {
      if (status !== "all" && item.status !== status) return false;
      if (
        search &&
        !`${item.name} ${item.nim} ${item.email} ${item.thesisTitle}`
          .toLocaleLowerCase("id")
          .includes(search)
      )
        return false;
      const day = submissionDay(item.createdAt);
      return (
        (!year || day.startsWith(year)) &&
        (!from || day >= from) &&
        (!to || day <= to)
      );
    });
  }, [items, status, query, year, from, to]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  const pageNumbers = Array.from(
    { length: pageCount },
    (_, index) => index + 1,
  ).filter(
    (number) =>
      number === 1 ||
      number === pageCount ||
      Math.abs(number - currentPage) <= 1,
  );
  const countText = t("Menampilkan {start}–{end} dari {total} permintaan", {
    start: filtered.length ? start + 1 : 0,
    end: Math.min(start + pageSize, filtered.length),
    total: filtered.length,
  });

  const resetFilters = () => {
    setStatus("all");
    setQuery("");
    setYear("");
    setFrom("");
    setTo("");
    setPage(1);
  };

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => {
              setStatus(option.value);
              setPage(1);
            }}
            aria-pressed={status === option.value}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${status === option.value ? "bg-brand-500 text-white shadow-sm" : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"}`}
          >
            {t(option.label)}
          </button>
        ))}
      </div>

      <div className="grid gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:grid-cols-2 2xl:grid-cols-[minmax(260px,1.5fr)_minmax(120px,.75fr)_minmax(130px,.75fr)_minmax(280px,1.25fr)_auto] 2xl:items-end">
        <label className="relative block min-w-0">
          <span className="sr-only">
            {t("Cari nama, NIM, judul penelitian...")}
          </span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder={t("Cari nama, NIM, judul penelitian...")}
            className="h-10 w-full rounded-lg border border-gray-200 bg-white pl-9 pr-3 text-sm text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          />
        </label>
        <label className="block min-w-0 text-xs font-semibold text-gray-500 dark:text-gray-400">
          {t("Status")}
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as StatusFilter);
              setPage(1);
            }}
            className="mt-1 h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm font-normal text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            {FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-0 text-xs font-semibold text-gray-500 dark:text-gray-400">
          {t("Periode")}
          <select
            value={year}
            onChange={(event) => {
              setYear(event.target.value);
              setPage(1);
            }}
            className="mt-1 h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm font-normal text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            <option value="">{t("Semua periode")}</option>
            {years.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="min-w-0">
          <legend className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            {t("Tanggal Pengajuan")}
          </legend>
          <div className="mt-1 flex items-center gap-2">
            <label className="min-w-0 flex-1">
              <span className="sr-only">{t("Dari tanggal")}</span>
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(event) => {
                  setFrom(event.target.value);
                  setPage(1);
                }}
                className="h-10 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-2 text-xs text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </label>
            <span className="text-gray-400">–</span>
            <label className="min-w-0 flex-1">
              <span className="sr-only">{t("Sampai tanggal")}</span>
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(event) => {
                  setTo(event.target.value);
                  setPage(1);
                }}
                className="h-10 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-2 text-xs text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </label>
          </div>
        </fieldset>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-white/5 sm:col-span-2 2xl:col-span-1"
        >
          <RotateCcw className="size-4" />
          {t("Reset Filter")}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
        <p>{countText}</p>
        <label className="flex items-center gap-2">
          {t("Tampilkan")}
          <select
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
            className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
          >
            {[10, 25, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          {t("data per halaman")}
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <table className="w-full min-w-[920px] table-fixed text-left">
          <colgroup>
            <col className="w-12" />
            <col className="w-[20%]" />
            <col className="w-[10%]" />
            <col className="w-[23%]" />
            <col className="w-[15%]" />
            <col className="w-[12%]" />
            <col className="w-36" />
          </colgroup>
          <thead className="bg-gray-50 text-xs font-semibold text-gray-600 dark:bg-gray-800/70 dark:text-gray-300">
            <tr>
              <th scope="col" className="px-4 py-3 text-center">
                {t("No")}
              </th>
              <th scope="col" className="px-3 py-3">
                {t("Mahasiswa")}
              </th>
              <th scope="col" className="px-3 py-3">
                {t("NIM")}
              </th>
              <th scope="col" className="px-3 py-3">
                {t("Judul Penelitian")}
              </th>
              <th scope="col" className="px-3 py-3">
                {t("Tanggal Pengajuan")}
              </th>
              <th scope="col" className="px-3 py-3">
                {t("Status")}
              </th>
              <th scope="col" className="px-3 py-3">
                {t("Aksi")}
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((item, index) => (
              <RequestRow
                key={item.id}
                item={item}
                number={start + index + 1}
              />
            ))}
            {visible.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-5 py-16 text-center text-sm text-gray-500 dark:text-gray-400"
                >
                  {t(
                    items.length
                      ? "Tidak ada permintaan yang cocok."
                      : "Tidak ada permintaan pendaftaran.",
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
          <p>{countText}</p>
          {pageCount > 1 && (
            <nav
              aria-label={t("Navigasi halaman")}
              className="flex items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => setPage(currentPage - 1)}
                disabled={currentPage === 1}
                aria-label={t("Halaman sebelumnya")}
                className="flex size-9 items-center justify-center rounded-lg border border-gray-200 bg-white disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900"
              >
                <ChevronLeft className="size-4" />
              </button>
              {pageNumbers.map((number, index) => (
                <Fragment key={number}>
                  {index > 0 && number - pageNumbers[index - 1] > 1 && (
                    <span className="px-1">…</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setPage(number)}
                    aria-current={currentPage === number ? "page" : undefined}
                    className={`size-9 rounded-lg border text-xs font-semibold ${currentPage === number ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"}`}
                  >
                    {number}
                  </button>
                </Fragment>
              ))}
              <button
                type="button"
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage === pageCount}
                aria-label={t("Halaman berikutnya")}
                className="flex size-9 items-center justify-center rounded-lg border border-gray-200 bg-white disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900"
              >
                <ChevronRight className="size-4" />
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
