import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ id: string }> };

// Asks the supervisor to change an entry they already reviewed. The email sent
// on is the session's own, so the backend's ownership check is what stops a
// student from touching someone else's entry.
export async function POST(request: NextRequest, { params }: Params) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk mengajukan revisi." },
      { status: 401 },
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ message: "Data tidak valid." }, { status: 400 });
  }
  const { notes, driveLink, reason } = body as Record<string, unknown>;
  const payload: Record<string, string> = { email: user.email };
  if (typeof notes === "string") payload.notes = notes;
  if (typeof driveLink === "string" && driveLink.trim()) payload.driveLink = driveLink.trim();
  if (typeof reason === "string") payload.reason = reason;

  const { id } = await params;
  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/thesis-students/me/progress/${encodeURIComponent(id)}/revision`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...clientIpHeaders(request) },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch (error) {
    console.error("Revision request proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
