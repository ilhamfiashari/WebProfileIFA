"use client";

import type { DriveStep } from "driver.js";
import { useEffect } from "react";
import { useAdminTour } from "./AdminTourContext";

const SEEN_KEY_PREFIX = "admin-tour-seen-";

/**
 * Admin-panel twin of the student dashboard's usePageTour: registers a
 * page's tour steps and, the first time this admin visits this page, shows
 * it automatically after a short delay. Available again any time via the
 * header's help button.
 */
export function useAdminPageTour(pageKey: string, steps: DriveStep[]) {
  const { registerSteps, clearSteps, startTour } = useAdminTour();

  useEffect(() => {
    registerSteps(steps);

    const seenKey = `${SEEN_KEY_PREFIX}${pageKey}`;
    let alreadySeen = true;
    try {
      alreadySeen = localStorage.getItem(seenKey) === "1";
    } catch {
      // Private browsing or blocked storage: skip the auto-show, the help
      // button still works.
    }

    let timer: number | undefined;
    if (!alreadySeen) {
      timer = window.setTimeout(() => {
        startTour();
        try {
          localStorage.setItem(seenKey, "1");
        } catch {
          // Ignored — worst case it auto-shows again next visit.
        }
      }, 600);
    }

    return () => {
      if (timer) window.clearTimeout(timer);
      clearSteps();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey]);
}
