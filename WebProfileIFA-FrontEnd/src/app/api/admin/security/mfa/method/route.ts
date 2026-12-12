import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export function PUT(request: NextRequest) {
  return proxyAdminRequest(request, "/admin-security/mfa/method");
}
