import { setAdminMfaPendingCookie, setAdminSessionCookie } from "@/lib/adminAuth";
import { clientIpHeaders, clientUserAgentHeader } from "@/lib/clientIp";
import { issueOwnerPublicSession } from "@/lib/ownerPublicSession";
import { isTrustedMutation } from "@/lib/sameOrigin";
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
      headers: {
        "Content-Type": "application/json",
        ...clientIpHeaders(request),
        ...clientUserAgentHeader(request),
      },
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

  // MFA on: the password was right but the login isn't usable yet. The token
  // goes in its own short-lived cookie (not the admin session cookie), and the
  // browser is sent to the second-factor prompt.
  if (data.mfaRequired === true) {
    const pending = NextResponse.json({
      success: true,
      mfaRequired: true,
      method: data.mfaMethod,
    });
    setAdminMfaPendingCookie(pending, data.accessToken);
    return pending;
  }

  const response = NextResponse.json({ success: true, username: data.user.username });
  setAdminSessionCookie(response, data.accessToken);
  await issueOwnerPublicSession(request, response);
  return response;
}
