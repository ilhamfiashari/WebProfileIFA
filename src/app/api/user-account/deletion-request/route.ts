import { userAccountRoute } from "@/lib/userAccountRoute";
import type { NextRequest } from "next/server";

export function POST(request: NextRequest) {
  return userAccountRoute(request, {
    method: "POST",
    path: "/deletion-request",
    session: "active",
    body: true,
  });
}

export function DELETE(request: NextRequest) {
  return userAccountRoute(request, {
    method: "DELETE",
    path: "/deletion-request",
    session: "active",
  });
}
