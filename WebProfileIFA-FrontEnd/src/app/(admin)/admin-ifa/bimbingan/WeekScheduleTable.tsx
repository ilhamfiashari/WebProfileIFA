"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import {
  type BimbinganMode,
  type ModeFilter,
  type SeatMode,
  matchesModeFilter,
} from "@/lib/bimbingan-mode";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  Search,
  Undo2,
  UserPlus,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { MODE_FILTER_OPTIONS, SeatModeBadge, seatOrderLabel } from "./seat-mode-ui";

export type WeekScheduleItem = {
  bookingId: string;
  activityId: string;
  studentId: string;
  cancelled: boolean;
  noShow?: boolean;
  cancelledReason: string | null;
  extra: boolean;
  /** A one-off session the dosen recorded by hand ("Catat bimbingan manual"). */
  manual?: boolean;
  date: string;
  startTime: string;
  endTime: string;
  studentName: string;
  studentScheme: string | null;
  topic: string | null;
  chapter: string | null;
  progressSubmitted: boolean;
  order: number;
  quota: number | null;
  bimbinganMode: BimbinganMode | null;
  /** Non-null only for bookings on hybrid sessions. */
  seatMode: SeatMode | null;
};

type HistoryFilter = "all" | "filled" | "empty";
type StatusFilter = "all" | "active" | "extra" | "cancelled";

const SCHEME_BADGE_TONE: Record<string, string> = {
  Capstone: "bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400",
  "Teknologi Tepat Guna": "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400",
  default: "bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400",
};

const SELECT_CLASS =
  "mt-1 h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm font-normal text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white";

export function formatScheduleDate(locale: Locale, value: string) {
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
  return `${weekday}, ${full}`;
}

const isVoided = (item: WeekScheduleItem) => item.cancelled || Boolean(item.noShow);

/** Short label for a day tab: "Kam 12" with the weekday spelled by the locale. */
function dayTabLabel(locale: Locale, value: string) {
  const weekday = new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(value));
  const day = new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(value));
  return `${weekday}, ${day}`;
}

