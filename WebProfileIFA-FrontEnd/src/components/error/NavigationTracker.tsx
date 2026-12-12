"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { recordVisit } from "@/lib/navigationTrail";

/** Mounted once in the root layout; renders nothing. */
export default function NavigationTracker() {
  const pathname = usePathname();
  useEffect(() => {
    recordVisit(window.location.pathname + window.location.search);
  }, [pathname]);
  return null;
}
