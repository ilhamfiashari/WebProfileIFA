import { NextRequest } from "next/server";
import { activityLogQuery } from "@/lib/activityLogProxy";
import { proxyAdminRequest } from "@/lib/adminProxy";

export async function GET(request: NextRequest) {
  return proxyAdminRequest(request, `/activity-logs/export${activityLogQuery(request)}`);
}
