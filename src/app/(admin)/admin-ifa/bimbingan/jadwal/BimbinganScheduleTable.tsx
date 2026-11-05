"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminBimbinganBooking } from "@/lib/adminApi";
import { type ModeFilter, matchesModeFilter } from "@/lib/bimbingan-mode";
import { CalendarDays, ChevronLeft, ChevronRight, Eye, RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MODE_FILTER_OPTIONS, SeatModeBadge, seatOrderLabel } from "../seat-mode-ui";

type TimeFilter = "all" | "today" | "tomorrow" | "next7";
type DateRange = { from: string; to: string };

function addDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function monthRange(month: string, week: string): DateRange {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const firstDay = week ? (Number(week) - 1) * 7 + 1 : 1;
  const finalDay = week ? Math.min(firstDay + 6, lastDay) : lastDay;
  const dayKey = (day: number) => `${month}-${String(day).padStart(2, "0")}`;
  return { from: dayKey(firstDay), to: dayKey(finalDay) };
}

function formatShortDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function formatDate(locale: Locale, value: string, todayKey: string, tomorrowKey: string) {
  const date = new Date(`${value}T00:00:00Z`);
  const weekday = new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "short",
    timeZone: "UTC",
  }).format(date);
  const tag = value === todayKey ? msg("Hari ini") : value === tomorrowKey ? msg("Besok") : null;
  return { label: `${weekday}, ${formatShortDate(locale, value)}`, tag };
}

