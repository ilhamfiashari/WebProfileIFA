import { isSeatMode } from "@/lib/bimbingan-mode";
import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ bookingId: string }> };

// Lets a student switch their own booking on a hybrid session between Sync
// Luring and Async. Ownership, the switch deadline and quota checks are all
// enforced backend-side; the backend overwrites the email with the verified
// token identity, but we still send it like the self-cancel DELETE does.
export async function PATCH(request: NextRequest, { params }: Params) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk mengganti mode bimbingan." },
      { status: 401 },
    );
  }

  const body = await request.json().catch(() => null);
  const seatMode = body?.seatMode;
  if (!isSeatMode(seatMode)) {
    return NextResponse.json(
      { message: "Pilih mode bimbingan: Sync Luring atau Async." },
      { status: 400 },
    );
  }

  const { bookingId } = await params;
  let res: Response;
  try {
    res = await serviceFetch(
      user.email,
      `${API_URL}/schedule-activities/self-booking/${encodeURIComponent(bookingId)}/seat-mode`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
        body: JSON.stringify({ seatMode, email: user.email }),
        cache: "no-store",
      },
    );
  } catch (error) {
    console.error("Self-booking seat-mode proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
