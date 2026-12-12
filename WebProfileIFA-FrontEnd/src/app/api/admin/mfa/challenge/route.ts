import { adminMfaRoute } from "@/lib/adminMfaRoute";
import type { NextRequest } from "next/server";

export function GET(request: NextRequest) {
  return adminMfaRoute(request, { method: "GET", path: "/mfa/challenge" });
}
