"use client";

import { AlertTriangle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type Locale, intlTag } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function BookedNotice({
  date,
  onClose,
  onFillNow,
}: { date: string; onClose: () => void; onFillNow: () => void }) {
  const t = useT();
  const locale = useLocale();
  return (
    <div className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40 p-4">
      <div className="relative w-full max-w-sm rounded-2xl border border-border bg-background p-5 shadow-lg">
        <button
          type="button"
          onClick={onClose}
          aria-label={t("Tutup")}
          className="absolute right-3 top-3 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-start gap-3 pr-6">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
            <AlertTriangle className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="font-heading text-base text-foreground">
              {t("Jadwal berhasil didaftarkan")}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("Kamu wajib mengisi Riwayat Bimbingan untuk jadwal")}{" "}
              <strong className="text-foreground">{formatDate(locale, date)}</strong>
              {t(" ini. Kalau belum diisi sampai")}{" "}
              <strong className="text-foreground">{t("1 jam sebelum jadwal dimulai")}</strong>
              {t(
                ", jadwal ini otomatis dianggap tidak diikuti dan kamu tidak bisa mendaftar ulang untuk tanggal yang sama.",
              )}
            </p>
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onFillNow}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            {t("Oke, isi riwayat sekarang")}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SelfBookButton({ activityId, date }: { activityId: string; date: string }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [booked, setBooked] = useState(false);

  const handleBook = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/schedule/${activityId}/self-booking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal mendaftar jadwal."));
      }
      setBooked(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal mendaftar jadwal."));
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={handleBook}
        disabled={busy}
        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {busy ? t("Memproses…") : t("Pilih")}
      </button>
      {error && <p className="max-w-40 text-xs text-red-600">{error}</p>}
      {booked && (
        <BookedNotice
          date={date}
          onClose={() => router.refresh()}
          onFillNow={() => router.push("/dashboard-mahasiswa/riwayat")}
        />
      )}
    </div>
  );
}
