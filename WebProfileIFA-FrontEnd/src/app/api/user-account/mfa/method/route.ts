import { userAccountRoute } from "@/lib/userAccountRoute";
import type { NextRequest } from "next/server";

export function PUT(request: NextRequest) {
  return userAccountRoute(request, {
    method: "PUT",
    path: "/mfa/method",
    session: "active",
    body: true,
  });
}
