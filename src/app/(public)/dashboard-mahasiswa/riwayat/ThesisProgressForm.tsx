"use client";

import { useRouter } from "next/navigation";
import { type Locale, intlTag } from "@/i18n/config";
import type { TFunction } from "@/i18n/translate";
import { useRef, useState } from "react";

import { buttonVariants } from "../../_components/ui/button";
import { useLocale, useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";

const MAX_FILE_BYTES = 1024 * 1024;

// Only the standard thesis chapters — progress percentage is derived
// directly from this list (Bab I = 20% ... Bab V = 100%), so a category
// outside it would never map to a meaningful percentage.
const DOCUMENT_CATEGORIES = [
  "Bab I - Pendahuluan",
  "Bab II - Tinjauan Pustaka",
  "Bab III - Metodologi",
  msg("Bab IV - Hasil dan Pembahasan"),
  "Bab V - Penutup",
];

export type AvailableBooking = {
  date: string;
  startTime: string;
  endTime: string;
  /** Set when the dosen reopened this date: the deadline to complete it. */
  lateFillUntil?: string;
};

function formatOption(locale: Locale, t: TFunction, booking: AvailableBooking) {
  const label = new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(booking.date));
  const until = booking.lateFillUntil
    ? ` — ${t("dibuka dosen s/d {time} WIB", {
        time: new Intl.DateTimeFormat(intlTag(locale), {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Jakarta",
        }).format(new Date(booking.lateFillUntil)),
      })}`
    : "";
  return `${label} (${booking.startTime}-${booking.endTime})${until}`;
}

export function ThesisProgressForm({
  availableBookings,
}: { availableBookings: AvailableBooking[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [date, setDate] = useState(availableBookings[0]?.date ?? "");
  const [notes, setNotes] = useState("");
  const [driveLink, setDriveLink] = useState("");
  const [category, setCategory] = useState(DOCUMENT_CATEGORIES[0]);
  const [docTitle, setDocTitle] = useState("");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  if (availableBookings.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-background p-5 text-center shadow-sm">
        <p className="text-sm text-muted-foreground">
          {t(
            "Progress hanya bisa dicatat untuk tanggal yang sudah kamu daftarkan sebagai jadwal bimbingan.",
          )}
        </p>
        <a
          href="/dashboard-mahasiswa/jadwal"
          className="mt-3 inline-block text-sm font-semibold text-primary hover:underline"
        >
          {t("Daftar jadwal bimbingan →")}
        </a>
      </div>
    );
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSuccess(false);
    const file = fileInputRef.current?.files?.[0];
    if (!notes.trim()) {
      setError(t("Topik wajib diisi."));
      return;
    }
    if (!driveLink.trim()) {
      setError(t("Link Google Drive wajib diisi."));
      return;
    }
    if (file && file.size > MAX_FILE_BYTES) {
      setError(t("Ukuran file maksimal 1MB."));
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const formData = new FormData();
      formData.set("date", date);
      formData.set("notes", notes.trim());
      formData.set("driveLink", driveLink.trim());
      if (file) formData.set("file", file);

      const response = await fetch("/api/thesis-progress", { method: "POST", body: formData });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Progress gagal disimpan."));
      }

      const docResponse = await fetch("/api/thesis-documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          title: docTitle.trim() || undefined,
          driveLink: driveLink.trim(),
          progressId: data?.id,
        }),
      });
      if (!docResponse.ok) {
        const docData = await docResponse.json().catch(() => null);
        throw new Error(
          t(docData?.message || "Progress tersimpan, tapi dokumen gagal ditambahkan."),
        );
      }

      setNotes("");
      setDriveLink("");
      setCategory(DOCUMENT_CATEGORIES[0]);
      setDocTitle("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedFileName("");
      setSuccess(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Progress gagal disimpan."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-5 shadow-sm"
    >
      <h3 className="font-heading text-lg text-foreground">{t("Catat progress baru")}</h3>
      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          {t("Tanggal bimbingan")}
        </label>
        <select
          value={date}
          onChange={(event) => setDate(event.target.value)}
          required
          className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
        >
          {availableBookings.map((booking) => (
            <option key={booking.date} value={booking.date}>
              {formatOption(locale, t, booking)}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("Hanya tanggal yang sudah terdaftar sebagai jadwal bimbingan yang bisa dipilih.")}
        </p>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          {t("Topik / catatan progress")}
        </label>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
          required
          placeholder={t("Apa yang sudah dikerjakan sejak bimbingan terakhir...")}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {t("Minimal 20 karakter untuk syarat pengajuan logbook ({count}/20).", {
            count: notes.trim().length,
          })}
        </p>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          {t("File tambahan (opsional) — PDF atau DOCX, maks 1MB")}
        </label>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx"
          onChange={(event) => setSelectedFileName(event.target.files?.[0]?.name ?? "")}
          className="block w-full text-sm text-foreground file:mr-3 file:rounded-lg file:border file:border-border file:bg-muted file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground hover:file:bg-accent"
        />
        {selectedFileName && (
          <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            {selectedFileName}
            <button
              type="button"
              onClick={() => {
                if (fileInputRef.current) fileInputRef.current.value = "";
                setSelectedFileName("");
              }}
              className="font-semibold text-red-600 hover:underline"
            >
              {t("Hapus")}
            </button>
          </p>
        )}
      </div>

      <div className="rounded-lg border border-dashed border-border p-3">
        <p className="mb-2 text-xs font-semibold text-foreground">{t("Lampirkan Dokumen TA")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              {t("Kategori Dokumen")}
            </label>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            >
              {DOCUMENT_CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {t(option)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              {t("Judul Dokumen (opsional)")}
            </label>
            <input
              type="text"
              value={docTitle}
              onChange={(event) => setDocTitle(event.target.value)}
              placeholder={t("Contoh: Draft Bab 3")}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            />
          </div>
        </div>
        <div className="mt-3">
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            {t("Link Google Drive")}
          </label>
          <input
            type="url"
            value={driveLink}
            onChange={(event) => setDriveLink(event.target.value)}
            required
            placeholder={t("https://drive.google.com/...")}
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          />
        </div>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
      {success && (
        <p className="text-xs font-semibold text-emerald-600">{t("Progress berhasil disimpan.")}</p>
      )}

      <div>
        <button type="submit" disabled={submitting} className={buttonVariants({ size: "sm" })}>
          {submitting ? t("Menyimpan…") : t("Simpan progress")}
        </button>
      </div>
    </form>
  );
}
