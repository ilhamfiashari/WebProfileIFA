import "server-only";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE } from "./adminAuth";
import { clientIpHeaders, clientUserAgentHeader } from "./clientIp";
import { isTrustedMutation } from "./sameOrigin";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

/**
 * Proxies an authenticated admin request to the NestJS backend.
 *
 * The admin JWT lives only in an httpOnly cookie on this Next.js origin — it
 * never reaches client-side JS. This function reads it server-side and
 * attaches it as a Bearer token when calling the backend, so the browser
 * only ever talks to same-origin `/api/admin/*` routes.
 */
export async function proxyAdminRequest(request: NextRequest, backendPath: string) {
  // SameSite=Lax cookies aren't sent on cross-site fetch/XHR, but check the
  // Origin header too as defense in depth against state-changing requests.
  if (request.method !== "GET") {
    if (!isTrustedMutation(request)) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }
  }

  const store = await cookies();
  const token = store.get(ADMIN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const hasBody = request.method !== "GET" && request.method !== "DELETE";
  const body = hasBody ? JSON.stringify(await request.json().catch(() => ({}))) : undefined;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${backendPath}`, {
      method: request.method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
        // So the backend throttles this admin's real IP, not our own.
        ...clientIpHeaders(request),
        ...clientUserAgentHeader(request),
      },
      body,
      cache: "no-store",
    });
  } catch (error) {
    console.error(`Admin proxy request to ${backendPath} failed:`, error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
