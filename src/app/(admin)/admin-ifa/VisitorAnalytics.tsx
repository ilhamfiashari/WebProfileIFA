"use client";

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

function Metric({ label, value, note }: { label: string; value: number; note: string }) {
  const numberFormat = formatters(useLocale()).number;
  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/2">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {label}
      </p>
      <p className="mt-2 text-2xl font-bold text-gray-800 dark:text-white/90">
        {numberFormat.format(value)}
      </p>
      <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">{note}</p>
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
  const {
    number: numberFormat,
    dateTime: dateTimeFormat,
    shortDate: shortDateFormat,
  } = formatters(locale);
  const t = useT();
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

  const maxVisits = Math.max(1, ...data.daily.map((item) => item.visits));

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
        />
        <Metric
          label={t("Pengunjung unik")}
          value={data.summary.uniqueVisitors}
          note={t("Berdasarkan alamat IP")}
        />
        <Metric
          label={t("{periodDays} hari terakhir", { periodDays: data.periodDays })}
          value={data.summary.periodVisits}
          note={t("{count} pengunjung unik", {
            count: numberFormat.format(data.summary.uniquePeriodVisitors),
          })}
        />
        <Metric
          label={t("Hari ini")}
          value={data.summary.todayVisits}
          note={t("{count} pengunjung unik", {
            count: numberFormat.format(data.summary.uniqueTodayVisitors),
          })}
        />
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <div className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3 md:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {t("Grafik kunjungan")}
            </h3>
            <span className="text-xs text-gray-400">
              {t("{days} hari terakhir", { days: data.periodDays })}
            </span>
          </div>
          <div className="w-full max-w-full overflow-x-auto pb-2">
            <div className="flex h-64 min-w-180 items-end gap-1.5 border-b border-gray-200 pt-6 dark:border-gray-800">
              {data.daily.map((item, index) => {
                const height = item.visits === 0 ? 2 : Math.max(8, (item.visits / maxVisits) * 100);
                const showLabel = index === 0 || index === data.daily.length - 1 || index % 5 === 0;
                return (
                  <div
                    key={item.date}
                    className="group relative flex h-full min-w-3 flex-1 items-end"
                    title={t("{v}: {visits} kunjungan, {uniqueVisitors} unik", {
                      v: shortDateFormat.format(new Date(`${item.date}T12:00:00+07:00`)),
                      visits: item.visits,
                      uniqueVisitors: item.uniqueVisitors,
                    })}
                  >
                    <div
                      className="w-full rounded-t bg-brand-500 transition-colors group-hover:bg-brand-600"
                      style={{ height: `${height}%` }}
                    />
                    {showLabel && (
                      <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-gray-400">
                        {shortDateFormat.format(new Date(`${item.date}T12:00:00+07:00`))}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3 md:p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            {t("Halaman teratas")}
          </h3>
          {data.topPages.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
              {t("Belum ada kunjungan.")}
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.topPages.map((item) => (
                <div
                  key={item.path}
                  className="flex min-w-0 items-center justify-between gap-4 text-sm"
                >
                  <span
                    className="block min-w-0 flex-1 truncate text-gray-600 dark:text-gray-300"
                    title={item.path}
                  >
                    {item.path}
                  </span>
                  <span className="shrink-0 font-semibold text-gray-800 dark:text-white/90">
                    {numberFormat.format(item.visits)}
                  </span>
                </div>
              ))}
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
