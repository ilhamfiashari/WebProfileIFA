import { listAllThesisActivity } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { Clock } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivityFeedList } from "./ActivityFeedList";

export default async function AdminBimbinganAktivitasPage() {
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const items = await listAllThesisActivity(token);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin-ifa/bimbingan" className="text-sm text-brand-500 hover:text-brand-600">
          ← Kembali ke Bimbingan
        </Link>
        <h1 className="mt-1 flex items-center gap-2 text-title-sm font-bold text-gray-800 dark:text-white/90">
          <Clock className="h-5 w-5 text-brand-500" strokeWidth={2} />
          Aktivitas Terbaru
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {items.length} aktivitas tercatat dari seluruh mahasiswa bimbingan.
        </p>
      </div>

      <ActivityFeedList items={items} />
    </div>
  );
}
