"use client";

import { useSidebar } from "@/context/SidebarContext";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import {
  BookOpen,
  CalendarClock,
  FileText,
  ClipboardCheck,
  Flag,
  History,
  LayoutDashboard,
  MoreHorizontal,
  Settings,
  ShieldCheck,
  UserCircle,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV_ITEMS = [
  { href: "/dashboard-mahasiswa", label: msg("Dashboard"), icon: LayoutDashboard, exact: true },
  { href: "/dashboard-mahasiswa/jadwal", label: msg("Jadwal Bimbingan"), icon: CalendarClock },
  { href: "/dashboard-mahasiswa/riwayat", label: msg("Riwayat Bimbingan"), icon: History },
  { href: "/dashboard-mahasiswa/logbook", label: msg("Logbook Bimbingan"), icon: ClipboardCheck },
  { href: "/dashboard-mahasiswa/dokumen", label: msg("Dokumen Tugas Akhir"), icon: FileText },
  { href: "/dashboard-mahasiswa/plagiarisme", label: msg("Cek Plagiarisme"), icon: ShieldCheck },
  { href: "/dashboard-mahasiswa/lapor", label: msg("Lapor Saran/Bug"), icon: Flag },
  { href: "/dashboard-mahasiswa/profil", label: msg("Profil"), icon: UserCircle },
  { href: "/dashboard-mahasiswa/pengaturan", label: msg("Pengaturan"), icon: Settings },
  { href: "/dashboard-mahasiswa/panduan", label: msg("Panduan"), icon: BookOpen },
];

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function DashboardSidebar({ studentName }: { studentName: string }) {
  const t = useT();
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const pathname = usePathname() ?? "";

  const isActive = (item: (typeof NAV_ITEMS)[number]) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  const showLabels = isExpanded || isHovered || isMobileOpen;

  return (
    <aside
      className={`fixed left-0 top-0 z-50 flex h-screen flex-col border-r border-border bg-background px-5 transition-all duration-300 ease-in-out
        ${isExpanded || isMobileOpen ? "w-72.5" : isHovered ? "w-72.5" : "w-22.5"}
        ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={`flex py-8 ${!showLabels ? "lg:justify-center" : "justify-start"}`}>
        <Link href="/dashboard-mahasiswa" className="flex items-center gap-2">
          {showLabels ? (
            <>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {initials(studentName) || "?"}
              </span>
              <span className="font-heading text-base leading-tight text-foreground">
                Monitoring
                <br />
                Bimbingan IFA
              </span>
            </>
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
              {initials(studentName) || "?"}
            </span>
          )}
        </Link>
      </div>
      <div className="no-scrollbar flex flex-col overflow-y-auto duration-300 ease-linear">
        <div className="flex flex-col gap-4">
          <div>
            <h2
              className={`mb-4 flex text-xs uppercase leading-5 text-muted-foreground ${
                !showLabels ? "lg:justify-center" : "justify-start"
              }`}
            >
              {showLabels ? t("Menu") : <MoreHorizontal className="h-4 w-4" />}
            </h2>
            <ul className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const active = isActive(item);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      // See AppSidebar.tsx's admin nav for why: the whole
                      // list is on-screen right as the dashboard mounts, so
                      // default prefetching would fetch every page's data in
                      // the background the moment someone logs in.
                      prefetch={false}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      } ${!showLabels ? "lg:justify-center" : ""}`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {showLabels && t(item.label)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        {showLabels && (
          <Link
            href="/"
            className="mb-6 mt-auto rounded-lg border border-dashed border-border px-3 py-2.5 text-center text-sm text-muted-foreground hover:border-foreground/30 hover:text-foreground"
          >
            {t("← Kembali ke Web Utama")}
          </Link>
        )}
      </div>
    </aside>
  );
}
