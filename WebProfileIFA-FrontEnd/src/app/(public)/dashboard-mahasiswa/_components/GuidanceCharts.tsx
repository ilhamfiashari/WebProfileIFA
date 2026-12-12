"use client";

import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquareText,
  TrendingUp,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

export type GuidanceEntry = {
  date: string;
  status: string;
  category: string | null;
  hasDosenNotes: boolean;
};

const CHAPTERS = [
  { key: "I", label: "Bab I - Pendahuluan", bar: "bg-blue-500" },
  { key: "II", label: "Bab II - Tinjauan Pustaka", bar: "bg-emerald-500" },
  { key: "III", label: "Bab III - Metodologi", bar: "bg-amber-500" },
  { key: "IV", label: "Bab IV - Hasil dan Pembahasan", bar: "bg-rose-500" },
  { key: "V", label: "Bab V - Penutup", bar: "bg-violet-500" },
] as const;

const STATUSES = [
  { key: "Disetujui", label: "Disetujui", color: "#10b981", dot: "bg-emerald-500" },
  { key: "Menunggu", label: "Menunggu", color: "#3b82f6", dot: "bg-blue-500" },
  { key: "Perlu Revisi", label: "Perlu Revisi", color: "#f59e0b", dot: "bg-amber-500" },
] as const;

const TREND_RANGES = [3, 6, 12] as const;

function monthKeyOf(date: string) {
  return date.slice(0, 7);
}

/** The `count` month keys (YYYY-MM) ending at the month of `todayIso`, oldest first. */
function lastMonthKeys(todayIso: string, count: number) {
  const year = Number(todayIso.slice(0, 4));
  const month = Number(todayIso.slice(5, 7)) - 1;
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - (count - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

function percentChange(current: number, previous: number) {
  return previous > 0 ? ((current - previous) / previous) * 100 : null;
}

function niceCeil(value: number) {
  if (value <= 4) return 4;
  return Math.ceil(value / 4) * 4;
}

function smoothPath(points: { x: number; y: number }[]) {
  if (points.length === 0) return "";
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    d += ` C${p1.x + (p2.x - p0.x) / 6},${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6},${p2.y - (p3.y - p1.y) / 6} ${p2.x},${p2.y}`;
  }
  return d;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const TONES = {
  blue: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
  purple: "bg-purple-100 text-purple-600 dark:bg-purple-950 dark:text-purple-400",
  green: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
  amber: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
} as const;

function SummaryCard({
  icon,
  tone,
  label,
  value,
  trend,
  note,
}: {
  icon: ReactNode;
  tone: keyof typeof TONES;
  label: string;
  value: string;
  trend?: number | null;
  note: string;
}) {
  const locale = useLocale();
  const up = (trend ?? 0) >= 0;
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-border bg-background p-5 shadow-sm">
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${TONES[tone]}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-0.5 flex flex-wrap items-baseline gap-2 text-2xl font-bold text-foreground">
          {value}
          {trend !== null && trend !== undefined && (
            <span
              className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
                up ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
              {new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: 0 }).format(
                Math.abs(trend),
              )}
              %
            </span>
          )}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>
      </div>
    </div>
  );
}

