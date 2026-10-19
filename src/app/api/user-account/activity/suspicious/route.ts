import { userAccountRoute } from "@/lib/userAccountRoute";
import type { NextRequest } from "next/server";

export function GET(request: NextRequest) {
  return userAccountRoute(request, {
    method: "GET",
    path: "/activity/suspicious",
    session: "active",
  });
}
