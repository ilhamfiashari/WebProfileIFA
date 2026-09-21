import { BookOpen, CheckCircle2, Clock, FileText, Info, XCircle } from "lucide-react";
import { getCurrentUser } from "@/lib/userSession";
import { getMyDocuments } from "@/utils/api";
import { DocumentsManager } from "./DocumentsManager";
import { UploadDocumentDialog } from "./UploadDocumentDialog";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";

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

  const disetujuiCount = documents.filter((item) => item.status === "Disetujui").length;
  const menungguCount = documents.filter((item) => item.status === "Menunggu").length;
  const perluRevisiCount = documents.filter((item) => item.status === "Perlu Revisi").length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl text-foreground">{t("Dokumen Tugas Akhir")}</h1>
          <p className="text-sm text-muted-foreground">
            {t(
              "Kelola dan tautkan dokumen TA kamu. Pastikan dokumen sesuai dengan ketentuan yang berlaku.",
            )}
          </p>
        </div>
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

      <div className="flex justify-end">
        <UploadDocumentDialog />
      </div>

      <DocumentsManager items={documents} />

      <div className="rounded-2xl border border-blue-300/50 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-950/20">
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
