import { setAdminSessionCookie } from "@/lib/adminAuth";
import { clientIpHeaders } from "@/lib/clientIp";
import { openBackendSession } from "@/lib/openUserSession";
import { isTrustedMutation } from "@/lib/sameOrigin";
import {
  USER_SESSION_COOKIE,
  USER_SESSION_MAX_AGE_SECONDS,
  signUserSession,
} from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  if (!body?.username || !body?.password) {
    return NextResponse.json({ message: "Username and password are required" }, { status: 400 });
  }

  let backendRes: Response;
  try {
    backendRes = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      // Without the caller's IP the backend throttles every login attempt on
      // earth into one 5-per-minute bucket keyed to this server.
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
      body: JSON.stringify({ username: body.username, password: body.password }),
    });
  } catch (error) {
    console.error("Failed to reach backend login endpoint:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  if (!backendRes.ok) {
    const error = await backendRes.json().catch(() => null);
    return NextResponse.json(
      { message: error?.message || "Login failed" },
      { status: backendRes.status },
    );
  }

  const data = await backendRes.json();
  const response = NextResponse.json({ success: true, username: data.user.username });
  setAdminSessionCookie(response, data.accessToken);

  // The admin panel and the public site share one identity: signing into
  // the admin panel also signs in the public session (gated course material
  // uses ADMIN_EMAIL, the single admin account's known address), so it
  // never needs a second login for the same person.
  const adminEmail = process.env.ADMIN_EMAIL?.trim();
  if (adminEmail) {
    // Best-effort: the admin session above is what matters here. If the
    // backend can't record a public-site login, the panel still works and the
    // public side simply isn't signed in (no untracked cookie is issued).
    const session = await openBackendSession(request, adminEmail);
    if (session && !session.mfaRequired) {
      const sessionToken = await signUserSession({ email: adminEmail }, { sid: session.sid });
      response.cookies.set(USER_SESSION_COOKIE, sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: USER_SESSION_MAX_AGE_SECONDS,
      });
    }
  }

  return response;
}
