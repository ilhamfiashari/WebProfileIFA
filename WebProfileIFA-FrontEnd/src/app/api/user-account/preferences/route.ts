import { userAccountRoute } from "@/lib/userAccountRoute";
import type { NextRequest } from "next/server";

export function PATCH(request: NextRequest) {
  return userAccountRoute(request, {
    method: "PATCH",
    path: "/preferences",
    session: "active",
    body: true,
  });
}
