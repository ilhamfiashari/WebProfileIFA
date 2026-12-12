import type { LucideIcon } from "lucide-react";
import { Eye } from "lucide-react";
import type { ReactNode } from "react";

export type AdminPreviewRow = {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
};

/** Live "Preview ringkas" card next to every admin "add new" form — a
 * label/value readout of the fields the admin has filled in so far, with a
 * "-" placeholder for anything still empty. Bound directly to the caller's
 * form state, so it's always exactly what would be saved. */
export function AdminPreviewCard({
  title,
  description,
  rows,
}: {
  title: string;
  description?: string;
  rows: AdminPreviewRow[];
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
          <Eye className="h-4 w-4" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">{title}</h3>
          {description && <p className="text-xs text-gray-400">{description}</p>}
        </div>
      </div>
      <dl className="mt-4 flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
          >
            <dt className="flex shrink-0 items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
              <row.icon className="h-3.5 w-3.5" />
              {row.label}
            </dt>
            <dd className="min-w-0 max-w-[60%] truncate text-right text-sm font-medium text-gray-800 dark:text-white/90">
              {row.value === "" || row.value === undefined || row.value === null ? (
                <span className="text-gray-400 dark:text-gray-500">-</span>
              ) : (
                row.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
