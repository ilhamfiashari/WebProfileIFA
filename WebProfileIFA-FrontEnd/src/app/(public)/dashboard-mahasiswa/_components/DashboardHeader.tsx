"use client";

import { useSidebar } from "@/context/SidebarContext";
import { useT } from "@/i18n/client";
import { ChevronDown, HelpCircle, LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LocaleSwitcher } from "../../_components/common/locale-switcher";
import { ModeToggle } from "../../_components/common/mode-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../_components/ui/dropdown-menu";
import { NotificationBell } from "./NotificationBell";
import { useTour } from "./TourContext";

type HeaderUser = { name: string; email: string; picture?: string };

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function DashboardHeader({ user }: { user: HeaderUser }) {
  const t = useT();
  const { isMobileOpen, toggleSidebar, toggleMobileSidebar } = useSidebar();
  const { startTour } = useTour();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleMenuToggle = () => {
    if (window.innerWidth >= 1024) {
      toggleSidebar();
    } else {
      toggleMobileSidebar();
    }
  };

  const handleLogout = async () => {
    if (!window.confirm(t("Keluar dari akun ini?"))) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      // Full page load: renders "/" once (not push + refresh = twice) and
      // drops the dashboard's data held in this tab's memory/router cache,
      // so Back can't redisplay it after logging out.
      window.location.replace("/");
    }
  };

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between border-b border-border bg-background px-4 py-3 md:px-6">
      <button
        type="button"
        onClick={handleMenuToggle}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-foreground lg:h-11 lg:w-11"
        aria-label={t("Toggle sidebar")}
      >
        {isMobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={startTour}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-accent"
          aria-label={t("Panduan halaman ini")}
          title={t("Panduan halaman ini")}
        >
          <HelpCircle className="h-4 w-4" />
        </button>
        <NotificationBell />
        <LocaleSwitcher />
        <ModeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 rounded-full border border-border px-2 py-1.5 transition-colors hover:bg-accent"
            >
              {user.picture ? (
                // Google-hosted photo: a plain <img> avoids requiring the
                // external host in next.config.mjs's image allow-list.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.picture}
                  alt={user.name}
                  width={28}
                  height={28}
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {initials(user.name) || "?"}
                </span>
              )}
              <span className="hidden max-w-32 truncate text-sm font-medium text-foreground sm:block">
                {user.name}
              </span>
              <ChevronDown className="hidden h-4 w-4 text-muted-foreground sm:block" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel className="max-w-64 truncate font-normal text-muted-foreground">
              {user.email}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/dashboard-mahasiswa/profil">{t("Profil")}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/dashboard-mahasiswa/pengaturan">{t("Pengaturan")}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/">{t("← Kembali ke Web Utama")}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={handleLogout} disabled={loggingOut}>
              <LogOut className="mr-2 h-4 w-4" />
              {loggingOut ? t("Keluar…") : t("Keluar")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
