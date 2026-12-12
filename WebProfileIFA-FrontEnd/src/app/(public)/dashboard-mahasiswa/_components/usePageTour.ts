"use client";

import type { DriveStep } from "driver.js";
import { useEffect } from "react";
import { useTour } from "./TourContext";

const SEEN_KEY_PREFIX = "student-tour-seen-";

/**
 * Registers a page's tour steps with the shared TourProvider and, the first
 * time this student visits this particular page, shows it automatically
 * after a short delay (so the page has finished laying out before anything
 * gets highlighted). On every later visit it stays available on demand via
 * the header's help button, and the steps are cleared on unmount so the next
 * page's "?" button can't accidentally fire a stale tour.
 */
export function usePageTour(pageKey: string, steps: DriveStep[]) {
  const { registerSteps, clearSteps, startTour } = useTour();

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
    // Steps are provided fresh on every render but only need to be
    // (re-)registered when the page itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey]);
}
