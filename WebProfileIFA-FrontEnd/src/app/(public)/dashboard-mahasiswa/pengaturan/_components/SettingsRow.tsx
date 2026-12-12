import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "../../../_lib/utils";

type SettingsRowProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Right-hand content: a switch, a badge, a value. */
  trailing?: ReactNode;
  /** Show the ›  affordance. */
  chevron?: boolean;
  href?: string;
  onClick?: () => void;
  /** Rendered dimmed and non-interactive, e.g. "Segera dirilis". */
  disabled?: boolean;
  className?: string;
};

export function SettingsBadge({
  tone = "muted",
  children,
}: {
  tone?: "muted" | "success";
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium",
        tone === "success"
          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400"
          : "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

export function settingsRowClassName({
  interactive,
  disabled,
  className,
}: {
  interactive?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return cn(
    "flex w-full items-center gap-4 border-t border-border px-1 py-3.5 text-left first:border-t-0",
    interactive && "rounded-lg transition-colors hover:bg-accent/50",
    disabled && "opacity-60",
    className,
  );
}

export function SettingsRowContent({
  icon: Icon,
  title,
  description,
  trailing,
  chevron,
}: Pick<SettingsRowProps, "icon" | "title" | "description" | "trailing" | "chevron">) {
  return (
    <>
      <Icon className="h-5 w-5 shrink-0 text-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-foreground">{title}</span>
        <span className="block text-xs text-muted-foreground">{description}</span>
      </span>
      {trailing}
      {chevron && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
    </>
  );
}

export function SettingsRow({ href, onClick, disabled, className, ...content }: SettingsRowProps) {
  const interactive = !disabled && Boolean(href || onClick);
  const classes = settingsRowClassName({ interactive, disabled, className });

  if (interactive && href) {
    return (
      <Link href={href} className={classes}>
        <SettingsRowContent {...content} />
      </Link>
    );
  }
  if (interactive && onClick) {
    return (
      <button type="button" onClick={onClick} className={classes}>
        <SettingsRowContent {...content} />
      </button>
    );
  }
  return (
    <div className={classes} aria-disabled={disabled || undefined}>
      <SettingsRowContent {...content} />
    </div>
  );
}

export function SettingsCard({
  icon: Icon,
  title,
  description,
  children,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn("rounded-2xl border border-border bg-background p-5 shadow-sm", className)}
    >
      <div className="mb-3 flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
          <Icon className="h-5 w-5 text-foreground" aria-hidden />
        </span>
        <div>
          <h2 className="font-heading text-lg leading-tight text-foreground">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <div>{children}</div>
    </section>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  disabled,
  label,
}: {
  checked: boolean;
  onCheckedChange?: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(event) => {
        // The row around it is often a button too; don't fire both.
        event.stopPropagation();
        onCheckedChange?.(!checked);
      }}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-primary" : "bg-muted-foreground/30",
      )}
    >
      <span
        className={cn(
          "inline-block h-5 w-5 rounded-full bg-background shadow transition-transform",
          checked ? "translate-x-[22px]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

/** The look of a Switch, for rows where the whole row is the button. */
export function SwitchIndicator({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
        checked ? "bg-primary" : "bg-muted-foreground/30",
      )}
    >
      <span
        className={cn(
          "inline-block h-5 w-5 rounded-full bg-background shadow transition-transform",
          checked ? "translate-x-[22px]" : "translate-x-0.5",
        )}
      />
    </span>
  );
}
