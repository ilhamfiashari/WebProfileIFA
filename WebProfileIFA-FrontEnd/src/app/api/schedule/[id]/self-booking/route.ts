import { isSeatMode } from "@/lib/bimbingan-mode";
import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ id: string }> };

// Public counterpart to /api/admin/schedule/[id]/bookings: the caller only
// needs a valid site-user session (Google login gating course downloads),
// not an admin session. The backend independently rejects any email that
// doesn't match a registered thesis student — see selfBook() in
// schedule-activities.service.ts.
export async function POST(request: NextRequest, { params }: Params) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk daftar bimbingan." },
      { status: 401 },
    );
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const date = body?.date;
  if (typeof date !== "string") {
    return NextResponse.json({ message: "Tanggal tidak valid." }, { status: 400 });
  }
  // Capstone-only teammate invites; the backend ignores this for anyone else
  // rather than rejecting the booking over it, so it's safe to always send.
  const inviteNims = Array.isArray(body?.inviteNims)
    ? body.inviteNims.filter((value: unknown): value is string => typeof value === "string")
    : undefined;
  // Required by the backend for hybrid sessions and rejected for every other
  // mode. Omitted stays omitted; a present-but-unknown value is a 400 rather
  // than being silently dropped (which would surface as a misleading error).
  const rawSeatMode = body?.seatMode;
  if (rawSeatMode !== undefined && !isSeatMode(rawSeatMode)) {
    return NextResponse.json(
      { message: "Pilih mode bimbingan: Sync Luring atau Async." },
      { status: 400 },
    );
  }
  const seatMode = rawSeatMode;

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/schedule-activities/${encodeURIComponent(id)}/self-booking`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
      body: JSON.stringify({ date, email: user.email, inviteNims, seatMode }),
      cache: "no-store",
    });
  } catch (error) {
    console.error("Self-booking proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
