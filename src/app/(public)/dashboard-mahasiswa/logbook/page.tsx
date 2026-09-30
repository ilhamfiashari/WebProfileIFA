import { getCurrentUser } from "@/lib/userSession";
import { getMyThesisLogbooks, getMyThesisProfile, getMyThesisProgress } from "@/utils/api";
import { LogbookPanel } from "./LogbookPanel";

export default async function LogbookPage() {
  const user = await getCurrentUser();
  if (!user) return null;
  const [{ profile }, logbooks, progress] = await Promise.all([
    getMyThesisProfile(user.email),
    getMyThesisLogbooks(user.email),
    getMyThesisProgress(user.email),
  ]);
  if (!profile) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        Data profil bimbingan belum dapat dimuat. Pastikan layanan backend sedang berjalan.
      </div>
    );
  }
  if (!logbooks) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
        Data logbook belum dapat dimuat. Pastikan migration{" "}
        <code>20260930150000_add_thesis_logbooks</code> sudah diterapkan dan layanan backend sudah
        direstart.
      </div>
    );
  }
  return <LogbookPanel data={logbooks} profile={profile} progress={progress} />;
}
