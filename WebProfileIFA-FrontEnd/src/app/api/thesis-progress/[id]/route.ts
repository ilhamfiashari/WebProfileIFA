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

type Params = { params: Promise<{ id: string }> };

// Same trust model as ../route.ts: the email forwarded to the backend is
// always the session's own verified email, so ownership is enforced by
// what the backend does with that email (see requireOwnProgress in
// thesis-students.service.ts), never by anything the client claims.
export async function PATCH(request: NextRequest, { params }: Params) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const oversized = rejectOversizedBody(request, UPLOAD_LIMITS.progressFile);
  if (oversized) return oversized;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk mengubah progress bimbingan." },
      { status: 401 },
    );
  }

  const { id } = await params;
  const incoming = await request.formData();
  const outgoing = new FormData();
  outgoing.set("email", user.email);
  const date = incoming.get("date");
  if (typeof date === "string" && date.trim()) outgoing.set("date", date);
  const notes = incoming.get("notes");
  if (typeof notes === "string") outgoing.set("notes", notes);
  const driveLink = incoming.get("driveLink");
  if (typeof driveLink === "string") outgoing.set("driveLink", driveLink);
  const removeFile = incoming.get("removeFile");
  if (removeFile) outgoing.set("removeFile", "true");
  const file = incoming.get("file");
  if (file instanceof Blob) {
    if (!isWithinLimit(file, UPLOAD_LIMITS.progressFile)) {
      return tooLargeResponse(UPLOAD_LIMITS.progressFile);
    }
    outgoing.set("file", file, (file as File).name ?? "berkas");
  }

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/thesis-students/me/progress/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: clientIpHeaders(request),
      body: outgoing,
      cache: "no-store",
    });
  } catch (error) {
    console.error("Thesis progress update proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}

export async function DELETE(request: NextRequest, { params }: Params) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk menghapus progress bimbingan." },
      { status: 401 },
    );
  }

  const { id } = await params;
  let res: Response;
  try {
    res = await serviceFetch(user.email, 
      `${API_URL}/thesis-students/me/progress/${encodeURIComponent(id)}?email=${encodeURIComponent(user.email)}`,
      { method: "DELETE", cache: "no-store" },
    );
  } catch (error) {
    console.error("Thesis progress delete proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
