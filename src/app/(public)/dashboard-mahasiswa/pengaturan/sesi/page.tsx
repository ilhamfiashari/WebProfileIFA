import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { callUserAccount } from "@/lib/userAccountApi";
import { getCurrentSession } from "@/lib/userSession";
import { type ActiveSession, formatDateTime } from "../types";
import { SessionsList } from "./SessionsList";

export const metadata = { title: "Sesi Login Aktif" };

export default async function SesiLoginAktifPage() {
  const session = await getCurrentSession();
  if (!session) return null;

  const result = await callUserAccount<ActiveSession[]>("/sessions", {
    identity: { email: session.user.email, sid: session.sid },
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <nav
          aria-label="Breadcrumb"
          className="mb-2 flex items-center gap-1 text-sm text-muted-foreground"
        >
          <Link href="/dashboard-mahasiswa/pengaturan" className="hover:text-foreground">
            Settings
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span>Sesi Login Aktif</span>
        </nav>
        <h1 className="font-heading text-2xl text-foreground">Sesi Login Aktif</h1>
        <p className="text-sm text-muted-foreground">
          Lihat dan kelola perangkat yang sedang login ke akun kamu.
        </p>
      </div>

      {result.ok && Array.isArray(result.data) ? (
        <SessionsList
          sessions={result.data.map((item) => ({
            ...item,
            createdLabel: formatDateTime(item.createdAt),
            lastSeenLabel: formatDateTime(item.lastSeenAt),
          }))}
        />
      ) : (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950">
          Gagal memuat daftar sesi. Coba muat ulang halaman.
        </p>
      )}
    </div>
  );
}
