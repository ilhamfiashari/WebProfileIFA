"use client";

import { ReactNode } from "react";
import { usePathname } from "next/navigation";

export function HideOnAdmin({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const isAdminRoute = pathname === "/login-admin-ifa" || pathname.startsWith("/admin-ifa");
  if (isAdminRoute) return null;
  return <>{children}</>;
}
