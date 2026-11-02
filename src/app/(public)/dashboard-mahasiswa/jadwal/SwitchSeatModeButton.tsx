"use client";

import { ArrowLeftRight, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type Locale, intlTag } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import type { SeatMode } from "@/lib/bimbingan-mode";

const SEAT_MODE_LABELS: Record<SeatMode, string> = {
  sync_luring: msg("Sync Luring"),
  async: msg("Async"),
};

function formatDeadline(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

/**
 * Lets a student move their own booking on a hybrid session between Sync
 * Luring and Async. The backend enforces every rule (deadline, free Luring
 * seat, ownership); this only explains them and relays the outcome.
 */
export function SwitchSeatModeButton({
  bookingId,
  seatMode,
  switchableUntil,
}: {
  bookingId: string;
  seatMode: SeatMode;
  /** ISO instant the session starts; switching is refused from then on. */
  switchableUntil: string;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const target: SeatMode = seatMode === "async" ? "sync_luring" : "async";

  const close = () => {
    setOpen(false);
    setError("");
  };

  const handleSwitch = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/schedule/self-booking/${bookingId}/seat-mode`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seatMode: target }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Gagal mengganti mode bimbingan."));
      }
      setOpen(false);
      setSuccess(t("Mode bimbingan diganti ke {mode}.", { mode: t(SEAT_MODE_LABELS[target]) }));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal mengganti mode bimbingan."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={() => {
          setSuccess("");
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300 px-3 py-1.5 text-xs font-semibold text-cyan-800 hover:bg-cyan-50 disabled:opacity-50 dark:border-cyan-800 dark:text-cyan-200 dark:hover:bg-cyan-950"
      >
        <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
        {target === "async" ? t("Ganti ke Async") : t("Ganti ke Luring")}
      </button>
      {success && (
        <p role="status" className="max-w-48 text-xs text-emerald-600">
          {success}
        </p>
      )}
      {open && (
        <div className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`switch-seat-mode-${bookingId}`}
            className="relative w-full max-w-sm rounded-2xl border border-border bg-background p-5 shadow-lg"
          >
            <button
              type="button"
              onClick={close}
              disabled={busy}
              aria-label={t("Tutup")}
              className="absolute right-3 top-3 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-start gap-3 pr-6">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300">
                <ArrowLeftRight className="h-4.5 w-4.5" />
              </span>
              <div>
                <p
                  id={`switch-seat-mode-${bookingId}`}
                  className="font-heading text-base text-foreground"
                >
                  {t("Ganti mode bimbingan ke {mode}?", { mode: t(SEAT_MODE_LABELS[target]) })}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {target === "async"
                    ? t(
                        "Pindah ke Async selalu bisa, dan dosen akan diberi tahu lewat email. Kursi Sync Luring-mu dilepas untuk mahasiswa lain.",
                      )
                    : t(
                        "Pindah ke Sync Luring hanya bisa kalau masih ada kursi luring yang kosong. Dosen akan diberi tahu lewat email.",
                      )}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("Mode bisa diganti sampai sesi dimulai ({time}).", {
                    time: formatDeadline(locale, switchableUntil),
                  })}
                </p>
              </div>
            </div>
            {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={close}
                disabled={busy}
                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
              >
                {t("Batal")}
              </button>
              <button
                type="button"
                onClick={handleSwitch}
                disabled={busy}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {busy
                  ? t("Memproses…")
                  : target === "async"
                    ? t("Ganti ke Async")
                    : t("Ganti ke Luring")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
