"use client";

import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { LifeBuoy, RefreshCw, TriangleAlert } from "lucide-react";
import { RECOVERY_CODE_COUNT } from "./types";

type Props = {
  remaining: number;
  busy: boolean;
  /** Generates a fresh set (goes through step-up when needed). */
  onRegenerate: () => void;
};

/** Recovery-code status inside the MFA card; only shown while MFA is on. */
export function RecoveryCodesPanel({ remaining, busy, onRegenerate }: Props) {
  const t = useT();
  const exhausted = remaining <= 0;
  const low = remaining <= 2;
  const Icon = low ? TriangleAlert : LifeBuoy;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 ${
        low
          ? "border-warning-200 bg-warning-50 dark:border-warning-500/30 dark:bg-warning-500/10"
          : "border-gray-200 dark:border-gray-800"
      }`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <Icon
          className={`mt-0.5 h-5 w-5 shrink-0 ${
            low ? "text-warning-600 dark:text-warning-400" : "text-gray-600 dark:text-gray-300"
          }`}
          aria-hidden
        />
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">
            {t("Recovery codes")}
          </p>
          <p
            className={`text-xs ${
              low ? "text-warning-700 dark:text-warning-300" : "text-gray-500 dark:text-gray-400"
            }`}
          >
            {exhausted
              ? t("No codes left — generate new ones now.")
              : t("{remaining} of {total} codes left", {
                  remaining,
                  total: RECOVERY_CODE_COUNT,
                })}
          </p>
        </div>
      </div>
      <Button
        size="sm"
        variant="outline"
        onClick={onRegenerate}
        disabled={busy}
        startIcon={<RefreshCw className="h-4 w-4" />}
      >
        {t("Regenerate codes")}
      </Button>
    </div>
  );
}
