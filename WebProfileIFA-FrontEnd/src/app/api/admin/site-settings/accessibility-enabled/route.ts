import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  return proxyAdminRequest(request, "/site-settings/accessibility-enabled");
}

export async function PATCH(request: NextRequest) {
  return proxyAdminRequest(request, "/site-settings/accessibility-enabled");
}
