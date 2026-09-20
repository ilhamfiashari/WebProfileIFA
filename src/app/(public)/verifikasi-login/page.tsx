import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { sanitizeRedirectPath } from "@/lib/googleOAuth";
import { getPendingMfaSession } from "@/lib/userSession";
import { AuthGateShell } from "../dashboard-mahasiswa/_components/AuthGateShell";
import { VerifyLoginPanel } from "./VerifyLoginPanel";

export const metadata: Metadata = {
  title: "Verifikasi Login",
  robots: { index: false, follow: false },
};

// Reads the session cookie, so this is always rendered per request.
export default async function VerifikasiLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const pending = await getPendingMfaSession();
  // Nothing to verify: no login in progress, or it already finished/expired.
  if (!pending) redirect("/");

  const { next } = await searchParams;
  const destination = sanitizeRedirectPath(next ?? null, "/dashboard-mahasiswa");

  return (
    <AuthGateShell>
      <div className="mb-6">
        <h1 className="font-heading text-2xl text-foreground">Verifikasi Login</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Masuk sebagai <span className="font-medium text-foreground">{pending.user.email}</span>.
          Satu langkah lagi untuk menyelesaikan login.
        </p>
      </div>
      <VerifyLoginPanel
        method={pending.method}
        maskedEmail={pending.maskedEmail}
        destination={destination}
      />
    </AuthGateShell>
  );
}
