import { StudentPageHeader } from "@/app/(public)/dashboard-mahasiswa/_components/StudentPageHeader";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Headphones,
  Info,
  Mail,
  MessageSquare,
} from "lucide-react";
import { getCurrentUser } from "@/lib/userSession";
import { getMyFeedbackReports } from "@/utils/api";
import type { DriveStep } from "driver.js";
import { PageTour } from "../_components/PageTour";
import { FeedbackHistoryTable } from "./FeedbackHistoryTable";
import { LaporForm } from "./LaporForm";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";

const ADMIN_EMAIL = "firman.ashari@if.itera.ac.id";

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
  msg("Gunakan deskripsi yang jelas dan lengkap."),
  msg("Sertakan tangkapan layar (screenshot) jika ada."),
  "Jangan mencantumkan data sensitif (password, NIM orang lain, dll).",
  msg("Laporan kamu akan diproses secepatnya."),
];

export default async function LaporPage() {
  const { t } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;

  const history = await getMyFeedbackReports(user.email);
  const selesaiCount = history.filter((item) => item.status === "Selesai").length;
  const ditinjauCount = history.filter((item) => item.status === "Ditinjau").length;
  const baruCount = history.filter((item) => item.status === "Baru").length;

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=lapor-form]",
      popover: {
        title: t("Buat Laporan Baru"),
        description: t(
          "Sampaikan saran, masukan, atau laporkan bug lewat form ini — bisa dilampiri screenshot juga.",
        ),
      },
    },
    {
      element: "[data-tour=lapor-riwayat]",
      popover: {
        title: t("Riwayat Laporan"),
        description: t(
          "Lihat status semua laporan yang pernah kamu kirim, dan buka salah satunya untuk membaca balasan admin.",
        ),
      },
    },
    {
      element: "[data-tour=lapor-informasi]",
      popover: {
        title: t("Informasi Penting"),
        description: t(
          "Beberapa hal yang perlu diperhatikan sebelum mengirim laporan, termasuk soal data sensitif.",
        ),
      },
    },
    {
      element: "[data-tour=lapor-bantuan-cepat]",
      popover: {
        title: t("Butuh Bantuan Cepat?"),
        description: t(
          "Untuk kendala yang mendesak, kamu bisa langsung menghubungi admin lewat email.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <StudentPageHeader
        title={<>{t("Lapor Saran dan Bug")}</>}
        description={
          <>
            {t(
              "Bantu kami meningkatkan sistem monitoring bimbingan dengan melaporkan saran, masukan, atau kendala yang kamu temui.",
            )}
          </>
        }
      />
      <PageTour pageKey="lapor" steps={tourSteps} />

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard
          icon={MessageSquare}
          label={t("Total Laporan")}
          value={`${history.length}`}
          caption={t("dari awal penggunaan")}
          accent="bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
        />
        <StatCard
          icon={CheckCircle2}
          label={t("Selesai")}
          value={`${selesaiCount}`}
          caption={t("laporan")}
          accent="bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
        />
        <StatCard
          icon={Clock}
          label={t("Ditinjau")}
          value={`${ditinjauCount}`}
          caption={t("laporan")}
          accent="bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400"
        />
        <StatCard
          icon={AlertCircle}
          label={t("Baru")}
          value={`${baruCount}`}
          caption={t("laporan")}
          accent="bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <div data-tour="lapor-form">
            <h2 className="mb-1 font-heading text-lg text-foreground">{t("Buat Laporan Baru")}</h2>
            <p className="mb-3 text-sm text-muted-foreground">
              {t("Sampaikan saran, masukan, atau laporkan bug/kendala yang kamu temui.")}
            </p>
            <LaporForm />
          </div>

          <div
            className="rounded-2xl border border-border bg-background p-5 shadow-sm"
            data-tour="lapor-riwayat"
          >
            <h2 className="flex items-center gap-2 font-heading text-lg text-foreground">
              <Clock className="h-4 w-4 text-primary" />
              {t("Riwayat Laporan")}
            </h2>
            <FeedbackHistoryTable items={history} />
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div
            className="rounded-2xl border border-blue-300/50 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-950/20"
            data-tour="lapor-informasi"
          >
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              {t("Informasi Penting")}
            </h2>
            <ul className="flex flex-col gap-2.5 text-xs text-foreground">
              {TIPS.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                  {t(tip)}
                </li>
              ))}
            </ul>
          </div>

          <div
            className="rounded-2xl border border-emerald-300/50 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/20"
            data-tour="lapor-bantuan-cepat"
          >
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Headphones className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t("Butuh Bantuan Cepat?")}
            </h2>
            <p className="mb-3 text-xs text-muted-foreground">
              {t("Untuk kendala mendesak, kamu juga bisa menghubungi admin lewat email.")}
            </p>
            <a
              href={`mailto:${ADMIN_EMAIL}`}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-300/60 bg-background px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
            >
              <Mail className="h-3.5 w-3.5" />
              {ADMIN_EMAIL}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
