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

// Public counterpart to the admin feedback-reports proxy: the caller only
// needs a valid site-user session. Email and name are always the session's
// own verified values — never whatever the client sent — so a report can
// only ever be filed under the reporter's own identity.
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const oversized = rejectOversizedBody(request, UPLOAD_LIMITS.feedbackScreenshot);
  if (oversized) return oversized;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login dulu dengan Gmail untuk mengirim laporan." },
      { status: 401 },
    );
  }

  const incoming = await request.formData();
  const outgoing = new FormData();
  outgoing.set("email", user.email);
  if (user.name) outgoing.set("name", user.name);
  outgoing.set("type", String(incoming.get("type") ?? ""));
  outgoing.set("message", String(incoming.get("message") ?? ""));
  const screenshot = incoming.get("screenshot");
  if (screenshot instanceof Blob) {
    if (!isWithinLimit(screenshot, UPLOAD_LIMITS.feedbackScreenshot)) {
      return tooLargeResponse(UPLOAD_LIMITS.feedbackScreenshot);
    }
    outgoing.set("screenshot", screenshot, (screenshot as File).name ?? "screenshot");
  }

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/feedback-reports`, {
      method: "POST",
      headers: clientIpHeaders(request),
      body: outgoing,
      cache: "no-store",
    });
  } catch (error) {
    console.error("Feedback report proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
