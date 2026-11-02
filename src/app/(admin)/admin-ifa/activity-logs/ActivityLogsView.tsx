"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Database,
  Download,
  FileText,
  Globe,
  Monitor,
  MoreHorizontal,
  Search,
  ShieldAlert,
  User,
  UserCheck,
} from "lucide-react";
import type { DriveStep } from "driver.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminPageTour } from "../_shared/AdminPageTour";
import { type Translate, activityDetail, activityTitle } from "./describe";
import {
  ACTION_LABELS,
  type ActivityCounts,
  type ActivityItem,
  type ActivityResponse,
  ENTITY_LABELS,
  LOGIN_METHODS,
  RANGES,
  TABS,
  VERB_LABELS,
} from "./labels";

const PAGE_SIZE = 10;
const HEADERS = [
  msg("Waktu"),
  msg("Pengguna"),
  msg("Aktivitas"),
  msg("Detail"),
  msg("IP Address"),
  msg("Perangkat"),
  msg("Aksi"),
];
const WIB = "Asia/Jakarta";

const dateKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: WIB }).format(date);
const shiftDays = (key: string, days: number) => {
  const base = new Date(`${key}T12:00:00+07:00`);
  return dateKey(new Date(base.getTime() + days * 86_400_000));
};

function formatTime(locale: Locale, value: string, seconds = false) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...(seconds ? { second: "2-digit" } : {}),
    hourCycle: "h23",
    timeZone: WIB,
  }).format(new Date(value));
}

const formatDay = (locale: Locale, key: string) =>
  new Intl.DateTimeFormat(intlTag(locale), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: WIB,
  }).format(new Date(`${key}T12:00:00+07:00`));

const TONES: Record<string, { icon: React.ElementType; className: string }> = {
  auth: { icon: UserCheck, className: "bg-success-50 text-success-600 dark:bg-success-500/15" },
  content: {
    icon: FileText,
    className: "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15",
  },
  academic: { icon: Database, className: "bg-brand-50 text-brand-600 dark:bg-brand-500/15" },
  settings: { icon: Monitor, className: "bg-warning-50 text-warning-600 dark:bg-warning-500/15" },
  security: { icon: ShieldAlert, className: "bg-error-50 text-error-600 dark:bg-error-500/15" },
};

function ActivityIcon({ item, size = "sm" }: { item: ActivityItem; size?: "sm" | "lg" }) {
  const tone = item.success ? TONES[item.category] : TONES.security;
  const Icon = item.success ? tone.icon : ShieldAlert;
  const box = size === "lg" ? "h-12 w-12" : "h-8 w-8";
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full ${box} ${tone.className}`}
    >
      <Icon className={size === "lg" ? "h-5 w-5" : "h-4 w-4"} />
    </span>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold uppercase text-brand-600 dark:bg-brand-500/20">
      {name.slice(0, 2)}
    </span>
  );
}

function Delta({
  now,
  before,
  badWhenUp = false,
}: { now: number; before: number; badWhenUp?: boolean }) {
  const t = useT();
  const diff = now - before;
  if (diff === 0) {
    return <span className="text-xs text-gray-400">{t("sama seperti periode lalu")}</span>;
  }
  const up = diff > 0;
  const good = badWhenUp ? !up : up;
  const Arrow = up ? ArrowUp : ArrowDown;
  return (
    <span
      className={`flex items-center gap-1 text-xs ${good ? "text-success-600" : "text-error-600"}`}
    >
      <Arrow className="h-3 w-3" />
      <span className="font-semibold">{Math.abs(diff)}</span>
      <span className="text-gray-500 dark:text-gray-400">{t("dari periode lalu")}</span>
    </span>
  );
}

function StatCard({
  icon: Icon,
  tone,
  label,
  value,
  before,
  badWhenUp,
}: {
  icon: React.ElementType;
  tone: string;
  label: string;
  value: number;
  before: number;
  badWhenUp?: boolean;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${tone}`}>
        <Icon className="h-6 w-6" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
        <p className="text-3xl font-bold text-gray-800 dark:text-white/90">{value}</p>
        <Delta now={value} before={before} badWhenUp={badWhenUp} />
      </div>
    </div>
  );
}

