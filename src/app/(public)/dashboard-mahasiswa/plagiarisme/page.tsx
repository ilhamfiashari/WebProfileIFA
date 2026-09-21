import { BarChart3, BookOpen, CheckCircle2, Clock, FileText, Lightbulb } from "lucide-react";
import { getCurrentUser } from "@/lib/userSession";
import { getMyPlagiarismCheck, getMyPlagiarismCheckHistory } from "@/utils/api";
import { PlagiarismCheckForm } from "./PlagiarismCheckForm";
import { PlagiarismHistoryTable } from "./PlagiarismHistoryTable";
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

const TIPS = [
  msg("Gunakan link Google Drive yang dapat diakses oleh dosen pembimbing."),
  msg("Pastikan dokumen sudah dalam bentuk final atau mendekati final."),
  msg("Format yang diterima: PDF (maks. 1MB)."),
  msg("Hasil pengecekan akan dikirim oleh dosen pembimbing melalui sistem atau email."),
  msg("Cek kembali riwayat pengecekan di bawah."),
];

export default async function PlagiarismeCheckPage() {
  const { t } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;

  const [existing, history] = await Promise.all([
    getMyPlagiarismCheck(user.email),
    getMyPlagiarismCheckHistory(user.email),
  ]);

  const disetujuiCount = history.filter((item) => item.status === "Disetujui").length;
  const menungguCount = history.filter((item) => item.status === "Menunggu").length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl text-foreground">{t("Cek Plagiarisme")}</h1>
          <p className="text-sm text-muted-foreground">
            {t(
              "Ajukan pengecekan Turnitin untuk tugas akhir kamu. Lengkapi data di bawah, dosen pembimbing akan meninjau dan mengirimkan hasilnya.",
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <div>
            <h2 className="mb-3 font-heading text-lg text-foreground">
              {t("Ajukan Cek Plagiarisme")}
            </h2>
            <PlagiarismCheckForm existing={existing} />
          </div>

          <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-heading text-lg text-foreground">
              <Clock className="h-4 w-4 text-primary" />
              {t("Riwayat Pengecekan Plagiarisme")}
            </h2>
            <PlagiarismHistoryTable items={history} />
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-emerald-300/50 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/20">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Lightbulb className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t("Informasi & Tips")}
            </h2>
            <ul className="flex flex-col gap-2.5 text-xs text-foreground">
              {TIPS.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {t(tip)}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-muted/40 p-5">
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
