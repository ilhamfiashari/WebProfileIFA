"use client";

import type { LucideIcon } from "lucide-react";
import { ChevronUp, Lightbulb } from "lucide-react";
import { useState } from "react";

export type AdminTipItem =
  // Simple bullet: just a line of text.
  | { text: string; icon?: never; title?: never }
  // Rich row: numbered or icon badge + bold title + description, used by
  // the longer "Panduan pengisian" cards.
  | { icon: LucideIcon; title: string; text: string };

const BADGE_TONES = [
  "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300",
  "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-300",
  "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-300",
  "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-300",
  "bg-error-50 text-error-500 dark:bg-error-500/15 dark:text-error-300",
];

/** The "Tips pengisian" / "Panduan pengisian" card shown next to every admin
 * "add new" form. Collapsible, and accepts either plain bullet tips or
 * richer numbered/icon rows — whichever the specific form needs. */
export function AdminTipsCard({
  title,
  description,
  items,
}: {
  title: string;
  description?: string;
  items: AdminTipItem[];
}) {
  const [open, setOpen] = useState(true);
  const rich = items.some((item) => item.title);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
          <Lightbulb className="h-4 w-4 text-brand-500" />
          {title}
        </span>
        <ChevronUp
          className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? "" : "rotate-180"}`}
        />
      </button>
      {description && open && <p className="mt-1 text-xs text-gray-400">{description}</p>}

      {open &&
        (rich ? (
          <ul className="mt-4 flex flex-col gap-4">
            {items.map((item, index) => (
              <li key={item.title ?? item.text} className="flex gap-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${BADGE_TONES[index % BADGE_TONES.length]}`}
                >
                  {item.icon ? <item.icon className="h-4 w-4" /> : index + 1}
                </span>
                <div className="min-w-0">
                  {item.title && (
                    <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                      {item.title}
                    </p>
                  )}
                  <p className="mt-0.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                    {item.text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="mt-3 flex flex-col gap-2 text-sm text-gray-600 dark:text-gray-300">
            {items.map((item) => (
              <li key={item.text} className="flex gap-2">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                <span>{item.text}</span>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
