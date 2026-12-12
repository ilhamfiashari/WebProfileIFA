"use client";

import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import {
  Briefcase,
  CalendarDays,
  Clock,
  Cpu,
  FileText,
  ExternalLink,
  FlaskConical,
  GraduationCap,
  Heart,
  Home,
  Landmark,
  LineChart,
  Mail,
  UserRound,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";

import { siteConfig } from "../../_config/site";
import { cn } from "../../_lib/utils";
import { Icons } from "./icons";
import { UserAuthMenu } from "./user-auth-menu";

interface NavItem {
  title: string;
  href: string;
  disabled?: boolean;
  external?: boolean;
}

interface MobileNavProps {
  items: NavItem[];
  onClose: () => void;
}

// One icon per real route, keyed by href — a lookup rather than a prop on
// NavItem so routes.ts (shared with the desktop bar and the admin menu-
// visibility toggle) doesn't need to know anything about iconography.
const NAV_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "/": Home,
  "/about": UserRound,
  "/education": Landmark,
  "/courses": Icons.course,
  "/calendar": CalendarDays,
  "/dashboard-mahasiswa": LineChart,
  "/perwalian-mhs-ifa": GraduationCap,
  "https://research.ilhamfirmanashari.my.id/": FlaskConical,
  "https://lab.ilhamfirmanashari.my.id/": Cpu,
  "/skills": Heart,
  "/projects": Briefcase,
  "/blogs": FileText,
  "/contact": Mail,
  "/experience": Clock,
  "/certifications": Icons.certificate,
};

function isItemActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileNav({ items, onClose }: MobileNavProps) {
  const t = useT();
  const pathname = usePathname() ?? "/";

  // The drawer covers the whole viewport — the page underneath shouldn't
  // also scroll while it's open (it reads as the menu "leaking" onto the
  // content behind it).
  React.useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const homeItem: NavItem = { title: msg("Home"), href: "/" };
  const allItems = [homeItem, ...items];

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 bg-black/50 animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={cn(
          "absolute inset-y-0 left-0 flex h-full w-[82%] max-w-sm flex-col",
          "bg-background shadow-xl animate-in slide-in-from-left duration-300",
        )}
      >
        {/* Header: brand mark + close -------------------------------------- */}
        <div className="flex shrink-0 items-start justify-between gap-3 p-5 pb-4">
          <Link href="/" onClick={onClose} className="flex min-w-0 flex-col gap-3">
            <Image
              src="/images/logo.png"
              alt={siteConfig.authorName}
              width={88}
              height={36}
              // self-start: without it, being a flex item in a flex-col
              // parent means align-items: stretch (the default) stretches
              // it to the parent's full cross-axis width — the UA's implicit
              // aspect-ratio from width/height attrs doesn't stop that the
              // way an explicit CSS aspect-ratio would, so the logo rendered
              // squashed/stretched instead of at its real proportions.
              className="h-7 w-auto self-start"
              loading="eager"
              fetchPriority="high"
            />
            <span className="min-w-0">
              <span className="block truncate text-base font-bold text-foreground">
                {siteConfig.authorName}
              </span>
              <span className="block truncate text-sm text-muted-foreground">
                {t("Informatics Lecturer")}
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close menu")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Icons.close className="h-5 w-5" />
          </button>
        </div>

        <div className="h-px shrink-0 bg-border" />

        {/* Nav list — the one part that scrolls ----------------------------- */}
        <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3">
          {allItems.map((item) => {
            const active = !item.external && isItemActive(pathname, item.href);
            const Icon = NAV_ICONS[item.href] ?? Icons.arrowRight;
            return (
              <Link
                key={item.href}
                href={item.disabled ? "#" : item.href}
                {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                onClick={item.disabled ? undefined : onClose}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors",
                  // A dedicated blue rather than the --primary token: primary
                  // here is near-black (it's what the Login button uses for
                  // contrast), not the accent blue a "current page" marker
                  // wants — same blue-on-blue-tint pairing the dashboard's
                  // own stat cards already use.
                  active
                    ? "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400"
                    : "text-foreground/80 hover:bg-accent hover:text-foreground",
                  item.disabled && "pointer-events-none opacity-50",
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5 shrink-0",
                    active ? "text-blue-600 dark:text-blue-400" : "text-foreground/60",
                  )}
                />
                {t(item.title)}
                {item.external ? (
                  <ExternalLink className="ml-auto h-4 w-4 text-foreground/40" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="h-px shrink-0 bg-border" />

        {/* Footer: account only — language and theme already live in the
            header bar itself (visible whether this drawer is open or not),
            so repeating them here was just the same two controls twice. */}
        <div className="shrink-0 p-3 pb-5">
          <UserAuthMenu variant="full" onNavigate={onClose} />
        </div>
      </div>
    </div>
  );
}
