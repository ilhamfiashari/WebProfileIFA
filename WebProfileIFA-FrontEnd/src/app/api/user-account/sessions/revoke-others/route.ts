import { userAccountRoute } from "@/lib/userAccountRoute";
import type { NextRequest } from "next/server";

export function POST(request: NextRequest) {
  return userAccountRoute(request, {
    method: "POST",
    path: "/sessions/revoke-others",
    session: "active",
    invalidatesSessions: true,
  });
}
