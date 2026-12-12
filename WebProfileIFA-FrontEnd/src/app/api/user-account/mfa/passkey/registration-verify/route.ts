import { userAccountRoute } from "@/lib/userAccountRoute";
import type { NextRequest } from "next/server";

export function POST(request: NextRequest) {
  return userAccountRoute(request, {
    method: "POST",
    path: "/mfa/passkey/registration-verify",
    session: "active",
    body: true,
  });
}
