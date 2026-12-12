import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/userSession";
import {
  getMyThesisApprovalLetters,
  getMyThesisLogbooks,
  getMyThesisProfile,
  getMyThesisProgress,
} from "@/utils/api";
import { LogbookPanel } from "./LogbookPanel";

export default async function LogbookPage() {
  const { t } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;
  const [{ profile }, logbooks, progress, approvalLetters] = await Promise.all([
    getMyThesisProfile(user.email),
    getMyThesisLogbooks(user.email),
    getMyThesisProgress(user.email),
    getMyThesisApprovalLetters(user.email),
  ]);
  if (!profile) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100">
        {t("Data profil bimbingan belum dapat dimuat. Pastikan layanan backend sedang berjalan.")}
      </div>
    );
  }
  if (!logbooks) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/35 dark:text-red-100">
        {t("Data logbook belum dapat dimuat. Pastikan migrasi basis data sudah diterapkan dan layanan backend sudah dimulai ulang.")}
      </div>
    );
  }
  return (
    <LogbookPanel
      data={logbooks}
      profile={profile}
      progress={progress}
      approvalLetters={approvalLetters}
    />
  );
}
