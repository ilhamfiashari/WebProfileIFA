import { requireAdminUser } from "@/lib/adminAuth";
import { ActivityLogsView } from "./ActivityLogsView";

export default async function ActivityLogsPage() {
  await requireAdminUser();
  return <ActivityLogsView />;
}
