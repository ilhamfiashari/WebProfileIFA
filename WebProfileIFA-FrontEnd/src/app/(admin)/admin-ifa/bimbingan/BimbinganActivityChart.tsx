"use client";

import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { useState } from "react";

type MonthlyActivity = { month: string; label: string; selesai: number; menunggu: number };

const WIDTH = 600;
const HEIGHT = 230;
const MARGIN = { top: 8, right: 8, bottom: 24, left: 30 };
const PLOT_W = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_H = HEIGHT - MARGIN.top - MARGIN.bottom;
const BAR_GAP = 4;
const BAR_RADIUS = 4;

const SERIES = [
  { key: "selesai" as const, label: msg("Selesai"), className: "fill-success-500" },
  { key: "menunggu" as const, label: msg("Menunggu"), className: "fill-warning-500" },
];

function niceMax(value: number): number {
  if (value <= 0) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const steps = [1, 2, 4, 5, 10];
  for (const step of steps) {
    const candidate = step * magnitude;
    if (candidate >= value) return candidate;
  }
  return steps[steps.length - 1] * magnitude;
}

// Rounded top corners only, square baseline — the mark spec for bars/columns.
function roundedTopRectPath(x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, Math.max(height, 0));
  if (height <= 0) return "";
  if (r <= 0)
    return `M${x},${y + height} L${x},${y} L${x + width},${y} L${x + width},${y + height} Z`;
  return `M${x},${y + height}
    L${x},${y + r}
    Q${x},${y} ${x + r},${y}
    L${x + width - r},${y}
    Q${x + width},${y} ${x + width},${y + r}
    L${x + width},${y + height}
    Z`;
}

export function BimbinganActivityChart({ data }: { data: MonthlyActivity[] }) {
  const t = useT();
  const [hover, setHover] = useState<{ monthIndex: number; series: 0 | 1 } | null>(null);
  const [showTable, setShowTable] = useState(false);

  const maxValue = niceMax(Math.max(1, ...data.flatMap((item) => [item.selesai, item.menunggu])));
  const tickCount = 4;
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) =>
    Math.round((maxValue / tickCount) * i),
  );

  const groupWidth = data.length > 0 ? PLOT_W / data.length : PLOT_W;
  const barWidth = Math.min(24, (groupWidth - BAR_GAP * 3) / 2);
  const scaleY = (value: number) => (value / maxValue) * PLOT_H;

  const hoveredItem = hover ? data[hover.monthIndex] : null;
  const hoveredValue =
    hoveredItem && hover ? (hover.series === 0 ? hoveredItem.selesai : hoveredItem.menunggu) : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end gap-4">
        {SERIES.map((series) => (
          <span
            key={series.key}
            className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400"
          >
            <span className={`h-2.5 w-2.5 rounded-sm ${series.className}`} />
            {t(series.label)}
          </span>
        ))}
        <button
          type="button"
          onClick={() => setShowTable((value) => !value)}
          className="text-xs font-medium text-brand-500 hover:underline"
        >
          {showTable ? t("Lihat grafik") : t("Lihat tabel")}
        </button>
      </div>

      {showTable ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-400 dark:border-gray-800">
                <th className="py-2 pr-4 font-medium">{t("Bulan")}</th>
                <th className="py-2 pr-4 font-medium">{t("Selesai")}</th>
                <th className="py-2 font-medium">{t("Menunggu")}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((item) => (
                <tr
                  key={item.month}
                  className="border-b border-gray-100 last:border-0 dark:border-gray-800"
                >
                  <td className="py-2 pr-4 text-gray-600 dark:text-gray-300">{t(item.label)}</td>
                  <td className="py-2 pr-4 text-gray-500">{item.selesai}</td>
                  <td className="py-2 text-gray-500">{item.menunggu}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="h-auto w-full overflow-visible"
            role="img"
            aria-label={t(
              "Grafik aktivitas bimbingan 6 bulan terakhir, jumlah sesi selesai dan menunggu per bulan",
            )}
          >
            <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
              {ticks.map((tick) => {
                const y = PLOT_H - scaleY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={0}
                      x2={PLOT_W}
                      y1={y}
                      y2={y}
                      className="stroke-gray-100 dark:stroke-white/10"
                      strokeWidth={1}
                    />
                    <text
                      x={-8}
                      y={y}
                      dy="0.32em"
                      textAnchor="end"
                      className="fill-gray-400 text-[9px] dark:fill-gray-500"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {data.map((item, monthIndex) => {
                const groupX = monthIndex * groupWidth;
                const innerStart = groupX + (groupWidth - (barWidth * 2 + BAR_GAP)) / 2;
                const values: [number, number] = [item.selesai, item.menunggu];

                return (
                  <g key={item.month}>
                    {values.map((value, seriesIndex) => {
                      const barHeight = scaleY(value);
                      const x = innerStart + seriesIndex * (barWidth + BAR_GAP);
                      const y = PLOT_H - barHeight;
                      const isHovered =
                        hover?.monthIndex === monthIndex && hover.series === seriesIndex;
                      return (
                        <path
                          key={seriesIndex}
                          d={roundedTopRectPath(x, y, barWidth, barHeight, BAR_RADIUS)}
                          className={`${SERIES[seriesIndex].className} transition-opacity ${isHovered ? "opacity-80" : ""}`}
                          onMouseEnter={() =>
                            setHover({ monthIndex, series: seriesIndex as 0 | 1 })
                          }
                          onMouseLeave={() => setHover(null)}
                          onFocus={() => setHover({ monthIndex, series: seriesIndex as 0 | 1 })}
                          onBlur={() => setHover(null)}
                          tabIndex={0}
                          role="img"
                          aria-label={`${t(item.label)}: ${t(SERIES[seriesIndex].label)} ${value}`}
                        />
                      );
                    })}
                    <text
                      x={groupX + groupWidth / 2}
                      y={PLOT_H + 16}
                      textAnchor="middle"
                      className="fill-gray-500 text-[10px] dark:fill-gray-400"
                    >
                      {t(item.label)}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>

          {hover && hoveredItem && hoveredValue !== null && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs shadow-theme-sm dark:border-gray-700 dark:bg-gray-900"
              style={{
                left: `${(((hover.monthIndex + 0.5) * groupWidth + MARGIN.left) / WIDTH) * 100}%`,
                top: `${((PLOT_H - scaleY(hoveredValue) + MARGIN.top - 8) / HEIGHT) * 100}%`,
              }}
            >
              <p className="font-semibold text-gray-800 dark:text-white/90">
                {t("{count} sesi", { count: hoveredValue })}
              </p>
              <p className="text-gray-500 dark:text-gray-400">
                {t(SERIES[hover.series].label)} · {t(hoveredItem.label)}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