function ChartCard({
  icon,
  title,
  description,
  action,
  className = "",
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`min-w-0 rounded-2xl border border-border bg-background p-5 shadow-sm ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 text-foreground">{icon}</span>
          <div>
            <h3 className="font-heading text-base font-semibold text-foreground">{title}</h3>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

const CHART_HEIGHT = 260;
const PAD = { top: 24, right: 20, bottom: 44, left: 36 };

function TrendChart({ months }: { months: { key: string; count: number }[] }) {
  const t = useT();
  const locale = useLocale();
  const [ref, width] = useWidth<HTMLDivElement>();
  const tag = intlTag(locale);

  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = CHART_HEIGHT - PAD.top - PAD.bottom;
  const yMax = niceCeil(Math.max(1, ...months.map((m) => m.count)));
  const x = (i: number) =>
    PAD.left + (months.length <= 1 ? innerW / 2 : (i / (months.length - 1)) * innerW);
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;
  const points = months.map((m, i) => ({ x: x(i), y: y(m.count) }));
  const line = smoothPath(points);
  const baseline = PAD.top + innerH;
  const area = points.length
    ? `${line} L${points[points.length - 1].x},${baseline} L${points[0].x},${baseline} Z`
    : "";
  const ticks = [0, 1, 2, 3, 4].map((i) => (yMax / 4) * i);

  return (
    <div ref={ref} className="w-full">
      {width > 0 && (
        <svg
          width={width}
          height={CHART_HEIGHT}
          role="img"
          aria-label={t("Tren Bimbingan per Bulan")}
        >
          <defs>
            <linearGradient id="guidance-trend-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((v) => (
            <g key={v}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(v)}
                y2={y(v)}
                className="stroke-border"
                strokeDasharray="4 4"
              />
              <text
                x={PAD.left - 8}
                y={y(v) + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[11px]"
              >
                {Math.round(v)}
              </text>
            </g>
          ))}
          <path d={area} fill="url(#guidance-trend-fill)" />
          <path d={line} fill="none" stroke="#3b82f6" strokeWidth={2.5} strokeLinecap="round" />
          {months.map((m, i) => {
            const date = new Date(`${m.key}-01T12:00:00Z`);
            return (
              <g key={m.key}>
                <circle cx={x(i)} cy={y(m.count)} r={4.5} fill="#3b82f6" />
                <text
                  x={x(i)}
                  y={y(m.count) - 12}
                  textAnchor="middle"
                  className="fill-foreground text-xs font-semibold"
                >
                  {m.count}
                </text>
                <text
                  x={x(i)}
                  y={CHART_HEIGHT - 24}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[11px]"
                >
                  {new Intl.DateTimeFormat(tag, { month: "short", timeZone: "UTC" }).format(date)}
                </text>
                <text
                  x={x(i)}
                  y={CHART_HEIGHT - 9}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[11px]"
                >
                  {date.getUTCFullYear()}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

function StatusDonut({ counts, total }: { counts: Record<string, number>; total: number }) {
  const t = useT();
  const locale = useLocale();
  const pct = new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: 0 });
  const R = 70;
  const STROKE = 46;
  const C = 2 * Math.PI * R;

  let offset = 0;
  const segments = STATUSES.map((status) => {
    const value = counts[status.key] ?? 0;
    const fraction = total > 0 ? value / total : 0;
    const segment = { ...status, value, fraction, start: offset };
    offset += fraction;
    return segment;
  });

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center">
      <svg
        width={200}
        height={200}
        viewBox="0 0 200 200"
        role="img"
        aria-label={t("Status Catatan Dosen")}
      >
        <g transform="rotate(-90 100 100)">
          {total === 0 ? (
            <circle
              cx={100}
              cy={100}
              r={R}
              fill="none"
              strokeWidth={STROKE}
              className="stroke-muted"
            />
          ) : (
            segments
              .filter((s) => s.fraction > 0)
              .map((s) => (
                <circle
                  key={s.key}
                  cx={100}
                  cy={100}
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={STROKE}
                  strokeDasharray={`${s.fraction * C} ${C}`}
                  strokeDashoffset={-s.start * C}
                />
              ))
          )}
        </g>
        {segments
          .filter((s) => s.fraction >= 0.08)
          .map((s) => {
            const angle = (s.start + s.fraction / 2) * 2 * Math.PI - Math.PI / 2;
            return (
              <text
                key={s.key}
                x={100 + R * Math.cos(angle)}
                y={100 + R * Math.sin(angle) + 4}
                textAnchor="middle"
                className="fill-white text-[12px] font-bold"
              >
                {pct.format(s.fraction * 100)}%
              </text>
            );
          })}
        <text x={100} y={98} textAnchor="middle" className="fill-foreground text-2xl font-bold">
          {total}
        </text>
        <text x={100} y={116} textAnchor="middle" className="fill-muted-foreground text-[11px]">
          {t("Total Catatan")}
        </text>
      </svg>

      <ul className="flex w-full max-w-60 flex-col gap-3">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center gap-3 text-sm">
            <span className={`h-3 w-3 shrink-0 rounded-full ${s.dot}`} />
            <span className="flex-1 font-medium text-foreground">{t(s.label)}</span>
            <span className="w-6 text-right font-semibold text-foreground">{s.value}</span>
            <span className="w-10 text-right text-muted-foreground">
              {pct.format(s.fraction * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChapterBars({ entries }: { entries: GuidanceEntry[] }) {
  const t = useT();
  const rows = CHAPTERS.map((chapter) => {
    const own = entries.filter((e) => e.category?.match(/^Bab\s+([IVX]+)\b/)?.[1] === chapter.key);
    const approved = own.filter((e) => e.status === "Disetujui").length;
    return {
      ...chapter,
      total: own.length,
      percent: own.length > 0 ? Math.round((approved / own.length) * 100) : 0,
    };
  });

  return (
    <ul className="flex flex-col gap-4">
      {rows.map((row) => (
        <li
          key={row.key}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5"
        >
          <span className="truncate text-sm text-foreground">{t(row.label)}</span>
          <span className="text-right text-sm font-semibold text-foreground">{row.percent}%</span>
          <div className="col-span-2 h-2.5 overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full ${row.bar}`}
              style={{ width: `${row.percent}%` }}
            />
          </div>
          <span className="col-span-2 -mt-0.5 text-xs text-muted-foreground">
            {row.total > 0
              ? t("{count} bimbingan", { count: row.total })
              : t("Belum ada bimbingan")}
          </span>
        </li>
      ))}
    </ul>
  );
}

