import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { callUserAccount } from "@/lib/userAccountApi";
import { getCurrentSession } from "@/lib/userSession";
import { type ActiveSession, formatDateTime } from "../types";
import { SessionsList } from "./SessionsList";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Sesi Login Aktif") };
}

export default async function SesiLoginAktifPage() {
  const { t, locale } = await getT();
  const session = await getCurrentSession();
  if (!session) return null;

  const result = await callUserAccount<ActiveSession[]>("/sessions", {
    identity: { email: session.user.email, sid: session.sid },
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <nav
          aria-label={t("Breadcrumb")}
          className="mb-2 flex items-center gap-1 text-sm text-muted-foreground"
        >
          <Link href="/dashboard-mahasiswa/pengaturan" className="hover:text-foreground">
            {t("Pengaturan")}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span>{t("Sesi Login Aktif")}</span>
        </nav>
        <h1 className="font-heading text-2xl text-foreground">{t("Sesi Login Aktif")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("Lihat dan kelola perangkat yang sedang login ke akun kamu.")}
        </p>
      </div>

      {result.ok && Array.isArray(result.data) ? (
        <SessionsList
          sessions={result.data.map((item) => ({
            ...item,
            createdLabel: formatDateTime(locale, item.createdAt),
            lastSeenLabel: formatDateTime(locale, item.lastSeenAt),
          }))}
        />
      ) : (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950">
          {t("Gagal memuat daftar sesi. Coba muat ulang halaman.")}
        </p>
      )}
    </div>
  );
}
