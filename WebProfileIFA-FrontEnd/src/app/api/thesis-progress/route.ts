import { clientIpHeaders } from "@/lib/clientIp";
import {
  UPLOAD_LIMITS,
  isWithinLimit,
  rejectOversizedBody,
  tooLargeResponse,
} from "@/lib/requestLimits";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";
import { serviceFetch } from "@/lib/serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// Public counterpart to the admin course-material upload proxy: the caller
// only needs a valid site-user session, not an admin session. The email in
// the outgoing form is always the session's own verified email — never
// whatever the client sent — so a caller can only ever report progress
// under their own identity.
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const oversized = rejectOversizedBody(request, UPLOAD_LIMITS.progressFile);
  if (oversized) return oversized;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk mencatat progress bimbingan." },
      { status: 401 },
    );
  }

  const incoming = await request.formData();
  const outgoing = new FormData();
  outgoing.set("email", user.email);
  outgoing.set("date", String(incoming.get("date") ?? ""));
  const notes = incoming.get("notes");
  if (typeof notes === "string" && notes.trim()) outgoing.set("notes", notes);
  const driveLink = incoming.get("driveLink");
  if (typeof driveLink === "string" && driveLink.trim()) outgoing.set("driveLink", driveLink);
  const file = incoming.get("file");
  if (file instanceof Blob) {
    if (!isWithinLimit(file, UPLOAD_LIMITS.progressFile)) {
      return tooLargeResponse(UPLOAD_LIMITS.progressFile);
    }
    outgoing.set("file", file, (file as File).name ?? "berkas");
  }

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/thesis-students/me/progress`, {
      method: "POST",
      headers: clientIpHeaders(request),
      body: outgoing,
      cache: "no-store",
    });
  } catch (error) {
    console.error("Thesis progress proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
