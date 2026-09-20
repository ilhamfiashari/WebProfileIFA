"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { buttonVariants } from "../../_components/ui/button";

const MAX_FILE_BYTES = 1024 * 1024;

// Only the standard thesis chapters — progress percentage is derived
// directly from this list (Bab I = 20% ... Bab V = 100%), so a category
// outside it would never map to a meaningful percentage.
const DOCUMENT_CATEGORIES = [
  "Bab I - Pendahuluan",
  "Bab II - Tinjauan Pustaka",
  "Bab III - Metodologi",
  "Bab IV - Hasil dan Pembahasan",
  "Bab V - Penutup",
];

export type AvailableBooking = {
  date: string;
  startTime: string;
  endTime: string;
  /** Set when the dosen reopened this date: the deadline to complete it. */
  lateFillUntil?: string;
};

function formatOption(booking: AvailableBooking) {
  const label = new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(booking.date));
  const until = booking.lateFillUntil
    ? ` — dibuka dosen s/d ${new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta",
      }).format(new Date(booking.lateFillUntil))} WIB`
    : "";
  return `${label} (${booking.startTime}-${booking.endTime})${until}`;
}

export function ThesisProgressForm({
  availableBookings,
}: { availableBookings: AvailableBooking[] }) {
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
          Progress hanya bisa dicatat untuk tanggal yang sudah kamu daftarkan sebagai jadwal
          bimbingan.
        </p>
        <a
          href="/dashboard-mahasiswa/jadwal"
          className="mt-3 inline-block text-sm font-semibold text-primary hover:underline"
        >
          Daftar jadwal bimbingan →
        </a>
      </div>
    );
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSuccess(false);
    const file = fileInputRef.current?.files?.[0];
    if (!file && !driveLink.trim()) {
      setError("Lampirkan file atau isi link Google Drive.");
      return;
    }
    if (file && file.size > MAX_FILE_BYTES) {
      setError("Ukuran file maksimal 1MB.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const formData = new FormData();
      formData.set("date", date);
      if (notes.trim()) formData.set("notes", notes.trim());
      if (driveLink.trim()) formData.set("driveLink", driveLink.trim());
      if (file) formData.set("file", file);

      const response = await fetch("/api/thesis-progress", { method: "POST", body: formData });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || "Progress gagal disimpan.");
      }

      if (driveLink.trim()) {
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
            docData?.message || "Progress tersimpan, tapi dokumen gagal ditambahkan.",
          );
        }
      }

      setNotes("");
      setDriveLink("");
      setCategory("");
      setDocTitle("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedFileName("");
      setSuccess(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Progress gagal disimpan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-5 shadow-sm"
    >
      <h3 className="font-heading text-lg text-foreground">Catat progress baru</h3>
      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          Tanggal bimbingan
        </label>
        <select
          value={date}
          onChange={(event) => setDate(event.target.value)}
          required
          className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
        >
          {availableBookings.map((booking) => (
            <option key={booking.date} value={booking.date}>
              {formatOption(booking)}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-muted-foreground">
          Hanya tanggal yang sudah terdaftar sebagai jadwal bimbingan yang bisa dipilih.
        </p>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          Topik / catatan progress (opsional)
        </label>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
          placeholder="Apa yang sudah dikerjakan sejak bimbingan terakhir..."
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          File (opsional kalau isi link Drive) — PDF atau DOCX, maks 1MB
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
              Hapus
            </button>
          </p>
        )}
      </div>

      <div className="rounded-lg border border-dashed border-border p-3">
        <p className="mb-2 text-xs font-semibold text-foreground">Dokumen TA (opsional)</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Kategori Dokumen
            </label>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            >
              {DOCUMENT_CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Judul Dokumen (opsional)
            </label>
            <input
              type="text"
              value={docTitle}
              onChange={(event) => setDocTitle(event.target.value)}
              placeholder="Contoh: Draft Bab 3"
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            />
          </div>
        </div>
        <div className="mt-3">
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Link Google Drive
          </label>
          <input
            type="url"
            value={driveLink}
            onChange={(event) => setDriveLink(event.target.value)}
            placeholder="https://drive.google.com/..."
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          />
        </div>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
      {success && (
        <p className="text-xs font-semibold text-emerald-600">Progress berhasil disimpan.</p>
      )}

      <div>
        <button type="submit" disabled={submitting} className={buttonVariants({ size: "sm" })}>
          {submitting ? "Menyimpan…" : "Simpan progress"}
        </button>
      </div>
    </form>
  );
}
