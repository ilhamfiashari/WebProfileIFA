import { ADMIN_COOKIE } from "@/lib/adminAuth";
import { clientIpHeaders, clientUserAgentHeader } from "@/lib/clientIp";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// A dedicated handler rather than proxyAdminRequest: that helper buffers the
// body as text and only forwards Content-Type, but a calendar download needs
// the backend's Content-Disposition (the "jadwal-ifa.ics" filename) too.
export async function GET(request: NextRequest) {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}/schedule-activities/admin/calendar.ics`, {
      headers: {
        Authorization: `Bearer ${token}`,
        ...clientIpHeaders(request),
        ...clientUserAgentHeader(request),
      },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Admin calendar export failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  if (!res.ok) {
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
    });
  }

  return new Response(res.body, {
    status: 200,
    headers: {
      "Content-Type": res.headers.get("Content-Type") || "text/calendar; charset=utf-8",
      "Content-Disposition":
        res.headers.get("Content-Disposition") || 'attachment; filename="jadwal-ifa.ics"',
      "Cache-Control": "no-store",
    },
  });
}
