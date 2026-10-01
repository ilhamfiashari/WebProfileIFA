import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export function DELETE(request: NextRequest) {
  return proxyAdminRequest(request, "/admin-security/mfa/totp");
}
