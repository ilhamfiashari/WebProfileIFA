"use client";

import "driver.js/dist/driver.css";
import { driver, type Driver, type DriveStep } from "driver.js";
import { createContext, useCallback, useContext, useRef, type ReactNode } from "react";
import { useT } from "@/i18n/client";

type TourContextValue = {
  /** Called by the current page to declare what its tour should walk through. */
  registerSteps: (steps: DriveStep[]) => void;
  /** Called by the current page when it unmounts, so a stale tour can't fire on the next page. */
  clearSteps: () => void;
  /** Called by the header's help button. No-ops if the current page hasn't registered any steps. */
  startTour: () => void;
  /** Whether the current page has a tour available, for hiding the help button otherwise. */
  hasTour: () => boolean;
};

const TourContext = createContext<TourContextValue | undefined>(undefined);

export function useTour(): TourContextValue {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error("useTour must be used within a TourProvider");
  return ctx;
}

/**
 * One tour engine shared by the whole dashboard shell. Each page registers
 * its own steps on mount (see `usePageTour`); the header's "?" button just
 * asks this context to start whatever is currently registered, so it works
 * the same way on every page without the header needing to know about any
 * of them individually.
 */
export function TourProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const stepsRef = useRef<DriveStep[]>([]);
  const driverRef = useRef<Driver | null>(null);

  const registerSteps = useCallback((steps: DriveStep[]) => {
    stepsRef.current = steps;
  }, []);

  const clearSteps = useCallback(() => {
    stepsRef.current = [];
  }, []);

  const hasTour = useCallback(() => stepsRef.current.length > 0, []);

  const startTour = useCallback(() => {
    if (stepsRef.current.length === 0) return;
    driverRef.current?.destroy();
    const instance = driver({
      animate: true,
      smoothScroll: true,
      overlayOpacity: 0.6,
      stagePadding: 6,
      stageRadius: 12,
      popoverOffset: 12,
      popoverClass: "ifa-tour-popover",
      // Several steps across pages target elements that only render
      // conditionally (empty states, data that hasn't loaded for this
      // student) — silently skip those instead of getting stuck.
      skipMissingElement: true,
      showProgress: true,
      progressText: t("{{current}} dari {{total}}"),
      nextBtnText: t("Lanjut"),
      prevBtnText: t("Lewati"),
      doneBtnText: t("Selesai"),
      closeBtnLabel: t("Tutup panduan"),
      allowClose: true,
      // The "previous" slot is repurposed as a standing "skip the whole tour"
      // action (matching the reference design) rather than step-back
      // navigation, so it must stay enabled on every step, including the first.
      onPrevClick: (_el, _step, opts) => opts.driver.destroy(),
      onPopoverRender: (popover) => {
        popover.previousButton.disabled = false;
        popover.previousButton.classList.remove("driver-popover-btn-disabled");
      },
      steps: stepsRef.current,
    });
    driverRef.current = instance;
    instance.drive();
  }, [t]);

  return (
    <TourContext.Provider value={{ registerSteps, clearSteps, startTour, hasTour }}>
      {children}
    </TourContext.Provider>
  );
}
