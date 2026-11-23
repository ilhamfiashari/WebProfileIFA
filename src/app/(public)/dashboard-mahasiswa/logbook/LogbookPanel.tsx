"use client";

import { StudentPageHeader } from "@/app/(public)/dashboard-mahasiswa/_components/StudentPageHeader";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type {
  MyThesisApprovalLettersSummary,
  MyThesisLogbookSummary,
  MyThesisProfile,
  MyThesisProgress,
  ThesisApprovalLetterType,
} from "@/utils/api";
import {
  BadgeCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Clock3,
  Eye,
  FileDown,
  FileSignature,
  FileText,
  Layers3,
  PenLine,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { DriveStep } from "driver.js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageTour } from "../_components/PageTour";

const APPROVAL_LETTER_META: Record<
  ThesisApprovalLetterType,
  { title: string; description: string }
> = {
  proposal: {
    title: msg("Surat Persetujuan Proposal"),
    description: msg("Buat surat persetujuan untuk mengajukan seminar proposal."),
  },
  sidang: {
    title: msg("Surat Persetujuan Sidang Akhir"),
    description: msg("Buat surat persetujuan untuk mengajukan sidang akhir."),
  },
};

const STATUS_STYLE: Record<string, string> = {
  Menunggu:
    "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800",
  Disetujui:
    "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-800",
  "Perlu Revisi":
    "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/40 dark:text-red-200 dark:ring-red-800",
};

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function Requirement({ ok, title, detail }: { ok: boolean; title: string; detail: string }) {
  const t = useT();
  return (
    <div
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ${ok ? "bg-emerald-50/80 dark:bg-emerald-950/35" : "bg-amber-50/80 dark:bg-amber-950/35"}`}
    >
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${ok ? "bg-emerald-500 text-white" : "bg-amber-400 text-amber-950"}`}
      >
        {ok ? (
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        ) : (
          <CircleAlert className="h-3.5 w-3.5" strokeWidth={2.5} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
      <span
        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ok ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-100" : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100"}`}
      >
        {ok ? "OK" : t("Perlu dilengkapi")}
      </span>
    </div>
  );
}

function FlowStep({
  number,
  title,
  detail,
  state,
  final = false,
}: {
  number: number;
  title: string;
  detail: string;
  state: "done" | "active" | "todo";
  final?: boolean;
}) {
  const done = state === "done";
  return (
    <div className="relative flex min-w-0 flex-col items-center text-center">
      {!final && (
        <span
          className={`absolute left-[calc(50%+18px)] top-4 hidden h-0.5 w-[calc(100%-36px)] lg:block ${done ? "bg-emerald-500" : "bg-border"}`}
        />
      )}
      <span
        className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${done ? "bg-emerald-500 text-white" : state === "active" ? "bg-primary text-primary-foreground ring-4 ring-primary/15" : "bg-muted text-muted-foreground"}`}
      >
        {done ? <Check className="h-4 w-4" strokeWidth={3} /> : number}
      </span>
      <p
        className={`mt-2 text-sm font-bold ${state === "active" ? "text-primary" : "text-foreground"}`}
      >
        {title}
      </p>
      <p className="mt-0.5 max-w-36 text-xs leading-4 text-muted-foreground">{detail}</p>
    </div>
  );
}