export function WeekScheduleTable({
  items,
  initialDay = "all",
  todayKey,
  canAddStudent,
  onAddStudent,
  onCancel,
  notice,
}: {
  items: WeekScheduleItem[];
  /** "all", or a YYYY-MM-DD date to open on that day's tab. */
  initialDay?: string;
  todayKey: string;
  canAddStudent: boolean;
  onAddStudent: () => void;
  onCancel: (item: WeekScheduleItem) => void;
  notice?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [day, setDay] = useState(initialDay);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState("");
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState<HistoryFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [scheme, setScheme] = useState("");
  const [mode, setMode] = useState<ModeFilter>("all");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const schemes = useMemo(
    () => [...new Set(items.map((item) => item.studentScheme).filter(Boolean) as string[])].sort(),
    [items],
  );

  // One tab per day that has sessions in the window, in date order.
  const days = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) counts.set(item.date, (counts.get(item.date) ?? 0) + 1);
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [items]);
  const activeDay = day === "all" || days.some(([date]) => date === day) ? day : "all";
  const dayItems = useMemo(
    () => (activeDay === "all" ? items : items.filter((item) => item.date === activeDay)),
    [items, activeDay],
  );

  const handleRestore = async (item: WeekScheduleItem) => {
    if (
      !window.confirm(
        t('Batalkan pembatalan bimbingan "{name}"? Jadwalnya aktif kembali.', {
          name: item.studentName,
        }),
      )
    ) {
      return;
    }
    setRestoringId(item.bookingId);
    setRestoreError("");
    try {
      const response = await fetch(
        `/api/admin/schedule/${encodeURIComponent(item.activityId)}/bookings/${encodeURIComponent(item.bookingId)}/restore`,
        { method: "PATCH" },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
        throw new Error(t(message || "Gagal memulihkan jadwal."));
      }
      router.refresh();
    } catch (caught) {
      setRestoreError(caught instanceof Error ? caught.message : t("Gagal memulihkan jadwal."));
    } finally {
      setRestoringId(null);
    }
  };

  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("id");
    return dayItems.filter((item) => {
      if (history === "filled" && !item.progressSubmitted) return false;
      if (history === "empty" && item.progressSubmitted) return false;
      if (status === "active" && isVoided(item)) return false;
      if (status === "extra" && (!item.extra || isVoided(item))) return false;
      if (status === "cancelled" && !isVoided(item)) return false;
      if (scheme && item.studentScheme !== scheme) return false;
      if (!matchesModeFilter(item, mode)) return false;
      return (
        !search ||
        [item.studentName, item.topic, item.chapter, item.studentScheme]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase("id")
          .includes(search)
      );
    });
  }, [dayItems, query, history, status, scheme, mode]);

  const filtersActive =
    Boolean(query.trim()) || history !== "all" || status !== "all" || !!scheme || mode !== "all";
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);

  const resetFilters = () => {
    setQuery("");
    setHistory("all");
    setStatus("all");
    setScheme("");
    setMode("all");
    setPage(1);
  };

  const tabClass = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
      active
        ? "bg-brand-500 text-white"
        : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
    }`;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("Filter hari")}>
          <button
            type="button"
            role="tab"
            aria-selected={activeDay === "all"}
            onClick={() => {
              setDay("all");
              setPage(1);
            }}
            className={tabClass(activeDay === "all")}
          >
            {t("Semua")} ({items.length})
          </button>
          {days.map(([date, count]) => (
            <button
              key={date}
              type="button"
              role="tab"
              aria-selected={activeDay === date}
              onClick={() => {
                setDay(date);
                setPage(1);
              }}
              className={tabClass(activeDay === date)}
            >
              {date === todayKey ? t("Hari Ini") : dayTabLabel(locale, date)} ({count})
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <p className="text-xs text-gray-400">
            {activeDay === "all"
              ? t("{count} sesi dalam 7 hari ke depan", { count: items.length })
              : t("{count} sesi pada hari terpilih", { count: dayItems.length })}
          </p>
          <button
            type="button"
            onClick={onAddStudent}
            disabled={!canAddStudent}
            title={
              canAddStudent ? undefined : t("Tidak ada sesi bimbingan di daftar ini untuk dipilih.")
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-2 text-xs font-semibold text-white shadow-theme-xs transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {t("Input Mahasiswa")}
          </button>
        </div>
      </div>

      {restoreError && (
        <output className="block rounded-lg bg-error-50 px-3 py-2 text-xs text-error-700 dark:bg-error-500/15 dark:text-error-400">
          {restoreError}
        </output>
      )}

      {notice && (
        <output className="block rounded-lg bg-success-50 px-3 py-2 text-xs text-success-700 dark:bg-success-500/15 dark:text-success-400">
          {notice}
        </output>
      )}

      <div className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50/60 p-3 dark:border-gray-800 dark:bg-white/2 sm:grid-cols-2 lg:grid-cols-[minmax(220px,2fr)_repeat(4,minmax(130px,1fr))_auto] lg:items-end">
        <label className="relative block min-w-0 self-end">
          <span className="sr-only">{t("Cari mahasiswa, topik, atau bab...")}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder={t("Cari mahasiswa, topik, atau bab...")}
            className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          />
        </label>
        <label className="block min-w-0 text-xs font-semibold text-gray-500 dark:text-gray-400">
          {t("Riwayat")}
          <select
            value={history}
            onChange={(event) => {
              setHistory(event.target.value as HistoryFilter);
              setPage(1);
            }}
            className={SELECT_CLASS}
          >
            <option value="all">{t("Semua")}</option>
            <option value="filled">{t("Riwayat sudah diisi")}</option>
            <option value="empty">{t("Riwayat belum diisi")}</option>
          </select>
        </label>
        <label className="block min-w-0 text-xs font-semibold text-gray-500 dark:text-gray-400">
          {t("Status")}
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as StatusFilter);
              setPage(1);
            }}
            className={SELECT_CLASS}
          >
            <option value="all">{t("Semua status")}</option>
            <option value="active">{t("Terjadwal")}</option>
            <option value="extra">{t("Tambahan")}</option>
            <option value="cancelled">{t("Dibatalkan")}</option>
          </select>
        </label>
        <label className="block min-w-0 text-xs font-semibold text-gray-500 dark:text-gray-400">
          {t("Skema")}
          <select
            value={scheme}
            onChange={(event) => {
              setScheme(event.target.value);
              setPage(1);
            }}
            className={SELECT_CLASS}
          >
            <option value="">{t("Semua Skema")}</option>
            {schemes.map((value) => (
              <option key={value} value={value}>
                {t(value)}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-0 text-xs font-semibold text-gray-500 dark:text-gray-400">
          {t("Mode")}
          <select
            value={mode}
            onChange={(event) => {
              setMode(event.target.value as ModeFilter);
              setPage(1);
            }}
            className={SELECT_CLASS}
          >
            {MODE_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={resetFilters}
          disabled={!filtersActive}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-brand-300 px-3 text-xs font-semibold text-brand-600 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-brand-500 dark:text-brand-300 dark:hover:bg-brand-500/10 sm:col-span-2 lg:col-span-1"
        >
          <RotateCcw className="size-4" />
          {t("Reset Filter")}
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50/70 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:bg-gray-800/60 dark:text-gray-300">
              <tr>
                <th scope="col" className="w-12 px-4 py-3 text-center">
                  {t("No")}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t("Tanggal")}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t("Waktu")}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t("Mahasiswa")}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t("Urutan")}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t("Topik")}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t("Bab")}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t("Riwayat")}
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  {t("Aksi")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {visible.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-12 text-center text-sm text-gray-500 dark:text-gray-400"
                  >
                    {items.length === 0
                      ? t("Tidak ada jadwal bimbingan dalam 7 hari ke depan.")
                      : t("Tidak ada jadwal dalam filter ini.")}
                  </td>
                </tr>
              )}
              {visible.map((item, index) => {
                const voided = isVoided(item);
                // `from` lets the page's back link return here instead of the student profile.
                const riwayatHref = `/admin-ifa/bimbingan/${encodeURIComponent(item.studentId)}/riwayat?from=ringkasan`;
                return (
                  <tr
                    key={item.bookingId}
                    className={`align-top transition hover:bg-gray-50 dark:hover:bg-white/3 ${
                      item.date === todayKey ? "bg-brand-50/40 dark:bg-brand-500/5" : ""
                    }`}
                  >
                    <td className="px-4 py-3.5 text-center text-gray-500 tabular-nums dark:text-gray-400">
                      {start + index + 1}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-gray-600 dark:text-gray-300">
                      <span className={voided ? "opacity-60" : ""}>
                        {formatScheduleDate(locale, item.date)}
                      </span>
                      {item.date === todayKey && (
                        <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                          {t("Hari ini")}
                        </span>
                      )}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3.5 text-gray-600 tabular-nums dark:text-gray-300 ${voided ? "opacity-60" : ""}`}
                    >
                      {item.startTime} – {item.endTime}
                    </td>
                    <td className={`min-w-44 px-4 py-3.5 ${voided ? "opacity-60" : ""}`}>
                      <Link
                        href={riwayatHref}
                        className="font-semibold text-gray-800 hover:text-brand-500 hover:underline dark:text-white/90"
                      >
                        {item.studentName}
                      </Link>
                      {item.studentScheme && (
                        <span
                          className={`mt-1 block w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            SCHEME_BADGE_TONE[item.studentScheme] ?? SCHEME_BADGE_TONE.default
                          }`}
                        >
                          {t(item.studentScheme)}
                        </span>
                      )}
                      <SeatModeBadge row={item} t={t} />
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3.5 text-gray-600 dark:text-gray-300 ${voided ? "opacity-60" : ""}`}
                    >
                      {voided ? (
                        "-"
                      ) : item.extra ? (
                        <span className="rounded-full bg-blue-light-50 px-2 py-0.5 text-xs font-semibold text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-400">
                          {item.manual ? t("Manual") : t("Tambahan")}
                        </span>
                      ) : item.order === 0 ? (
                        "-"
                      ) : (
                        seatOrderLabel(item, t)
                      )}
                    </td>
                    <td
                      className={`max-w-72 px-4 py-3.5 text-gray-600 dark:text-gray-300 ${voided ? "opacity-60" : ""}`}
                    >
                      <span className="line-clamp-2" title={item.topic || undefined}>
                        {item.topic || "-"}
                      </span>
                    </td>
                    <td
                      className={`max-w-40 px-4 py-3.5 text-gray-600 dark:text-gray-300 ${voided ? "opacity-60" : ""}`}
                    >
                      <span className="line-clamp-2" title={item.chapter || undefined}>
                        {item.chapter || "-"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {voided ? (
                        <span
                          title={
                            item.cancelled
                              ? (item.cancelledReason ?? undefined)
                              : t("Dibatalkan otomatis karena riwayat tidak diisi tepat waktu.")
                          }
                          className="inline-flex rounded-full bg-error-50 px-2.5 py-1 text-xs font-semibold text-error-600 dark:bg-error-500/15 dark:text-error-400"
                        >
                          {item.cancelled ? t("Dibatalkan") : t("Batal otomatis")}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            item.progressSubmitted
                              ? "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400"
                              : "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400"
                          }`}
                        >
                          {item.progressSubmitted ? t("Sudah") : t("Belum")}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={riwayatHref}
                          title={t("Lihat riwayat bimbingan dan dokumen mahasiswa")}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-gray-700 ring-1 ring-inset ring-gray-200 transition-colors hover:bg-gray-50 hover:text-brand-600 dark:text-gray-200 dark:ring-gray-700 dark:hover:bg-white/5 dark:hover:text-brand-300"
                        >
                          <Eye className="size-3.5" />
                          {t("Lihat")}
                        </Link>
                        {item.cancelled && (
                          <button
                            type="button"
                            onClick={() => handleRestore(item)}
                            disabled={restoringId === item.bookingId}
                            title={t("Batalkan pembatalan: aktifkan jadwal ini lagi")}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-600 ring-1 ring-inset ring-brand-200 transition-colors hover:bg-brand-50 disabled:opacity-50 dark:text-brand-300 dark:ring-brand-500/30 dark:hover:bg-brand-500/10"
                          >
                            <Undo2 className="size-3.5" />
                            {restoringId === item.bookingId ? t("Memproses…") : t("Urungkan")}
                          </button>
                        )}
                        {!voided && (
                          <button
                            type="button"
                            onClick={() => onCancel(item)}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-error-600 ring-1 ring-inset ring-error-200 transition-colors hover:bg-error-50 dark:text-error-400 dark:ring-error-500/30 dark:hover:bg-error-500/10"
                          >
                            <XCircle className="size-3.5" />
                            {t("Batalkan")}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-4 py-3 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
          <p>
            {t("Menampilkan {start}–{end} dari {total} data", {
              start: filtered.length ? start + 1 : 0,
              end: Math.min(start + pageSize, filtered.length),
              total: filtered.length,
            })}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2">
              {t("Baris per halaman")}
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-gray-200 bg-white px-2 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              >
                {[10, 25, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <nav aria-label={t("Navigasi halaman")} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(currentPage - 1)}
                disabled={currentPage === 1}
                aria-label={t("Sebelumnya")}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="tabular-nums">
                {t("Halaman {page} dari {total}", {
                  page: currentPage,
                  total: pageCount,
                })}
              </span>
              <button
                type="button"
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage === pageCount}
                aria-label={t("Berikutnya")}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300"
              >
                <ChevronRight className="size-4" />
              </button>
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
}
