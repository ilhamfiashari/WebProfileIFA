import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export function GET(request: NextRequest) {
  return proxyAdminRequest(request, "/admin-security/activity/suspicious");
}
