"use client";
import { useSidebar } from "@/context/SidebarContext";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import {
  AlertIcon,
  BoltIcon,
  BoxCubeIcon,
  CalenderIcon,
  ChatIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  DocsIcon,
  FileIcon,
  FolderIcon,
  GridIcon,
  GroupIcon,
  InfoIcon,
  ListIcon,
  MailIcon,
  PageIcon,
  PaperPlaneIcon,
  PieChartIcon,
  PlugInIcon,
  ShootingStarIcon,
  TableIcon,
  TaskIcon,
  TimeIcon,
  UserCircleIcon,
  UserIcon,
} from "@/icons";
import { Cloud, MailCheck, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type React from "react";
import { useEffect, useState } from "react";

type NavItem = {
  name: string;
  icon: React.ReactNode;
  path: string;
  exact?: boolean;
};

type NavGroup = {
  key: string;
  label: string;
  items: NavItem[];
};

// The Dashboard stands alone at the top; everything else is grouped by what
// it is for, and each group folds away.
const dashboardItem: NavItem = {
  icon: <GridIcon />,
  name: msg("Dashboard"),
  path: "/admin-ifa",
  exact: true,
};

const navGroups: NavGroup[] = [
  {
    key: "academic",
    label: msg("Akademik"),
    items: [
      { icon: <FolderIcon />, name: msg("Courses"), path: "/admin-ifa/courses" },
      { icon: <CalenderIcon />, name: msg("Schedule"), path: "/admin-ifa/schedule" },
      { icon: <UserIcon />, name: msg("Bimbingan"), path: "/admin-ifa/bimbingan" },
      { icon: <BoltIcon />, name: msg("Chatbot Perwalian"), path: "/admin-ifa/chatbot-perwalian" },
      {
        icon: <ShootingStarIcon />,
        name: msg("Chatbot Penjaminan Mutu"),
        path: "/admin-ifa/chatbot-penjaminan-mutu",
      },
      { icon: <PaperPlaneIcon />, name: msg("Pengumuman"), path: "/admin-ifa/announcements" },
      { icon: <AlertIcon />, name: msg("Laporan"), path: "/admin-ifa/laporan" },
    ],
  },
  {
    key: "content",
    label: msg("Konten Website"),
    items: [
      { icon: <DocsIcon />, name: msg("Posts"), path: "/admin-ifa/posts" },
      { icon: <TableIcon />, name: msg("Kategori & Tag"), path: "/admin-ifa/taxonomy" },
      { icon: <MailIcon />, name: msg("Comments"), path: "/admin-ifa/comments" },
      {
        icon: <MailCheck className="h-5 w-5" />,
        name: msg("Subscriber Blog"),
        path: "/admin-ifa/subscribers",
      },
      { icon: <FileIcon />, name: msg("Media Library"), path: "/admin-ifa/media" },
      { icon: <ChatIcon />, name: msg("Messages"), path: "/admin-ifa/messages" },
      { icon: <BoxCubeIcon />, name: msg("Projects"), path: "/admin-ifa/projects" },
      { icon: <InfoIcon />, name: msg("About me"), path: "/admin-ifa/about" },
      { icon: <PageIcon />, name: msg("Education"), path: "/admin-ifa/education" },
      { icon: <TaskIcon />, name: msg("Experience"), path: "/admin-ifa/experience" },
      { icon: <ListIcon />, name: msg("Skills"), path: "/admin-ifa/skills" },
      { icon: <CheckCircleIcon />, name: msg("Certifications"), path: "/admin-ifa/certifications" },
    ],
  },
  {
    key: "site",
    label: msg("SEO & Situs"),
    items: [
      { icon: <PieChartIcon />, name: msg("SEO"), path: "/admin-ifa/seo" },
      { icon: <PlugInIcon />, name: msg("Site Settings"), path: "/admin-ifa/site-settings" },
    ],
  },
  {
    key: "system",
    label: msg("Pengguna & Sistem"),
    items: [
      { icon: <GroupIcon />, name: msg("Security & Access"), path: "/admin-ifa/site-users" },
      {
        icon: <ShieldCheck className="h-5 w-5" />,
        name: msg("Role & Hak Akses"),
        path: "/admin-ifa/roles",
      },
      {
        icon: <Cloud className="h-5 w-5" />,
        name: msg("Backup & Restore"),
        path: "/admin-ifa/backup-restore",
      },
      { icon: <UserCircleIcon />, name: msg("Settings"), path: "/admin-ifa/settings" },
      { icon: <TimeIcon />, name: msg("Activity Logs"), path: "/admin-ifa/activity-logs" },
    ],
  },
];

const COLLAPSED_STORAGE_KEY = "admin-sidebar-collapsed-groups";

function readCollapsed(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(COLLAPSED_STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((key): key is string => typeof key === "string")
      : [];
  } catch {
    return [];
  }
}

const AppSidebar: React.FC<{ logoUrl: string | null }> = ({ logoUrl }) => {
  const t = useT();
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const pathname = usePathname() ?? "";
  const [collapsed, setCollapsed] = useState<string[]>([]);

  // Read after mount: localStorage doesn't exist while rendering on the server.
  useEffect(() => {
    setCollapsed(readCollapsed());
  }, []);

  const isActive = (item: NavItem) =>
    item.exact
      ? pathname === item.path
      : pathname === item.path || pathname.startsWith(`${item.path}/`);

  const showLabels = isExpanded || isHovered || isMobileOpen;

  const toggleGroup = (key: string) => {
    setCollapsed((current) => {
      const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
      try {
        window.localStorage.setItem(COLLAPSED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Private mode etc.: the groups just won't be remembered.
      }
      return next;
    });
  };

  const renderItem = (item: NavItem) => (
    <li key={item.path}>
      <Link
        href={item.path}
        // The whole sidebar (~22 links) is on-screen from the moment the
        // admin panel mounts, so Next's default viewport prefetching fires
        // an RSC request — each running its own backend calls — for every
        // one of them immediately, right when the real dashboard is also
        // loading its own data. That pile-up is most visible as extra delay
        // right after logging in. These are internal nav links clicked one
        // at a time, not a public page where prefetching pays for itself;
        // a plain click-through navigation is a fine trade for not doing
        // 22x the backend work on every page load.
        prefetch={false}
        className={`menu-item group ${
          isActive(item) ? "menu-item-active" : "menu-item-inactive"
        } ${!showLabels ? "lg:justify-center" : ""}`}
      >
        <span className={isActive(item) ? "menu-item-icon-active" : "menu-item-icon-inactive"}>
          {item.icon}
        </span>
        {showLabels && <span className="menu-item-text">{t(item.name)}</span>}
      </Link>
    </li>
  );

  return (
    <aside
      className={`fixed mt-admin-header flex flex-col lg:mt-0 top-0 px-5 left-0 bg-white dark:bg-gray-900 dark:border-gray-800 text-gray-900 h-[calc(100vh-var(--spacing-admin-header))] lg:h-screen transition-all duration-300 ease-in-out z-50 border-r border-gray-200
        ${isExpanded || isMobileOpen ? "w-72.5" : isHovered ? "w-72.5" : "w-22.5"}
        ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={`py-8 flex ${!showLabels ? "lg:justify-center" : "justify-start"}`}>
        <Link href="/admin-ifa" className="flex items-center gap-2">
          {showLabels ? (
            <>
              <Image
                src={logoUrl || "/images/logo.png"}
                alt={t("IFA")}
                width={965}
                height={400}
                className="h-8 w-auto"
                priority
              />
              <span className="text-base font-semibold text-gray-800 dark:text-white/90">
                {t("Admin panel")}
              </span>
            </>
          ) : (
            <Image
              src="/images/ilham.JPG"
              alt={t("IFA")}
              width={36}
              height={36}
              className="h-9 w-9 rounded-lg object-cover"
            />
          )}
        </Link>
      </div>
      <div className="flex flex-col overflow-y-auto duration-300 ease-linear no-scrollbar">
        <nav className="mb-6 flex flex-col gap-2">
          <ul className="flex flex-col gap-1">{renderItem(dashboardItem)}</ul>
          {navGroups.map((group) => {
            // A group holding the current page never stays folded.
            const holdsActive = group.items.some(isActive);
            const folded = showLabels && collapsed.includes(group.key) && !holdsActive;
            return (
              <div key={group.key} className="border-t border-gray-100 pt-3 dark:border-gray-800">
                {showLabels && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={!folded}
                    className="mb-2 flex w-full items-center justify-between px-3 text-xs font-medium uppercase tracking-wide text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    {t(group.label)}
                    <ChevronDownIcon
                      className={`h-4 w-4 transition-transform ${folded ? "-rotate-90" : ""}`}
                    />
                  </button>
                )}
                {!folded && <ul className="flex flex-col gap-1">{group.items.map(renderItem)}</ul>}
              </div>
            );
          })}
        </nav>
        {showLabels && (
          <Link
            href="/"
            className="mt-auto mb-6 rounded-lg border border-dashed border-gray-200 px-3 py-2.5 text-center text-sm text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:border-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
          >
            {t("← View site")}
          </Link>
        )}
      </div>
    </aside>
  );
};

export default AppSidebar;
