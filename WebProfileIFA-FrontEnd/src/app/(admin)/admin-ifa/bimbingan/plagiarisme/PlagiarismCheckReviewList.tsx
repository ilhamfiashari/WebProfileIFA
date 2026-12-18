"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminPlagiarismCheck } from "@/lib/adminApi";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileText,
  Folder,
  History,
  Save,
  Search,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { type GroupedPlagiarismCheck, groupPlagiarismChecksByStudent } from "./group-plagiarism";

const STATUSES = [msg("Menunggu"), msg("Disetujui"), msg("Perlu Revisi")] as const;

const STATUS_BADGE: Record<string, string> = {
  Disetujui: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
  "Perlu Revisi": "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
  Menunggu: "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400",
};

const FILTERS: {
  value: "all" | AdminPlagiarismCheck["status"];
  label: string;
}[] = [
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
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function PlagiarismCheckCard({
  group,
  index,
}: {
  group: GroupedPlagiarismCheck<AdminPlagiarismCheck>;
  index: number;
}) {
  const item = group.latest;
  const history = group.history;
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
  const [showHistory, setShowHistory] = useState(false);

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
    <article className="min-w-0 rounded-xl border border-gray-200 bg-white px-5 py-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:px-6">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden="true"
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold ${index % 2 === 0 ? "bg-blue-50 text-brand-500 dark:bg-brand-500/15" : "bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300"}`}
          >
            {initials(item.thesisStudent.name || item.thesisStudent.nim)}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                {item.thesisStudent.name || item.thesisStudent.nim}{" "}
                <span className="font-medium text-gray-500 dark:text-gray-400">
                  ({item.thesisStudent.nim})
                </span>
              </h2>
              {history.length > 0 && (
                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                  {t("Pengajuan ke-{count}", { count: history.length + 1 })}
                </span>
              )}
            </div>
            <p className="break-all text-sm text-gray-500 dark:text-gray-400">
              {item.thesisStudent.email}
            </p>
          </div>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${STATUS_BADGE[item.status] ?? ""}`}
        >
          {item.status === "Disetujui" && <CheckCircle2 className="h-4 w-4" />}
          {t(item.status)}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 pl-0 text-sm sm:pl-[4.5rem]">
        <a
          href={item.driveFolderLink}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 font-medium text-brand-500 hover:underline"
        >
          <Folder className="h-4 w-4" /> {t("Folder Drive")}
        </a>
        <a
          href={`/api/admin/plagiarism-checks/${item.id}/file`}
          className="inline-flex items-center gap-2 font-medium text-brand-500 hover:underline"
        >
          <FileText className="h-4 w-4" /> {t("Dokumen BAP")}
        </a>
        <span className="inline-flex items-center gap-2 text-gray-500 dark:text-gray-400">
          <CalendarDays className="h-4 w-4" />{" "}
          {t("Diajukan {date}", { date: formatDate(locale, item.createdAt) })}
        </span>
        <span className="inline-flex items-center gap-2 text-gray-500 dark:text-gray-400">
          <CalendarDays className="h-4 w-4" />{" "}
          {t("Sidang akhir {date}", {
            date: formatDate(locale, item.examDate),
          })}
        </span>
      </div>

      <div className="mt-4 grid gap-4 border-t border-gray-200 pt-4 dark:border-gray-800 lg:grid-cols-[minmax(170px,1fr)_minmax(170px,1fr)_minmax(260px,2fr)]">
        <div>
          <label
            htmlFor={`plagiarism-status-${item.id}`}
            className="mb-1 block text-xs font-semibold text-gray-500 dark:text-gray-400"
          >
            {t("Status review")}
          </label>
          <select
            id={`plagiarism-status-${item.id}`}
            value={status}
            onChange={(event) => setStatus(event.target.value as AdminPlagiarismCheck["status"])}
            className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white/90"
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
            className="mb-1 block text-xs font-semibold text-gray-500 dark:text-gray-400"
          >
            {t("Hasil Similarity Turnitin (%)")}
          </label>
          <div className="flex overflow-hidden rounded-lg border border-gray-300 focus-within:border-brand-500 dark:border-gray-700">
            <input
              id={`plagiarism-similarity-${item.id}`}
              type="number"
              min="0"
              max="100"
              step="1"
              value={similarityPercent}
              onChange={(event) => setSimilarityPercent(event.target.value)}
              placeholder="0–100"
              className="h-10 min-w-0 flex-1 bg-white px-3 text-sm text-gray-800 outline-none dark:bg-gray-950 dark:text-white/90"
            />
            <span className="flex items-center border-l border-gray-300 bg-gray-50 px-3 text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
              %
            </span>
          </div>
        </div>
        <div>
          <label
            htmlFor={`plagiarism-notes-${item.id}`}
            className="mb-1 block text-xs font-semibold text-gray-500 dark:text-gray-400"
          >
            {t("Catatan dosen (mis. hasil persentase similarity)")}
          </label>
          <textarea
            id={`plagiarism-notes-${item.id}`}
            value={dosenNotes}
            onChange={(event) => setDosenNotes(event.target.value)}
            rows={2}
            placeholder={t("Catatan untuk mahasiswa...")}
            className="min-h-10 w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-white/90"
          />
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={!dirty || saving}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? t("Menyimpan…") : t("Simpan review")}
          </button>
          {saved && !dirty && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400">
              {t("Tersimpan.")}
            </span>
          )}
          {!dirty && status !== "Menunggu" && parsedSimilarity !== undefined && (
            <a
              href={`/api/admin/plagiarism-checks/${item.id}/certificate`}
              className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
            >
              {t("Unduh Surat PDF")}
            </a>
          )}
          {error && <span className="text-xs text-red-600 dark:text-red-400">{error}</span>}
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={() => setShowHistory((open) => !open)}
            aria-expanded={showHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
          >
            <History className="h-3.5 w-3.5" />
            {t("Riwayat revisi sebelumnya ({count})", { count: history.length })}
            {showHistory ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {showHistory && history.length > 0 && (
        <div className="mt-4 space-y-2.5 rounded-xl border border-gray-200/80 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-950/60">
          <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">
            {t("Riwayat pengajuan sebelumnya (arsip read-only)")}
          </p>
          <div className="divide-y divide-gray-200/70 dark:divide-gray-800">
            {history.map((prev, idx) => (
              <div
                key={prev.id}
                className="flex flex-col gap-1.5 py-2.5 text-xs first:pt-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-gray-700 dark:text-gray-200">
                      {t("Pengajuan ke-{count}", {
                        count: history.length - idx,
                      })}
                    </span>
                    <span className="text-gray-500 dark:text-gray-400">
                      {formatDate(locale, prev.createdAt)}
                    </span>
                    {prev.similarityPercent !== null && (
                      <span className="rounded bg-gray-200/70 px-1.5 py-0.5 font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                        Similarity {prev.similarityPercent}%
                      </span>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[prev.status] ?? ""}`}
                  >
                    {t(prev.status)}
                  </span>
                </div>
                {prev.dosenNotes && (
                  <p className="whitespace-pre-wrap text-gray-600 dark:text-gray-300">
                    {t("Catatan dosen:")} {prev.dosenNotes}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-4 pt-0.5">
                  <a
                    href={prev.driveFolderLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-brand-500 hover:underline"
                  >
                    <Folder className="h-3.5 w-3.5" /> {t("Folder Drive")}
                  </a>
                  <a
                    href={`/api/admin/plagiarism-checks/${prev.id}/file`}
                    className="inline-flex items-center gap-1 font-medium text-brand-500 hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" /> {t("Dokumen BAP")}
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

export function PlagiarismCheckReviewList({
  items,
}: {
  items: AdminPlagiarismCheck[];
}) {
  const t = useT();
  const [filter, setFilter] = useState<"all" | AdminPlagiarismCheck["status"]>("all");
  const [query, setQuery] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const grouped = useMemo(() => groupPlagiarismChecksByStudent(items), [items]);

  const visible = useMemo(
    () =>
      grouped.filter(({ latest: item }) => {
        if (filter !== "all" && item.status !== filter) return false;
        const haystack =
          `${item.thesisStudent.name ?? ""} ${item.thesisStudent.nim} ${item.thesisStudent.email ?? ""}`.toLocaleLowerCase();
        return haystack.includes(query.trim().toLocaleLowerCase());
      }),
    [grouped, filter, query],
  );
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  const pageItems = visible.slice(start, start + pageSize);
  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index + 1).filter(
    (number) => number === 1 || number === pageCount || Math.abs(number - currentPage) <= 1,
  );

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((option) => {
            const count =
              option.value === "all"
                ? grouped.length
                : grouped.filter((g) => g.latest.status === option.value).length;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setFilter(option.value);
                  setPage(1);
                }}
                aria-pressed={filter === option.value}
                className={`inline-flex h-10 items-center gap-3 rounded-lg px-4 text-sm font-medium transition-colors ${
                  filter === option.value
                    ? "bg-brand-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                }`}
              >
                {t(option.label)}
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-bold ${filter === option.value ? "bg-white text-brand-500" : "bg-white text-gray-600 dark:bg-gray-700 dark:text-gray-200"}`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-nowrap">
          <label className="relative min-w-full flex-1 sm:min-w-0 sm:w-72">
            <span className="sr-only">{t("Cari nama mahasiswa, NIM, atau email...")}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder={t("Cari nama mahasiswa, NIM, atau email...")}
              className="h-10 w-full rounded-lg border border-gray-200 bg-white pl-10 pr-3 text-sm text-gray-800 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            />
          </label>
          <select
            aria-label={t("Jumlah per halaman")}
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
            className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 sm:w-auto"
          >
            {[10, 25, 50].map((size) => (
              <option key={size} value={size}>
                {t("{count} per halaman", { count: size })}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {visible.length === 0 && (
          <p className="rounded-2xl border border-gray-200 bg-white px-5 py-14 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-white/3 dark:text-gray-400">
            {t(query ? "Tidak ada pengajuan yang cocok." : "Tidak ada pengajuan cek plagiarisme.")}
          </p>
        )}
        {pageItems.map((group, index) => (
          <PlagiarismCheckCard key={group.latest.id} group={group} index={start + index} />
        ))}
      </div>
      {visible.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-500 dark:text-gray-400">
          <p>
            {t("Menampilkan {start}–{end} dari {total} pengajuan", {
              start: start + 1,
              end: Math.min(start + pageSize, visible.length),
              total: visible.length,
            })}
          </p>
          {pageCount > 1 && (
            <nav aria-label={t("Navigasi halaman")} className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage(currentPage - 1)}
                disabled={currentPage === 1}
                aria-label={t("Halaman sebelumnya")}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {pageNumbers.map((number, index) => (
                <span key={number} className="flex items-center gap-1.5">
                  {index > 0 && number - pageNumbers[index - 1] > 1 && (
                    <span className="px-1">…</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setPage(number)}
                    aria-current={currentPage === number ? "page" : undefined}
                    className={`h-9 min-w-9 rounded-lg border px-2 font-semibold ${currentPage === number ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"}`}
                  >
                    {number}
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage === pageCount}
                aria-label={t("Halaman berikutnya")}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
