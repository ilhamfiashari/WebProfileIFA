import { Check, ChevronDown, ChevronRight, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

// Illustrations for the student guide. They are plain markup (not screenshots)
// so they follow the site's theme/dark mode, stay sharp at any size, and get
// translated with the rest of the page. Every string comes in as a prop,
// already translated by the page.

export type FlowStep = {
  icon: LucideIcon;
  title: string;
  detail: string;
  /** Tailwind classes for the icon bubble, e.g. "bg-blue-100 text-blue-600". */
  tone: string;
};

/** A row of numbered stages joined by arrows; stacks vertically on phones. */
export function FlowIllustration({ steps }: { steps: FlowStep[] }) {
  return (
    <ol className="mt-4 flex flex-col gap-2 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-stretch sm:gap-1">
      {steps.map((step, index) => {
        const Icon = step.icon;
        return (
          <li
            key={step.title}
            className="flex flex-1 flex-col items-stretch sm:flex-row sm:items-center"
          >
            <div className="flex flex-1 items-center gap-3 rounded-lg bg-background p-3 shadow-sm sm:flex-col sm:justify-start sm:text-center">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${step.tone}`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold text-foreground">
                  <span className="mr-1 text-muted-foreground">{index + 1}.</span>
                  {step.title}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  {step.detail}
                </p>
              </div>
            </div>
            {index < steps.length - 1 && (
              <>
                <ChevronDown className="mx-auto my-1 h-4 w-4 shrink-0 text-muted-foreground sm:hidden" />
                <ChevronRight className="mx-0.5 hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" />
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export type MockField = {
  label: string;
  value: string;
  /** Rendered as a required field (red asterisk) when true. */
  required?: boolean;
  /** Renders the value as a multi-line box. */
  tall?: boolean;
};

/** A sketch of a form: what the page asks for, with example values. */
export function FormIllustration({
  title,
  fields,
  button,
  note,
}: {
  title: string;
  fields: MockField[];
  button: string;
  note?: string;
}) {
  return (
    <figure className="mt-4">
      <div
        aria-hidden="true"
        className="mx-auto max-w-md rounded-xl border border-border bg-background p-4 shadow-sm"
      >
        <p className="mb-3 text-sm font-semibold text-foreground">{title}</p>
        <div className="flex flex-col gap-3">
          {fields.map((field) => (
            <div key={field.label}>
              <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                {field.label}
                {field.required && <span className="ml-0.5 text-rose-500">*</span>}
              </p>
              <div
                className={`rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground ${field.tall ? "min-h-14" : ""}`}
              >
                {field.value}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-lg bg-primary px-3 py-2 text-center text-xs font-semibold text-primary-foreground">
          {button}
        </div>
      </div>
      {note && (
        <figcaption className="mt-1.5 text-center text-xs text-muted-foreground">{note}</figcaption>
      )}
    </figure>
  );
}

export type ChecklistItem = { label: string; detail: string; ok: boolean };

/** A sketch of a requirements checklist with passing/failing rows. */
export function ChecklistIllustration({
  title,
  items,
  note,
}: {
  title: string;
  items: ChecklistItem[];
  note?: string;
}) {
  return (
    <figure className="mt-4">
      <div
        aria-hidden="true"
        className="mx-auto max-w-md rounded-xl border border-border bg-background p-4 shadow-sm"
      >
        <p className="mb-3 text-sm font-semibold text-foreground">{title}</p>
        <ul className="flex flex-col gap-2.5">
          {items.map((item) => (
            <li key={item.label} className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                  item.ok
                    ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
                    : "bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400"
                }`}
              >
                {item.ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
              </span>
              <div>
                <p className="text-xs font-semibold text-foreground">{item.label}</p>
                <p className="text-[11px] text-muted-foreground">{item.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      {note && (
        <figcaption className="mt-1.5 text-center text-xs text-muted-foreground">{note}</figcaption>
      )}
    </figure>
  );
}

/** A 0–100% bar with the recommended similarity limit marked. */
export function SimilarityIllustration({
  limit,
  goodLabel,
  reviseLabel,
  limitLabel,
  caption,
}: {
  limit: number;
  goodLabel: string;
  reviseLabel: string;
  limitLabel: string;
  caption: string;
}) {
  return (
    <figure className="mt-4">
      <div
        aria-hidden="true"
        className="mx-auto max-w-md rounded-xl border border-border bg-background p-4 shadow-sm"
      >
        <div className="relative pt-6">
          <span
            className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[11px] font-bold text-foreground"
            style={{ left: `${limit}%` }}
          >
            {limitLabel}
          </span>
          <div className="flex h-4 overflow-hidden rounded-full">
            <div className="bg-emerald-500" style={{ width: `${limit}%` }} />
            <div className="flex-1 bg-rose-400" />
          </div>
          <span
            className="absolute bottom-0 h-6 w-0.5 -translate-x-1/2 bg-foreground"
            style={{ left: `${limit}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
          <span>0%</span>
          <span>100%</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center text-[11px] font-semibold">
          <span className="rounded-lg bg-emerald-100 px-2 py-1.5 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
            {goodLabel}
          </span>
          <span className="rounded-lg bg-rose-100 px-2 py-1.5 text-rose-700 dark:bg-rose-950 dark:text-rose-400">
            {reviseLabel}
          </span>
        </div>
      </div>
      <figcaption className="mt-1.5 text-center text-xs text-muted-foreground">
        {caption}
      </figcaption>
    </figure>
  );
}

export type StatusLegendItem = { label: string; detail: string; tone: string; dot: string };

/** The three review statuses a submission can have, side by side. */
export function StatusLegendIllustration({ items }: { items: StatusLegendItem[] }) {
  return (
    <ul className="mt-4 grid gap-2 sm:grid-cols-3">
      {items.map((item) => (
        <li
          key={item.label}
          className="rounded-xl border border-border bg-background p-3 shadow-sm"
        >
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${item.tone}`}
          >
            <span className={`h-2 w-2 rounded-full ${item.dot}`} />
            {item.label}
          </span>
          <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{item.detail}</p>
        </li>
      ))}
    </ul>
  );
}
