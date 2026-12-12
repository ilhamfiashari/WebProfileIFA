import { adminMfaRoute } from "@/lib/adminMfaRoute";
import type { NextRequest } from "next/server";

export function POST(request: NextRequest) {
  return adminMfaRoute(request, {
    method: "POST",
    path: "/mfa/passkey/authentication-verify",
    body: true,
    completesLogin: true,
  });
}
