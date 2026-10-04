import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { callUserAccount } from "@/lib/userAccountApi";
import { getCurrentSession } from "@/lib/userSession";
import type { SecurityEvent } from "../types";
import { SecurityActivityList } from "./SecurityActivityList";
import { getT } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Riwayat Keamanan") };
}

export default async function RiwayatKeamananPage() {
  const { t } = await getT();
  const session = await getCurrentSession();
  if (!session) return null;

  const result = await callUserAccount<SecurityEvent[]>("/activity?limit=50", {
    identity: { email: session.user.email, sid: session.sid },
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <nav
          aria-label={t("Breadcrumb")}
          className="mb-2 flex items-center gap-1 text-sm text-muted-foreground"
        >
          <Link
            href="/dashboard-mahasiswa/pengaturan"
            className="hover:text-foreground"
          >
            {t("Pengaturan")}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span>{t("Riwayat Keamanan")}</span>
        </nav>
        <h1 className="font-heading text-2xl text-foreground">
          {t("Riwayat Keamanan")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("Berikut adalah aktivitas penting pada akun kamu.")}
        </p>
      </div>

      {result.ok && Array.isArray(result.data) ? (
        <SecurityActivityList events={result.data} />
      ) : (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950">
          {t("Gagal memuat riwayat keamanan. Coba muat ulang halaman.")}
        </p>
      )}
    </div>
  );
}
