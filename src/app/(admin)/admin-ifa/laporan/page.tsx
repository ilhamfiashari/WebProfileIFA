import { getT } from "@/i18n/server";
import { listFeedbackReports } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { ReportsList } from "./ReportsList";

export default async function AdminLaporanPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  const reports = await listFeedbackReports(token!);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">{t("Laporan")}</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t("Saran fitur dan laporan bug dari mahasiswa.")}
        </p>
      </div>
      <ReportsList reports={reports} />
    </div>
  );
}
