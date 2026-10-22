"use client";

import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  User,
  Users,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { VisitorAnalytics as VisitorAnalyticsData } from "@/lib/adminApi";
import {
  type AdminSortOption,
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "./_shared/AdminTableTools";

const TOP_PAGES_PER_PAGE = 5;

const formatters = (locale: Locale) => ({
  number: new Intl.NumberFormat(intlTag(locale)),
  dateTime: new Intl.DateTimeFormat(intlTag(locale), {
    timeZone: "Asia/Jakarta",
    dateStyle: "medium",
    timeStyle: "short",
  }),
  shortDate: new Intl.DateTimeFormat(intlTag(locale), {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
  }),
});

const METRIC_TONES = {
  brand: "bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400",
  green: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500",
} as const;

function Metric({
  label,
  value,
  note,
  icon,
  tone = "brand",
}: {
  label: string;
  value: number;
  note: string;
  icon: ReactNode;
  tone?: keyof typeof METRIC_TONES;
}) {
  const numberFormat = formatters(useLocale()).number;
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-theme-xs dark:border-gray-800 dark:bg-white/3">
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${METRIC_TONES[tone]}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {label}
        </p>
        <p className="mt-1 text-3xl font-bold leading-tight text-gray-800 dark:text-white/90">
          {numberFormat.format(value)}
        </p>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{note}</p>
      </div>
    </div>
  );
}

type DailyPoint = VisitorAnalyticsData["daily"][number];

const CHART_HEIGHT = 288;
const CHART_PAD = { top: 16, right: 16, bottom: 32, left: 40 };

