"use client";
import { useSidebar } from "@/context/SidebarContext";
import {
  AlertIcon,
  BoxCubeIcon,
  CalenderIcon,
  ChatIcon,
  CheckCircleIcon,
  DocsIcon,
  FolderIcon,
  GridIcon,
  GroupIcon,
  HorizontaLDots,
  ListIcon,
  MailIcon,
  PageIcon,
  PieChartIcon,
  PlugInIcon,
  TableIcon,
  TaskIcon,
  UserCircleIcon,
  UserIcon,
} from "@/icons";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type React from "react";

type NavItem = {
  name: string;
  icon: React.ReactNode;
  path: string;
  exact?: boolean;
};

const navItems: NavItem[] = [
  { icon: <GridIcon />, name: "Dashboard", path: "/admin-ifa", exact: true },
  { icon: <FolderIcon />, name: "Courses", path: "/admin-ifa/courses" },
  { icon: <UserIcon />, name: "Bimbingan", path: "/admin-ifa/bimbingan" },
  { icon: <CalenderIcon />, name: "Schedule", path: "/admin-ifa/schedule" },
  { icon: <DocsIcon />, name: "Posts", path: "/admin-ifa/posts" },
  { icon: <TableIcon />, name: "Kategori & Tag", path: "/admin-ifa/taxonomy" },
  { icon: <MailIcon />, name: "Comments", path: "/admin-ifa/comments" },
  { icon: <PieChartIcon />, name: "SEO", path: "/admin-ifa/seo" },
  { icon: <BoxCubeIcon />, name: "Projects", path: "/admin-ifa/projects" },
  { icon: <PageIcon />, name: "Education", path: "/admin-ifa/education" },
  { icon: <TaskIcon />, name: "Experience", path: "/admin-ifa/experience" },
  { icon: <ListIcon />, name: "Skills", path: "/admin-ifa/skills" },
  { icon: <CheckCircleIcon />, name: "Certifications", path: "/admin-ifa/certifications" },
  { icon: <ChatIcon />, name: "Messages", path: "/admin-ifa/messages" },
  { icon: <AlertIcon />, name: "Laporan", path: "/admin-ifa/laporan" },
  { icon: <GroupIcon />, name: "Site Users", path: "/admin-ifa/site-users" },
  { icon: <UserCircleIcon />, name: "Settings", path: "/admin-ifa/settings" },
  { icon: <PlugInIcon />, name: "Site Settings", path: "/admin-ifa/site-settings" },
];

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const pathname = usePathname() ?? "";

  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.path : pathname.startsWith(item.path);

  const showLabels = isExpanded || isHovered || isMobileOpen;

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
                src="/images/logo.png"
                alt="IFA"
                width={965}
                height={400}
                className="h-8 w-auto"
                priority
              />
              <span className="text-base font-semibold text-gray-800 dark:text-white/90">
                Admin panel
              </span>
            </>
          ) : (
            <Image
              src="/images/ilham.JPG"
              alt="IFA"
              width={36}
              height={36}
              className="h-9 w-9 rounded-lg object-cover"
            />
          )}
        </Link>
      </div>
      <div className="flex flex-col overflow-y-auto duration-300 ease-linear no-scrollbar">
        <nav className="mb-6">
          <div className="flex flex-col gap-4">
            <div>
              <h2
                className={`mb-4 text-xs uppercase flex leading-5 text-gray-400 ${
                  !showLabels ? "lg:justify-center" : "justify-start"
                }`}
              >
                {showLabels ? "Menu" : <HorizontaLDots />}
              </h2>
              <ul className="flex flex-col gap-4">
                {navItems.map((item) => (
                  <li key={item.path}>
                    <Link
                      href={item.path}
                      className={`menu-item group ${
                        isActive(item) ? "menu-item-active" : "menu-item-inactive"
                      } ${!showLabels ? "lg:justify-center" : ""}`}
                    >
                      <span
                        className={
                          isActive(item) ? "menu-item-icon-active" : "menu-item-icon-inactive"
                        }
                      >
                        {item.icon}
                      </span>
                      {showLabels && <span className="menu-item-text">{item.name}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </nav>
        {showLabels && (
          <Link
            href="/"
            className="mt-auto mb-6 rounded-lg border border-dashed border-gray-200 px-3 py-2.5 text-center text-sm text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:border-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
          >
            ← View site
          </Link>
        )}
      </div>
    </aside>
  );
};

export default AppSidebar;
