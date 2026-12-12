"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/client";
import { useState } from "react";

export function CancelBookingButton({
  bookingId,
  label = "Batalkan",
  showIcon = false,
  className,
}: {
  bookingId: string;
  label?: string;
  // A component reference (e.g. `icon={Trash2}`) can't cross the
  // server→client boundary as a prop — Next.js rejects passing functions
  // into a "use client" component. This client component imports its own
  // icon instead; callers just toggle whether to show it.
  showIcon?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleCancel = async () => {
    if (!window.confirm(t("Batalkan jadwal bimbingan ini?"))) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/schedule/self-booking/${bookingId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Jadwal gagal dibatalkan."));
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Jadwal gagal dibatalkan."));
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={handleCancel}
        disabled={busy}
        className={
          className ??
          "rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950"
        }
      >
        {showIcon && <Trash2 className="h-3.5 w-3.5 shrink-0" />}
        {busy ? t("Membatalkan…") : t(label)}
      </button>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
