import { getAdminToken } from "@/lib/adminAuth";
import { listFeedbackReports } from "@/lib/adminApi";
import { ReportsList } from "./ReportsList";

export default async function AdminLaporanPage() {
  const token = await getAdminToken();
  const reports = await listFeedbackReports(token!);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Laporan</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Saran fitur dan laporan bug dari mahasiswa.
        </p>
      </div>
      <ReportsList reports={reports} />
    </div>
  );
}
