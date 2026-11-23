"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import type {
  MyPlagiarismCheck,
  MyThesisLogbookSummary,
  MyThesisProfile,
  MyThesisProgress,
} from "@/utils/api";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Info,
  Plus,
  Send,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

// Same "safe" line the plagiarism page uses for its recommendation.
const SIMILARITY_LIMIT = 25;

type CheckState = "ok" | "warn" | "fail";

function formatDate(locale: Locale, value: string, weekday = false) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    ...(weekday ? { weekday: "long" as const } : {}),
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

/** The "Kegiatan" line the PDF prints for a session — kept identical to the
 * backend snapshot so what the student reviews here is what gets printed. */
function activityOf(entry: MyThesisProgress) {
  return [entry.category, entry.notes?.trim()].filter(Boolean).join(" — ") || "-";
}

function Check({ state, title, detail }: { state: CheckState; title: string; detail?: string }) {
  const Icon = state === "ok" ? CheckCircle2 : state === "warn" ? CircleAlert : XCircle;
  const tone =
    state === "ok"
      ? "text-emerald-600 dark:text-emerald-400"
      : state === "warn"
        ? "text-amber-500 dark:text-amber-400"
        : "text-red-600 dark:text-red-400";
  return (
    <li className="flex gap-2.5">
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone}`} strokeWidth={2.25} />
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{title}</p>
        {detail && <p className={`text-xs ${tone}`}>{detail}</p>}
      </div>
    </li>
  );
}

function Step({
  icon: Icon,
  title,
  detail,
  active,
}: {
  icon: React.ElementType;
  title: string;
  detail: string;
  active?: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 flex-1 items-start gap-2 rounded-xl border px-2.5 py-2 ${active ? "border-primary/40 bg-primary/5" : "border-border bg-background"}`}
    >
      <Icon
        className={`mt-0.5 h-4 w-4 shrink-0 ${active ? "text-primary" : "text-muted-foreground"}`}
      />
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-foreground">{title}</p>
        <p className="line-clamp-2 text-[11px] leading-4 text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

