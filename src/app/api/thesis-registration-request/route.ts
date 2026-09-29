import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// Lets a not-yet-registered student self-submit a request to become a
// mahasiswa bimbingan. The email is always the session's own verified
// Gmail address — never whatever the client sends — so a caller can only
// ever submit a request under their own identity (see backend DTO
// comment on CreateThesisStudentRequestDto).
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk mengajukan pendaftaran." },
      { status: 401 },
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ message: "Data tidak valid." }, { status: 400 });
  }

  let res: Response;
  try {
    // This route sits behind @StudentSelfService() on the backend, which
    // requires the signed service token — a plain fetch() here (as this was
    // until now) has no Authorization header at all, so the guard rejects
    // every call with a generic 401 before the request body is even looked
    // at. serviceFetch() is what actually vouches for the caller.
    res = await serviceFetch(user.email, `${API_URL}/thesis-students/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
      // Spread first, override last: even if the client body carries an
      // `email` field, the caller's verified session email always wins.
      body: JSON.stringify({ ...body, email: user.email }),
      cache: "no-store",
    });
  } catch (error) {
    console.error("Thesis registration request proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
