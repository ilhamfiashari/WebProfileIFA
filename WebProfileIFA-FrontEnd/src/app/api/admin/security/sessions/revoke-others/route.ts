import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export function POST(request: NextRequest) {
  return proxyAdminRequest(request, "/admin-security/sessions/revoke-others");
}