export function LogbookSubmitDialog({
  summary,
  profile,
  progress,
  bookedDates,
  plagiarism,
}: {
  summary: MyThesisLogbookSummary | null;
  profile: MyThesisProfile;
  progress: MyThesisProgress[];
  bookedDates: string[];
  plagiarism: MyPlagiarismCheck | null;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const minimumSessions = summary?.minimumSessions ?? 2;
  const minimumNote = summary?.minimumNoteLength ?? 20;
  const sessions = [...progress].sort((a, b) => a.date.localeCompare(b.date));
  const canSubmit = Boolean(summary?.canSubmit);
  const blocker = summary?.blockers?.[0];

  const shortNotes = sessions.filter(
    (entry) => (entry.notes?.trim().length ?? 0) < minimumNote,
  ).length;
  const booked = new Set(bookedDates);
  const offSchedule = sessions.filter((entry) => !booked.has(entry.date.slice(0, 10))).length;
  const unreviewed = sessions.filter((entry) => entry.status !== "Disetujui").length;
  const pending = summary?.logbooks.some((item) => item.status === "Menunggu") ?? false;
  const period = sessions.length
    ? `${formatDate(locale, sessions[0].date)} – ${formatDate(locale, sessions[sessions.length - 1].date)}`
    : "-";
  const reviewedCheck = plagiarism?.similarityPercent != null ? plagiarism : null;

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/thesis-logbooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionNote: note.trim() || undefined }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(t(body?.message || "Pengajuan logbook gagal."));
      setSubmitted(true);
      setNote("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Pengajuan logbook gagal."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
      <div className="flex flex-wrap gap-2">
        <a
          href="#catat-progress"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3.5 text-sm font-semibold text-foreground transition hover:bg-muted"
        >
          <Plus className="h-4 w-4" />
          {t("Catat Logbook (Draft)")}
        </a>
        <Dialog.Root
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) {
              setError("");
              setSubmitted(false);
            }
          }}
        >
          <Dialog.Trigger asChild>
            <button
              type="button"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
            >
              <Send className="h-4 w-4" />
              {t("Ajukan Logbook Bimbingan")}
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
            <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-3xl border border-border bg-background shadow-2xl">
              <div className="flex items-start gap-4 px-5 pb-4 pt-5 sm:px-6">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Send className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="font-heading text-xl font-bold text-foreground">
                    {t("Ajukan Logbook Bimbingan")}
                  </Dialog.Title>
                  <Dialog.Description className="mt-0.5 text-sm text-muted-foreground">
                    {t(
                      "Kirim kartu kendali bimbingan ini ke dosen pembimbing untuk divalidasi dan disetujui.",
                    )}
                  </Dialog.Description>
                </div>
                <Dialog.Close
                  aria-label={t("Tutup")}
                  className="rounded-full p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <X className="h-5 w-5" />
                </Dialog.Close>
              </div>

              {submitted ? (
                <div className="flex flex-col items-center gap-3 px-6 pb-8 pt-4 text-center">
                  <CheckCircle2 className="h-14 w-14 text-emerald-500" />
                  <p className="text-lg font-bold text-foreground">
                    {t("Logbook berhasil diajukan")}
                  </p>
                  <p className="max-w-md text-sm text-muted-foreground">
                    {t(
                      "Dosen pembimbing akan meninjau logbook kamu. PDF kartu kendali dengan QR tervalidasi bisa diunduh di menu Logbook setelah disetujui.",
                    )}
                  </p>
                  <Link
                    href="/dashboard-mahasiswa/logbook"
                    className="mt-2 inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    {t("Lihat status di menu Logbook")}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <>
                  <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto px-5 pb-4 sm:px-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                    <section className="min-w-0 overflow-hidden rounded-2xl border border-border">
                      <h3 className="border-b border-border bg-muted/50 px-4 py-3 text-sm font-semibold text-foreground">
                        {t("Ringkasan Logbook yang Diajukan")}
                      </h3>
                      <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-2.5 px-4 py-4 text-sm sm:grid-cols-[140px_minmax(0,1fr)]">
                        <dt className="text-muted-foreground">{t("Nama")}</dt>
                        <dd className="font-medium text-foreground">{profile.name || "-"}</dd>
                        <dt className="text-muted-foreground">{t("NIM")}</dt>
                        <dd className="font-medium text-foreground">{profile.nim}</dd>
                        <dt className="text-muted-foreground">{t("Judul TA")}</dt>
                        <dd className="break-words font-medium text-foreground">
                          {profile.thesisTitle || "-"}
                        </dd>
                        <dt className="text-muted-foreground">{t("Jumlah Sesi")}</dt>
                        <dd className="font-medium text-foreground">
                          {t("{count} sesi", { count: sessions.length })}
                        </dd>
                        <dt className="text-muted-foreground">{t("Periode")}</dt>
                        <dd className="font-medium text-foreground">{period}</dd>
                      </dl>
                      <div className="border-t border-border px-4 py-3">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {t("Kegiatan yang akan dicetak")}
                        </p>
                        <div className="max-h-52 overflow-y-auto rounded-xl border border-border">
                          <table className="w-full text-left text-xs">
                            <thead className="sticky top-0 bg-muted text-muted-foreground">
                              <tr>
                                <th className="w-9 px-2.5 py-2 font-semibold">{t("No.")}</th>
                                <th className="w-40 px-2.5 py-2 font-semibold">
                                  {t("Hari / Tanggal")}
                                </th>
                                <th className="px-2.5 py-2 font-semibold">{t("Kegiatan")}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {sessions.map((entry, index) => (
                                <tr key={entry.id} className="align-top">
                                  <td className="px-2.5 py-2 text-muted-foreground">
                                    {index + 1}.
                                  </td>
                                  <td className="px-2.5 py-2 text-foreground">
                                    {formatDate(locale, entry.date, true)}
                                  </td>
                                  <td className="px-2.5 py-2 text-foreground">
                                    {activityOf(entry)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                      <label className="block border-t border-border px-4 py-3">
                        <span className="text-xs font-semibold text-muted-foreground">
                          {t("Catatan untuk dosen (opsional)")}
                        </span>
                        <textarea
                          value={note}
                          onChange={(event) => setNote(event.target.value)}
                          maxLength={1000}
                          rows={2}
                          placeholder={t(
                            "Contoh: Mohon diperiksa logbook bimbingan saya. Terima kasih.",
                          )}
                          className="mt-1.5 w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                        />
                      </label>
                    </section>

                    <section className="flex min-w-0 flex-col gap-3">
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
                        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
                          <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                          {t("Validasi sebelum diajukan")}
                        </h3>
                        <ul className="flex flex-col gap-3">
                          <Check
                            state={sessions.length >= minimumSessions ? "ok" : "fail"}
                            title={t("Minimal {count} sesi bimbingan tercatat", {
                              count: minimumSessions,
                            })}
                            detail={t("Saat ini: {count} sesi", { count: sessions.length })}
                          />
                          <Check
                            state={offSchedule === 0 ? "ok" : "warn"}
                            title={t("Tanggal bimbingan sesuai jadwal")}
                            detail={
                              offSchedule === 0
                                ? undefined
                                : t("{count} sesi di luar jadwal yang terdaftar", {
                                    count: offSchedule,
                                  })
                            }
                          />
                          <Check
                            state={profile.thesisTitle?.trim() ? "ok" : "fail"}
                            title={t("Judul tugas akhir terisi")}
                            detail={
                              profile.thesisTitle?.trim()
                                ? undefined
                                : t("Lengkapi judul TA di menu Profil")
                            }
                          />
                          <Check
                            state={shortNotes === 0 && sessions.length > 0 ? "ok" : "fail"}
                            title={t("Catatan kegiatan minimal {count} karakter", {
                              count: minimumNote,
                            })}
                            detail={
                              shortNotes === 0
                                ? t("Semua sesi terisi lengkap")
                                : t("{count} sesi perlu dilengkapi", { count: shortNotes })
                            }
                          />
                          <Check
                            state={unreviewed === 0 ? "ok" : "warn"}
                            title={t("Sesi sudah direview dosen")}
                            detail={
                              unreviewed === 0
                                ? undefined
                                : t("{count} sesi masih menunggu review", { count: unreviewed })
                            }
                          />
                          <Check
                            state={
                              !reviewedCheck
                                ? "warn"
                                : (reviewedCheck.similarityPercent ?? 0) <= SIMILARITY_LIMIT
                                  ? "ok"
                                  : "warn"
                            }
                            title={t("Tidak mengandung plagiarisme tinggi")}
                            detail={
                              reviewedCheck
                                ? t("Hasil cek: {percent}%", {
                                    percent: reviewedCheck.similarityPercent ?? 0,
                                  })
                                : t("Belum ada hasil cek plagiarisme")
                            }
                          />
                          <Check
                            state={pending ? "fail" : "ok"}
                            title={t("Tidak ada pengajuan yang masih menunggu")}
                          />
                        </ul>
                      </div>
                      <p className="flex gap-2.5 rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs leading-5 text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
                        <Info className="mt-0.5 h-4 w-4 shrink-0" />
                        {t(
                          "Setelah diajukan, dosen pembimbing akan meninjau catatan dan dokumen. Kamu tidak bisa mengajukan logbook baru sampai dosen memberikan persetujuan atau meminta revisi.",
                        )}
                      </p>
                      {!canSubmit && (
                        <p className="flex gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs font-medium leading-5 text-amber-900 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-200">
                          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                          {blocker
                            ? t(blocker)
                            : summary
                              ? t("Lengkapi semua syarat bertanda silang di atas sebelum mengirim.")
                              : t("Status logbook belum dapat dimuat.")}
                        </p>
                      )}
                    </section>
                  </div>

                  <div className="flex flex-col gap-3 border-t border-border px-5 py-4 sm:px-6 lg:flex-row lg:items-center">
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        className="order-3 h-12 rounded-xl border border-border px-6 text-sm font-semibold text-foreground transition hover:bg-muted lg:order-1"
                      >
                        {t("Batal")}
                      </button>
                    </Dialog.Close>
                    <div className="order-1 flex min-w-0 flex-1 items-center gap-1.5 lg:order-2">
                      <Step
                        icon={Send}
                        title={t("Diajukan Mahasiswa")}
                        detail={formatDate(locale, new Date().toISOString())}
                        active
                      />
                      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <Step
                        icon={Clock3}
                        title={t("Dalam Review Dosen")}
                        detail={t("Dosen meninjau logbook dan dokumen")}
                      />
                      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <Step
                        icon={CheckCircle2}
                        title={t("Disetujui Dosen")}
                        detail={t("Logbook tercatat resmi")}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={submit}
                      disabled={!canSubmit || busy}
                      className="order-2 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground lg:order-3"
                    >
                      <Send className="h-4 w-4" />
                      {busy ? t("Mengirim…") : t("Kirim ke Dosen Pembimbing")}
                    </button>
                  </div>
                  {error && (
                    <p className="-mt-2 px-6 pb-4 text-sm text-red-600 dark:text-red-400">
                      {error}
                    </p>
                  )}
                </>
              )}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
      {!canSubmit && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground sm:max-w-sm sm:text-right">
          <Info className="h-3.5 w-3.5 shrink-0" />
          {blocker
            ? t(blocker)
            : summary
              ? t("Ajukan logbook aktif setelah minimal {count} sesi bimbingan tercatat.", {
                  count: minimumSessions,
                })
              : t("Status logbook belum dapat dimuat.")}
        </p>
      )}
    </div>
  );
}
