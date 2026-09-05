import { PlusIcon } from "@/icons";
import { listThesisStudentsWithProgress } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ThesisStudentsTable } from "../ThesisStudentsTable";

export default async function AdminBimbinganMahasiswaPage() {
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const items = await listThesisStudentsWithProgress(token);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/admin-ifa/bimbingan" className="text-sm text-brand-500 hover:text-brand-600">
            ← Kembali ke ringkasan
          </Link>
          <h1 className="mt-1 text-title-sm font-bold text-gray-800 dark:text-white/90">
            Daftar Mahasiswa Bimbingan
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Kelola data mahasiswa yang sedang dibimbing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin-ifa/schedule"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
          >
            Atur jadwal bimbingan
          </Link>
          <Link
            href="/admin-ifa/bimbingan/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
          >
            <PlusIcon className="size-4" />
            Tambah mahasiswa
          </Link>
        </div>
      </div>
      <ThesisStudentsTable items={items} />
    </div>
  );
}
