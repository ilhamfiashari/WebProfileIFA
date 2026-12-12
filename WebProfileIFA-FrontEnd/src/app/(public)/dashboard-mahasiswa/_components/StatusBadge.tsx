"use client";

import { useT } from "@/i18n/client";
import { PROGRESS_STATUS_STYLES } from "./status-styles";

export function StatusBadge({ status }: { status: string }) {
  const t = useT();
  const style = PROGRESS_STATUS_STYLES[status] ?? PROGRESS_STATUS_STYLES.Menunggu;
  return (
    <span
      className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
    >
      {t(status)}
    </span>
  );
}
