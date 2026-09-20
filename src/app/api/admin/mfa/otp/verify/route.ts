import { adminMfaRoute } from "@/lib/adminMfaRoute";
import type { NextRequest } from "next/server";

export function POST(request: NextRequest) {
  return adminMfaRoute(request, {
    method: "POST",
    path: "/mfa/otp/verify",
    body: true,
    completesLogin: true,
  });
}
