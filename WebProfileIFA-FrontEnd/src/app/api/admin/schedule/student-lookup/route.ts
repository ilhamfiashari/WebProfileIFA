import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const nim = request.nextUrl.searchParams.get("nim") ?? "";
  return proxyAdminRequest(
    request,
    `/schedule-activities/admin/student-lookup?nim=${encodeURIComponent(nim)}`,
  );
}