function ApprovalLetterCard({
  type,
  eligibility,
  latest,
  locale,
}: {
  type: ThesisApprovalLetterType;
  eligibility: { canIssue: boolean; blockers: string[] };
  latest?: MyThesisApprovalLettersSummary["letters"][number];
  locale: Locale;
}) {
  const t = useT();
  const meta = APPROVAL_LETTER_META[type];
  return (
    <div className="flex flex-col rounded-xl border border-border bg-background p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <FileSignature className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="font-heading text-sm font-bold text-foreground">{t(meta.title)}</h3>
          <p className="text-xs text-muted-foreground">{t(meta.description)}</p>
        </div>
      </div>
      <div className="mt-3 space-y-1.5">
        {eligibility.canIssue ? (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50/80 px-3 py-2 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/35 dark:text-emerald-300">
            <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={3} />
            {t("Semua syarat terpenuhi")}
          </div>
        ) : (
          eligibility.blockers.map((blocker) => (
            <div
              key={blocker}
              className="flex items-start gap-2 rounded-lg bg-amber-50/80 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/35 dark:text-amber-200"
            >
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
              {t(blocker)}
            </div>
          ))
        )}
      </div>
      {latest && (
        <div className="mt-3 flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${STATUS_STYLE[latest.status]}`}
          >
            {t(latest.status)}
          </span>
          <p className="text-xs text-muted-foreground">
            {latest.status === "Disetujui" && latest.approvedAt
              ? t("Disetujui {date}", { date: formatDate(locale, latest.approvedAt) })
              : t("Diajukan {date}", { date: formatDate(locale, latest.submittedAt) })}
          </p>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={`/dashboard-mahasiswa/logbook/persetujuan/${type}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground hover:bg-primary/90"
        >
          <FileSignature className="h-3.5 w-3.5" />
          {t("Buat Surat Persetujuan")}
        </Link>
        {latest?.status === "Disetujui" && (
          <a
            href={`/api/thesis-approval-letters/${latest.id}/pdf`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted"
          >
            <Eye className="h-3.5 w-3.5" />
            {t("Lihat Preview")}
          </a>
        )}
      </div>
    </div>
  );
}

export function LogbookPanel({
  data,
  profile,
  progress,
  approvalLetters,
}: {
  data: MyThesisLogbookSummary;
  profile: MyThesisProfile;
  progress: MyThesisProgress[];
  approvalLetters: MyThesisApprovalLettersSummary | null;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const remaining = Math.max(0, data.minimumSessions - data.progressCount);
  const latest = data.logbooks[0];
  const minimumMet = data.progressCount >= data.minimumSessions;
  const notesMet =
    progress.length > 0 &&
    progress.every((entry) => (entry.notes?.trim().length ?? 0) >= data.minimumNoteLength);
  const titleMet = Boolean(profile.thesisTitle?.trim());
  const allApproved =
    progress.length > 0 && progress.every((entry) => entry.status === "Disetujui");
  const blockerMessage = data.blockers[0];
  const dates = [...progress].map((entry) => entry.date).sort();
  const period = dates.length
    ? `${formatDate(locale, dates[0])} – ${formatDate(locale, dates[dates.length - 1])}`
    : t("Belum ada sesi");
  const flowState =
    latest?.status === "Disetujui" ? 4 : latest?.status === "Menunggu" ? 3 : minimumMet ? 2 : 1;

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
      setNote("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Pengajuan logbook gagal."));
    } finally {
      setBusy(false);
    }
  };

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=logbook-flow]",
      popover: {
        title: t("Alur logbook"),
        description: t(
          "4 tahap logbook: catatan bimbingan terkumpul, kamu ajukan ke dosen, dosen me-review, lalu PDF-nya terbit.",
        ),
      },
    },
    {
      element: "[data-tour=logbook-checklist]",
      popover: {
        title: t("Checklist Validasi Logbook"),
        description: t(
          "Semua syarat di sini harus bertanda centang sebelum kamu bisa mengajukan logbook.",
        ),
      },
    },
    {
      element: "[data-tour=logbook-submit]",
      popover: {
        title: t("Ajukan Logbook ke Dosen"),
        description: t(
          "Setelah semua syarat terpenuhi, ajukan logbook dari sini. Logbook yang sudah diajukan tidak bisa diedit sampai selesai direview.",
        ),
      },
    },
    {
      element: "[data-tour=logbook-approval-letters]",
      popover: {
        title: t("Dokumen Persetujuan"),
        description: t(
          "Kalau sudah memenuhi syarat, buat surat persetujuan proposal atau sidang akhir langsung dari sini.",
        ),
      },
    },
    {
      element: "[data-tour=logbook-riwayat]",
      popover: {
        title: t("Riwayat Pengajuan"),
        description: t(
          "Semua pengajuan logbook yang pernah kamu kirim tercatat di sini, termasuk link unduh PDF setelah disetujui.",
        ),
      },
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 pb-6">
      <StudentPageHeader
        title={<>{t("Logbook Bimbingan")}</>}
        description={
          <>
            {t(
              "Kelola dan ajukan logbook bimbingan Anda. Logbook akan divalidasi oleh dosen dan diterbitkan dalam bentuk PDF setelah disetujui.",
            )}
          </>
        }
      />
      <PageTour pageKey="logbook-bimbingan" steps={tourSteps} />
      <section className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-end">
        <div
          className={`flex w-full min-w-0 items-center gap-3 rounded-xl border px-4 py-3 lg:w-auto ${minimumMet ? "border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/35" : "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/35"}`}
        >
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-full ${minimumMet ? "bg-emerald-500 text-white" : "bg-amber-400 text-amber-950"}`}
          >
            {minimumMet ? (
              <Check className="h-6 w-6" strokeWidth={3} />
            ) : (
              <Clock3 className="h-5 w-5" />
            )}
          </span>
          <div>
            <p
              className={`text-sm font-bold ${minimumMet ? "text-emerald-800 dark:text-emerald-200" : "text-amber-900 dark:text-amber-200"}`}
            >
              {minimumMet ? t("Syarat logbook terpenuhi") : t("Syarat logbook belum terpenuhi")}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {data.progressCount} {t("sesi tercatat")} <span className="mx-1.5">•</span>{" "}
              {t("Minimal {count} sesi diperlukan", { count: data.minimumSessions })}
            </p>
          </div>
        </div>
      </section>

      <section
        className="rounded-xl border border-border bg-background px-4 py-4 shadow-sm sm:px-8"
        data-tour="logbook-flow"
      >
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 pb-1 sm:grid-cols-4 sm:gap-x-2">
          <FlowStep
            number={1}
            title={t("Catatan Bimbingan")}
            detail={t("Sesi bimbingan tercatat dalam riwayat")}
            state={flowState > 1 ? "done" : "active"}
          />
          <FlowStep
            number={2}
            title={t("Ajukan ke Dosen")}
            detail={t("Kirim logbook untuk divalidasi")}
            state={flowState > 2 ? "done" : flowState === 2 ? "active" : "todo"}
          />
          <FlowStep
            number={3}
            title={t("Review Dosen")}
            detail={t("Dosen memeriksa dan menyetujui")}
            state={flowState > 3 ? "done" : flowState === 3 ? "active" : "todo"}
          />
          <FlowStep
            number={4}
            title={t("PDF Terbit")}
            detail={t("Logbook diterbitkan dalam format PDF")}
            state={flowState === 4 ? "done" : "todo"}
            final
          />
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-background p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileText className="h-5 w-5" />
            </span>
            <h2 className="font-heading text-base font-bold text-foreground">
              {t("Ringkasan Logbook")}
            </h2>
          </div>
          <dl className="mt-4 space-y-3 rounded-xl bg-muted/45 p-4 text-sm">
            <div className="grid grid-cols-[24px_minmax(0,1fr)] gap-2 sm:grid-cols-[24px_170px_minmax(0,1fr)]">
              <Users className="h-4 w-4 text-muted-foreground" />
              <dt className="text-muted-foreground">{t("Jumlah sesi bimbingan")}</dt>
              <dd className="col-start-2 min-w-0 font-bold text-foreground sm:col-start-3 sm:row-start-1">
                {data.progressCount} {t("sesi")}
              </dd>
            </div>
            <div className="grid grid-cols-[24px_minmax(0,1fr)] gap-2 sm:grid-cols-[24px_170px_minmax(0,1fr)]">
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
              <dt className="text-muted-foreground">{t("Periode bimbingan")}</dt>
              <dd className="col-start-2 min-w-0 font-semibold text-foreground sm:col-start-3 sm:row-start-1">
                {period}
              </dd>
            </div>
            <div className="grid grid-cols-[24px_minmax(0,1fr)] gap-2 sm:grid-cols-[24px_170px_minmax(0,1fr)]">
              <Layers3 className="h-4 w-4 text-muted-foreground" />
              <dt className="text-muted-foreground">{t("Judul/Topik TA")}</dt>
              <dd className="col-start-2 min-w-0 break-words font-semibold text-foreground sm:col-start-3 sm:row-start-1">
                {profile.thesisTitle || "—"}
              </dd>
            </div>
            <div className="grid grid-cols-[24px_minmax(0,1fr)] gap-2 sm:grid-cols-[24px_170px_minmax(0,1fr)]">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
              <dt className="text-muted-foreground">{t("Status kelayakan")}</dt>
              <dd
                className={`col-start-2 min-w-0 font-bold sm:col-start-3 sm:row-start-1 ${minimumMet ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}`}
              >
                {minimumMet ? t("Memenuhi syarat") : t("Belum memenuhi syarat")}
              </dd>
            </div>
          </dl>
        </div>
        <div
          className="rounded-xl border border-border bg-background p-4 shadow-sm"
          data-tour="logbook-checklist"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ClipboardCheck className="h-5 w-5" />
            </span>
            <h2 className="font-heading text-base font-bold text-foreground">
              {t("Checklist Validasi Logbook")}
            </h2>
          </div>
          <div className="mt-4 space-y-1.5">
            <Requirement
              ok={minimumMet}
              title={t("Minimal sesi bimbingan terpenuhi")}
              detail={t("{count} dari minimal {minimum} sesi", {
                count: data.progressCount,
                minimum: data.minimumSessions,
              })}
            />
            <Requirement
              ok={notesMet}
              title={t("Semua sesi memiliki catatan")}
              detail={
                notesMet
                  ? t("Tidak ada sesi kosong")
                  : t("Lengkapi catatan minimal {count} karakter pada riwayat bimbingan", {
                      count: data.minimumNoteLength,
                    })
              }
            />
            <Requirement
              ok={titleMet}
              title={t("Data Tugas Akhir lengkap")}
              detail={titleMet ? t("Judul TA sudah diisi") : t("Lengkapi judul TA pada profil")}
            />
            <Requirement
              ok={allApproved}
              title={t("Status review sesi")}
              detail={
                allApproved
                  ? t("Semua sesi sudah disetujui")
                  : t("Sebagian sesi masih menunggu review dosen")
              }
            />
          </div>
        </div>
      </section>

      {approvalLetters && (
        <section
          className="rounded-xl border border-border bg-background p-4 shadow-sm"
          data-tour="logbook-approval-letters"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <FileSignature className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-heading text-base font-bold text-foreground">
                  {t("Dokumen Persetujuan")}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "Buat surat persetujuan proposal atau sidang akhir menggunakan data yang sudah Anda isi. Dokumen akan tersimpan otomatis di menu Dokumen Tugas Akhir.",
                  )}
                </p>
              </div>
            </div>
            <Link
              href="/dashboard-mahasiswa/dokumen"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted sm:self-auto"
            >
              {t("Lihat Semua Dokumen")}
            </Link>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <ApprovalLetterCard
              type="proposal"
              eligibility={approvalLetters.eligibility.proposal}
              latest={approvalLetters.letters.find((item) => item.type === "proposal")}
              locale={locale}
            />
            <ApprovalLetterCard
              type="sidang"
              eligibility={approvalLetters.eligibility.sidang}
              latest={approvalLetters.letters.find((item) => item.type === "sidang")}
              locale={locale}
            />
          </div>
        </section>
      )}

      <section className="rounded-xl border border-border bg-background p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <PenLine className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-heading text-base font-bold text-foreground">
              {t("Catatan untuk Dosen (Opsional)")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t(
                "Tambahkan catatan atau informasi tambahan untuk dosen terkait pengajuan logbook ini.",
              )}
            </p>
          </div>
        </div>
        <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_320px]">
          <div>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1000}
              disabled={!data.canSubmit || busy}
              placeholder={t("Contoh: Mohon diperiksa logbook bimbingan saya. Terima kasih.")}
              rows={3}
              className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted"
            />
            {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
          </div>
          <div data-tour="logbook-submit">
            <button
              type="button"
              onClick={submit}
              disabled={!data.canSubmit || busy}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
            >
              <Send className="h-4 w-4" />
              {busy ? t("Mengajukan…") : t("Ajukan Logbook ke Dosen")}
            </button>
            <p className="mt-2 flex gap-2 text-xs leading-4 text-muted-foreground">
              <CircleAlert className="h-4 w-4 shrink-0 text-primary" />
              {data.canSubmit
                ? t(
                    "Setelah diajukan, logbook tidak dapat diedit hingga selesai direview oleh dosen.",
                  )
                : blockerMessage
                  ? t(blockerMessage)
                  : remaining > 0
                    ? t("Tombol aktif setelah {count} sesi bimbingan lagi tercatat.", {
                        count: remaining,
                      })
                    : t("Tunggu hasil review pengajuan logbook yang sedang berjalan.")}
            </p>
          </div>
        </div>
      </section>

      <section
        className="rounded-xl border border-border bg-background p-4 shadow-sm"
        data-tour="logbook-riwayat"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Clock3 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-heading text-base font-bold text-foreground">
              {t("Riwayat Pengajuan")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("Daftar pengajuan logbook yang pernah Anda lakukan.")}
            </p>
          </div>
        </div>
        {data.logbooks.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-border py-7 text-center text-sm text-muted-foreground">
            {t("Belum ada pengajuan logbook.")}
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            {data.logbooks.map((item, index) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-xl border border-border p-3 lg:flex-row lg:items-center"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <FileText className="h-5 w-5" />
                </span>
                <div className="min-w-[10.5rem]">
                  <p className="font-bold text-foreground">
                    {t("LB-")}
                    {new Date(item.submittedAt).getFullYear()}-
                    {String(data.logbooks.length - index).padStart(3, "0")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("Diajukan")} {formatDate(locale, item.submittedAt)}
                  </p>
                </div>
                <div className="grid flex-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="border-l border-border pl-3">
                    <p className="text-muted-foreground">{t("Periode bimbingan")}</p>
                    <p className="mt-0.5 font-semibold text-foreground">{period}</p>
                  </div>
                  <div className="border-l border-border pl-3">
                    <p className="text-muted-foreground">{t("Jumlah sesi")}</p>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {item.sessionCount} {t("sesi")}
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${STATUS_STYLE[item.status]}`}
                >
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {t(item.status)}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => item.reviewNote && window.alert(item.reviewNote)}
                    disabled={!item.reviewNote}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {t("Lihat Detail")}
                  </button>
                  {item.status === "Disetujui" && (
                    <a
                      href={`/api/thesis-logbooks/${item.id}/pdf`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      {t("Unduh PDF")}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {t(
            "PDF tervalidasi memuat QR code yang dapat dipindai untuk memeriksa keaslian dokumen.",
          )}
        </p>
      </section>
    </div>
  );
}