export function BimbinganScheduleTable({
  bookings,
  todayKey,
  tomorrowKey,
}: {
  bookings: AdminBimbinganBooking[];
  todayKey: string;
  tomorrowKey: string;
}) {
  const t = useT();
  const locale = useLocale();
  const [scope, setScope] = useState<"upcoming" | "past">("upcoming");
  const [query, setQuery] = useState("");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  // "Semua bulan" / "Semua minggu" by default — the admin should see every
  // upcoming (or past) session on first load, not just the current week.
  const [month, setMonth] = useState("");
  const [week, setWeek] = useState("");
  const [mode, setMode] = useState<ModeFilter>("all");
  const [customRange, setCustomRange] = useState<DateRange | null>(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState("");
  const [draftTo, setDraftTo] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const months = useMemo(
    () =>
      [...new Set([todayKey.slice(0, 7), ...bookings.map((item) => item.date.slice(0, 7))])]
        .sort()
        .reverse(),
    [bookings, todayKey],
  );
  const activeRange = useMemo(() => {
    if (customRange) return customRange;
    if (month) return monthRange(month, week);
    if (timeFilter === "today") return { from: todayKey, to: todayKey };
    if (timeFilter === "tomorrow") return { from: tomorrowKey, to: tomorrowKey };
    if (timeFilter === "next7") return { from: todayKey, to: addDays(todayKey, 6) };
    return null;
  }, [customRange, month, week, timeFilter, todayKey, tomorrowKey]);
  const rangeLabel = activeRange
    ? `${formatShortDate(locale, activeRange.from)} – ${formatShortDate(locale, activeRange.to)}`
    : t("Semua tanggal");
  const weekCount = month
    ? Math.ceil(
        new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate() /
          7,
      )
    : 0;

  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("id");
    const matching = bookings.filter((item) => {
      if (scope === "upcoming" ? item.date < todayKey : item.date >= todayKey) return false;
      if (
        search &&
        ![item.studentName, item.topic, item.chapter]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase("id")
          .includes(search)
      )
        return false;
      if (!matchesModeFilter(item, mode)) return false;
      return !activeRange || (item.date >= activeRange.from && item.date <= activeRange.to);
    });
    return matching.sort((a, b) =>
      scope === "upcoming"
        ? a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)
        : b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime),
    );
  }, [bookings, scope, todayKey, query, activeRange, mode]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  const countText = t("Menampilkan {start}–{end} dari {total} data", {
    start: filtered.length ? start + 1 : 0,
    end: Math.min(start + pageSize, filtered.length),
    total: filtered.length,
  });

  const changeScope = (next: "upcoming" | "past") => {
    setScope(next);
    setPage(1);
    setTimeFilter("all");
    setMonth("");
    setWeek("");
    setCustomRange(null);
    setRangeOpen(false);
  };

  const resetFilters = () => {
    setQuery("");
    setMode("all");
    setTimeFilter("all");
    setMonth("");
    setWeek("");
    setCustomRange(null);
    setRangeOpen(false);
    setPage(1);
  };

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => changeScope("upcoming")}
          aria-pressed={scope === "upcoming"}
          className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition ${scope === "upcoming" ? "bg-brand-500 text-white shadow-sm" : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"}`}
        >
          {t("Mendatang")}
        </button>
        <button
          type="button"
          onClick={() => changeScope("past")}
          aria-pressed={scope === "past"}
          className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition ${scope === "past" ? "bg-brand-500 text-white shadow-sm" : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"}`}
        >
          {t("Riwayat")}
        </button>
      </div>

      <div className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-[minmax(220px,1.7fr)_minmax(125px,.8fr)_minmax(140px,.9fr)_minmax(125px,.8fr)_minmax(125px,.8fr)_minmax(190px,1fr)_auto] 2xl:items-end">
        <label className="relative block min-w-0">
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
          {t("Filter waktu")}
          <select
            value={timeFilter}
            onChange={(event) => {
              setTimeFilter(event.target.value as TimeFilter);
              setMonth("");
              setWeek("");
              setCustomRange(null);
              setPage(1);
            }}
            className="mt-1 h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm font-normal text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            <option value="all">{t("Semua")}</option>
            <option value="today">{t("Hari ini")}</option>
            <option value="tomorrow">{t("Besok")}</option>
            <option value="next7">{t("7 hari ke depan")}</option>
          </select>
        </label>
        <label className="block min-w-0 text-xs font-semibold text-gray-500 dark:text-gray-400">
          {t("Pilih bulan")}
          <select
            value={month}
            onChange={(event) => {
              setMonth(event.target.value);
              setWeek("");
              setTimeFilter("all");
              setCustomRange(null);
              setPage(1);
            }}
            className="mt-1 h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm font-normal text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            <option value="">{t("Semua bulan")}</option>
            {months.map((value) => (
              <option key={value} value={value}>
                {new Intl.DateTimeFormat(intlTag(locale), {
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                }).format(new Date(`${value}-01T00:00:00Z`))}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-0 text-xs font-semibold text-gray-500 dark:text-gray-400">
          {t("Pilih minggu")}
          <select
            value={week}
            disabled={!month}
            onChange={(event) => {
              setWeek(event.target.value);
              setPage(1);
            }}
            className="mt-1 h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm font-normal text-gray-800 outline-none focus:border-brand-500 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            <option value="">{t("Semua minggu")}</option>
            {Array.from({ length: weekCount }, (_, index) => index + 1).map((value) => (
              <option key={value} value={value}>
                {t("Minggu ke-{week}", { week: value })}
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
            className="mt-1 h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm font-normal text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            {MODE_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </select>
        </label>
        <div className="relative min-w-0 text-xs font-semibold text-gray-500 dark:text-gray-400">
          <span>{t("Rentang tanggal")}</span>
          <button
            type="button"
            onClick={() => {
              setDraftFrom(activeRange?.from ?? "");
              setDraftTo(activeRange?.to ?? "");
              setRangeOpen((value) => !value);
            }}
            aria-expanded={rangeOpen}
            className="mt-1 flex h-10 w-full min-w-0 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 text-left text-sm font-normal text-gray-800 outline-none hover:border-brand-300 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            <CalendarDays className="size-4 shrink-0 text-gray-500" />
            <span className="truncate" title={rangeLabel}>
              {rangeLabel}
            </span>
          </button>
          {rangeOpen && (
            <div className="absolute right-0 z-30 mt-2 w-[min(20rem,calc(100vw-3rem))] rounded-xl border border-gray-200 bg-white p-4 shadow-lg dark:border-gray-700 dark:bg-gray-900">
              <div className="grid grid-cols-2 gap-2">
                <label className="min-w-0">
                  {t("Dari tanggal")}
                  <input
                    type="date"
                    value={draftFrom}
                    max={draftTo || undefined}
                    onChange={(event) => setDraftFrom(event.target.value)}
                    className="mt-1 h-10 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-2 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                </label>
                <label className="min-w-0">
                  {t("Sampai tanggal")}
                  <input
                    type="date"
                    value={draftTo}
                    min={draftFrom || undefined}
                    onChange={(event) => setDraftTo(event.target.value)}
                    className="mt-1 h-10 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-2 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                </label>
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRangeOpen(false)}
                  className="rounded-lg px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  {t("Batal")}
                </button>
                <button
                  type="button"
                  disabled={!draftFrom || !draftTo || draftFrom > draftTo}
                  onClick={() => {
                    setCustomRange({ from: draftFrom, to: draftTo });
                    setMonth("");
                    setWeek("");
                    setTimeFilter("all");
                    setRangeOpen(false);
                    setPage(1);
                  }}
                  className="rounded-lg bg-brand-500 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                >
                  {t("Terapkan")}
                </button>
              </div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-brand-300 px-3 text-xs font-semibold text-brand-600 transition hover:bg-brand-50 dark:border-brand-500 dark:text-brand-300 dark:hover:bg-brand-500/10 sm:col-span-2 lg:col-span-1"
        >
          <RotateCcw className="size-4" />
          {t("Reset Filter")}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50/70 text-xs font-semibold text-gray-500 dark:border-gray-800 dark:bg-gray-800/60 dark:text-gray-300">
              <tr>
                <th scope="col" className="px-5 py-3">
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
                <th scope="col" className="px-5 py-3 text-right">
                  {t("Aksi")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {visible.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-14 text-center text-sm text-gray-500 dark:text-gray-400"
                  >
                    {t("Tidak ada jadwal dalam filter ini.")}
                  </td>
                </tr>
              )}
              {visible.map((item) => {
                const { label, tag } = formatDate(locale, item.date, todayKey, tomorrowKey);
                return (
                  <tr
                    key={item.bookingId}
                    className={`transition hover:bg-gray-50 dark:hover:bg-white/3 ${item.date === todayKey ? "bg-brand-50/40 dark:bg-brand-500/5" : ""}`}
                  >
                    <td className="whitespace-nowrap px-5 py-4 text-gray-600 dark:text-gray-300">
                      {label}
                      {tag && (
                        <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                          {t(tag)}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-gray-600 dark:text-gray-300">
                      {item.startTime} – {item.endTime}
                    </td>
                    <td className="px-4 py-4 font-semibold text-gray-900 dark:text-white">
                      <Link
                        href={`/admin-ifa/bimbingan/${encodeURIComponent(item.studentId)}/riwayat`}
                        className="hover:text-brand-500 hover:underline"
                      >
                        {item.studentName}
                      </Link>
                      <SeatModeBadge row={item} t={t} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-gray-600 dark:text-gray-300">
                      {item.cancelled ? (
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
                    <td className="max-w-48 px-4 py-4 text-gray-600 dark:text-gray-300">
                      <span className="block truncate" title={item.topic || undefined}>
                        {item.topic || "-"}
                      </span>
                    </td>
                    <td className="max-w-32 px-4 py-4 text-gray-600 dark:text-gray-300">
                      <span className="block truncate" title={item.chapter || undefined}>
                        {item.chapter || "-"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${item.progressSubmitted ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"}`}
                      >
                        {item.progressSubmitted ? t("Sudah") : t("Belum")}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/admin-ifa/bimbingan/${encodeURIComponent(item.studentId)}/riwayat`}
                        title={t("Lihat riwayat bimbingan dan dokumen mahasiswa")}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-gray-700 hover:text-brand-500 dark:text-gray-200 dark:hover:text-brand-300"
                      >
                        <Eye className="size-4" />
                        {t("Lihat")}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-5 py-4 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
          <p>{countText}</p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2">
              {t("Baris per halaman")}
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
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
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-gray-200 px-3 text-gray-600 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300"
              >
                <ChevronLeft className="size-4" />
                {t("Sebelumnya")}
              </button>
              <span
                aria-current="page"
                className="flex size-9 items-center justify-center rounded-lg bg-brand-500 font-semibold text-white"
              >
                {currentPage}
              </span>
              <button
                type="button"
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage === pageCount}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-gray-200 px-3 text-gray-600 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300"
              >
                {t("Berikutnya")}
                <ChevronRight className="size-4" />
              </button>
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
}
