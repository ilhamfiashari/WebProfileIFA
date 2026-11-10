import { StudentPageHeader } from "@/app/(public)/dashboard-mahasiswa/_components/StudentPageHeader";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { getCurrentUser } from "@/lib/userSession";
import { getMyPlagiarismCheck, getMyPlagiarismCheckHistory, getMyThesisProfile } from "@/utils/api";
import {
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock,
  FileText,
  Send,
} from "lucide-react";
import type { DriveStep } from "driver.js";
import { PageTour } from "../_components/PageTour";
import { PlagiarismCheckForm } from "./PlagiarismCheckForm";
import { PlagiarismHistoryTable } from "./PlagiarismHistoryTable";

const PANDUAN_TA_URL = "https://informatika-itera.github.io/panduan-ta/index.html";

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

const TIPS = [
  msg("Gunakan link Google Drive yang dapat diakses oleh dosen pembimbing."),
  msg("Pastikan dokumen sudah dalam bentuk final atau mendekati final."),
  msg("Format yang diterima: PDF (maks. 1MB)."),
  msg("Hasil pengecekan akan dikirim oleh dosen pembimbing melalui sistem atau email."),
  msg("Cek kembali riwayat pengecekan di bawah."),
];

function SubmissionProgress({ stage, t }: { stage: number; t: (source: string) => string }) {
  const steps = [
    [t("Isi Pengajuan"), t("Lengkapi data dan unggah dokumen")],
    [t("Review Dosen"), t("Dosen meninjau hasil Turnitin")],
    [t("Validasi"), t("Hasil disetujui atau direvisi")],
    [t("Surat Terbit"), t("Unduh surat Turnitin tervalidasi")],
  ];
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-5 px-1 pb-2 pt-4 sm:grid-cols-4 sm:gap-x-2">
      {steps.map(([title, detail], index) => {
        const number = index + 1;
        // Stage 4 means the certificate is already available, so it is a
        // completed step too (not merely the currently active one).
        const done = number < stage || (stage === steps.length && number === stage);
        const active = number === stage && !done;
        return (
          <div key={title} className="relative min-w-0 text-center">
            {number < steps.length && (
              <span
                className={`absolute left-[calc(50%+18px)] top-4 hidden h-0.5 w-[calc(100%-36px)] lg:block ${done ? "bg-primary" : "bg-border"}`}
              />
            )}
            <span
              className={`relative z-10 inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${done ? "bg-emerald-500 text-white" : active ? "bg-primary text-primary-foreground ring-4 ring-primary/15" : "bg-muted text-muted-foreground"}`}
            >
              {done ? <Check className="h-4 w-4" strokeWidth={3} /> : number}
            </span>
            <p className={`mt-2 text-sm font-bold ${active ? "text-primary" : "text-foreground"}`}>
              {title}
            </p>
            <p className="mt-0.5 text-xs leading-4 text-muted-foreground">{detail}</p>
          </div>
        );
      })}
    </div>
  );
}

