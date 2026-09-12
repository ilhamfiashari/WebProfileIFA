export const PROGRESS_STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  Disetujui: {
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  "Perlu Revisi": {
    badge: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
    dot: "bg-amber-500",
  },
  Menunggu: {
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
    dot: "bg-blue-500",
  },
};

export function StatusBadge({ status }: { status: string }) {
  const style = PROGRESS_STATUS_STYLES[status] ?? PROGRESS_STATUS_STYLES.Menunggu;
  return (
    <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}>
      {status}
    </span>
  );
}
