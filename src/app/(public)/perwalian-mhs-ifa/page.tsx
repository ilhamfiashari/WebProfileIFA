import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { assertMenuVisible } from "@/lib/menuGuard";
import { PERWALIAN_OPEN } from "@/lib/perwalian";
import { getCurrentUser, getPendingMfaSession } from "@/lib/userSession";
import { getPerwalianAccess } from "@/utils/api";
import { AuthGateShell } from "../dashboard-mahasiswa/_components/AuthGateShell";
import { Icons } from "../_components/common/icons";
import { buttonVariants } from "../_components/ui/button";
import { PerwalianChatIllustration } from "./PerwalianChatIllustration";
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

// Same flow as the supervision dashboard: log in with Google, then the account
// must be a registered student — otherwise it can request to become one.
export default async function PerwalianPage() {
  const { t } = await getT();
  await assertMenuVisible("perwalian");

  const shellProps = {
    brand: "Chatbot Perwalian IFA",
    tagline: t("Tanya jadwal, KRS, kurikulum, dan panduan perwalian secara cepat."),
    illustration: <PerwalianChatIllustration />,
  };
  const backLink = (
    <Link href="/" className="mt-4 inline-block text-sm font-semibold text-primary hover:underline">
      {t("← Kembali ke situs")}
    </Link>
  );

  // Not released yet: same screen, but the login button is inert and nothing
  // about the visitor's account is looked up.
  if (!PERWALIAN_OPEN) {
    return (
      <AuthGateShell {...shellProps}>
        <div className="mb-8">
          <h1 className="font-heading text-2xl text-foreground">Chatbot Perwalian IFA</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(
              "Masuk dengan akun Gmail kampus untuk memulai konsultasi perwalian, melihat informasi akademik, dan bertanya seputar studi.",
            )}
          </p>
        </div>
        <button
          type="button"
          disabled
          className={`flex w-full cursor-not-allowed items-center justify-center gap-2 opacity-60 ${buttonVariants({})}`}
        >
          <Icons.gmail className="h-4 w-4" />
          {t("Segera dirilis")}
        </button>
        <p className="mt-3 text-xs text-muted-foreground">
          {t("Login akan dibuka setelah chatbot perwalian dirilis.")}
        </p>
        {backLink}
      </AuthGateShell>
    );
  }

  const user = await getCurrentUser();

  // Signed in with Google but still owing the second factor.
  if (!user && (await getPendingMfaSession())) {
    redirect(`/verifikasi-login?next=${encodeURIComponent(PATH)}`);
  }

  if (!user) {
    return (
      <AuthGateShell {...shellProps}>
        <div className="mb-8">
          <h1 className="font-heading text-2xl text-foreground">Chatbot Perwalian IFA</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(
              "Masuk dengan akun Gmail kampus untuk memulai konsultasi perwalian, melihat informasi akademik, dan bertanya seputar studi.",
            )}
          </p>
        </div>
        <a
          href={`/api/auth/google/login?redirect_to=${encodeURIComponent(PATH)}`}
          className={`flex w-full items-center justify-center gap-2 ${buttonVariants({})}`}
        >
          <Icons.gmail className="h-4 w-4" />
          {t("Login dengan Gmail")}
        </a>
        <p className="mt-3 text-xs text-muted-foreground">
          {t("Gunakan akun @student.itera.ac.id atau @if.itera.ac.id.")}
        </p>
        {backLink}
      </AuthGateShell>
    );
  }

  const { access, error } = await getPerwalianAccess(user.email);
  const signedInAs = (
    <p className="mt-2 text-sm text-muted-foreground">
      {t("Masuk sebagai")} <span className="font-medium text-foreground">{user.email}</span>
    </p>
  );

  // Not a campus account (or one without a NIM): nothing to register.
  if (!access) {
    return (
      <AuthGateShell {...shellProps}>
        <div className="mb-6">
          <h1 className="font-heading text-2xl text-foreground">Chatbot Perwalian IFA</h1>
          {signedInAs}
        </div>
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950">
          {t(error || "Gunakan akun @student.itera.ac.id atau @if.itera.ac.id.")}
        </p>
        <div className="mt-4 flex items-center gap-4">
          <PerwalianLogout />
        </div>
        {backLink}
      </AuthGateShell>
    );
  }

  if (access.registered) {
    return (
      <AuthGateShell {...shellProps}>
        <div className="mb-6">
          <h1 className="font-heading text-2xl text-foreground">Chatbot Perwalian IFA</h1>
          {signedInAs}
        </div>
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400">
          {t(
            "Kamu sudah terdaftar sebagai mahasiswa wali. Chatbot perwalian akan segera dirilis dan bisa kamu buka dari halaman ini.",
          )}
        </p>
        <div className="mt-4 flex items-center gap-4">
          <PerwalianLogout />
        </div>
        {backLink}
      </AuthGateShell>
    );
  }

  if (access.pending) {
    return (
      <AuthGateShell {...shellProps}>
        <div className="mb-6">
          <h1 className="font-heading text-2xl text-foreground">Chatbot Perwalian IFA</h1>
          {signedInAs}
        </div>
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
          {t(
            "Pengajuan kamu sebagai mahasiswa wali sedang diproses. Kamu akan menerima email setelah disetujui atau ditolak.",
          )}
        </p>
        <div className="mt-4 flex items-center gap-4">
          <PerwalianLogout />
        </div>
        {backLink}
      </AuthGateShell>
    );
  }

  return (
    <AuthGateShell {...shellProps}>
      <div className="mb-6">
        <h1 className="font-heading text-2xl text-foreground">Chatbot Perwalian IFA</h1>
        {signedInAs}
      </div>
      <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950">
        {t(
          "Email kamu belum terdaftar sebagai mahasiswa wali. Ajukan sebagai mahasiswa wali melalui tombol di bawah ini.",
        )}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <PerwalianRegistrationDialog email={user.email} nim={access.nim} />
        <PerwalianLogout />
      </div>
      {backLink}
    </AuthGateShell>
  );
}
