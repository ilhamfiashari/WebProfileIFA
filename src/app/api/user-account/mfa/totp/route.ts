import { userAccountRoute } from "@/lib/userAccountRoute";
import type { NextRequest } from "next/server";

export function DELETE(request: NextRequest) {
  return userAccountRoute(request, {
    method: "DELETE",
    path: "/mfa/totp",
    session: "active",
  });
}
