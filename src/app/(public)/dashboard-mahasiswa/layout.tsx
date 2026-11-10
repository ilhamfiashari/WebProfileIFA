import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getCurrentUser, getPendingMfaSession } from "@/lib/userSession";
import { getMyThesisProfile } from "@/utils/api";
import { getT } from "@/i18n/server";
import { LocaleProvider } from "@/i18n/client";
import { Icons } from "../_components/common/icons";
import { buttonVariants } from "../_components/ui/button";
import { AuthGateShell } from "./_components/AuthGateShell";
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
  const { t } = await getT();
  await assertMenuVisible("supervision");
  const user = await getCurrentUser();

  if (!user) {
    // Signed in with Google but still owing the second factor: send them to
    // the prompt rather than asking them to log in from scratch.
    if (await getPendingMfaSession()) {
      redirect(`/verifikasi-login?next=${encodeURIComponent("/dashboard-mahasiswa")}`);
    }
    return (
      <AuthGateShell>
        <div className="mb-8">
          <h1 className="font-heading text-2xl text-foreground">Monitoring Bimbingan IFA</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("Login dengan akun Gmail kamu untuk membuka dashboard bimbingan tugas akhir.")}
          </p>
        </div>
        <a
          href={`/api/auth/google/login?redirect_to=${encodeURIComponent("/dashboard-mahasiswa")}`}
          className={`flex w-full items-center justify-center gap-2 ${buttonVariants({})}`}
        >
          <Icons.gmail className="h-4 w-4" />
          {t("Login dengan Gmail")}
        </a>
        <Link
          href="/"
          className="mt-4 inline-block text-sm font-semibold text-primary hover:underline"
        >
          {t("← Kembali ke situs")}
        </Link>
      </AuthGateShell>
    );
  }

  const { profile, error, finished } = await getMyThesisProfile(user.email);
  if (finished) {
    return (
      <AuthGateShell>
        <div className="mb-6">
          <h1 className="font-heading text-2xl text-foreground">{t("Bimbingan Selesai")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("Masuk sebagai")} <span className="font-medium text-foreground">{user.email}</span>
          </p>
        </div>
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400">
          {t(
            "Bimbingan tugas akhir kamu sudah dinyatakan selesai oleh dosen pembimbing, jadi akses ke sistem monitoring bimbingan sudah ditutup. Terima kasih dan selamat!",
          )}
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          {t("Jika ini keliru atau kamu masih membutuhkan akses, hubungi dosen pembimbing.")}
        </p>
        <Link
          href="/"
          className="mt-4 inline-block text-sm font-semibold text-primary hover:underline"
        >
          {t("← Kembali ke situs")}
        </Link>
      </AuthGateShell>
    );
  }
  if (!profile) {
    return (
      <AuthGateShell>
        <div className="mb-6">
          <h1 className="font-heading text-2xl text-foreground">Monitoring Bimbingan IFA</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("Masuk sebagai")} <span className="font-medium text-foreground">{user.email}</span>
          </p>
        </div>
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950">
          {t(
            error ||
              "Email kamu belum terdaftar sebagai mahasiswa bimbingan. Ajukan sebagai mahasiswa bimbingan melalui tombol di bawah ini.",
          )}
        </p>
        <div className="mt-4">
          <RegistrationRequestDialog email={user.email} />
        </div>
        <Link
          href="/"
          className="mt-4 inline-block text-sm font-semibold text-primary hover:underline"
        >
          {t("← Kembali ke situs")}
        </Link>
      </AuthGateShell>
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
