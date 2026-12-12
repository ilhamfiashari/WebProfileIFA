import { PortalEntry, PortalGoogleLink } from "@/components/portal-entry/PortalEntry";
import styles from "@/components/portal-entry/PortalEntry.module.css";
import { getT } from "@/i18n/server";
import { assertMenuVisible } from "@/lib/menuGuard";
import { PERWALIAN_OPEN } from "@/lib/perwalian";
import { getCurrentUser, getPendingMfaSession } from "@/lib/userSession";
import { getGeneralSiteSettings, getPerwalianAccess } from "@/utils/api";
import { Info } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ModeToggle } from "../_components/common/mode-toggle";
import { PerwalianDashboard } from "./PerwalianDashboard";
import { PerwalianLogout } from "./PerwalianLogout";
import { PerwalianRegistrationDialog } from "./PerwalianRegistrationDialog";

const PATH = "/perwalian-mhs-ifa";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t("Chatbot Perwalian IFA"),
    description: t("Asisten akademik mahasiswa Informatika ITERA."),
    robots: { index: false, follow: false },
  };
}

export default async function PerwalianPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; filter?: string; guide?: string; issue?: string }>;
}) {
  const { t, locale } = await getT();
  await assertMenuVisible("perwalian");
  const generalSettings = await getGeneralSiteSettings();

  const params = await searchParams;
  const view =
    params.view === "history" ||
    params.view === "issues" ||
    params.view === "guide" ||
    params.view === "report" ||
    params.view === "profile" ||
    params.view === "settings" ||
    params.view === "sessions"
      ? params.view
      : "chat";
  const allowedFilters =
    view === "issues"
      ? ["all", "krs", "schedule", "lecturer", "system", "administration", "resolved"]
      : view === "guide"
        ? ["all", "krs", "schedule", "advising", "academic", "system"]
        : ["all", "krs", "schedule", "issues", "saved"];
  const filter = allowedFilters.includes(params.filter || "") ? params.filter! : "all";
  const guideId = ["krs", "schedule", "consultation", "course-change"].includes(params.guide || "")
    ? params.guide!
    : "krs";
  // Ids are cuids; anything else can't match a row, so it isn't passed on.
  const issueId = /^[a-z0-9]{10,40}$/.test(params.issue || "") ? params.issue! : "";
  const requestedPath = view === "chat" ? PATH : `${PATH}?view=${view}`;

  const user = PERWALIAN_OPEN ? await getCurrentUser() : null;
  if (!user && PERWALIAN_OPEN && (await getPendingMfaSession())) {
    redirect(`/verifikasi-login?next=${encodeURIComponent(requestedPath)}`);
  }
  const { access, error } = user
    ? await getPerwalianAccess(user.email)
    : { access: null, error: null };

  // Only the server-verified allow-list entry created by an approval grants
  // access. A pending request and a signed-in campus account are not enough.
  if (user && access?.registered && access.student) {
    return (
      <PerwalianDashboard
        user={user}
        student={access.student}
        view={view}
        filter={filter}
        guideId={guideId}
        issueId={issueId}
      />
    );
  }

  let callToAction: React.ReactNode = (
    <button type="button" disabled className={`${styles.action} ${styles.primary}`}>
      <span />
      <span>{t("Segera hadir")}</span>
    </button>
  );
  let statusNote = t("Login akan dibuka setelah chatbot perwalian tersedia.");

  if (PERWALIAN_OPEN && !user) {
    callToAction = (
      <PortalGoogleLink
        href={`/api/auth/google/login?redirect_to=${encodeURIComponent(requestedPath)}`}
        locale={locale}
      />
    );
    statusNote = locale === "en"
      ? "Use your campus account or an approved account. New accounts require admin approval."
      : "Gunakan akun kampus atau akun yang sudah disetujui. Akun baru perlu persetujuan admin.";
  } else if (user && !access) {
    callToAction = (
      <div className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400 sm:max-w-[550px]">
        {t(error || "Gunakan akun @student.itera.ac.id atau @if.itera.ac.id.")}
      </div>
    );
    statusNote = `${t("Masuk sebagai")} ${user.email}`;
  } else if (access?.registered) {
    callToAction = (
      <div className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400 sm:max-w-[550px]">
        {t("Profil perwalian belum dapat dimuat. Coba buka ulang halaman ini.")}
      </div>
    );
    statusNote = `${t("Masuk sebagai")} ${user?.email}`;
  } else if (access?.pending) {
    callToAction = (
      <div className="w-full rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400 sm:max-w-[550px]">
        {t("Pengajuan kamu sebagai mahasiswa wali sedang diproses.")}
      </div>
    );
    statusNote = `${t("Masuk sebagai")} ${user?.email}`;
  } else if (access && user) {
    callToAction = (
      <div className="w-full sm:max-w-[550px]">
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
          {t(
            "Email kamu belum terdaftar sebagai mahasiswa wali. Ajukan sebagai mahasiswa wali melalui tombol di bawah ini.",
          )}
        </div>
        <div className="mt-4">
          <PerwalianRegistrationDialog email={user.email} nim={access.nim} />
        </div>
      </div>
    );
    statusNote = `${t("Masuk sebagai")} ${user.email}`;
  }

  return (
    <PortalEntry
      kind="advising"
      locale={locale}
      logoUrl={generalSettings.logoUrl}
      themeControl={<ModeToggle />}
      footerAction={user && PERWALIAN_OPEN ? <PerwalianLogout /> : null}
    >
      {callToAction}
      <p className={styles.note}><Info aria-hidden="true" />{statusNote}</p>
    </PortalEntry>
  );
}
