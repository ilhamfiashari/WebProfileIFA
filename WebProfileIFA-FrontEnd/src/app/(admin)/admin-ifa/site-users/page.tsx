import { getSecurityOverview, listSiteUsers } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { SecurityAccessView } from "./SecurityAccessView";

export default async function AdminSiteUsersPage() {
  const token = await getAdminToken();
  const [users, overview] = await Promise.all([listSiteUsers(token!), getSecurityOverview(token!)]);
  return <SecurityAccessView users={users} overview={overview} />;
}
