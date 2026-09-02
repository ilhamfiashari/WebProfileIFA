import { ADMIN_COOKIE } from "@/lib/adminAuth";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { trackSiteUserLogout } from "@/lib/siteUserTracking";
import { USER_SESSION_COOKIE, getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

// Clears both sessions regardless of which logout endpoint is called: the
// same Google account can be signed into the public site and the admin
// panel at once, and logging out from either should log out of both.
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const currentUser = await getCurrentUser();
  if (currentUser) trackSiteUserLogout(currentUser.email);

  const response = NextResponse.json({ success: true });
  response.cookies.set(USER_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  response.cookies.set(ADMIN_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
