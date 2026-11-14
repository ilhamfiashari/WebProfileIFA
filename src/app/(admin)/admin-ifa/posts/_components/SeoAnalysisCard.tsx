"use client";

import { useT } from "@/i18n/client";
import { BarChart3, Check, CircleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { CollapsibleCard } from "./CollapsibleCard";
import { type SeoInput, analyzeSeo, scoreLabel } from "./seo-analysis";

const TONE = {
  good: { ring: "stroke-success-500", text: "text-success-600 dark:text-success-400" },
  ok: { ring: "stroke-warning-500", text: "text-warning-600 dark:text-warning-400" },
  bad: { ring: "stroke-error-500", text: "text-error-600 dark:text-error-400" },
} as const;

export function SeoAnalysisCard({ input }: { input: SeoInput }) {
  const t = useT();
  const [detail, setDetail] = useState(false);
  const { score, checks } = useMemo(() => analyzeSeo(input), [input]);
  const { label, tone } = scoreLabel(score);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const failed = checks.filter((check) => !check.passed);

  return (
    <CollapsibleCard title={t("Analisis SEO")} icon={<BarChart3 className="h-4 w-4" />}>
      <div className="flex items-center gap-4">
        <div
          className="relative h-28 w-28 shrink-0"
          role="img"
          aria-label={t("Skor SEO {score} dari 100", { score })}
        >
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              strokeWidth="9"
              className="stroke-gray-100 dark:stroke-white/10"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - score / 100)}
              className={`${TONE[tone].ring} transition-all duration-500`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold text-gray-800 dark:text-white/90">{score}</span>
            <span className="text-[11px] text-gray-400">/100</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="mb-2 text-sm text-gray-600 dark:text-gray-400">
            {t("Skor SEO:")} <span className={`font-semibold ${TONE[tone].text}`}>{t(label)}</span>
          </p>
          <ul className="flex flex-col gap-1.5">
            {checks.map((check) => (
              <li key={check.id} className="flex items-start gap-1.5 text-xs">
                {check.passed ? (
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success-500" aria-hidden />
                ) : (
                  <CircleAlert
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning-500"
                    aria-hidden
                  />
                )}
                <span
                  className={
                    check.passed
                      ? "text-gray-600 dark:text-gray-400"
                      : "text-gray-800 dark:text-gray-200"
                  }
                >
                  {t(check.passed ? check.ok : check.bad, check.values)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setDetail((value) => !value)}
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
      >
        {detail ? t("Sembunyikan rekomendasi") : t("Lihat Rekomendasi Detail")}
      </button>
      {detail && (
        <ul className="mt-3 flex flex-col gap-2 text-xs text-gray-600 dark:text-gray-400">
          {failed.length === 0 ? (
            <li className="flex items-center gap-1.5 text-success-600 dark:text-success-400">
              <Check className="h-3.5 w-3.5" aria-hidden />
              {t("Semua pemeriksaan lulus. Tidak ada yang perlu diperbaiki.")}
            </li>
          ) : (
            failed.map((check) => (
              <li key={check.id} className="rounded-lg bg-warning-50 px-3 py-2 dark:bg-warning-500/10">
                {t(check.fix, check.values)}
              </li>
            ))
          )}
        </ul>
      )}
    </CollapsibleCard>
  );
}
