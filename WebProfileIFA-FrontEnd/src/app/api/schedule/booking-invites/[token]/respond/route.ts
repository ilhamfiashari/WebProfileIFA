import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ token: string }> };

// Public: the token itself is the authentication, same as the admin
// password-reset flow — no site-user session is involved. Still checked for
// same-origin, since this is a state-changing POST triggered by a button on
// our own page, never by merely opening the emailed link.
export async function POST(request: NextRequest, { params }: Params) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const { token } = await params;
  const body = await request.json().catch(() => null);
  const action = body?.action === "decline" ? "decline" : body?.action === "accept" ? "accept" : null;
  if (!action) {
    return NextResponse.json({ message: "Aksi tidak valid." }, { status: 400 });
  }

  let res: Response;
  try {
    res = await fetch(
      `${API_URL}/schedule-activities/booking-invites/${encodeURIComponent(token)}/respond`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
        body: JSON.stringify({ action }),
        cache: "no-store",
      },
    );
  } catch (error) {
    console.error("Booking invite respond proxy failed:", error);
    return NextResponse.json({ message: "Tidak bisa menghubungi server." }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
