import { ADMIN_COOKIE } from "@/lib/adminCookie";
import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  const response = await proxyAdminRequest(request, "/auth/change-password");

  // The backend increments tokenVersion after a password change, revoking all
  // existing JWTs. Remove this browser's now-invalid cookie as well.
  if (response.ok) {
    response.cookies.set(ADMIN_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 0,
    });
  }

  return response;
}
