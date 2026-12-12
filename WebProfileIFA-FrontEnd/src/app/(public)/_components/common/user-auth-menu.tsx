"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";

import { useT } from "@/i18n/client";
import { cn } from "../../_lib/utils";
import { buttonVariants } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Icons } from "./icons";

type CurrentUser = {
  email: string;
  name?: string;
  picture?: string;
  canDownloadMaterials: boolean;
  isThesisStudent: boolean;
  isPerwalianStudent: boolean;
  isSiteOwner: boolean;
} | null;

export function UserAuthMenu({
  variant = "compact",
  onNavigate,
}: {
  /** "compact": the small header pill (default, unchanged). "full": a
   * full-width stack of rows for the mobile drawer — same state, same
   * actions, just laid out for a panel instead of a popover. */
  variant?: "compact" | "full";
  /** Called after a link is followed or logout finishes — the mobile
   * drawer uses this to close itself. */
  onNavigate?: () => void;
}) {
  const t = useT();
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = React.useState<CurrentUser>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const accountTriggerRef = React.useRef<HTMLButtonElement>(null);
  const [menuAlignOffset, setMenuAlignOffset] = React.useState(0);

  // On phones the account button sits left of the language/theme toggles, so a
  // menu aligned to it floats mid-screen. Shift it to the screen's right edge.
  const handleAccountMenuOpenChange = (open: boolean) => {
    if (!open) return;
    const trigger = accountTriggerRef.current;
    if (!trigger || window.innerWidth >= 768) {
      setMenuAlignOffset(0);
      return;
    }
    const gap = window.innerWidth - trigger.getBoundingClientRect().right - 16;
    setMenuAlignOffset(-Math.max(gap, 0));
  };

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then((data: { user: CurrentUser }) => {
        if (!cancelled) setUser(data.user);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = async () => {
    if (!window.confirm(t("Log out of your account?"))) return;

    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setLoggingOut(false);
      onNavigate?.();
      router.refresh();
    }
  };

  if (!loaded) {
    return (
      <div
        className={variant === "full" ? "h-11 w-full animate-pulse rounded-xl bg-muted" : "h-9 w-22"}
        aria-hidden="true"
      />
    );
  }

  if (!user) {
    const loginHref = `/api/auth/google/login?redirect_to=${encodeURIComponent(pathname || "/")}`;
    if (variant === "full") {
      return (
        <a
          href={loginHref}
          onClick={onNavigate}
          className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-foreground text-base font-semibold text-background transition-opacity hover:opacity-90"
        >
          <Icons.gmail className="h-5 w-5" />
          {t("Login")}
        </a>
      );
    }
    return (
      <a
        href={loginHref}
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2 rounded-lg")}
      >
        <Icons.gmail className="h-4 w-4" />
        {t("Login")}
      </a>
    );
  }

  // Each account can hold both a bimbingan (thesis) and a Perwalian (advising
  // chatbot) seat at once — rather than two competing pill buttons, a
  // student with both gets one "Dashboard" pill that opens a picker.
  const dashboardLinks = [
    user.isThesisStudent && { href: "/dashboard-mahasiswa", label: t("Dashboard Mahasiswa") },
    user.isPerwalianStudent && { href: "/perwalian-mhs-ifa", label: t("Dashboard Chatbot") },
  ].filter((link): link is { href: string; label: string } => Boolean(link));

  if (variant === "full") {
    const allLinks = [
      user.isSiteOwner && { href: "/admin-ifa", label: t("Dashboard Admin") },
      ...dashboardLinks,
    ].filter((link): link is { href: string; label: string } => Boolean(link));

    return (
      <div className="flex w-full flex-col gap-3">
        <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-background">
            <Icons.user className="h-5 w-5 text-muted-foreground" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              {user.name || user.email}
            </p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
        </div>
        {!user.canDownloadMaterials && (
          <p className="text-xs text-muted-foreground">
            {t("Gunakan akun @if.itera.ac.id atau @student.itera.ac.id untuk mengunduh materi.")}
          </p>
        )}
        {allLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            className={cn(buttonVariants({ variant: "outline" }), "h-11 w-full justify-start")}
          >
            {link.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-11 w-full border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive",
          )}
        >
          {loggingOut ? t("Logging out...") : t("Logout")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {/* Standalone button(s) only on md+: on mobile they collide with the
          hamburger's "Menu" label in the same fixed-height header row, so
          they move inside the dropdown below instead. Only shown to emails
          actually registered as a bimbingan student and/or approved Perwalian
          user. */}
      {user.isSiteOwner && (
        <Link
          href="/admin-ifa"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "hidden rounded-lg md:inline-flex",
          )}
        >
          {t("Dashboard Admin")}
        </Link>
      )}
      {dashboardLinks.length === 1 && (
        <Link
          href={dashboardLinks[0].href}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "hidden rounded-lg md:inline-flex",
          )}
        >
          {dashboardLinks[0].label}
        </Link>
      )}
      {dashboardLinks.length > 1 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "hidden gap-1 rounded-lg md:inline-flex",
              )}
            >
              {t("Dashboard")}
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {dashboardLinks.map((link) => (
              <DropdownMenuItem key={link.href} asChild>
                <Link href={link.href}>{link.label}</Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <DropdownMenu onOpenChange={handleAccountMenuOpenChange}>
        <DropdownMenuTrigger asChild>
          <button
            ref={accountTriggerRef}
            type="button"
            className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent"
          >
            <Icons.user className="h-4 w-4" />
            {/* Name text only from sm: up — on mobile it crowds right up
                against the hamburger's "Menu" label in the same row, so the
                pill stays icon-only there. */}
            <span className="hidden max-w-36 truncate sm:inline">{user.name || user.email}</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" alignOffset={menuAlignOffset}>
          <DropdownMenuLabel className="max-w-64 truncate font-normal text-muted-foreground">
            {user.email}
          </DropdownMenuLabel>
          {!user.canDownloadMaterials && (
            <DropdownMenuLabel className="max-w-64 whitespace-normal text-xs font-normal text-muted-foreground">
              {t("Gunakan akun @if.itera.ac.id atau @student.itera.ac.id untuk mengunduh materi.")}
            </DropdownMenuLabel>
          )}
          <DropdownMenuSeparator />
          {user.isSiteOwner && (
            <DropdownMenuItem asChild className="md:hidden">
              <Link href="/admin-ifa">{t("Dashboard Admin")}</Link>
            </DropdownMenuItem>
          )}
          {dashboardLinks.map((link) => (
            <DropdownMenuItem key={link.href} asChild className="md:hidden">
              <Link href={link.href}>{link.label}</Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem onSelect={handleLogout} disabled={loggingOut}>
            {loggingOut ? t("Logging out...") : t("Logout")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
