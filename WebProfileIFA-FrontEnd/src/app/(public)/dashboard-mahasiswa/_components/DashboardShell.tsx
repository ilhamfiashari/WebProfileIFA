"use client";

import { SidebarProvider, useSidebar } from "@/context/SidebarContext";
import Backdrop from "@/layout/Backdrop";
import { DashboardHeader } from "./DashboardHeader";
import { DashboardSidebar } from "./DashboardSidebar";
import { TourProvider } from "./TourContext";
import { StudentSchemeProvider } from "./StudentSchemeContext";
import { UnusualLoginWatcher } from "./UnusualLoginWatcher";

type ShellUser = { name: string; email: string; picture?: string };

function ShellBody({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();

  const mainContentMargin = isMobileOpen
    ? "ml-0"
    : isExpanded || isHovered
      ? "lg:ml-72.5"
      : "lg:ml-22.5";

  return (
    <div className="min-h-screen w-full bg-muted/30">
      <UnusualLoginWatcher />
      <DashboardSidebar />
      <Backdrop />
      <div className={`min-w-0 transition-all duration-300 ease-in-out ${mainContentMargin}`}>
        <DashboardHeader user={user} />
        <main className="px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}

export function DashboardShell({
  user,
  children,
  scheme = "Reguler",
}: { user: ShellUser; children: React.ReactNode; scheme?: string }) {
  return (
    <StudentSchemeProvider scheme={scheme}>
      <TourProvider>
        <SidebarProvider>
          <ShellBody user={user}>{children}</ShellBody>
        </SidebarProvider>
      </TourProvider>
    </StudentSchemeProvider>
  );
}
