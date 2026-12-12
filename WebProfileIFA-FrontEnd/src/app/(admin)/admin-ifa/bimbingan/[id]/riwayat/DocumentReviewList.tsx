"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminThesisDocument } from "@/lib/adminApi";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RichNoteEditor } from "@/components/notes/RichNoteEditor";

const STATUSES = [msg("Menunggu"), msg("Disetujui"), msg("Perlu Revisi")] as const;

const STATUS_BADGE: Record<string, string> = {
  Disetujui: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
  "Perlu Revisi": "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
  Menunggu: "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400",
};

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function DocumentCard({ document }: { document: AdminThesisDocument }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [status, setStatus] = useState(document.status);
  const [dosenNotes, setDosenNotes] = useState(document.dosenNotes || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const dirty = status !== document.status || dosenNotes !== (document.dosenNotes || "");

  const handleSave = async (): Promise<boolean> => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch(`/api/admin/thesis-students/documents/${document.id}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, dosenNotes: dosenNotes.trim() || undefined }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan review."));
      }
      setSaved(true);
      router.refresh();
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menyimpan review."));
      return false;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-500">
            {t(document.category)}
          </p>
          {document.title && (
            <p className="mt-0.5 text-base font-semibold text-gray-800 dark:text-white/90">
              {document.title}
            </p>
          )}
          <a
            href={document.driveLink}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-block text-sm font-medium text-brand-500 hover:underline"
          >
            {t("Buka di Google Drive")}
          </a>
          <p className="mt-1 text-xs text-gray-500">{formatDate(locale, document.createdAt)}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_BADGE[document.status] ?? ""}`}
        >
          {t(document.status)}
        </span>
      </div>

      <div className="mt-4 grid gap-3 border-t border-gray-100 pt-4 dark:border-gray-800 sm:grid-cols-[160px_1fr]">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">
            {t("Status review")}
          </label>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="h-9 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          >
            {STATUSES.map((option) => (
              <option key={option} value={option}>
                {t(option)}
              </option>
            ))}
          </select>
        </div>
        <RichNoteEditor
          value={dosenNotes}
          onChange={setDosenNotes}
          label={t("Catatan dosen")}
          placeholder={t("Catatan dosen untuk dokumen ini...")}
          dialogTitle={t("Review dokumen")}
          dialogSubtitle={[
            t(document.category),
            document.title,
            formatDate(locale, document.createdAt),
          ]
            .filter(Boolean)
            .join(" · ")}
          dialogAside={
            <label className="block max-w-xs text-xs font-medium text-gray-500">
              {t("Status review")}
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                {STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {t(option)}
                  </option>
                ))}
              </select>
            </label>
          }
          onSave={handleSave}
          saving={saving}
          canSave={dirty}
          saveLabel={t("Simpan review")}
          error={error}
        />
      </div>
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty || saving}
          className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
        >
          {saving ? t("Menyimpan…") : t("Simpan review")}
        </button>
        {saved && !dirty && <span className="text-xs text-emerald-600">{t("Tersimpan.")}</span>}
        {error && <span className="text-xs text-red-600">{error}</span>}
      </div>
    </div>
  );
}

export function DocumentReviewList({ items }: { items: AdminThesisDocument[] }) {
  const t = useT();
  const locale = useLocale();
  if (items.length === 0) {
    return <p className="mt-3 text-sm text-gray-500">{t("Belum ada dokumen diunggah.")}</p>;
  }

  const ordered = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="mt-4 flex flex-col gap-3">
      {ordered.map((document) => (
        <DocumentCard key={document.id} document={document} />
      ))}
    </div>
  );
}
