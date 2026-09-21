"use client";

import { useRouter } from "next/navigation";
import { type Locale, intlTag } from "@/i18n/config";
import { useRef, useState } from "react";

import type { MyThesisProgress } from "@/utils/api";
import { buttonVariants } from "../../_components/ui/button";
import { StatusBadge } from "../_components/StatusBadge";
import { useLocale, useT } from "@/i18n/client";

const MAX_FILE_BYTES = 1024 * 1024;

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export function ThesisProgressList({
  items,
  bookedDates,
}: {
  items: MyThesisProgress[];
  bookedDates: string[];
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorFor, setErrorFor] = useState<Record<string, string>>({});
  const [successFor, setSuccessFor] = useState<Record<string, boolean>>({});
  const [editDate, setEditDate] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editDriveLink, setEditDriveLink] = useState("");
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState("");

  // Oldest first, so "Bimbingan 1" really is the first session and the
  // tabs read chronologically left to right.
  const ordered = [...items].sort((a, b) => a.date.localeCompare(b.date));
  const [activeIndex, setActiveIndex] = useState(ordered.length - 1);

  if (ordered.length === 0) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">{t("Belum ada progress tercatat.")}</p>
    );
  }

  const entry = ordered[Math.min(activeIndex, ordered.length - 1)];

  const startEdit = (target: MyThesisProgress) => {
    setEditingId(target.id);
    setEditDate(target.date.slice(0, 10));
    setEditNotes(target.notes || "");
    setEditDriveLink(target.driveLink || "");
    setRemoveExistingFile(false);
    setSelectedFileName("");
    setErrorFor((current) => ({ ...current, [target.id]: "" }));
  };

  const handleUpdate = async (target: MyThesisProgress) => {
    const file = fileInputRef.current?.files?.[0];
    if (file && file.size > MAX_FILE_BYTES) {
      setErrorFor((current) => ({ ...current, [target.id]: t("Ukuran file maksimal 1MB.") }));
      return;
    }

    setBusyId(target.id);
    setErrorFor((current) => ({ ...current, [target.id]: "" }));
    try {
      const formData = new FormData();
      formData.set("date", editDate);
      formData.set("notes", editNotes.trim());
      if (editDriveLink.trim()) formData.set("driveLink", editDriveLink.trim());
      if (removeExistingFile) formData.set("removeFile", "true");
      if (file) formData.set("file", file);

      const response = await fetch(`/api/thesis-progress/${target.id}`, {
        method: "PATCH",
        body: formData,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Progress gagal diperbarui."));
      }

      setEditingId(null);
      setSelectedFileName("");
      setSuccessFor((current) => ({ ...current, [target.id]: true }));
      router.refresh();
    } catch (caught) {
      setErrorFor((current) => ({
        ...current,
        [target.id]: caught instanceof Error ? caught.message : t("Progress gagal diperbarui."),
      }));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (target: MyThesisProgress) => {
    if (!window.confirm(t("Hapus progress ini? Tindakan ini tidak bisa dibatalkan."))) return;
    setBusyId(target.id);
    try {
      const response = await fetch(`/api/thesis-progress/${target.id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Progress gagal dihapus."));
      }
      setActiveIndex((current) => Math.max(0, current - 1));
      router.refresh();
    } catch (caught) {
      setErrorFor((current) => ({
        ...current,
        [target.id]: caught instanceof Error ? caught.message : t("Progress gagal dihapus."),
      }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {ordered.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveIndex(index)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              index === activeIndex
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {t("Bimbingan {n}", { n: index + 1 })}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-xl border border-border p-4">
        {editingId === entry.id ? (
          <div className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {t("Tanggal bimbingan")}
                </label>
                <select
                  value={editDate}
                  onChange={(event) => setEditDate(event.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                >
                  {bookedDates
                    .filter(
                      (bookedDate) =>
                        bookedDate === entry.date.slice(0, 10) ||
                        !items.some(
                          (other) =>
                            other.id !== entry.id && other.date.slice(0, 10) === bookedDate,
                        ),
                    )
                    .map((bookedDate) => (
                      <option key={bookedDate} value={bookedDate}>
                        {formatDate(locale, bookedDate)}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {t("Link Google Drive")}
                </label>
                <input
                  type="url"
                  value={editDriveLink}
                  onChange={(event) => setEditDriveLink(event.target.value)}
                  placeholder={t("https://drive.google.com/...")}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t("Topik / catatan")}
              </label>
              <textarea
                value={editNotes}
                onChange={(event) => setEditNotes(event.target.value)}
                rows={3}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {entry.fileName
                  ? t("File saat ini: {name} — unggah baru untuk mengganti", {
                      name: entry.fileName,
                    })
                  : t("File (PDF atau DOCX, maks 1MB)")}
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
              {entry.fileName && (
                <label className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={removeExistingFile}
                    onChange={(event) => setRemoveExistingFile(event.target.checked)}
                  />
                  {t("Hapus file yang sudah ada")}
                </label>
              )}
            </div>
            {errorFor[entry.id] && <p className="text-xs text-red-600">{errorFor[entry.id]}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleUpdate(entry)}
                disabled={busyId === entry.id}
                className={buttonVariants({ size: "sm" })}
              >
                {busyId === entry.id ? t("Menyimpan…") : t("Simpan perubahan")}
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
              >
                {t("Batal")}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  {t("Bimbingan {n}", { n: activeIndex + 1 })}
                </p>
                <div className="mt-0.5 flex items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    {formatDate(locale, entry.date)}
                  </p>
                  <StatusBadge status={entry.status} />
                  {entry.lateFillUntil && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-400">
                      {t("Terlambat")}
                    </span>
                  )}
                </div>
                {entry.lateFillUntil && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(entry.lateFillUntil).getTime() > Date.now()
                      ? t("Lengkapi sebelum {time} WIB", {
                          time: new Intl.DateTimeFormat(intlTag(locale), {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone: "Asia/Jakarta",
                          }).format(new Date(entry.lateFillUntil)),
                        })
                      : t("Batas waktu melengkapi sudah lewat")}
                  </p>
                )}
                {entry.category && (
                  <p className="mt-1 text-xs font-medium text-muted-foreground">
                    {t(entry.category)}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-3">
                {entry.dosenNotes ? (
                  <span className="text-xs text-muted-foreground">{t("Sudah direview")}</span>
                ) : entry.lateFillUntil && new Date(entry.lateFillUntil).getTime() <= Date.now() ? (
                  <span className="text-xs text-muted-foreground">{t("Terkunci")}</span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      className="text-xs font-semibold text-foreground hover:underline"
                    >
                      {t("Edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(entry)}
                      disabled={busyId === entry.id}
                      className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
                    >
                      {busyId === entry.id ? t("Menghapus…") : t("Hapus")}
                    </button>
                  </>
                )}
              </div>
            </div>
            {entry.notes && <p className="mt-2 text-sm text-muted-foreground">{entry.notes}</p>}
            <div className="mt-2 flex flex-wrap gap-3 text-xs">
              {entry.fileName && (
                <a
                  href={`/api/thesis-progress/${entry.id}/file`}
                  className="font-semibold text-primary hover:underline"
                >
                  {entry.fileName}
                </a>
              )}
              {entry.driveLink && (
                <a
                  href={entry.driveLink}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-primary hover:underline"
                >
                  {t("Link Google Drive")}
                </a>
              )}
            </div>
            {entry.dosenNotes && (
              <div className="mt-2 rounded-lg bg-muted/60 p-2 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">{t("Catatan dosen:")} </span>
                {entry.dosenNotes}
              </div>
            )}
            {successFor[entry.id] && (
              <p className="mt-2 text-xs font-semibold text-emerald-600">
                {t("Progress berhasil diperbarui.")}
              </p>
            )}
            {errorFor[entry.id] && (
              <p className="mt-2 text-xs text-red-600">{errorFor[entry.id]}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
