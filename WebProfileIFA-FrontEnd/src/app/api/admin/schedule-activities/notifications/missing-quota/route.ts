import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

export async function GET(request: NextRequest) {
  return proxyAdminRequest(request, "/schedule-activities/admin/notifications/missing-quota");
}
