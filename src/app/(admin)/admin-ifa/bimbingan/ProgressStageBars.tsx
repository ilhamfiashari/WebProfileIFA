type StageCount = { stage: string; count: number };

// Same validated ordinal ramp as before (six-checks, light + dark surface) —
// least progress (lightest) to most (darkest), fixed order matching the
// backend's STAGE_ORDER. A horizontal bar keeps every stage legible as text
// regardless of how small its share is, which a donut/pie cannot: with this
// app's real data (e.g. 18 of 19 students all "Belum Mulai"), three of four
// slices would be near-invisible slivers on any radial chart.
const STAGE_BAR_CLASS = [
  "bg-brand-400 dark:bg-brand-200",
  "bg-brand-500 dark:bg-brand-300",
  "bg-brand-700 dark:bg-brand-400",
  "bg-brand-950 dark:bg-brand-500",
];

import { getT } from "@/i18n/server";
import Link from "next/link";

export async function ProgressStageBars({ data }: { data: StageCount[] }) {
  const { t } = await getT();
  const total = data.reduce((sum, item) => sum + item.count, 0);

  const row = (item: StageCount, percent: number, index: number, clickable: boolean) => (
    <>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
        <span
          className={`text-gray-700 dark:text-gray-300 ${clickable ? "group-hover:text-brand-600 dark:group-hover:text-brand-400" : ""}`}
        >
          {t(item.stage)}
        </span>
        <span className="shrink-0 text-gray-500 dark:text-gray-400">
          {item.count} ({percent}%){clickable ? " →" : ""}
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/5">
        <div
          className={`h-full rounded-full ${STAGE_BAR_CLASS[index % STAGE_BAR_CLASS.length]}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </>
  );

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        <span className="text-2xl font-bold text-gray-800 dark:text-white/90">{total}</span>{" "}
        {t("mahasiswa bimbingan")}
      </p>
      <ul className="flex flex-col gap-4">
        {data.map((item, index) => {
          const percent = total > 0 ? Math.round((item.count / total) * 1000) / 10 : 0;
          return (
            <li key={item.stage}>
              {/* A stage with students opens the student list filtered to it. */}
              {item.count > 0 ? (
                <Link
                  href={`/admin-ifa/bimbingan/mahasiswa?tahap=${encodeURIComponent(item.stage)}`}
                  className="group -mx-2 block rounded-lg px-2 py-1 transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-white/5"
                  aria-label={t("Lihat {count} mahasiswa: {stage}", {
                    count: item.count,
                    stage: t(item.stage),
                  })}
                >
                  {row(item, percent, index, true)}
                </Link>
              ) : (
                <div className="-mx-2 px-2 py-1">{row(item, percent, index, false)}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
