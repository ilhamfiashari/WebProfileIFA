import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const email = request.nextUrl.searchParams.get("email") || "";
  return proxyAdminRequest(
    request,
    `/user-account/admin/mfa-state?email=${encodeURIComponent(email)}`,
  );
}
