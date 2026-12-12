"use client";

import { type Locale, intlTag } from "@/i18n/config";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { useLocale, useT } from "@/i18n/client";
import type { MyRevisionRequest, MyThesisProgress } from "@/utils/api";
import { buttonVariants } from "../../_components/ui/button";
import { StatusBadge } from "../_components/StatusBadge";
import { NoteMarkdown } from "@/components/notes/NoteMarkdown";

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
  revisions = [],
}: {
  items: MyThesisProgress[];
  bookedDates: string[];
  revisions?: MyRevisionRequest[];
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
  // Revision request form: only for entries the supervisor already reviewed.
  const [revisingId, setRevisingId] = useState<string | null>(null);
  const [revNotes, setRevNotes] = useState("");
  const [revLink, setRevLink] = useState("");
  const [revReason, setRevReason] = useState("");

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
  // Requests come newest first: the first one for this entry is the latest.
  const latestRevision = revisions.find((request) => request.thesisProgressId === entry.id);
  const pendingRevision = latestRevision?.status === "Menunggu" ? latestRevision : undefined;
  const lateExpired = Boolean(
    entry.lateFillUntil && new Date(entry.lateFillUntil).getTime() <= Date.now(),
  );
  // "Buka edit 24 jam": while the dosen's window runs the entry is editable even
  // after review (and a revision request is pointless); once it lapses the
  // entry is locked again.
  const reopenOpen = Boolean(
    entry.reopenedUntil && new Date(entry.reopenedUntil).getTime() > Date.now(),
  );
  const reopenExpired = Boolean(entry.reopenedUntil) && !reopenOpen;
  const formatDeadline = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date(value));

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
    if (!editNotes.trim()) {
      setErrorFor((current) => ({ ...current, [target.id]: t("Topik wajib diisi.") }));
      return;
    }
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

  const startRevision = (target: MyThesisProgress) => {
    setRevisingId(target.id);
    setRevNotes(target.notes || "");
    setRevLink(target.driveLink || "");
    setRevReason("");
    setErrorFor((current) => ({ ...current, [target.id]: "" }));
  };

  const handleRevisionSubmit = async (target: MyThesisProgress) => {
    const notes = revNotes.trim();
    const link = revLink.trim();
    if (revReason.trim().length < 5) {
      setErrorFor((current) => ({ ...current, [target.id]: t("Tulis alasan revisi.") }));
      return;
    }
    if (notes === (target.notes ?? "") && link === (target.driveLink ?? "")) {
      setErrorFor((current) => ({
        ...current,
        [target.id]: t("Ubah catatan atau link Drive terlebih dulu."),
      }));
      return;
    }

    setBusyId(target.id);
    setErrorFor((current) => ({ ...current, [target.id]: "" }));
    try {
      const response = await fetch(`/api/thesis-progress/${target.id}/revision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes, driveLink: link, reason: revReason.trim() }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
        throw new Error(t(message || "Permintaan revisi gagal dikirim."));
      }
      setRevisingId(null);
      router.refresh();
    } catch (caught) {
      setErrorFor((current) => ({
        ...current,
        [target.id]:
          caught instanceof Error ? caught.message : t("Permintaan revisi gagal dikirim."),
      }));
    } finally {
      setBusyId(null);
    }
  };

  const handleRevisionCancel = async (request: MyRevisionRequest) => {
    if (!window.confirm(t("Batalkan permintaan revisi ini?"))) return;
    setBusyId(request.thesisProgressId);
    try {
      const response = await fetch(`/api/thesis-progress/revisions/${request.id}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(t(data?.message || "Permintaan revisi gagal dibatalkan."));
      router.refresh();
    } catch (caught) {
      setErrorFor((current) => ({
        ...current,
        [request.thesisProgressId]:
          caught instanceof Error ? caught.message : t("Permintaan revisi gagal dibatalkan."),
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
                  {/* A late or dosen-reopened entry stays on its own date. */}
                  {(entry.lateFillUntil || entry.reopenedUntil
                    ? [entry.date.slice(0, 10)]
                    : bookedDates
                  )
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
                required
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
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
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
                {reopenOpen && entry.reopenedUntil && (
                  <p className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {t(
                      "Dosen membuka riwayat ini untuk diedit sampai {time} WIB. Lengkapi keterangan, link Drive, file, atau dokumennya sebelum batas itu.",
                      { time: formatDeadline(entry.reopenedUntil) },
                    )}
                  </p>
                )}
                {reopenExpired && entry.reopenedUntil && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("Waktu edit dari dosen berakhir {time} WIB; riwayat ini terkunci lagi.", {
                      time: formatDeadline(entry.reopenedUntil),
                    })}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-3">
                {reopenOpen ? (
                  <>
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      className="text-xs font-semibold text-foreground hover:underline"
                    >
                      {t("Edit")}
                    </button>
                    {!entry.dosenNotes && (
                      <button
                        type="button"
                        onClick={() => handleDelete(entry)}
                        disabled={busyId === entry.id}
                        className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
                      >
                        {busyId === entry.id ? t("Menghapus…") : t("Hapus")}
                      </button>
                    )}
                  </>
                ) : reopenExpired && !entry.dosenNotes ? (
                  <span className="text-xs text-muted-foreground">{t("Terkunci")}</span>
                ) : entry.dosenNotes ? (
                  <>
                    <span className="text-xs text-muted-foreground">{t("Sudah direview")}</span>
                    {!pendingRevision && !lateExpired && revisingId !== entry.id && (
                      <button
                        type="button"
                        onClick={() => startRevision(entry)}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        {t("Ajukan revisi")}
                      </button>
                    )}
                  </>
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
                <span className="font-semibold text-foreground">{t("Catatan dosen:")}</span>
                <NoteMarkdown value={entry.dosenNotes} className="mt-1" />
              </div>
            )}
            {pendingRevision && (
              <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
                <p className="font-semibold">{t("Revisi menunggu persetujuan dosen")}</p>
                <p className="mt-1">
                  {t("Alasan:")} {pendingRevision.reason}
                </p>
                {pendingRevision.proposedNotes !== null && (
                  <p className="mt-1 break-words">
                    {t("Catatan baru:")} {pendingRevision.proposedNotes || "—"}
                  </p>
                )}
                {pendingRevision.proposedDriveLink !== null && (
                  <p className="mt-1 break-all">
                    {t("Link baru:")} {pendingRevision.proposedDriveLink}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => handleRevisionCancel(pendingRevision)}
                  disabled={busyId === entry.id}
                  className="mt-2 font-semibold text-red-600 hover:underline disabled:opacity-50"
                >
                  {t("Batalkan permintaan")}
                </button>
              </div>
            )}
            {latestRevision &&
              latestRevision.status !== "Menunggu" &&
              latestRevision.status !== "Dibatalkan" && (
                <p
                  className={`mt-2 text-xs font-medium ${
                    latestRevision.status === "Disetujui" ? "text-emerald-600" : "text-red-600"
                  }`}
                >
                  {latestRevision.status === "Disetujui"
                    ? t("Revisi disetujui dosen.")
                    : t("Revisi ditolak dosen.")}
                  {latestRevision.dosenNotes ? ` ${latestRevision.dosenNotes}` : ""}
                </p>
              )}
            {revisingId === entry.id && (
              <div className="mt-3 flex flex-col gap-3 rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">
                  {t(
                    "Riwayat ini sudah ditinjau dosen. Perubahan baru berlaku setelah disetujui dosen pembimbing.",
                  )}
                </p>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    {t("Link Google Drive")}
                  </label>
                  <input
                    type="url"
                    value={revLink}
                    onChange={(event) => setRevLink(event.target.value)}
                    placeholder={t("https://drive.google.com/...")}
                    className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    {t("Topik / catatan")}
                  </label>
                  <textarea
                    value={revNotes}
                    onChange={(event) => setRevNotes(event.target.value)}
                    rows={3}
                    maxLength={2000}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    {t("Alasan revisi")}
                  </label>
                  <textarea
                    value={revReason}
                    onChange={(event) => setRevReason(event.target.value)}
                    rows={2}
                    maxLength={1000}
                    placeholder={t("Contoh: link Drive sebelumnya salah")}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRevisionSubmit(entry)}
                    disabled={busyId === entry.id}
                    className={buttonVariants({ size: "sm" })}
                  >
                    {busyId === entry.id ? t("Mengirim…") : t("Kirim permintaan revisi")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevisingId(null)}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
                  >
                    {t("Batal")}
                  </button>
                </div>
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
