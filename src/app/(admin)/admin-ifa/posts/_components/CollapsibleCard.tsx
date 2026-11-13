"use client";

import { ChevronDown } from "lucide-react";
import { type ReactNode, useId, useState } from "react";

/** A sidebar card whose body folds away, like the panels of the post editor. */
export function CollapsibleCard({
  title,
  icon,
  defaultOpen = true,
  badge,
  children,
}: {
  title: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  badge?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={bodyId}
        className="flex w-full items-center gap-2.5 px-5 py-4 text-left"
      >
        {icon && <span className="text-brand-500">{icon}</span>}
        <span className="flex-1 text-sm font-semibold text-gray-800 dark:text-white/90">
          {title}
        </span>
        {badge}
        <ChevronDown
          className={`h-4 w-4 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div id={bodyId} className="border-t border-gray-100 px-5 pb-5 pt-4 dark:border-gray-800">
          {children}
        </div>
      )}
    </section>
  );
}