/** Smooth line through the points (Catmull-Rom converted to cubic beziers). */
function smoothPath(points: { x: number; y: number }[]) {
  if (points.length === 0) return "";
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`;
  }
  return d;
}

function niceMax(value: number) {
  if (value <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((m) => m * 4 >= value);
  return Math.ceil(value / (step ?? magnitude)) * (step ?? magnitude);
}

function VisitsChart({ daily }: { daily: DailyPoint[] }) {
  const t = useT();
  const locale = useLocale();
  const { number: numberFormat, shortDate: shortDateFormat } = formatters(locale);
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const innerW = Math.max(0, width - CHART_PAD.left - CHART_PAD.right);
  const innerH = CHART_HEIGHT - CHART_PAD.top - CHART_PAD.bottom;
  const yMax = niceMax(Math.max(1, ...daily.map((d) => d.visits)));
  const x = (i: number) =>
    CHART_PAD.left + (daily.length <= 1 ? innerW / 2 : (i / (daily.length - 1)) * innerW);
  const y = (v: number) => CHART_PAD.top + innerH - (v / yMax) * innerH;

  const visitPoints = daily.map((d, i) => ({ x: x(i), y: y(d.visits) }));
  const uniquePoints = daily.map((d, i) => ({ x: x(i), y: y(d.uniqueVisitors) }));
  const visitLine = smoothPath(visitPoints);
  const uniqueLine = smoothPath(uniquePoints);
  const baseline = CHART_PAD.top + innerH;
  const areaFor = (line: string, pts: { x: number }[]) =>
    pts.length ? `${line} L${pts[pts.length - 1].x},${baseline} L${pts[0].x},${baseline} Z` : "";

  const labelEvery = Math.max(1, Math.ceil(daily.length / Math.max(2, Math.floor(innerW / 64))));
  const dateOf = (item: DailyPoint) =>
    shortDateFormat.format(new Date(`${item.date}T12:00:00+07:00`));
  const gridValues = [0, 1, 2, 3, 4].map((i) => (yMax / 4) * i);

  const handleMove = (event: React.MouseEvent<SVGSVGElement>) => {
    if (daily.length === 0 || innerW === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left - CHART_PAD.left) / innerW;
    setHover(Math.min(daily.length - 1, Math.max(0, Math.round(ratio * (daily.length - 1)))));
  };

  const hovered = hover === null ? null : daily[hover];
  const tooltipLeft = hover === null ? 0 : Math.min(Math.max(x(hover), 80), width - 80);

  return (
    <div ref={containerRef} className="relative w-full">
      {width > 0 && (
        <svg
          width={width}
          height={CHART_HEIGHT}
          role="img"
          aria-label={t("Grafik kunjungan")}
          onMouseMove={handleMove}
          onMouseLeave={() => setHover(null)}
          className="block overflow-visible"
        >
          <defs>
            <linearGradient id="visits-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>

          {gridValues.map((v) => (
            <g key={v}>
              <line
                x1={CHART_PAD.left}
                x2={width - CHART_PAD.right}
                y1={y(v)}
                y2={y(v)}
                className="stroke-gray-200 dark:stroke-gray-800"
                strokeDasharray="4 4"
              />
              <text
                x={CHART_PAD.left - 10}
                y={y(v) + 4}
                textAnchor="end"
                className="fill-gray-400 text-[11px]"
              >
                {numberFormat.format(Math.round(v))}
              </text>
            </g>
          ))}

          {daily.map((item, i) =>
            i % labelEvery === 0 ? (
              <text
                key={item.date}
                x={x(i)}
                y={CHART_HEIGHT - 8}
                textAnchor="middle"
                className="fill-gray-400 text-[11px]"
              >
                {dateOf(item)}
              </text>
            ) : null,
          )}

          <path
            d={areaFor(visitLine, visitPoints)}
            fill="url(#visits-fill)"
            className="text-brand-500"
          />
          <path
            d={uniqueLine}
            fill="none"
            strokeWidth={2}
            strokeLinecap="round"
            className="stroke-brand-300 dark:stroke-brand-400/60"
          />
          <path
            d={visitLine}
            fill="none"
            strokeWidth={2.5}
            strokeLinecap="round"
            className="stroke-brand-500"
          />

          {hover !== null && hovered && (
            <g>
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={CHART_PAD.top}
                y2={baseline}
                className="stroke-brand-300"
                strokeDasharray="4 4"
              />
              <circle
                cx={x(hover)}
                cy={y(hovered.uniqueVisitors)}
                r={5}
                strokeWidth={2.5}
                className="fill-white stroke-brand-300 dark:fill-gray-900"
              />
              <circle
                cx={x(hover)}
                cy={y(hovered.visits)}
                r={6}
                strokeWidth={3}
                className="fill-white stroke-brand-500 dark:fill-gray-900"
              />
            </g>
          )}
        </svg>
      )}

      {hovered && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-44 -translate-x-1/2 rounded-xl border border-gray-200 bg-white p-3 text-xs shadow-theme-lg dark:border-gray-700 dark:bg-gray-900"
          style={{ left: tooltipLeft }}
        >
          <p className="mb-2 text-gray-500 dark:text-gray-400">{dateOf(hovered)}</p>
          <p className="flex items-center justify-between gap-3 text-gray-700 dark:text-gray-200">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-brand-500" />
              {t("Kunjungan")}
            </span>
            <span className="font-semibold">{numberFormat.format(hovered.visits)}</span>
          </p>
          <p className="mt-1 flex items-center justify-between gap-3 text-gray-700 dark:text-gray-200">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-brand-300" />
              {t("Pengunjung unik")}
            </span>
            <span className="font-semibold">{numberFormat.format(hovered.uniqueVisitors)}</span>
          </p>
        </div>
      )}
    </div>
  );
}

function locationLabel(visit: VisitorAnalyticsData["recentVisits"][number]) {
  return (
    [visit.city, visit.region, visit.country].filter(Boolean).join(", ") || msg("Tidak diketahui")
  );
}

type Visit = VisitorAnalyticsData["recentVisits"][number];
const VISIT_SORTS: AdminSortOption<Visit>[] = [
  {
    value: "newest",
    label: msg("Kunjungan terbaru"),
    compare: (a, b) => new Date(b.visitedAt).getTime() - new Date(a.visitedAt).getTime(),
  },
  {
    value: "oldest",
    label: msg("Kunjungan terlama"),
    compare: (a, b) => new Date(a.visitedAt).getTime() - new Date(b.visitedAt).getTime(),
  },
  {
    value: "ip",
    label: msg("IP address"),
    compare: (a, b) => a.ipAddress.localeCompare(b.ipAddress),
  },
  {
    value: "location",
    label: msg("Lokasi A–Z"),
    compare: (a, b) => locationLabel(a).localeCompare(locationLabel(b), "id"),
  },
  { value: "page", label: msg("Halaman A–Z"), compare: (a, b) => a.path.localeCompare(b.path) },
];
const visitSearchText = (visit: Visit) =>
  [visit.ipAddress, locationLabel(visit), visit.path, visit.referrer, visit.userAgent]
    .filter(Boolean)
    .join(" ");

export function VisitorAnalytics({ data }: { data: VisitorAnalyticsData | null }) {
  const locale = useLocale();
  const { number: numberFormat, dateTime: dateTimeFormat } = formatters(locale);
  const t = useT();
  const [range, setRange] = useState<number | null>(null);
  const [topPage, setTopPage] = useState(0);
  const visitTable = useAdminTable({
    items: data?.recentVisits ?? [],
    searchText: visitSearchText,
    sortOptions: VISIT_SORTS,
    initialSort: "newest",
  });

  if (!data) {
    return (
      <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3 md:p-6">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
          {t("Analitik pengunjung")}
        </h2>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          {t("Data analitik belum dapat dimuat.")}
        </p>
      </section>
    );
  }

  const rangeOptions = [7, 14, data.daily.length].filter(
    (n, i, all) => n > 0 && n <= data.daily.length && all.indexOf(n) === i,
  );
  const activeRange = range !== null && rangeOptions.includes(range) ? range : data.daily.length;
  const shownDaily = data.daily.slice(-activeRange);
  const previousDaily = data.daily.slice(-activeRange * 2, -activeRange);
  const sumVisits = (items: DailyPoint[]) => items.reduce((sum, item) => sum + item.visits, 0);
  const previousTotal = sumVisits(previousDaily);
  const trend =
    previousDaily.length === activeRange && previousTotal > 0
      ? ((sumVisits(shownDaily) - previousTotal) / previousTotal) * 100
      : null;
  const topPagesMax = Math.max(1, ...data.topPages.map((item) => item.visits));
  const topPageCount = Math.max(1, Math.ceil(data.topPages.length / TOP_PAGES_PER_PAGE));
  const currentTopPage = Math.min(topPage, topPageCount - 1);
  const topPageOffset = currentTopPage * TOP_PAGES_PER_PAGE;
  const visibleTopPages = data.topPages.slice(topPageOffset, topPageOffset + TOP_PAGES_PER_PAGE);

  return (
    <section id="visitor-analytics" className="min-w-0 max-w-full space-y-6">
      <div>
        <h2 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
          {t("Analitik pengunjung")}
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t("Statistik kunjungan publik dan lokasi perkiraan berdasarkan alamat IP.")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label={t("Total kunjungan")}
          value={data.summary.totalVisits}
          note={t("Sejak pencatatan aktif")}
          icon={<Users className="h-6 w-6" strokeWidth={1.75} />}
        />
        <Metric
          label={t("Pengunjung unik")}
          value={data.summary.uniqueVisitors}
          note={t("Berdasarkan alamat IP")}
          icon={<User className="h-6 w-6" strokeWidth={1.75} />}
          tone="green"
        />
        <Metric
          label={t("{periodDays} hari terakhir", { periodDays: data.periodDays })}
          value={data.summary.periodVisits}
          note={t("{count} pengunjung unik", {
            count: numberFormat.format(data.summary.uniquePeriodVisitors),
          })}
          icon={<Clock className="h-6 w-6" strokeWidth={1.75} />}
        />
        <Metric
          label={t("Hari ini")}
          value={data.summary.todayVisits}
          note={t("{count} pengunjung unik", {
            count: numberFormat.format(data.summary.uniqueTodayVisitors),
          })}
          icon={<CalendarDays className="h-6 w-6" strokeWidth={1.75} />}
        />
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <div className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 shadow-theme-xs dark:border-gray-800 dark:bg-white/3 md:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                {t("Grafik kunjungan")}
              </h3>
              {trend !== null && (
                <p className="mt-2 flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                      trend >= 0
                        ? "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500"
                        : "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500"
                    }`}
                  >
                    {trend >= 0 ? (
                      <ArrowUp className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowDown className="h-3.5 w-3.5" />
                    )}
                    {numberFormat.format(Math.round(Math.abs(trend) * 10) / 10)}%
                  </span>
                  {t("dari {days} hari sebelumnya", { days: activeRange })}
                </p>
              )}
            </div>
            {rangeOptions.length > 1 && (
              <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 dark:border-gray-800 dark:bg-white/3">
                {rangeOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setRange(option)}
                    className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      option === activeRange
                        ? "bg-brand-500 text-white"
                        : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
                    }`}
                  >
                    {t("{days} hari", { days: option })}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-5 text-sm text-gray-600 dark:text-gray-300">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-brand-500" />
              {t("Kunjungan")}
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-brand-300" />
              {t("Pengunjung unik")}
            </span>
          </div>

          <VisitsChart daily={shownDaily} />
        </div>

        <div className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 shadow-theme-xs dark:border-gray-800 dark:bg-white/3 md:p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            {t("Halaman teratas")}
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t("Halaman yang paling banyak dikunjungi.")}
          </p>
          {data.topPages.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
              {t("Belum ada kunjungan.")}
            </p>
          ) : (
            <ol className="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
              {visibleTopPages.map((item, index) => (
                <li key={item.path} className="flex min-w-0 items-center gap-3 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-sm font-semibold text-brand-500 dark:bg-brand-500/15 dark:text-brand-400">
                    {topPageOffset + index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span
                      className="block truncate text-sm font-medium text-gray-800 dark:text-white/90"
                      title={item.path}
                    >
                      {item.path}
                    </span>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/5">
                      <div
                        className="h-full rounded-full bg-brand-500"
                        style={{ width: `${Math.max(4, (item.visits / topPagesMax) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                      {numberFormat.format(item.visits)}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{t("kunjungan")}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {data.topPages.length > TOP_PAGES_PER_PAGE && (
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-3 dark:border-gray-800">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {currentTopPage + 1} / {topPageCount}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTopPage(currentTopPage - 1)}
                  disabled={currentTopPage === 0}
                  aria-label={t("Sebelumnya")}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-white/5"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTopPage(currentTopPage + 1)}
                  disabled={currentTopPage >= topPageCount - 1}
                  aria-label={t("Berikutnya")}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-white/5"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
        <div className="border-b border-gray-200 p-5 dark:border-gray-800 md:p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            {t("Pengunjung terbaru")}
          </h3>
          <p className="mt-1 text-xs text-gray-400">
            {t("Lokasi geo-IP bersifat perkiraan dan dapat berbeda dari lokasi sebenarnya.")}
          </p>
        </div>
        <AdminTableToolbar
          state={visitTable}
          sortOptions={VISIT_SORTS}
          placeholder={t("Cari IP, lokasi, atau halaman...")}
        />
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm dark:divide-gray-800">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-white/2 dark:text-gray-400">
              <tr>
                <th className="px-5 py-3 font-medium">{t("Waktu")}</th>
                <th className="px-5 py-3 font-medium">{t("IP address")}</th>
                <th className="px-5 py-3 font-medium">{t("Lokasi")}</th>
                <th className="px-5 py-3 font-medium">{t("Halaman")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {visitTable.visibleItems.length === 0 && (
                <AdminTableEmptyRow colSpan={4} filtered={Boolean(visitTable.query)} />
              )}
              {visitTable.visibleItems.map((visit) => (
                <tr key={visit.id} className="text-gray-600 dark:text-gray-300">
                  <td className="whitespace-nowrap px-5 py-3">
                    {dateTimeFormat.format(new Date(visit.visitedAt))}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 font-mono text-xs">
                    {visit.ipAddress}
                  </td>
                  <td className="max-w-72 px-5 py-3">
                    <span title={t(locationLabel(visit))}>{t(locationLabel(visit))}</span>
                  </td>
                  <td className="max-w-80 px-5 py-3">
                    <span className="block truncate" title={visit.path}>
                      {visit.path}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <AdminTablePagination state={visitTable} />
      </div>
    </section>
  );
}
