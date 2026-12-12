"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import type { TFunction } from "@/i18n/translate";
import type { AdminThesisProgress } from "@/lib/adminApi";
import { Clock3, LockKeyholeOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const deadlineLabel = (locale: Locale, value: string) =>
  new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));

/** "23 jam 12 menit" / "45 menit" until `until`. */
function timeLeft(t: TFunction, until: number, now: number) {
  const minutes = Math.max(0, Math.ceil((until - now) / 60_000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours > 0
    ? t("{hours} jam {minutes} menit", { hours, minutes: rest })
    : t("{minutes} menit", { minutes: rest });
}

/** Ticks every 30 s so the countdown and the open/locked state stay current. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/**
 * "Buka edit 24 jam" for one riwayat entry: the dosen reopens it so the student
 * can complete it (typically a forgotten keterangan). Only offered once the
 * session has ended, for a running bimbingan and a session that was not
 * cancelled; the backend enforces the same rules and computes the deadline.
 */
export function ReopenEditControl({
  entry,
  studentName,
  studentFinished,
  dateLabel,
}: {
  entry: AdminThesisProgress;
  studentName: string;
  studentFinished: boolean;
  dateLabel: string;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const now = useNow();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirming && !dialog.open) dialog.showModal();
    if (!confirming && dialog.open) dialog.close();
  }, [confirming]);

  const until = entry.reopenedUntil ? new Date(entry.reopenedUntil).getTime() : null;
  const open = until !== null && until > now;
  const ended = entry.sessionEndsAt ? new Date(entry.sessionEndsAt).getTime() <= now : false;
  const applicable = ended && !studentFinished && !entry.cancelledAt;

  const reopen = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/admin/thesis-students/progress/${encodeURIComponent(entry.id)}/reopen-edit`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
        throw new Error(t(message || "Gagal membuka edit riwayat."));
      }
      setConfirming(false);
      setNotice(
        data?.emailed
          ? t("Edit dibuka sampai {time} WIB. Mahasiswa sudah diberi tahu lewat email.", {
              time: deadlineLabel(locale, data.reopenedUntil),
            })
          : t("Edit dibuka sampai {time} WIB.", {
              time: deadlineLabel(locale, data.reopenedUntil),
            }),
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal membuka edit riwayat."));
    } finally {
      setBusy(false);
    }
  };

  if (!applicable && !entry.reopenedUntil) return null;

  return (
    <div
      className={`mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2.5 ${
        open
          ? "border-success-200 bg-success-50 dark:border-success-500/30 dark:bg-success-500/10"
          : "border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-white/3"
      }`}
    >
      <div className="min-w-0 text-xs">
        {open && until !== null ? (
          <p className="flex items-start gap-1.5 font-medium text-success-700 dark:text-success-400">
            <LockKeyholeOpen className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {t("Edit dibuka sampai {time} WIB", {
                time: deadlineLabel(locale, entry.reopenedUntil as string),
              })}
              {/* Server and browser clocks can differ by a minute. */}
              <span
                suppressHydrationWarning
                className="ml-1 font-normal text-success-600 dark:text-success-400/80"
              >
                {t("(sisa {left})", { left: timeLeft(t, until, now) })}
              </span>
            </span>
          </p>
        ) : entry.reopenedUntil ? (
          <p className="flex items-start gap-1.5 text-gray-500 dark:text-gray-400">
            <Clock3 className="mt-0.5 size-3.5 shrink-0" />
            {t("Edit terakhir dibuka sampai {time} WIB, sekarang terkunci lagi.", {
              time: deadlineLabel(locale, entry.reopenedUntil),
            })}
          </p>
        ) : (
          <p className="text-gray-500 dark:text-gray-400">
            {t("Sesi sudah berlalu. Buka edit jika mahasiswa perlu melengkapi riwayat ini.")}
          </p>
        )}
        {notice && (
          <output className="mt-1 block text-success-700 dark:text-success-400">{notice}</output>
        )}
        {error && (
          <p role="alert" className="mt-1 text-error-600 dark:text-error-400">
            {error}
          </p>
        )}
      </div>
      {applicable && (
        <button
          type="button"
          onClick={() => {
            setError("");
            setConfirming(true);
          }}
          disabled={busy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
        >
          <LockKeyholeOpen className="size-3.5" />
          {open ? t("Buka ulang 24 jam") : t("Buka edit 24 jam")}
        </button>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby={`reopen-title-${entry.id}`}
        onClose={() => {
          if (!busy) setConfirming(false);
        }}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
        className="m-auto w-full max-w-md rounded-2xl border border-gray-200 bg-white p-0 text-left shadow-xl backdrop:bg-gray-900/50 backdrop:backdrop-blur-sm dark:border-gray-800 dark:bg-gray-900"
      >
        {confirming && (
          <div className="p-6">
            <h2
              id={`reopen-title-${entry.id}`}
              className="text-base font-semibold text-gray-800 dark:text-white/90"
            >
              {t("Buka edit riwayat {name}?", { name: studentName })}
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{dateLabel}</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-gray-600 dark:text-gray-300">
              <li>
                {t(
                  "Mahasiswa bisa mengubah keterangan, link Drive, file, dan dokumen riwayat ini selama 24 jam sejak tombol ditekan.",
                )}
              </li>
              <li>{t("Setelah 24 jam riwayat terkunci lagi dan tidak bisa diubah.")}</li>
              {entry.dosenNotes && (
                <li>
                  {t(
                    "Riwayat ini sudah direview: begitu mahasiswa mengubahnya, statusnya kembali Menunggu agar bisa kamu review ulang. Permintaan revisi yang masih menunggu dibatalkan.",
                  )}
                </li>
              )}
              {open && (
                <li>{t("Edit sedang dibuka: menekan lagi memberi 24 jam baru mulai sekarang.")}</li>
              )}
            </ul>
            {error && (
              <p role="alert" className="mt-3 text-sm text-error-600 dark:text-error-400">
                {error}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={busy}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/5"
              >
                {t("Kembali")}
              </button>
              <button
                type="button"
                onClick={reopen}
                disabled={busy}
                className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
              >
                {busy ? t("Memproses…") : t("Ya, buka 24 jam")}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