export default async function PlagiarismeCheckPage() {
  const { t } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;

  const [existing, history, profileResponse] = await Promise.all([
    getMyPlagiarismCheck(user.email),
    getMyPlagiarismCheckHistory(user.email),
    getMyThesisProfile(user.email),
  ]);

  const disetujuiCount = history.filter((item) => item.status === "Disetujui").length;
  const menungguCount = history.filter((item) => item.status === "Menunggu").length;
  const stage = existing?.status === "Disetujui" ? 4 : existing ? 2 : 1;
  const profile = profileResponse.profile;

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=plagiarisme-form]",
      popover: {
        title: t("Ajukan Cek Plagiarisme"),
        description: t(
          "Tempel link folder Google Drive TA kamu di sini untuk mengajukan atau memperbarui pengecekan Turnitin.",
        ),
      },
    },
    {
      element: "[data-tour=plagiarisme-riwayat]",
      popover: {
        title: t("Riwayat Pengecekan Plagiarisme"),
        description: t(
          "Semua pengajuan sebelumnya tercatat di sini, lengkap dengan nilai similarity dan status reviewnya.",
        ),
      },
    },
    {
      element: "[data-tour=plagiarisme-syarat]",
      popover: {
        title: t("Syarat Pengajuan"),
        description: t("Pastikan dulu syarat-syarat ini terpenuhi sebelum mengajukan pengecekan."),
      },
    },
    {
      element: "[data-tour=plagiarisme-batas-similarity]",
      popover: {
        title: t("Batas Similarity (Rekomendasi)"),
        description: t(
          "Ini batas similarity yang direkomendasikan — kalau hasil Turnitin kamu di atas ini, kemungkinan akan diminta revisi.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <StudentPageHeader
        title={<>{t("Cek Plagiarisme")}</>}
        description={
          <>
            {t(
              "Ajukan pengecekan Turnitin untuk tugas akhir kamu. Lengkapi data di bawah, dosen pembimbing akan meninjau dan mengirimkan hasilnya.",
            )}
          </>
        }
      />
      <PageTour pageKey="plagiarisme" steps={tourSteps} />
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

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={FileText}
          label={t("Total Pengecekan")}
          value={`${history.length}`}
          caption={t("dari awal pengajuan")}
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
          label={t("Menunggu Hasil")}
          value={`${menungguCount}`}
          caption={t("dokumen")}
          accent="bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-6">
          <div
            className="rounded-2xl border border-border bg-background p-5 shadow-sm"
            data-tour="plagiarisme-form"
          >
            <h2 className="font-heading text-lg font-bold text-foreground">
              {t("Ajukan Cek Plagiarisme")}
            </h2>
            <SubmissionProgress stage={stage} t={t} />
            <div className="mt-3 border-t border-border pt-4">
              <PlagiarismCheckForm existing={existing} thesisTitle={profile?.thesisTitle} />
            </div>
          </div>

          <div
            className="rounded-2xl border border-border bg-background p-5 shadow-sm"
            data-tour="plagiarisme-riwayat"
          >
            <h2 className="flex items-center gap-2 font-heading text-lg text-foreground">
              <Clock className="h-4 w-4 text-primary" />
              {t("Riwayat Pengecekan Plagiarisme")}
            </h2>
            <PlagiarismHistoryTable items={history} />
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 dark:border-sky-800 dark:bg-sky-950/35">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-foreground">
              <Send className="h-4 w-4 text-primary" />
              {t("Alur Pengajuan")}
            </h2>
            <ol className="space-y-4 text-xs text-muted-foreground">
              {[
                t("Ajukan dokumen dan isi data"),
                t("Dosen pembimbing meninjau hasil"),
                t("Persetujuan atau revisi"),
                t("Surat Turnitin diterbitkan"),
              ].map((label, index) => (
                <li key={label} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {index + 1}
                  </span>
                  <span className="pt-1 font-semibold text-foreground">{label}</span>
                </li>
              ))}
            </ol>
          </div>
          <div
            className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/35"
            data-tour="plagiarisme-syarat"
          >
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              {t("Syarat Pengajuan")}
            </h2>
            <ul className="space-y-2.5 text-xs text-foreground">
              {TIPS.slice(0, 3).map((tip) => (
                <li key={tip} className="flex gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  {t(tip)}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950/35">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-foreground">
              <CircleAlert className="h-4 w-4 text-amber-600" />
              {t("Informasi Penting")}
            </h2>
            <p className="text-xs leading-5 text-amber-950 dark:text-amber-100">
              {t(
                "Hasil Turnitin dan surat resmi tersedia setelah dosen mengisi nilai similarity dan menyelesaikan review.",
              )}
            </p>
          </div>
          <div
            className="rounded-2xl border border-border bg-muted/40 p-5"
            data-tour="plagiarisme-batas-similarity"
          >
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
              <BarChart3 className="h-4 w-4 text-primary" />
              {t("Batas Similarity (Rekomendasi)")}
            </h2>
            <p className="text-sm font-medium text-foreground">
              {t("Skripsi/Tugas Akhir : ≤ 25%")}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Batas dapat berbeda sesuai kebijakan program studi.")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
