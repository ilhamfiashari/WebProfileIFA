import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export function GET(request: NextRequest) {
  return proxyAdminRequest(request, "/admin-security/notifications");
}

export function PATCH(request: NextRequest) {
  return proxyAdminRequest(request, "/admin-security/notifications");
}
