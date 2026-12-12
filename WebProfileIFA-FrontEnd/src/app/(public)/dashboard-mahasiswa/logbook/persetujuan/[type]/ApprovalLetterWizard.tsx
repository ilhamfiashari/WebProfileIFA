"use client";

import { StudentPageHeader } from "@/app/(public)/dashboard-mahasiswa/_components/StudentPageHeader";

import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import type {
  MyThesisApprovalLetter,
  MyThesisProfile,
  ThesisApprovalLetterType,
} from "@/utils/api";
import {
  Building2,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Download,
  FileSignature,
  FileText,
  Loader2,
  Maximize2,
  User,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const TYPE_TOGGLE_LABEL: Record<ThesisApprovalLetterType, string> = {
  proposal: msg("Persetujuan Seminar Proposal"),
  sidang: msg("Persetujuan Sidang Akhir"),
};
const TYPE_SUBJECT: Record<ThesisApprovalLetterType, string> = {
  proposal: msg("seminar proposal"),
  sidang: msg("sidang akhir"),
};
const TYPE_DOWNLOAD_NAME: Record<ThesisApprovalLetterType, string> = {
  proposal: "surat-persetujuan-proposal.pdf",
  sidang: "surat-persetujuan-sidang.pdf",
};

// Single-advisor, single-program system: these two fields are fixed facts of
// the institution's form, not per-student data, so there is nothing to fetch.
const PROGRAM_STUDI = "Teknik Informatika";
const PEMBIMBING_I = "Ilham Firman Ashari, S.Kom., M.T.";

const STATUS_BADGE: Record<MyThesisApprovalLetter["status"], string> = {
  Menunggu:
    "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800",
  Disetujui:
    "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-800",
  "Perlu Revisi":
    "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/40 dark:text-red-200 dark:ring-red-800",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function Field({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2.5 py-1.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="w-40 shrink-0 text-sm text-muted-foreground">{label}</span>
      <span className="min-w-0 flex-1 text-sm font-semibold break-words text-foreground">
        {value}
      </span>
    </div>
  );
}

function Requirement({
  ok,
  title,
  detail,
  action,
}: {
  ok: boolean;
  title: string;
  detail: string;
  action?: { href: string; label: string };
}) {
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
      {!ok && action ? (
        <Link
          href={action.href}
          className="shrink-0 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-600"
        >
          {action.label}
        </Link>
      ) : (
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${ok ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-100" : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100"}`}
        >
          {ok ? "OK" : t("Perlu dilengkapi")}
        </span>
      )}
    </div>
  );
}

export function ApprovalLetterWizard({
  type,
  profile,
  eligibility,
  latest,
  sessionCount,
  minimumSessions,
}: {
  type: ThesisApprovalLetterType;
  profile: MyThesisProfile;
  eligibility: { canIssue: boolean; blockers: string[] };
  latest: MyThesisApprovalLetter | null;
  sessionCount: number;
  minimumSessions: number;
}) {
  const t = useT();
  const router = useRouter();
  const [note, setNote] = useState("");
  const [previewLoading, setPreviewLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [draftSaved, setDraftSaved] = useState(false);
  const draftKey = `persetujuan-draft:${type}`;
  // Same-origin GET: the <iframe> below loads this URL directly (no client
  // fetch/blob step), the same way the admin Perwalian preview modal points
  // straight at its own route — a blob: URL built from a fetch response is
  // blocked by the frame-src CSP directive, which only allows same-origin
  // page URLs, not blob:.
  const previewUrl = eligibility.canIssue
    ? `/api/thesis-approval-letters/preview?type=${type}`
    : null;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(draftKey);
      if (saved) setNote(saved);
    } catch {
      // Private browsing / blocked storage: the form still works without a draft.
    }
  }, [draftKey]);

  useEffect(() => {
    setPreviewLoading(Boolean(previewUrl));
  }, [previewUrl]);

  const saveDraft = () => {
    try {
      window.localStorage.setItem(draftKey, note);
      setDraftSaved(true);
      setTimeout(() => setDraftSaved(false), 2000);
    } catch {
      // Nothing to persist to if storage is blocked; the note stays in the form.
    }
  };

  const submit = async () => {
    setSubmitting(true);
    setSubmitError("");
    try {
      const response = await fetch("/api/thesis-approval-letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, submissionNote: note.trim() || undefined }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(t(body?.message || "Surat persetujuan gagal diajukan."));
      try {
        window.localStorage.removeItem(draftKey);
      } catch {
        // Best-effort cleanup only.
      }
      router.refresh();
    } catch (caught) {
      setSubmitError(
        caught instanceof Error ? caught.message : t("Surat persetujuan gagal diajukan."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const requirements = [
    {
      ok: Boolean(profile.name?.trim() && profile.thesisTitle?.trim()),
      title: t("Data mahasiswa lengkap"),
      detail: t("Data diri mahasiswa sudah terisi"),
    },
    {
      ok: true,
      title: t("Data pembimbing tersedia"),
      detail: t("Pembimbing tugas akhir sudah ditentukan"),
    },
    type === "proposal"
      ? {
          ok: sessionCount >= minimumSessions,
          title: t("Syarat logbook terpenuhi"),
          detail: t("{count} dari minimal {minimum} sesi bimbingan", {
            count: sessionCount,
            minimum: minimumSessions,
          }),
        }
      : {
          ok: profile.proposalSeminarDone,
          title: t("Seminar proposal selesai"),
          detail: profile.proposalSeminarDone
            ? t("Seminar proposal sudah dilaksanakan")
            : t("Seminar proposal belum dilaksanakan"),
        },
    {
      ok: profile.hasSignature,
      title: t("Tanda tangan tersedia"),
      detail: profile.hasSignature
        ? t("Tanda tangan akan dibubuhkan otomatis pada surat")
        : t("Belum ada tanda tangan tersimpan di profil"),
      action: profile.hasSignature
        ? undefined
        : { href: "/dashboard-mahasiswa/profil", label: t("Lengkapi di Profil") },
    },
  ];

  const minimumMet = sessionCount >= minimumSessions;
  const alreadyApproved = latest?.status === "Disetujui";
  const canSubmit = eligibility.canIssue && !submitting && !alreadyApproved;
  // Steps before this one are shown done; this one is the active circle.
  // Once the dosen has decided, all three read as done — there's nothing
  // left to do, not a step still "in progress".
  const completedSteps = alreadyApproved ? 3 : latest?.status === "Menunggu" ? 2 : 1;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 pb-6">
      <StudentPageHeader
        title={<>{t("Logbook dan Persetujuan Seminar")}</>}
        description={
          <>
            {t(
              "Periksa data, preview surat, dan terbitkan dokumen persetujuan {subject} berdasarkan data bimbingan Anda.",
              { subject: t(TYPE_SUBJECT[type]) },
            )}
          </>
        }
      />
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
              {sessionCount} {t("sesi tercatat")} <span className="mx-1.5">•</span>{" "}
              {t("Minimal {count} sesi diperlukan", { count: minimumSessions })}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-background px-4 py-4 shadow-sm sm:px-8">
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["1", t("Data & Syarat"), t("Periksa data diri dan data bimbingan")],
              ["2", t("Preview Surat"), t("Tinjau isi surat sebelum diterbitkan")],
              ["3", t("Terbitkan PDF"), t("Ajukan dokumen persetujuan untuk divalidasi dosen")],
            ] as const
          ).map(([number, title, detail], index) => {
            const done = index < completedSteps;
            const active = index === completedSteps;
            const final = index === 2;
            return (
              <div key={number} className="relative flex flex-col items-center text-center">
                {!final && (
                  <span
                    className={`absolute left-[calc(50%+18px)] top-4 hidden h-0.5 w-[calc(100%-36px)] sm:block ${done ? "bg-emerald-500" : "bg-border"}`}
                  />
                )}
                <span
                  className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${done ? "bg-emerald-500 text-white" : active ? "bg-primary text-primary-foreground ring-4 ring-primary/15" : "bg-muted text-muted-foreground"}`}
                >
                  {done ? <Check className="h-4 w-4" strokeWidth={3} /> : number}
                </span>
                <p
                  className={`mt-2 text-sm font-bold ${active ? "text-primary" : "text-foreground"}`}
                >
                  {title}
                </p>
                <p className="mt-0.5 max-w-44 text-xs leading-4 text-muted-foreground">{detail}</p>
              </div>
            );
          })}
        </div>
      </section>

      {latest && (
        <section
          className={`flex flex-col gap-2 rounded-xl border p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between ${latest.status === "Disetujui" ? "border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/35" : latest.status === "Perlu Revisi" ? "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/35" : "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/35"}`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${STATUS_BADGE[latest.status]}`}
            >
              {latest.status === "Disetujui" ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : latest.status === "Perlu Revisi" ? (
                <CircleAlert className="h-3.5 w-3.5" />
              ) : (
                <Clock3 className="h-3.5 w-3.5" />
              )}
              {t(latest.status)}
            </span>
            <div className="min-w-0 text-sm">
              {latest.status === "Menunggu" && (
                <p className="text-amber-900 dark:text-amber-100">
                  {t("Pengajuan terakhir Anda sedang menunggu validasi dosen pembimbing.")}
                </p>
              )}
              {latest.status === "Perlu Revisi" && (
                <>
                  <p className="font-semibold text-red-900 dark:text-red-100">
                    {t("Dosen meminta revisi untuk pengajuan terakhir.")}
                  </p>
                  {latest.reviewNote && (
                    <p className="mt-0.5 text-red-800 dark:text-red-200">{latest.reviewNote}</p>
                  )}
                </>
              )}
              {latest.status === "Disetujui" && latest.approvedAt && (
                <p className="text-emerald-900 dark:text-emerald-100">
                  {t("Disetujui pada {date} — dokumen siap diunduh.", {
                    date: formatDate(latest.approvedAt),
                  })}
                </p>
              )}
            </div>
          </div>
          {latest.status === "Disetujui" && (
            <a
              href={`/api/thesis-approval-letters/${latest.id}/pdf`}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" />
              {t("Unduh PDF")}
            </a>
          )}
        </section>
      )}

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-border bg-background p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground">{t("Jenis Dokumen")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(["proposal", "sidang"] as ThesisApprovalLetterType[]).map((option) => (
                <Link
                  key={option}
                  href={`/dashboard-mahasiswa/logbook/persetujuan/${option}`}
                  className={`rounded-lg px-3 py-2.5 text-center text-xs font-bold transition ${option === type ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}
                >
                  {t(TYPE_TOGGLE_LABEL[option])}
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background p-4 shadow-sm">
            <div className="mb-1 flex items-center gap-2.5">
              <FileSignature className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground">{t("Data Surat")}</h2>
            </div>
            <div className="mt-2 divide-y divide-border/70">
              <Field icon={User} label={t("Nama")} value={profile.name || "—"} />
              <Field icon={FileText} label="NIM" value={profile.nim} />
              <Field icon={Building2} label={t("Program Studi")} value={PROGRAM_STUDI} />
              <Field
                icon={FileText}
                label={t("Judul Tugas Akhir")}
                value={profile.thesisTitle || "—"}
              />
              <Field icon={Users} label={t("Pembimbing Tugas Akhir I")} value={PEMBIMBING_I} />
              <Field icon={Users} label={t("Pembimbing Tugas Akhir II")} value="-" />
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground">{t("Checklist Persyaratan")}</h2>
            </div>
            <div className="space-y-1.5">
              {requirements.map((item) => (
                <Requirement
                  key={item.title}
                  ok={item.ok}
                  title={item.title}
                  detail={item.detail}
                  action={item.action}
                />
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background p-4 shadow-sm">
            <div className="mb-1 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <FileSignature className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-bold text-foreground">
                  {t("Catatan Tambahan (Opsional)")}
                </h2>
              </div>
              {draftSaved && (
                <span className="text-xs font-semibold text-emerald-600">
                  {t("Draft tersimpan")}
                </span>
              )}
            </div>
            <p className="mb-2 text-xs text-muted-foreground">
              {t("Tambahkan catatan jika diperlukan untuk ditampilkan pada surat.")}
            </p>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value.slice(0, 500))}
              maxLength={500}
              rows={3}
              placeholder={t("Contoh: Mohon diproses. Terima kasih.")}
              className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
            <p className="mt-1 text-right text-xs text-muted-foreground">
              {note.length}/500 {t("karakter")}
            </p>
          </div>

          {submitError && <p className="text-sm text-red-600">{submitError}</p>}

          <div className="flex flex-wrap gap-2">
            <Link
              href="/dashboard-mahasiswa/logbook"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              {t("Kembali ke Logbook")}
            </Link>
            <button
              type="button"
              onClick={saveDraft}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              {t("Simpan Draft")}
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={!canSubmit}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
            >
              <FileSignature className="h-4 w-4" />
              {submitting
                ? t("Mengajukan…")
                : alreadyApproved
                  ? t("Sudah Disetujui")
                  : t("Ajukan Surat Persetujuan")}
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-background shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-primary" />
              <div>
                <h2 className="text-sm font-bold text-foreground">{t("Preview Surat")}</h2>
                <p className="text-xs text-muted-foreground">
                  {t("Berikut adalah pratinjau surat {type} dengan data Anda.", {
                    type: t(TYPE_SUBJECT[type]),
                  })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!previewLoading && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${eligibility.canIssue ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-800" : "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800"}`}
                >
                  {eligibility.canIssue ? (
                    <Check className="h-3 w-3" strokeWidth={3} />
                  ) : (
                    <Clock3 className="h-3 w-3" />
                  )}
                  {eligibility.canIssue ? t("Siap diterbitkan") : t("Belum siap")}
                </span>
              )}
              <button
                type="button"
                title={t("Fullscreen")}
                onClick={() =>
                  previewUrl && window.open(previewUrl, "_blank", "noopener,noreferrer")
                }
                disabled={!previewUrl}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
              <a
                href={previewUrl ?? undefined}
                download={previewUrl ? TYPE_DOWNLOAD_NAME[type] : undefined}
                title={t("Unduh")}
                aria-disabled={!previewUrl}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground hover:bg-muted ${!previewUrl ? "pointer-events-none opacity-50" : ""}`}
              >
                <Download className="h-4 w-4" />
              </a>
            </div>
          </div>
          <div className="bg-muted/30">
            {!previewUrl && (
              <div className="flex h-[70vh] flex-col items-center justify-center gap-2 px-6 text-center text-sm text-muted-foreground">
                <CircleAlert className="h-6 w-6" />
                {t("Lengkapi syarat pengajuan untuk melihat pratinjau surat.")}
              </div>
            )}
            {previewUrl && (
              <>
                {previewLoading && (
                  <div className="flex h-[70vh] items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {t("Membuat pratinjau…")}
                  </div>
                )}
                <iframe
                  src={previewUrl}
                  title={t("Pratinjau surat persetujuan")}
                  onLoad={() => setPreviewLoading(false)}
                  className={`h-[70vh] w-full ${previewLoading ? "hidden" : ""}`}
                />
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
