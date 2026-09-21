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

// Lets a registered thesis student submit (or resubmit) a plagiarism-check
// request. The email in the outgoing form is always the session's own
// verified email — never whatever the client sends — so a caller can only
// ever submit under their own identity.
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const oversized = rejectOversizedBody(request, UPLOAD_LIMITS.bapDocument);
  if (oversized) return oversized;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk mengajukan cek plagiarisme." },
      { status: 401 },
    );
  }

  const incoming = await request.formData();
  const outgoing = new FormData();
  outgoing.set("email", user.email);
  outgoing.set("driveFolderLink", String(incoming.get("driveFolderLink") ?? ""));
  outgoing.set("examDate", String(incoming.get("examDate") ?? ""));
  const file = incoming.get("bapDocument");
  if (file instanceof Blob) {
    if (!isWithinLimit(file, UPLOAD_LIMITS.bapDocument)) {
      return tooLargeResponse(UPLOAD_LIMITS.bapDocument);
    }
    outgoing.set("bapDocument", file, (file as File).name ?? "BAP.pdf");
  }

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/plagiarism-checks/me`, {
      method: "POST",
      headers: clientIpHeaders(request),
      body: outgoing,
      cache: "no-store",
    });
  } catch (error) {
    console.error("Plagiarism check proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
