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

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Login dulu." }, { status: 401 });
  try {
    const upstream = await serviceFetch(
      user.email,
      `${API_URL}/thesis-students/me/signature?email=${encodeURIComponent(user.email)}`,
      { headers: clientIpHeaders(request), cache: "no-store" },
    );
    if (!upstream.ok || !upstream.body) return new NextResponse(await upstream.text(), { status: upstream.status });
    return new NextResponse(upstream.body, { status: upstream.status, headers: {
      "Content-Type": upstream.headers.get("Content-Type") || "image/png",
      "Cache-Control": "private, no-cache",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch {
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }
}

// Same proxy shape as /api/thesis-progress: the caller only needs a valid
// site-user session, and the identity in the outgoing form is always the
// session's own verified email, never whatever the client sent.
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const oversized = rejectOversizedBody(request, UPLOAD_LIMITS.thesisSignature);
  if (oversized) return oversized;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk mengunggah tanda tangan." },
      { status: 401 },
    );
  }

  const incoming = await request.formData();
  const file = incoming.get("file");
  if (!(file instanceof Blob)) {
    return NextResponse.json({ message: "Lampirkan file tanda tangan." }, { status: 400 });
  }
  if (!isWithinLimit(file, UPLOAD_LIMITS.thesisSignature)) {
    return tooLargeResponse(UPLOAD_LIMITS.thesisSignature);
  }

  const outgoing = new FormData();
  outgoing.set("email", user.email);
  outgoing.set("file", file, (file as File).name ?? "tanda-tangan");

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/thesis-students/me/signature`, {
      method: "POST",
      headers: clientIpHeaders(request),
      body: outgoing,
      cache: "no-store",
    });
  } catch (error) {
    console.error("Thesis signature upload proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
