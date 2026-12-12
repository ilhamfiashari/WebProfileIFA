"use client";

import type { DriveStep } from "driver.js";
import { usePageTour } from "./usePageTour";

/**
 * Drop this anywhere in a page (server or client) to give it a guided tour.
 * Renders nothing — it only registers `steps` with the shared TourProvider
 * and triggers the first-visit auto-show. See usePageTour for the behavior.
 */
export function PageTour({ pageKey, steps }: { pageKey: string; steps: DriveStep[] }) {
  usePageTour(pageKey, steps);
  return null;
}
