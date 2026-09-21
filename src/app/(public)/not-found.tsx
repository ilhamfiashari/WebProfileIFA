import Link from "next/link";

import { getT } from "@/i18n/server";

// Deliberately minimal — a hidden menu's page should look like a genuinely
// nonexistent URL, not a branded "feature disabled" screen. Covers every
// public route (both (root) and routes outside it, e.g. dashboard-mahasiswa)
// since none of them define their own not-found.tsx.
export default async function NotFound() {
  const { t } = await getT();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-2 px-6 text-center">
      <h1 className="text-2xl font-semibold text-foreground">404</h1>
      <p className="text-sm text-muted-foreground">{t("Halaman ini tidak ditemukan.")}</p>
      <Link href="/" className="mt-2 text-sm font-medium text-primary hover:underline">
        {t("← Kembali ke situs")}
      </Link>
    </div>
  );
}
