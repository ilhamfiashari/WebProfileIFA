import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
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
      <AdminPageHeader
        title={<>{t("Laporan")}</>}
        description={<>{t("Saran fitur dan laporan bug dari mahasiswa.")}</>}
      />
      <ReportsList reports={reports} />
    </div>
  );
}
