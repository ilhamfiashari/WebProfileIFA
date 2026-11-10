import { StudentPageHeader } from "@/app/(public)/dashboard-mahasiswa/_components/StudentPageHeader";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FileDown,
  FileSignature,
  FileText,
  Info,
  XCircle,
} from "lucide-react";
import { getCurrentUser } from "@/lib/userSession";
import {
  getMyDocuments,
  getMyThesisApprovalLetters,
  type MyThesisApprovalLetter,
  type ThesisApprovalLetterType,
} from "@/utils/api";
import type { DriveStep } from "driver.js";
import { PageTour } from "../_components/PageTour";
import { DocumentsManager } from "./DocumentsManager";
import { UploadDocumentDialog } from "./UploadDocumentDialog";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";

const APPROVAL_LETTER_TITLE: Record<ThesisApprovalLetterType, string> = {
  proposal: msg("Surat Persetujuan Seminar Proposal"),
  sidang: msg("Surat Persetujuan Sidang Akhir"),
};

const APPROVAL_LETTER_STATUS_STYLE: Record<MyThesisApprovalLetter["status"], string> = {
  Menunggu:
    "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800",
  Disetujui:
    "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-800",
  "Perlu Revisi":
    "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/40 dark:text-red-200 dark:ring-red-800",
};

const PANDUAN_TA_URL = "https://informatika-itera.github.io/panduan-ta/index.html";

function formatLongDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function StatCard({
  icon: Icon,
  label,
  value,
  caption,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  caption: string;
  accent: string;
}) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-border bg-background p-5 shadow-sm">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${accent}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-xl font-semibold text-foreground">{value}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{caption}</p>
      </div>
    </div>
  );
}

const KETENTUAN = [
  msg("Gunakan link Google Drive yang dapat diakses oleh dosen pembimbing (bukan private)."),
  msg("Beri nama file yang jelas dan sesuai dengan isi dokumen."),
  msg("Pastikan dokumen sudah sesuai dengan template dan pedoman penulisan TA."),
  msg("Status dokumen akan diperbarui oleh dosen pembimbing setelah dilakukan review."),
];

export default async function DokumenTugasAkhirPage() {
  const { t } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;

  const documents = await getMyDocuments(user.email);
  const approvalLetters = await getMyThesisApprovalLetters(user.email);

  const disetujuiCount = documents.filter((item) => item.status === "Disetujui").length;
  const menungguCount = documents.filter((item) => item.status === "Menunggu").length;
  const perluRevisiCount = documents.filter((item) => item.status === "Perlu Revisi").length;

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=dokumen-upload]",
      popover: {
        title: t("Unggah dokumen baru"),
        description: t(
          "Tambahkan dokumen TA baru lewat link Google Drive, lalu pilih kategori bab yang sesuai.",
        ),
      },
    },
    {
      element: "[data-tour=dokumen-manager]",
      popover: {
        title: t("Daftar dan riwayat dokumen"),
        description: t(
          "Filter dokumen per bab di sini, lalu klik salah satu baris untuk melihat detail dan riwayat revisinya di panel sebelah.",
        ),
      },
    },
    {
      element: "[data-tour=dokumen-surat-persetujuan]",
      popover: {
        title: t("Surat Persetujuan Terbitan"),
        description: t(
          "Surat persetujuan proposal atau sidang yang sudah terbit bisa diunduh sebagai PDF dari sini.",
        ),
      },
    },
    {
      element: "[data-tour=dokumen-ketentuan]",
      popover: {
        title: t("Ketentuan Dokumen TA"),
        description: t(
          "Baca dulu ketentuan ini sebelum mengunggah, supaya dokumen tidak perlu diajukan ulang.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <StudentPageHeader
        title={<>{t("Dokumen Tugas Akhir")}</>}
        description={
          <>
            {t(
              "Kelola dan tautkan dokumen TA kamu. Pastikan dokumen sesuai dengan ketentuan yang berlaku.",
            )}
          </>
        }
      />
      <PageTour pageKey="dokumen-ta" steps={tourSteps} />
      <div className="flex flex-wrap items-start justify-end gap-3">
        <a
          href={PANDUAN_TA_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-accent"
        >
          <BookOpen className="h-4 w-4" />
          {t("Lihat Panduan")}
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard
          icon={FileText}
          label={t("Total Dokumen")}
          value={`${documents.length}`}
          caption={t("dari semua tahapan")}
          accent="bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
        />
        <StatCard
          icon={CheckCircle2}
          label={t("Disetujui")}
          value={`${disetujuiCount}`}
          caption={t("dokumen")}
          accent="bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
        />
        <StatCard
          icon={Clock}
          label={t("Menunggu")}
          value={`${menungguCount}`}
          caption={t("dokumen")}
          accent="bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400"
        />
        <StatCard
          icon={XCircle}
          label={t("Perlu Revisi")}
          value={`${perluRevisiCount}`}
          caption={t("dokumen")}
          accent="bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400"
        />
      </div>

      <div className="flex justify-end" data-tour="dokumen-upload">
        <UploadDocumentDialog />
      </div>

      <div data-tour="dokumen-manager">
        <DocumentsManager items={documents} />
      </div>

      {approvalLetters && approvalLetters.letters.length > 0 && (
        <div
          className="rounded-2xl border border-border bg-background p-5 shadow-sm"
          data-tour="dokumen-surat-persetujuan"
        >
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
            <FileSignature className="h-4 w-4 text-primary" />
            {t("Surat Persetujuan Terbitan")}
          </h2>
          <div className="flex flex-col gap-2">
            {approvalLetters.letters.map((letter) => (
              <div
                key={letter.id}
                className="flex flex-col gap-2 rounded-xl border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <FileSignature className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">
                        {t(APPROVAL_LETTER_TITLE[letter.type])}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${APPROVAL_LETTER_STATUS_STYLE[letter.status]}`}
                      >
                        {t(letter.status)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {letter.status === "Disetujui" && letter.approvedAt
                        ? t("Disetujui {date}", { date: formatLongDate(letter.approvedAt) })
                        : t("Diajukan {date}", { date: formatLongDate(letter.submittedAt) })}
                    </p>
                  </div>
                </div>
                {letter.status === "Disetujui" ? (
                  <a
                    href={`/api/thesis-approval-letters/${letter.id}/pdf`}
                    className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted sm:self-auto"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    {t("Unduh PDF")}
                  </a>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {letter.status === "Menunggu"
                      ? t("Menunggu validasi dosen")
                      : t("Perlu diajukan ulang")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div
        className="rounded-2xl border border-blue-300/50 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-950/20"
        data-tour="dokumen-ketentuan"
      >
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          {t("Ketentuan Dokumen TA")}
        </h2>
        <ul className="flex flex-col gap-2 text-xs text-foreground">
          {KETENTUAN.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400" />
              {t(item)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
