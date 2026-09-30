"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminPlagiarismCheck } from "@/lib/adminApi";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

const STATUSES = [msg("Menunggu"), msg("Disetujui"), msg("Perlu Revisi")] as const;

const STATUS_BADGE: Record<string, string> = {
  Disetujui: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
  "Perlu Revisi": "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
  Menunggu: "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400",
};

const FILTERS: { value: "all" | AdminPlagiarismCheck["status"]; label: string }[] = [
  { value: "all", label: msg("Semua") },
  { value: "Menunggu", label: msg("Menunggu") },
  { value: "Perlu Revisi", label: msg("Perlu Revisi") },
  { value: "Disetujui", label: msg("Disetujui") },
];

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function PlagiarismCheckCard({ item }: { item: AdminPlagiarismCheck }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [status, setStatus] = useState(item.status);
  const [similarityPercent, setSimilarityPercent] = useState(
    item.similarityPercent === null ? "" : String(item.similarityPercent),
  );
  const [dosenNotes, setDosenNotes] = useState(item.dosenNotes || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const parsedSimilarity = similarityPercent === "" ? undefined : Number(similarityPercent);
  const dirty =
    status !== item.status ||
    dosenNotes !== (item.dosenNotes || "") ||
    similarityPercent !== (item.similarityPercent === null ? "" : String(item.similarityPercent));

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch(`/api/admin/plagiarism-checks/${item.id}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          similarityPercent: parsedSimilarity,
          dosenNotes: dosenNotes.trim() || undefined,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan review."));
      }
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menyimpan review."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-semibold text-gray-800 dark:text-white/90">
            {item.thesisStudent.name || item.thesisStudent.nim}{" "}
            <span className="font-normal text-gray-500">({item.thesisStudent.nim})</span>
          </p>
          <p className="text-sm text-gray-500">{item.thesisStudent.email}</p>
          <div className="mt-2 flex flex-wrap gap-4 text-xs">
            <a
              href={item.driveFolderLink}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-brand-500 hover:underline"
            >
              {t("Folder Drive")}
            </a>
            <a
              href={`/api/admin/plagiarism-checks/${item.id}/file`}
              className="font-semibold text-brand-500 hover:underline"
            >
              {t("Dokumen BAP")}
            </a>
          </div>
          <p className="mt-2 text-xs text-gray-400">
            {t("Sidang akhir: {exam} · Diajukan {submitted}", {
              exam: formatDate(locale, item.examDate),
              submitted: formatDate(locale, item.createdAt),
            })}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_BADGE[item.status] ?? ""}`}
        >
          {t(item.status)}
        </span>
      </div>

      <div className="mt-4 grid gap-3 border-t border-gray-100 pt-4 dark:border-gray-800 sm:grid-cols-[160px_190px_1fr]">
        <div>
          <label
            htmlFor={`plagiarism-status-${item.id}`}
            className="mb-1 block text-xs font-medium text-gray-500"
          >
            {t("Status review")}
          </label>
          <select
            id={`plagiarism-status-${item.id}`}
            value={status}
            onChange={(event) => setStatus(event.target.value as AdminPlagiarismCheck["status"])}
            className="h-9 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          >
            {STATUSES.map((option) => (
              <option key={option} value={option}>
                {t(option)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor={`plagiarism-similarity-${item.id}`}
            className="mb-1 block text-xs font-medium text-gray-500"
          >
            {t("Hasil Similarity Turnitin (%)")}
          </label>
          <input
            id={`plagiarism-similarity-${item.id}`}
            type="number"
            min="0"
            max="100"
            step="1"
            value={similarityPercent}
            onChange={(event) => setSimilarityPercent(event.target.value)}
            placeholder="0–100"
            className="h-9 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
        <div>
          <label
            htmlFor={`plagiarism-notes-${item.id}`}
            className="mb-1 block text-xs font-medium text-gray-500"
          >
            {t("Catatan dosen (mis. hasil persentase similarity)")}
          </label>
          <textarea
            id={`plagiarism-notes-${item.id}`}
            value={dosenNotes}
            onChange={(event) => setDosenNotes(event.target.value)}
            rows={2}
            placeholder={t("Catatan untuk mahasiswa...")}
            className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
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
        {!dirty && status !== "Menunggu" && parsedSimilarity !== undefined && (
          <a
            href={`/api/admin/plagiarism-checks/${item.id}/certificate`}
            className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
          >
            {t("Unduh Surat PDF")}
          </a>
        )}
        {error && <span className="text-xs text-red-600">{error}</span>}
      </div>
    </div>
  );
}

export function PlagiarismCheckReviewList({ items }: { items: AdminPlagiarismCheck[] }) {
  const t = useT();
  const locale = useLocale();
  const [filter, setFilter] = useState<"all" | AdminPlagiarismCheck["status"]>("all");

  const visible = useMemo(
    () => (filter === "all" ? items : items.filter((item) => item.status === filter)),
    [items, filter],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setFilter(option.value)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              filter === option.value
                ? "bg-brand-500 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
            }`}
          >
            {t(option.label)}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {visible.length === 0 && (
          <p className="rounded-2xl border border-gray-200 bg-white px-5 py-14 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-white/3 dark:text-gray-400">
            {t("Tidak ada pengajuan cek plagiarisme.")}
          </p>
        )}
        {visible.map((item) => (
          <PlagiarismCheckCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
