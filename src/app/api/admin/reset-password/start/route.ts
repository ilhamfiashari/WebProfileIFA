import { getPublicOrigin } from "@/lib/sameOrigin";
import { setResetTokenCookie } from "@/lib/resetTokenCookie";
import { type NextRequest, NextResponse } from "next/server";

// The link in the reset email points here (see createPasswordResetUrl in
// the backend's auth.service.ts) rather than straight at /reset-password,
// so the raw token lands in a short-lived httpOnly cookie instead of
// sitting in the browser's address bar/history on the actual form page.
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  const response = NextResponse.redirect(
    new URL(token ? "/reset-password" : "/login-admin-ifa", getPublicOrigin(request)),
  );
  if (token) setResetTokenCookie(response, token);
  return response;
}