function WeekBars({ days }: { days: { date: string; count: number }[] }) {
  const t = useT();
  const locale = useLocale();
  const tag = intlTag(locale);
  const [ref, width] = useWidth<HTMLDivElement>();
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = CHART_HEIGHT - PAD.top - PAD.bottom;
  const yMax = niceCeil(Math.max(1, ...days.map((d) => d.count)));
  const slot = innerW / Math.max(1, days.length);
  const barW = Math.min(44, slot * 0.6);
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;
  const ticks = [0, 1, 2, 3, 4].map((i) => (yMax / 4) * i);

  return (
    <div ref={ref} className="w-full">
      {width > 0 && (
        <svg width={width} height={CHART_HEIGHT} role="img" aria-label={t("Aktivitas Minggu Ini")}>
          {ticks.map((v) => (
            <g key={v}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(v)}
                y2={y(v)}
                className="stroke-border"
                strokeDasharray="4 4"
              />
              <text
                x={PAD.left - 8}
                y={y(v) + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[11px]"
              >
                {Math.round(v)}
              </text>
            </g>
          ))}
          {days.map((day, i) => {
            const cx = PAD.left + slot * i + slot / 2;
            const date = new Date(`${day.date}T12:00:00Z`);
            const top = y(day.count);
            return (
              <g key={day.date}>
                {day.count > 0 && (
                  <rect
                    x={cx - barW / 2}
                    y={top}
                    width={barW}
                    height={PAD.top + innerH - top}
                    rx={4}
                    fill="#60a5fa"
                  />
                )}
                <text
                  x={cx}
                  y={top - 8}
                  textAnchor="middle"
                  className="fill-foreground text-xs font-semibold"
                >
                  {day.count}
                </text>
                <text
                  x={cx}
                  y={CHART_HEIGHT - 24}
                  textAnchor="middle"
                  className="fill-foreground text-[11px]"
                >
                  {new Intl.DateTimeFormat(tag, { weekday: "short", timeZone: "UTC" }).format(date)}
                </text>
                <text
                  x={cx}
                  y={CHART_HEIGHT - 9}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[11px]"
                >
                  {new Intl.DateTimeFormat(tag, {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  }).format(date)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** Monday..Sunday (ISO dates) of the week containing `todayIso`. */
function weekDates(todayIso: string) {
  const today = new Date(`${todayIso}T12:00:00Z`);
  const sinceMonday = (today.getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - sinceMonday + i);
    return d.toISOString().slice(0, 10);
  });
}

export function GuidanceCharts({
  entries,
  todayIso,
  progressPercent,
}: {
  entries: GuidanceEntry[];
  /** Today's date in Asia/Jakarta (YYYY-MM-DD), computed on the server. */
  todayIso: string;
  progressPercent: number;
}) {
  const t = useT();
  const locale = useLocale();
  const [range, setRange] = useState<(typeof TREND_RANGES)[number]>(6);

  const perMonth = new Map<string, number>();
  for (const entry of entries) {
    const key = monthKeyOf(entry.date);
    perMonth.set(key, (perMonth.get(key) ?? 0) + 1);
  }
  const monthSeries = (count: number) =>
    lastMonthKeys(todayIso, count).map((key) => ({ key, count: perMonth.get(key) ?? 0 }));

  const trendMonths = monthSeries(range);
  const last12 = monthSeries(12);
  const thisMonth = last12[11].count;
  const lastMonth = last12[10].count;
  const recent6 = last12.slice(6).reduce((sum, m) => sum + m.count, 0);
  const previous6 = last12.slice(0, 6).reduce((sum, m) => sum + m.count, 0);
  const average = recent6 / 6;
  const averageFormat = new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: 1 });

  const total = entries.length;
  const withNotes = entries.filter((e) => e.hasDosenNotes).length;
  const statusCounts: Record<string, number> = {};
  for (const entry of entries) statusCounts[entry.status] = (statusCounts[entry.status] ?? 0) + 1;
  const approvedRate = total > 0 ? Math.round(((statusCounts.Disetujui ?? 0) / total) * 100) : 0;
  const notesRate = total > 0 ? Math.round((withNotes / total) * 100) : 0;

  const entryDates = new Map<string, number>();
  for (const entry of entries) {
    const key = entry.date.slice(0, 10);
    entryDates.set(key, (entryDates.get(key) ?? 0) + 1);
  }
  const weekDays = weekDates(todayIso).map((date) => ({ date, count: entryDates.get(date) ?? 0 }));
  const weekTotal = weekDays.reduce((sum, d) => sum + d.count, 0);

  return (
    <section aria-labelledby="guidance-charts-heading" className="flex flex-col gap-4">
      <h2 id="guidance-charts-heading" className="font-heading text-xl text-foreground">
        {t("Grafik Bimbingan Mahasiswa")}
      </h2>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={<CalendarCheck className="h-6 w-6" strokeWidth={1.75} />}
          tone="blue"
          label={t("Bimbingan Bulan Ini")}
          value={t("{count} kali", { count: thisMonth })}
          trend={percentChange(thisMonth, lastMonth)}
          note={t("dibanding bulan lalu")}
        />
        <SummaryCard
          icon={<MessageSquareText className="h-6 w-6" strokeWidth={1.75} />}
          tone="purple"
          label={t("Catatan Dosen")}
          value={`${withNotes}/${total}`}
          note={t("{percent}% diberikan catatan", { percent: notesRate })}
        />
        <SummaryCard
          icon={<TrendingUp className="h-6 w-6" strokeWidth={1.75} />}
          tone="green"
          label={t("Rata-rata per Bulan")}
          value={t("{count} kali", { count: averageFormat.format(average) })}
          trend={percentChange(recent6, previous6)}
          note={t("dari 6 bulan terakhir")}
        />
        <SummaryCard
          icon={<CheckCircle2 className="h-6 w-6" strokeWidth={1.75} />}
          tone="amber"
          label={t("Bimbingan Disetujui")}
          value={`${approvedRate}%`}
          note={t("Progress TA {percent}%", { percent: progressPercent })}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ChartCard
          icon={<BarChart3 className="h-5 w-5" />}
          title={t("Tren Bimbingan per Bulan")}
          description={t("Jumlah bimbingan yang tercatat setiap bulan")}
          action={
            <div className="inline-flex rounded-lg border border-border p-0.5">
              {TREND_RANGES.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRange(option)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    option === range
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {t("{count} Bulan", { count: option })}
                </button>
              ))}
            </div>
          }
        >
          <TrendChart months={trendMonths} />
        </ChartCard>

        <ChartCard
          icon={<Clock className="h-5 w-5" />}
          title={t("Status Catatan Dosen")}
          description={t("Distribusi status catatan dari dosen pembimbing")}
        >
          <StatusDonut counts={statusCounts} total={total} />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <ChartCard
          icon={<FileText className="h-5 w-5" />}
          title={t("Progress per Bab")}
          description={t("Persentase bimbingan yang disetujui di setiap bab")}
        >
          <ChapterBars entries={entries} />
        </ChartCard>

        <ChartCard
          icon={<BarChart3 className="h-5 w-5" />}
          title={t("Aktivitas Mingguan")}
          description={t("Jumlah bimbingan pada minggu ini ({count})", { count: weekTotal })}
        >
          <WeekBars days={weekDays} />
        </ChartCard>
      </div>
    </section>
  );
}
