import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ bookingId: string }> };

// Public counterpart to /api/admin/schedule/[id]/bookings/[bookingId]: lets
// a student cancel their own booking. Ownership is enforced backend-side
// by matching the booking's thesisStudentId to the student resolved from
// the session's own verified email — see selfCancelBooking() in
// schedule-activities.service.ts.
export async function DELETE(request: NextRequest, { params }: Params) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk membatalkan jadwal." },
      { status: 401 },
    );
  }

  const { bookingId } = await params;
  let res: Response;
  try {
    res = await serviceFetch(user.email, 
      `${API_URL}/schedule-activities/self-booking/${encodeURIComponent(bookingId)}?email=${encodeURIComponent(user.email)}`,
      { method: "DELETE", headers: clientIpHeaders(request), cache: "no-store" },
    );
  } catch (error) {
    console.error("Self-booking cancel proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
