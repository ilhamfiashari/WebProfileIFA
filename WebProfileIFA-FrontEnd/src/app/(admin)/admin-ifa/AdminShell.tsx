"use client";

import { useSidebar } from "@/context/SidebarContext";
import AppHeader from "@/layout/AppHeader";
import AppSidebar from "@/layout/AppSidebar";
import Backdrop from "@/layout/Backdrop";
import type { ReactNode } from "react";
import { UnusualLoginWatcher } from "../_components/UnusualLoginWatcher";
import { AdminTourProvider } from "./_shared/AdminTourContext";

export function AdminShell({
  username,
  logoUrl,
  children,
}: {
  username: string;
  logoUrl: string | null;
  children: ReactNode;
}) {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();

  const mainContentMargin = isMobileOpen
    ? "ml-0"
    : isExpanded || isHovered
      ? "lg:ml-[290px]"
      : "lg:ml-[90px]";

  return (
    <AdminTourProvider>
      <div className="min-h-screen w-full bg-gray-50 dark:bg-gray-900 xl:flex">
        <UnusualLoginWatcher />
        <AppSidebar logoUrl={logoUrl} />
        <Backdrop />
        <div
          className={`min-w-0 flex-1 overflow-x-clip transition-all duration-300 ease-in-out ${mainContentMargin}`}
        >
          <AppHeader username={username} />
          <div className="mx-auto w-full min-w-0 max-w-(--breakpoint-2xl) p-4 md:p-6">
            {children}
          </div>
        </div>
      </div>
    </AdminTourProvider>
  );
}
