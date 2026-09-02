import { getAdminToken } from "@/lib/adminAuth";
import { listSiteUsers } from "@/lib/adminApi";
import { SiteUsersList } from "./SiteUsersList";

export default async function AdminSiteUsersPage() {
  const token = await getAdminToken();
  const users = await listSiteUsers(token!);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Site Users</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Pengunjung yang login dengan Google, beserta waktu login/logout terakhir, IP, dan
          lokasi.
        </p>
      </div>
      <SiteUsersList users={users} />
    </div>
  );
}
