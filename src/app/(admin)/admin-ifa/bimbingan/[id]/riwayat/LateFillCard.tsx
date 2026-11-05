"use client";

import Badge from "@/components/ui/badge/Badge";
import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import type { AdminStudentBooking } from "@/lib/adminApi";
import { useRouter } from "next/navigation";
import { useState } from "react";

const dateLabel = (locale: Locale, value: string) =>
  new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));

const timeLabel = (locale: Locale, value: string) =>
  new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));

export function LateFillCard({
  studentName,
  bookings,
}: {
  studentName: string;
  bookings: AdminStudentBooking[];
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const grant = async (booking: AdminStudentBooking) => {
    // prompt() doubles as the confirmation: cancelling it (null) aborts.
    const note = window.prompt(
      t(
        "Beri kelonggaran SATU KALI kepada {studentName} untuk melengkapi riwayat {v}?\n\nBatasnya 24 jam sejak sekarang. Setelah itu riwayat tidak bisa diisi lagi dan tanggal ini dianggap tidak ada bimbingan. Kelonggaran tidak bisa diberikan dua kali untuk tanggal yang sama.\n\nCatatan untuk mahasiswa (opsional):",
        { studentName, v: dateLabel(locale, booking.date) },
      ),
      "",
    );
    if (note === null) return;

    setBusyId(booking.bookingId);
    setError("");
    try {
      const response = await fetch(
        `/api/admin/thesis-students/bookings/${encodeURIComponent(booking.bookingId)}/late-fill`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(note.trim() ? { note: note.trim() } : {}),
        },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal memberi kelonggaran."));
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal memberi kelonggaran."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
        {t("Bimbingan Terlewat")}
      </h2>
      <p className="mt-1 text-sm text-gray-500">
        {t(
          "Jadwal yang dibatalkan otomatis karena riwayat tidak diisi tepat waktu. Kamu bisa memberi satu kali kelonggaran 24 jam per jadwal untuk mahasiswa ini; setelah itu tanggalnya tertutup dan dianggap tidak ada bimbingan.",
        )}
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-error-600">
          {error}
        </p>
      )}
      <ul className="mt-4 divide-y divide-gray-200 dark:divide-gray-800">
        {bookings.map((booking) => (
          <li
            key={booking.bookingId}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div>
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {dateLabel(locale, booking.date)}
              </p>
              <p className="text-xs text-gray-500">
                {booking.title} · {booking.startTime}-{booking.endTime}
                {booking.location ? ` · ${booking.location}` : ""}
              </p>
              {booking.manual && (
                <p className="mt-1 text-xs font-medium text-blue-light-600 dark:text-blue-light-400">
                  {t("Bimbingan manual")}
                </p>
              )}
              {booking.addedByDosenAt && !booking.noShowAt && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {t(
                    "Ditambahkan dosen setelah sesi berlangsung; jadwal tidak dibatalkan otomatis.",
                  )}
                </p>
              )}
              {booking.lateFillNote && (
                <p className="mt-1 text-xs text-gray-400">
                  {t("Catatan: {note}", { note: booking.lateFillNote })}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              {booking.state === "no_show" && (
                <>
                  <Badge size="sm" color="light">
                    {t("Ditutup")}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => grant(booking)}
                    disabled={busyId !== null}
                    className="rounded-lg bg-brand-500 px-3 py-2 text-xs font-medium text-white hover:bg-brand-600 disabled:opacity-50"
                  >
                    {busyId === booking.bookingId ? t("Memproses…") : t("Beri kelonggaran 24 jam")}
                  </button>
                </>
              )}
              {booking.state === "late_open" && booking.lateFillUntil && (
                <Badge size="sm" color="success">
                  {t("Dibuka sampai {time} WIB", {
                    time: timeLabel(locale, booking.lateFillUntil),
                  })}
                </Badge>
              )}
              {booking.state === "late_expired" && (
                <Badge size="sm" color="error">
                  {t("Batas lewat · dianggap tidak bimbingan")}
                </Badge>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
