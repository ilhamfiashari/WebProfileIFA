import { PortalEntry, PortalGoogleLink } from "@/components/portal-entry/PortalEntry";
import { LocaleProvider } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getCurrentUser, getPendingMfaSession } from "@/lib/userSession";
import { getGeneralSiteSettings, getMyThesisProfile } from "@/utils/api";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ModeToggle } from "../_components/common/mode-toggle";
import { DashboardShell } from "./_components/DashboardShell";
import { RegistrationRequestDialog } from "./_components/RegistrationRequestDialog";

export const metadata: Metadata = {
  title: "Monitoring Bimbingan IFA",
  robots: { index: false, follow: false },
};

export default async function DashboardMahasiswaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { locale } = await getT();
  return (
    <LocaleProvider locale={locale}>
      <DashboardMahasiswaLayoutInner>{children}</DashboardMahasiswaLayoutInner>
    </LocaleProvider>
  );
}

async function DashboardMahasiswaLayoutInner({ children }: { children: React.ReactNode }) {
  const { t, locale } = await getT();
  await assertMenuVisible("supervision");
  const user = await getCurrentUser();

  if (!user) {
    // Signed in with Google but still owing the second factor: send them to
    // the prompt rather than asking them to log in from scratch.
    if (await getPendingMfaSession()) {
      redirect(`/verifikasi-login?next=${encodeURIComponent("/dashboard-mahasiswa")}`);
    }
    const { logoUrl } = await getGeneralSiteSettings();
    return (
      <PortalEntry
        kind="supervision"
        locale={locale}
        logoUrl={logoUrl}
        themeControl={<ModeToggle />}
      >
        <PortalGoogleLink
          href={`/api/auth/google/login?redirect_to=${encodeURIComponent("/dashboard-mahasiswa")}`}
          locale={locale}
        />
      </PortalEntry>
    );
  }

  const [{ profile, error, finished }, { logoUrl }] = await Promise.all([
    getMyThesisProfile(user.email),
    getGeneralSiteSettings(),
  ]);
  if (finished) {
    return (
      <PortalEntry
        kind="supervision"
        locale={locale}
        logoUrl={logoUrl}
        themeControl={<ModeToggle />}
        title={t("Bimbingan Selesai")}
        description={`${t("Masuk sebagai")} ${user.email}`}
      >
        <div className="space-y-4">
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400">
            {t(
              "Bimbingan tugas akhir kamu sudah dinyatakan selesai oleh dosen pembimbing, jadi akses ke sistem monitoring bimbingan sudah ditutup. Terima kasih dan selamat!",
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("Jika ini keliru atau kamu masih membutuhkan akses, hubungi dosen pembimbing.")}
          </p>
        </div>
      </PortalEntry>
    );
  }
  if (!profile) {
    return (
      <PortalEntry
        kind="supervision"
        locale={locale}
        logoUrl={logoUrl}
        themeControl={<ModeToggle />}
        title={t("Bimbingan tugas akhir")}
        description={`${t("Masuk sebagai")} ${user.email}`}
      >
        <div className="space-y-4">
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950">
            {t(
              error ||
                "Email kamu belum terdaftar sebagai mahasiswa bimbingan. Ajukan sebagai mahasiswa bimbingan melalui tombol di bawah ini.",
            )}
          </p>
          <RegistrationRequestDialog email={user.email} />
        </div>
      </PortalEntry>
    );
  }

  return (
    <DashboardShell
      scheme={profile.scheme || "Reguler"}
      user={{
        name: profile.name || profile.nim,
        email: user.email,
        picture: user.picture,
      }}
    >
      {children}
    </DashboardShell>
  );
}
