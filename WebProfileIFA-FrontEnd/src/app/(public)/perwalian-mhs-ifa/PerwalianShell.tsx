"use client";

import { SidebarProvider, useSidebar } from "@/context/SidebarContext";
import Backdrop from "@/layout/Backdrop";
import { PerwalianHeader } from "./PerwalianHeader";
import { PerwalianSidebar } from "./PerwalianSidebar";

type ShellUser = { name: string; email: string; picture?: string; nim: string };

function ShellBody({
  user,
  view,
  filter,
  logoUrl,
  children,
}: {
  user: ShellUser;
  view: string;
  filter: string;
  logoUrl: string | null;
  children: React.ReactNode;
}) {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();

  const mainContentMargin = isMobileOpen
    ? "ml-0"
    : isExpanded || isHovered
      ? "lg:ml-72.5"
      : "lg:ml-22.5";

  return (
    <div className="h-dvh w-full overflow-hidden bg-muted/30">
      <PerwalianSidebar view={view} filter={filter} logoUrl={logoUrl} />
      <Backdrop />
      <div
        className={`flex h-full min-w-0 flex-col transition-all duration-300 ease-in-out ${mainContentMargin}`}
      >
        <PerwalianHeader user={user} />
        {/* The only page-level scroll container — sidebar and header never
         * move. The chat view nests a second, narrower scroll boundary
         * around just its message thread; this one is a fallback for
         * content (history/issues/guide lists) taller than the viewport. */}
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/** Sidebar and header stay fixed to the viewport and never grow with the
 * page — only this shell's own content area scrolls, same shape as the
 * thesis dashboard and the admin panel's collapsible sidebar. */
export function PerwalianShell({
  user,
  view,
  filter,
  logoUrl,
  children,
}: {
  user: ShellUser;
  view: string;
  filter: string;
  logoUrl: string | null;
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <ShellBody user={user} view={view} filter={filter} logoUrl={logoUrl}>
        {children}
      </ShellBody>
    </SidebarProvider>
  );
}
