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

export function UserAuthMenu() {
  const t = useT();
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = React.useState<CurrentUser>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);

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
      router.refresh();
    }
  };

  if (!loaded) {
    return <div className="h-9 w-22" aria-hidden="true" />;
  }

  if (!user) {
    const loginHref = `/api/auth/google/login?redirect_to=${encodeURIComponent(pathname || "/")}`;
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
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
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
        <DropdownMenuContent align="end">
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