const selectClass =
  "h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

function csvCell(value: string | number | boolean | null | undefined) {
  let text = String(value ?? "");
  // A cell starting with = + - @ would run as a formula in a spreadsheet.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function ActivityLogsView() {
  const t = useT() as Translate;
  const locale = useLocale();

  const today = useMemo(() => dateKey(new Date()), []);
  const [range, setRange] = useState<string>("30d");
  const [customFrom, setCustomFrom] = useState(shiftDays(today, -29));
  const [customTo, setCustomTo] = useState(today);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("");
  const [actor, setActor] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<ActivityResponse | null>(null);
  const [recent, setRecent] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<ActivityItem | null>(null);
  const [exporting, setExporting] = useState(false);
  const detailRef = useRef<HTMLDivElement>(null);

  const { from, to } = useMemo(() => {
    if (range === "custom") return { from: customFrom, to: customTo };
    const days = RANGES.find((item) => item.key === range)?.days ?? 30;
    return { from: shiftDays(today, -(days - 1)), to: today };
  }, [range, customFrom, customTo, today]);

  // Typing in the search box waits a moment before it asks the server.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const filters = useCallback(() => {
    const params = new URLSearchParams({ from, to, sort });
    if (category) params.set("category", category);
    if (action) params.set("action", action);
    if (actor) params.set("actor", actor);
    if (query) params.set("q", query);
    return params;
  }, [from, to, sort, category, action, actor, query]);

  useEffect(() => {
    const controller = new AbortController();
    const params = filters();
    params.set("page", String(page));
    params.set("pageSize", String(PAGE_SIZE));
    setLoading(true);
    setError("");
    fetch(`/api/admin/activity-logs?${params}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setData((await res.json()) as ActivityResponse);
      })
      .catch((caught) => {
        if ((caught as Error).name !== "AbortError")
          setError(t("Log aktivitas tidak bisa dimuat."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters, page, t]);

  // "Aktivitas Terbaru": the latest few, whatever the filters say.
  useEffect(() => {
    fetch(`/api/admin/activity-logs?pageSize=4&from=${shiftDays(today, -89)}&to=${today}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body: ActivityResponse | null) => setRecent(body?.items ?? []))
      .catch(() => undefined);
  }, [today]);

  const select = async (item: ActivityItem) => {
    setSelected(item);
    if (window.innerWidth < 1280) detailRef.current?.scrollIntoView({ behavior: "smooth" });
    try {
      const res = await fetch(`/api/admin/activity-logs/${encodeURIComponent(item.id)}`);
      if (res.ok) setSelected((await res.json()) as ActivityItem);
    } catch {
      // The row already has everything except the approximate location.
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await fetch(`/api/admin/activity-logs/export?${filters()}`);
      if (!res.ok) throw new Error();
      const { rows } = (await res.json()) as { rows: ActivityItem[] };
      const header = [
        "time (WIB)",
        "user",
        "category",
        "activity",
        "target",
        "detail",
        "success",
        "ip",
        "browser",
        "os",
      ];
      const lines = rows.map((row) =>
        [
          formatTime("en", row.createdAt, true),
          row.actor,
          row.category,
          row.action,
          row.targetId,
          row.detail,
          row.success ? "yes" : "no",
          row.ipAddress,
          row.browser,
          row.os,
        ]
          .map(csvCell)
          .join(","),
      );
      const blob = new Blob([`﻿${[header.map(csvCell).join(","), ...lines].join("\r\n")}`], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `activity-log_${from}_${to}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError(t("Export log gagal. Coba lagi."));
    } finally {
      setExporting(false);
    }
  };

  const stats = data?.stats;
  const zero: ActivityCounts = { total: 0, loginSuccess: 0, loginFailed: 0, dataChanges: 0 };
  const current = stats?.current ?? zero;
  const previous = stats?.previous ?? zero;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const firstShown = data && data.total > 0 ? (data.page - 1) * data.pageSize + 1 : 0;
  const lastShown = data ? Math.min(data.page * data.pageSize, data.total) : 0;

  const pageNumbers = useMemo(() => {
    const start = Math.max(1, Math.min(page - 2, totalPages - 4));
    return Array.from({ length: Math.min(5, totalPages) }, (_, index) => start + index);
  }, [page, totalPages]);

  const changeFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=activity-filter-periode]",
      popover: {
        title: t("Periode dan export"),
        description: t(
          "Pilih rentang waktu yang ingin dilihat, atau unduh seluruh log aktivitas sebagai CSV.",
        ),
      },
    },
    {
      element: "[data-tour=activity-stat-cards]",
      popover: {
        title: t("Ringkasan aktivitas"),
        description: t(
          "Total aktivitas, login berhasil/gagal, dan perubahan data, dibandingkan dengan periode sebelumnya.",
        ),
      },
    },
    {
      element: "[data-tour=activity-kategori]",
      popover: {
        title: t("Filter kategori"),
        description: t("Persempit log ke kategori tertentu, misalnya autentikasi atau perubahan konten."),
      },
    },
    {
      element: "[data-tour=activity-daftar]",
      popover: {
        title: t("Daftar Aktivitas"),
        description: t(
          "Cari, filter berdasarkan jenis aksi atau pengguna, lalu urutkan log aktivitas di tabel ini.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <AdminPageTour pageKey="admin-activity-logs" steps={tourSteps} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
            {t("Log Aktivitas")}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t(
              "Riwayat aktivitas admin dan sistem untuk memantau keamanan, perubahan data, dan akses pengguna.",
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3" data-tour="activity-filter-periode">
          <div className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 dark:border-gray-700 dark:bg-gray-900">
            <Calendar className="h-4 w-4 text-gray-500" />
            <select
              aria-label={t("Periode")}
              value={range}
              onChange={(e) => {
                setRange(e.target.value);
                setPage(1);
              }}
              className="h-11 bg-transparent text-sm text-gray-800 focus:outline-hidden dark:text-white/90"
            >
              {RANGES.map((item) => (
                <option key={item.key} value={item.key}>
                  {t(item.label)}
                </option>
              ))}
              <option value="custom">{t("Rentang tanggal…")}</option>
            </select>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={exporting}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {exporting ? t("Menyiapkan…") : t("Export Log")}
          </button>
        </div>
      </div>

      {range === "custom" && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600 dark:text-gray-300">
          <label className="flex items-center gap-2">
            {t("Dari")}
            <input
              type="date"
              value={customFrom}
              max={customTo}
              onChange={(e) => e.target.value && (setCustomFrom(e.target.value), setPage(1))}
              className={selectClass}
            />
          </label>
          <label className="flex items-center gap-2">
            {t("Sampai")}
            <input
              type="date"
              value={customTo}
              min={customFrom}
              max={today}
              onChange={(e) => e.target.value && (setCustomTo(e.target.value), setPage(1))}
              className={selectClass}
            />
          </label>
        </div>
      )}
      <p className="-mt-3 text-xs text-gray-500">
        {formatDay(locale, from)} – {formatDay(locale, to)}
      </p>

      {error && <p className="text-sm text-error-600">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-tour="activity-stat-cards">
        <StatCard
          icon={FileText}
          tone="bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15"
          label={t("Total Aktivitas")}
          value={current.total}
          before={previous.total}
        />
        <StatCard
          icon={User}
          tone="bg-success-50 text-success-600 dark:bg-success-500/15"
          label={t("Login Berhasil")}
          value={current.loginSuccess}
          before={previous.loginSuccess}
        />
        <StatCard
          icon={ShieldAlert}
          tone="bg-error-50 text-error-600 dark:bg-error-500/15"
          label={t("Login Gagal")}
          value={current.loginFailed}
          before={previous.loginFailed}
          badWhenUp
        />
        <StatCard
          icon={Database}
          tone="bg-brand-50 text-brand-600 dark:bg-brand-500/15"
          label={t("Perubahan Data")}
          value={current.dataChanges}
          before={previous.dataChanges}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div
            className="flex gap-1 overflow-x-auto rounded-2xl border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-white/3"
            role="tablist"
            data-tour="activity-kategori"
          >
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={category === tab.key}
                onClick={() => changeFilter(setCategory)(tab.key)}
                className={`whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                  category === tab.key
                    ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15"
                    : "text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                }`}
              >
                {t(tab.label)}
              </button>
            ))}
          </div>

          <div
            className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3"
            data-tour="activity-daftar"
          >
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {t("Daftar Aktivitas")}
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t("Menampilkan riwayat aktivitas admin dan sistem dalam periode yang dipilih.")}
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
              <div className="relative min-w-60 flex-[2_1_16rem]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("Cari aktivitas…")}
                  aria-label={t("Cari aktivitas…")}
                  className={`${selectClass} w-full pl-9`}
                />
              </div>
              <select
                aria-label={t("Semua Jenis")}
                value={action}
                onChange={(e) => changeFilter(setAction)(e.target.value)}
                className={`${selectClass} min-w-40 flex-[1_1_10rem]`}
              >
                <option value="">{t("Semua Jenis")}</option>
                {(data?.actions ?? []).map((value) => (
                  <option key={value} value={value}>
                    {activityTitle({ action: value } as ActivityItem, t)}
                  </option>
                ))}
              </select>
              <select
                aria-label={t("Semua Pengguna")}
                value={actor}
                onChange={(e) => changeFilter(setActor)(e.target.value)}
                className={`${selectClass} min-w-40 flex-[1_1_10rem]`}
              >
                <option value="">{t("Semua Pengguna")}</option>
                {(data?.actors ?? []).map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
              <select
                aria-label={t("Urutkan")}
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as "newest" | "oldest");
                  setPage(1);
                }}
                className={`${selectClass} min-w-40 flex-[1_1_10rem]`}
              >
                <option value="newest">{t("Terbaru dulu")}</option>
                <option value="oldest">{t("Terlama dulu")}</option>
              </select>
            </div>

            <div className={`mt-4 overflow-x-auto ${loading ? "opacity-60" : ""}`}>
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-gray-100 text-xs text-gray-500 dark:border-gray-800">
                  <tr>
                    {HEADERS.map((head) => (
                      <th key={head} className="px-3 py-3 font-medium">
                        {t(head)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data?.items.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-12 text-center text-gray-500">
                        {t("Tidak ada aktivitas pada periode dan filter ini.")}
                      </td>
                    </tr>
                  )}
                  {data?.items.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => select(item)}
                      className={`cursor-pointer border-b border-gray-100 last:border-0 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/5 ${
                        selected?.id === item.id ? "bg-brand-50/60 dark:bg-brand-500/10" : ""
                      }`}
                    >
                      <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                        {formatTime(locale, item.createdAt)}
                      </td>
                      <td className="max-w-48 px-3 py-3">
                        <span
                          className="flex min-w-0 items-center gap-2 text-gray-800 dark:text-white/90"
                          title={item.actor}
                        >
                          <Avatar name={item.actor} />
                          <span className="truncate">{item.actor}</span>
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="flex items-center gap-2 font-medium text-gray-800 dark:text-white/90">
                          <ActivityIcon item={item} />
                          {activityTitle(item, t)}
                        </span>
                      </td>
                      <td className="max-w-56 truncate px-3 py-3 text-gray-600 dark:text-gray-300">
                        {activityDetail(item, t)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                        {item.ipAddress ?? "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                        {item.browser ? `${item.browser} / ${item.os ?? "?"}` : "—"}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            void select(item);
                          }}
                          aria-label={t("Lihat detail aktivitas")}
                          className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {data
                  ? t("Menampilkan {from} – {to} dari {total} aktivitas", {
                      from: firstShown,
                      to: lastShown,
                      total: data.total,
                    })
                  : ""}
              </p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  aria-label={t("Halaman sebelumnya")}
                  className="h-9 rounded-lg border border-gray-300 px-3 text-sm disabled:opacity-40 dark:border-gray-700"
                >
                  ‹
                </button>
                {pageNumbers.map((number) => (
                  <button
                    key={number}
                    type="button"
                    onClick={() => setPage(number)}
                    aria-current={number === page ? "page" : undefined}
                    className={`h-9 min-w-9 rounded-lg px-3 text-sm ${
                      number === page
                        ? "bg-brand-500 font-semibold text-white"
                        : "border border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300"
                    }`}
                  >
                    {number}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  aria-label={t("Halaman berikutnya")}
                  className="h-9 rounded-lg border border-gray-300 px-3 text-sm disabled:opacity-40 dark:border-gray-700"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6" ref={detailRef}>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {t("Detail Aktivitas")}
            </h2>
            {!selected ? (
              <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                {t("Pilih aktivitas di daftar untuk melihat rinciannya.")}
              </p>
            ) : (
              <div className="mt-4 flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <ActivityIcon item={selected} size="lg" />
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-800 dark:text-white/90">
                      {activityTitle(selected, t)}
                    </p>
                    <p className="break-words text-sm text-gray-500">
                      {activityDetail(selected, t)}
                    </p>
                  </div>
                </div>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 text-sm">
                  <dt className="text-gray-500">{t("Waktu")}</dt>
                  <dd className="text-gray-800 dark:text-white/90">
                    {formatTime(locale, selected.createdAt, true)}
                  </dd>
                  <dt className="text-gray-500">{t("Pengguna")}</dt>
                  <dd className="text-gray-800 dark:text-white/90">{selected.actor}</dd>
                  <dt className="text-gray-500">{t("IP Address")}</dt>
                  <dd className="text-gray-800 dark:text-white/90">{selected.ipAddress ?? "—"}</dd>
                  <dt className="flex items-center gap-1 text-gray-500">
                    <Monitor className="h-3.5 w-3.5" /> {t("Perangkat")}
                  </dt>
                  <dd className="text-gray-800 dark:text-white/90">
                    {selected.browser ? `${selected.browser} / ${selected.os ?? "?"}` : "—"}
                  </dd>
                  <dt className="flex items-center gap-1 text-gray-500">
                    <Globe className="h-3.5 w-3.5" /> {t("Lokasi")}
                  </dt>
                  <dd className="text-gray-800 dark:text-white/90">{selected.location ?? "—"}</dd>
                  <dt className="text-gray-500">{t("Status")}</dt>
                  <dd className={selected.success ? "text-success-600" : "text-error-600"}>
                    {selected.success ? t("Berhasil") : t("Gagal")}
                  </dd>
                </dl>
                {selected.userAgent && (
                  <div>
                    <p className="text-xs font-medium text-gray-500">User Agent</p>
                    <p className="mt-1 break-words text-xs text-gray-600 dark:text-gray-400">
                      {selected.userAgent}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                {t("Aktivitas Terbaru")}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCategory("");
                  setAction("");
                  setActor("");
                  setSearch("");
                  setSort("newest");
                  setPage(1);
                }}
                className="text-sm font-medium text-brand-500 hover:text-brand-600"
              >
                {t("Lihat Semua")}
              </button>
            </div>
            <ul className="mt-4 flex flex-col gap-4">
              {recent.length === 0 && (
                <li className="text-sm text-gray-500">{t("Belum ada aktivitas.")}</li>
              )}
              {recent.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => select(item)}
                    className="flex w-full items-center gap-3 text-left"
                  >
                    <ActivityIcon item={item} size="lg" />
                    <span className="min-w-0">
                      <span className="block font-medium text-gray-800 dark:text-white/90">
                        {activityTitle(item, t)}
                      </span>
                      <span className="block truncate text-xs text-gray-500">
                        {item.actor} • {formatTime(locale, item.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
