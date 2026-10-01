"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import type { AdminThesisLogbook } from "@/lib/adminApi";
import {
  BookOpen,
  Check,
  ChevronDown,
  Clock3,
  Download,
  Eye,
  FileText,
  Info,
  SquarePen,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

const rowColumns =
  "xl:grid-cols-[minmax(0,2.2fr)_minmax(76px,.55fr)_minmax(110px,.8fr)_minmax(135px,.95fr)_minmax(150px,.9fr)]";

const statusStyles: Record<AdminThesisLogbook["status"], string> = {
  Menunggu:
    "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  Disetujui:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200",
  "Perlu Revisi":
    "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200",
};

function formatDate(
  locale: Locale,
  value: string,
  timeZone: "UTC" | "Asia/Jakarta" = "UTC",
  withTime = false,
) {
  const date = new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(new Date(value));
  if (!withTime) return date;
  const time = new Intl.DateTimeFormat(intlTag(locale), {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
  return `${date}, ${time} WIB`;
}

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "M"
  );
}

export function LogbookReviewList({ items }: { items: AdminThesisLogbook[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<Record<string, string>>({});

  const review = async (
    item: AdminThesisLogbook,
    status: "Disetujui" | "Perlu Revisi",
  ) => {
    if (status === "Perlu Revisi" && !notes[item.id]?.trim()) {
      setOpen(item.id);
      setError((current) => ({
        ...current,
        [item.id]: t("Catatan revisi wajib diisi."),
      }));
      return;
    }
    setBusy(item.id);
    setError((current) => ({ ...current, [item.id]: "" }));
    try {
      const response = await fetch(
        `/api/admin/thesis-logbooks/${item.id}/review`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            reviewNote: notes[item.id]?.trim() || undefined,
          }),
        },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(t(body?.message || "Validasi logbook gagal."));
      router.refresh();
    } catch (caught) {
      setOpen(item.id);
      setError((current) => ({
        ...current,
        [item.id]:
          caught instanceof Error
            ? caught.message
            : t("Validasi logbook gagal."),
      }));
    } finally {
      setBusy(null);
    }
  };

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-6 py-14 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-gray-900">
        <FileText className="mx-auto mb-3 h-9 w-9 text-brand-500" />
        {t("Belum ada pengajuan logbook.")}
      </div>
    );
  }

  return (
    <section className="min-w-0 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-4">
      <div
        className={`hidden items-center gap-4 rounded-t-xl border border-b-0 border-gray-200 bg-gray-50 px-5 py-3 text-xs font-semibold text-gray-500 dark:border-gray-700 dark:bg-white/5 dark:text-gray-400 xl:grid ${rowColumns}`}
      >
        <span>{t("Mahasiswa")}</span>
        <span>{t("Sesi")}</span>
        <span>{t("Diajukan")}</span>
        <span>{t("Status")}</span>
        <span>{t("Aksi")}</span>
      </div>

      <div className="space-y-3 xl:space-y-0">
        {items.map((item) => {
          const expanded = open === item.id;
          const name =
            item.student.name?.trim() ||
            item.snapshot.student.name ||
            item.student.nim;
          const detailStatusLabel =
            item.status === "Menunggu"
              ? t("Menunggu validasi")
              : t(item.status);
          const statusIcon =
            item.status === "Menunggu" ? (
              <Clock3 className="h-3.5 w-3.5" />
            ) : item.status === "Disetujui" ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <X className="h-3.5 w-3.5" />
            );
          const detailId = `logbook-detail-${item.id}`;
          return (
            <article
              key={item.id}
              className={`min-w-0 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 ${expanded ? "shadow-sm" : ""} xl:rounded-none xl:border-x xl:border-b xl:first:rounded-t-none xl:last:rounded-b-xl`}
            >
              <div
                className={`grid min-w-0 gap-3 px-4 py-4 text-sm sm:px-5 xl:items-center xl:gap-4 ${rowColumns} ${expanded ? "bg-blue-50/75 dark:bg-brand-500/10" : "bg-white dark:bg-gray-900"}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  {expanded && (
                    <>
                      <button
                        type="button"
                        aria-label={t("Tutup Detail")}
                        aria-expanded={true}
                        aria-controls={detailId}
                        onClick={() => setOpen(null)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-brand-600 transition hover:bg-brand-100 dark:text-brand-400 dark:hover:bg-brand-500/15"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </button>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                        {initials(name)}
                      </span>
                    </>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-900 dark:text-white">
                      {name}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {item.student.nim}
                    </p>
                  </div>
                </div>
                <p className="font-semibold text-gray-800 dark:text-gray-100">
                  <span className="mr-2 text-xs font-normal text-gray-500 xl:hidden">
                    {t("Sesi")}:
                  </span>
                  {item.sessionCount} {t("sesi")}
                </p>
                <p className="font-medium text-gray-800 dark:text-gray-100">
                  <span className="mr-2 text-xs font-normal text-gray-500 xl:hidden">
                    {t("Diajukan")}:
                  </span>
                  {formatDate(locale, item.submittedAt, "Asia/Jakarta")}
                </p>
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${expanded ? statusStyles[item.status] : "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-200"}`}
                  >
                    {expanded && statusIcon}
                    {t(item.status)}
                  </span>
                  {!expanded &&
                    item.status === "Perlu Revisi" &&
                    item.reviewNote && (
                      <p
                        className="mt-1 max-w-40 truncate text-xs text-gray-500 dark:text-gray-400"
                        title={item.reviewNote}
                      >
                        {item.reviewNote}
                      </p>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    title={expanded ? t("Tutup Detail") : t("Lihat Detail")}
                    aria-label={
                      expanded ? t("Tutup Detail") : t("Lihat Detail")
                    }
                    aria-expanded={expanded}
                    aria-controls={detailId}
                    onClick={() => setOpen(expanded ? null : item.id)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  {item.status === "Disetujui" && (
                    <a
                      href={`/api/admin/thesis-logbooks/${item.id}/pdf`}
                      title={t("Unduh PDF")}
                      aria-label={t("Unduh PDF")}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-brand-600 transition hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  )}
                  {item.status === "Menunggu" && (
                    <>
                      <button
                        type="button"
                        title={t("Setujui")}
                        aria-label={t("Setujui")}
                        disabled={busy === item.id}
                        onClick={() => review(item, "Disetujui")}
                        className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        title={t("Minta Revisi")}
                        aria-label={t("Minta Revisi")}
                        disabled={busy === item.id}
                        onClick={() => review(item, "Perlu Revisi")}
                        className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-600 text-white transition hover:bg-red-700 disabled:opacity-50"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {expanded && (
                <div
                  id={detailId}
                  className="border-t border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900 sm:p-5"
                >
                  <div className="grid min-w-0 gap-7 rounded-xl border border-gray-200 p-4 dark:border-gray-700 sm:p-5 lg:grid-cols-2 lg:gap-0">
                    <div className="min-w-0 lg:border-r lg:border-gray-200 lg:pr-7 dark:lg:border-gray-700">
                      <h3 className="mb-4 flex items-center gap-2.5 text-base font-bold text-gray-900 dark:text-white">
                        <FileText className="h-5 w-5 text-brand-500" />
                        {t("Detail Pengajuan")}
                      </h3>
                      <dl className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-white/5 sm:p-5">
                        {[
                          [t("Mahasiswa"), name],
                          ["NIM", item.student.nim],
                          [
                            t("Topik / Judul"),
                            item.snapshot.student.thesisTitle || "—",
                          ],
                          [
                            t("Jumlah Sesi"),
                            `${item.sessionCount} ${t("sesi")}`,
                          ],
                          [
                            t("Diajukan pada"),
                            formatDate(
                              locale,
                              item.submittedAt,
                              "Asia/Jakarta",
                              true,
                            ),
                          ],
                        ].map(([label, value]) => (
                          <div
                            key={label}
                            className="grid min-w-0 gap-1 sm:grid-cols-[145px_minmax(0,1fr)] sm:gap-3"
                          >
                            <dt className="font-medium text-gray-500 dark:text-gray-400">
                              {label}
                            </dt>
                            <dd className="min-w-0 break-words font-semibold text-gray-900 dark:text-gray-100">
                              {value}
                            </dd>
                          </div>
                        ))}
                        <div className="grid gap-1 sm:grid-cols-[145px_minmax(0,1fr)] sm:gap-3">
                          <dt className="font-medium text-gray-500 dark:text-gray-400">
                            {t("Status")}
                          </dt>
                          <dd>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[item.status]}`}
                            >
                              {statusIcon}
                              {detailStatusLabel}
                            </span>
                          </dd>
                        </div>
                      </dl>
                      {item.submissionNote && (
                        <div className="mt-4 rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-700">
                          <p className="font-semibold text-gray-800 dark:text-gray-100">
                            {t("Catatan mahasiswa")}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-gray-600 dark:text-gray-300">
                            {item.submissionNote}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 lg:pl-7">
                      <h3 className="mb-4 flex items-center gap-2.5 text-base font-bold text-gray-900 dark:text-white">
                        <BookOpen className="h-5 w-5 text-brand-500" />
                        {t("Daftar Sesi Bimbingan")}
                      </h3>
                      <ol className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                        {item.snapshot.sessions.map((session, index) => (
                          <li
                            key={`${session.date}-${index}`}
                            className="flex min-w-0 items-start gap-3 rounded-xl border border-gray-200 bg-slate-50/70 p-3 text-sm dark:border-gray-700 dark:bg-white/5"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                              {index + 1}
                            </span>
                            <span className="min-w-0 flex-1 gap-2 sm:flex sm:items-start">
                              <span className="block shrink-0 whitespace-nowrap font-semibold text-gray-900 dark:text-gray-100 sm:w-28">
                                {formatDate(locale, session.date)}
                              </span>
                              <span className="block min-w-0 break-words text-gray-700 dark:text-gray-300">
                                {session.activity}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ol>
                      {item.status === "Menunggu" ? (
                        <div className="mt-5">
                          <label
                            htmlFor={`logbook-note-${item.id}`}
                            className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white"
                          >
                            <SquarePen className="h-4 w-4 text-brand-500" />
                            {t("Catatan admin / revisi")}
                          </label>
                          <textarea
                            id={`logbook-note-${item.id}`}
                            value={notes[item.id] || ""}
                            onChange={(event) => {
                              setNotes((current) => ({
                                ...current,
                                [item.id]: event.target.value,
                              }));
                              if (error[item.id])
                                setError((current) => ({
                                  ...current,
                                  [item.id]: "",
                                }));
                            }}
                            maxLength={500}
                            rows={3}
                            placeholder={t(
                              "Tulis catatan atau revisi untuk mahasiswa...",
                            )}
                            className="w-full resize-y rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                          />
                          <p className="text-right text-xs text-gray-500">
                            {(notes[item.id] || "").length}/500
                          </p>
                          <p className="mt-3 flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-xs font-medium text-gray-700 dark:bg-brand-500/10 dark:text-gray-200">
                            <Info className="h-4 w-4 shrink-0 text-brand-500" />
                            {t("Setujui hanya jika data sesi sudah sesuai.")}
                          </p>
                        </div>
                      ) : item.reviewNote ? (
                        <div className="mt-5 rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-700">
                          <p className="font-semibold text-gray-900 dark:text-white">
                            {t("Catatan admin / revisi")}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-gray-600 dark:text-gray-300">
                            {item.reviewNote}
                          </p>
                        </div>
                      ) : null}
                      {error[item.id] && (
                        <p
                          role="alert"
                          className="mt-3 text-sm font-medium text-red-600 dark:text-red-400"
                        >
                          {error[item.id]}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
