"use client";

import type { DriveStep } from "driver.js";
import { useAdminPageTour } from "./useAdminPageTour";

/** Drop anywhere in an admin page (server or client) to give it a guided tour. */
export function AdminPageTour({ pageKey, steps }: { pageKey: string; steps: DriveStep[] }) {
  useAdminPageTour(pageKey, steps);
  return null;
}
