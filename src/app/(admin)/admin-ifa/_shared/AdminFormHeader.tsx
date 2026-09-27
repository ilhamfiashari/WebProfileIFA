import type { LucideIcon } from "lucide-react";

/** Icon + title + description row used above every "add new" admin form,
 * matching the rest of the admin panel's page-header convention. */
export function AdminFormHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">{title}</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>
      </div>
    </div>
  );
}
