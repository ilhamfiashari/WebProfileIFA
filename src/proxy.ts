import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE } from "@/lib/adminCookie";

export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has(ADMIN_COOKIE);
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin-ifa") && !hasSession) {
    const loginUrl = new URL("/login-admin-ifa", request.url);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/login-admin-ifa" && hasSession) {
    return NextResponse.redirect(new URL("/admin-ifa", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin-ifa/:path*", "/login-admin-ifa"],
};
