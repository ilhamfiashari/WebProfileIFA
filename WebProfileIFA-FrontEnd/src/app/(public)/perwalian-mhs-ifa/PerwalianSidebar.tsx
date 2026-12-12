"use client";

import { useSidebar } from "@/context/SidebarContext";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import {
  AlertTriangle,
  Bookmark,
  CircleHelp,
  Clock3,
  Flag,
  MessageSquare,
  MoreHorizontal,
  Settings,
  UserCircle,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const NAV_ITEMS = [
  {
    href: "/perwalian-mhs-ifa",
    label: msg("Chatbot Perwalian"),
    icon: MessageSquare,
    isCurrent: (view: string, filter: string) => view === "chat",
  },
  {
    href: "/perwalian-mhs-ifa?view=history",
    label: msg("Histori Chat"),
    icon: Clock3,
    isCurrent: (view: string, filter: string) => view === "history" && filter !== "saved",
  },
  {
    href: "/perwalian-mhs-ifa?view=history&filter=saved",
    label: msg("Chat Tersimpan"),
    icon: Bookmark,
    isCurrent: (view: string, filter: string) => view === "history" && filter === "saved",
  },
  {
    href: "/perwalian-mhs-ifa?view=issues",
    label: msg("Kendala Kuliah"),
    icon: AlertTriangle,
    isCurrent: (view: string) => view === "issues",
  },
  {
    href: "/perwalian-mhs-ifa?view=guide",
    label: msg("Panduan & FAQ"),
    icon: CircleHelp,
    isCurrent: (view: string) => view === "guide",
  },
];

// Account-level items, same set dashboard-mahasiswa's sidebar offers —
// listed separately from the chat-related menu above.
const ACCOUNT_NAV_ITEMS = [
  {
    href: "/perwalian-mhs-ifa?view=report",
    label: msg("Lapor Saran/Bug"),
    icon: Flag,
    isCurrent: (view: string) => view === "report",
  },
  {
    href: "/perwalian-mhs-ifa?view=profile",
    label: msg("Profil"),
    icon: UserCircle,
    isCurrent: (view: string) => view === "profile",
  },
  {
    href: "/perwalian-mhs-ifa?view=settings",
    label: msg("Pengaturan"),
    icon: Settings,
    isCurrent: (view: string) => view === "settings" || view === "sessions",
  },
];

/** Fixed, viewport-height sidebar — it never grows with page content (the
 * chat/history/etc. panel does the scrolling), same shape as the thesis
 * dashboard's DashboardSidebar. Collapses to icons only, expands on hover
 * while collapsed, same as the admin panel. */
export function PerwalianSidebar({
  view,
  filter,
  logoUrl,
}: {
  view: string;
  filter: string;
  logoUrl: string | null;
}) {
  const t = useT();
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const showLabels = isExpanded || isHovered || isMobileOpen;

  return (
    <aside
      className={`fixed left-0 top-0 z-50 flex h-screen flex-col border-r border-border bg-background px-4 transition-all duration-300 ease-in-out
        ${isExpanded || isMobileOpen ? "w-72.5" : isHovered ? "w-72.5" : "w-22.5"}
        ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Link
        href="/"
        className={`flex items-center gap-2 py-7 ${!showLabels ? "lg:justify-center" : ""}`}
        aria-label={t("Kembali ke situs utama")}
      >
        <Image
          src={logoUrl || "/images/logo.png"}
          alt="IFA"
          width={36}
          height={15}
          className="h-6 w-auto shrink-0"
        />
        {showLabels && (
          <span className="font-heading text-sm leading-tight text-foreground">
            {t("Perwalian")}
            <br />
            {t("Mahasiswa")}
          </span>
        )}
      </Link>

      <nav
        className="no-scrollbar flex flex-1 flex-col overflow-y-auto"
        aria-label={t("Menu perwalian")}
      >
        <h2
          className={`mb-3 flex text-xs uppercase leading-5 text-muted-foreground ${!showLabels ? "lg:justify-center" : ""}`}
        >
          {showLabels ? t("Menu") : <MoreHorizontal className="h-4 w-4" />}
        </h2>
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const current = item.isCurrent(view, filter);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    current
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  } ${!showLabels ? "lg:justify-center" : ""}`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {showLabels && t(item.label)}
                </Link>
              </li>
            );
          })}
        </ul>

        <h2
          className={`mb-3 mt-6 flex text-xs uppercase leading-5 text-muted-foreground ${!showLabels ? "lg:justify-center" : ""}`}
        >
          {showLabels ? t("Akun") : <MoreHorizontal className="h-4 w-4" />}
        </h2>
        <ul className="flex flex-col gap-1">
          {ACCOUNT_NAV_ITEMS.map((item) => {
            const current = item.isCurrent(view);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    current
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  } ${!showLabels ? "lg:justify-center" : ""}`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {showLabels && t(item.label)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {showLabels && (
        <Link
          href="/"
          className="mb-6 rounded-lg border border-dashed border-border px-3 py-2.5 text-center text-sm text-muted-foreground hover:border-foreground/30 hover:text-foreground"
        >
          {t("← Kembali ke situs utama")}
        </Link>
      )}
    </aside>
  );
}
