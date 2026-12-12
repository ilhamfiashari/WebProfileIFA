import { type TFunction, msg } from "@/i18n/translate";
import type { BimbinganMode, ModeFilter, SeatMode } from "@/lib/bimbingan-mode";

type SeatRow = {
  bimbinganMode: BimbinganMode | null;
  seatMode: SeatMode | null;
  order: number;
  quota: number | null;
};

/** Options of the Mode filter on the admin Bimbingan tables. */
export const MODE_FILTER_OPTIONS: { value: ModeFilter; label: string }[] = [
  { value: "all", label: msg("Semua mode") },
  { value: "sync_luring", label: msg("Sync Luring") },
  { value: "hybrid_async", label: msg("Async") },
  { value: "sync_daring", label: msg("Sync Daring") },
  { value: "async", label: msg("Asynchronous") },
];

/** Seat-mode badge for rows of a hybrid session; nothing for any other row. */
export function SeatModeBadge({ row, t }: { row: SeatRow; t: TFunction }) {
  if (row.bimbinganMode !== "hybrid" || !row.seatMode) return null;
  const luring = row.seatMode === "sync_luring";
  return (
    <span
      className={`mt-1 block w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${
        luring
          ? "bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300"
          : "bg-white text-cyan-700 ring-1 ring-inset ring-cyan-300 dark:bg-transparent dark:text-cyan-300 dark:ring-cyan-800"
      }`}
    >
      {luring ? t("Sync Luring") : t("Async")}
    </span>
  );
}

/** "Luring ke-2 dari 6" / "Async ke-1 dari 4" for a hybrid seat, otherwise the
 * plain "Ke-2 dari 6". The caller handles order 0 (no seat) before this. */
export function seatOrderLabel(row: SeatRow, t: TFunction): string {
  if (row.bimbinganMode === "hybrid" && row.seatMode && row.quota != null) {
    return row.seatMode === "sync_luring"
      ? t("Luring ke-{order} dari {quota}", { order: row.order, quota: row.quota })
      : t("Async ke-{order} dari {quota}", { order: row.order, quota: row.quota });
  }
  return row.quota != null
    ? t("Ke-{order} dari {quota}", { order: row.order, quota: row.quota })
    : t("Ke-{order}", { order: row.order });
}
