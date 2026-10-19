"use client";

import "driver.js/dist/driver.css";
import { driver, type Driver, type DriveStep } from "driver.js";
import { createContext, useCallback, useContext, useRef, type ReactNode } from "react";
import { useT } from "@/i18n/client";

type AdminTourContextValue = {
  /** Called by the current page to declare what its tour should walk through. */
  registerSteps: (steps: DriveStep[]) => void;
  /** Called by the current page when it unmounts, so a stale tour can't fire on the next page. */
  clearSteps: () => void;
  /** Called by the header's help button. No-ops if the current page hasn't registered any steps. */
  startTour: () => void;
};

const AdminTourContext = createContext<AdminTourContextValue | undefined>(undefined);

export function useAdminTour(): AdminTourContextValue {
  const ctx = useContext(AdminTourContext);
  if (!ctx) throw new Error("useAdminTour must be used within an AdminTourProvider");
  return ctx;
}

/**
 * Admin-panel twin of the student dashboard's TourProvider: one shared
 * driver.js engine, with each page registering its own steps on mount (see
 * useAdminPageTour) and the header's "?" button starting whatever is
 * currently registered.
 */
export function AdminTourProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const stepsRef = useRef<DriveStep[]>([]);
  const driverRef = useRef<Driver | null>(null);

  const registerSteps = useCallback((steps: DriveStep[]) => {
    stepsRef.current = steps;
  }, []);

  const clearSteps = useCallback(() => {
    stepsRef.current = [];
  }, []);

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
      skipMissingElement: true,
      showProgress: true,
      progressText: t("{{current}} dari {{total}}"),
      nextBtnText: t("Lanjut"),
      prevBtnText: t("Lewati"),
      doneBtnText: t("Selesai"),
      closeBtnLabel: t("Tutup panduan"),
      allowClose: true,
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
    <AdminTourContext.Provider value={{ registerSteps, clearSteps, startTour }}>
      {children}
    </AdminTourContext.Provider>
  );
}
