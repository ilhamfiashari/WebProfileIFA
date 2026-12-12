"use client";

import { useState } from "react";
import { useT } from "@/i18n/client";
import { cn } from "../../_lib/utils";
import { buttonVariants } from "../../_components/ui/button";

type Result = "Accepted" | "Declined" | null;

/**
 * The actual accept/decline mutation only ever runs from a click here — the
 * emailed link's `?action=` query merely pre-selects which button gets the
 * primary style below, so opening the email never changes anything by
 * itself (see the BFF route this posts to).
 */
export function RespondInviteButtons({
  token,
  suggestedAction,
}: {
  token: string;
  suggestedAction: "accept" | "decline" | null;
}) {
  const t = useT();
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result>(null);

  const respond = async (action: "accept" | "decline") => {
    setBusy(action);
    setError("");
    try {
      const res = await fetch(`/api/schedule/booking-invites/${token}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(t(data?.message || "Gagal memproses undangan."));
      }
      setResult(data?.status ?? (action === "accept" ? "Accepted" : "Declined"));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal memproses undangan."));
    } finally {
      setBusy(null);
    }
  };

  if (result === "Accepted") {
    return (
      <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
        {t("Undangan disetujui. Sampai jumpa di sesi bimbingan tersebut!")}
      </p>
    );
  }
  if (result === "Declined") {
    return (
      <p className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        {t("Undangan ditolak. Jadwal tuan rumah tidak terpengaruh.")}
      </p>
    );
  }

  return (
    <div className="grid gap-2">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => respond("accept")}
          disabled={busy !== null}
          className={cn(
            buttonVariants({ variant: suggestedAction === "decline" ? "outline" : "default" }),
            "gap-2",
          )}
        >
          {busy === "accept" ? t("Memproses…") : t("Setujui Undangan")}
        </button>
        <button
          type="button"
          onClick={() => respond("decline")}
          disabled={busy !== null}
          className={cn(
            buttonVariants({ variant: suggestedAction === "decline" ? "default" : "outline" }),
            "gap-2",
          )}
        >
          {busy === "decline" ? t("Memproses…") : t("Tolak")}
        </button>
      </div>
    </div>
  );
}
