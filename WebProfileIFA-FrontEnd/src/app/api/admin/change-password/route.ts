import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

// The current login stays valid after a password change (the backend no longer
// voids every token); other logins are ended when `logoutOtherSessions` is set,
// which is the default.
export function POST(request: NextRequest) {
  return proxyAdminRequest(request, "/auth/change-password");
}
