import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/userSession";
import { getMyThesisApprovalLetters, getMyThesisLogbooks, getMyThesisProfile } from "@/utils/api";
import { notFound } from "next/navigation";
import { ApprovalLetterWizard } from "./ApprovalLetterWizard";

const VALID_TYPES = ["proposal", "sidang"] as const;

export default async function ApprovalLetterWizardPage({
  params,
}: {
  params: Promise<{ type: string }>;
}) {
  const { type } = await params;
  if (!VALID_TYPES.includes(type as (typeof VALID_TYPES)[number])) notFound();
  const letterType = type as "proposal" | "sidang";

  const { t } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;
  const [{ profile }, letters, logbooks] = await Promise.all([
    getMyThesisProfile(user.email),
    getMyThesisApprovalLetters(user.email),
    getMyThesisLogbooks(user.email),
  ]);
  if (!profile || !letters || !logbooks) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100">
        {t("Data profil bimbingan belum dapat dimuat. Pastikan layanan backend sedang berjalan.")}
      </div>
    );
  }
  const latest = letters.letters.find((item) => item.type === letterType) ?? null;
  return (
    <ApprovalLetterWizard
      type={letterType}
      profile={profile}
      eligibility={letters.eligibility[letterType]}
      latest={latest}
      sessionCount={logbooks.progressCount}
      minimumSessions={logbooks.minimumSessions}
    />
  );
}
