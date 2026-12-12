import { clientIpHeaders } from "@/lib/clientIp";
import { PERWALIAN_OPEN } from "@/lib/perwalian";
import {
  UPLOAD_LIMITS,
  isWithinLimit,
  rejectOversizedBody,
  tooLargeResponse,
} from "@/lib/requestLimits";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// Only the known fields are forwarded; the reporter's identity travels in the
// signed service token, never as a form field the browser could set.
export async function POST(request: NextRequest) {
  if (!PERWALIAN_OPEN) {
    return NextResponse.json({ message: "Perwalian belum dibuka." }, { status: 403 });
  }
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const oversized = rejectOversizedBody(request, UPLOAD_LIMITS.perwalianIssueAttachment);
  if (oversized) return oversized;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Login dulu dengan akun kampus." }, { status: 401 });
  }

  const incoming = await request.formData().catch(() => null);
  if (!incoming) {
    return NextResponse.json({ message: "Data tidak valid." }, { status: 400 });
  }
  const outgoing = new FormData();
  for (const field of ["category", "priority", "title", "description"]) {
    outgoing.set(field, String(incoming.get(field) ?? ""));
  }
  const attachment = incoming.get("attachment");
  if (attachment instanceof Blob && attachment.size > 0) {
    if (!isWithinLimit(attachment, UPLOAD_LIMITS.perwalianIssueAttachment)) {
      return tooLargeResponse(UPLOAD_LIMITS.perwalianIssueAttachment);
    }
    outgoing.set("attachment", attachment, (attachment as File).name || "lampiran");
  }

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}/perwalian/issues`, {
      method: "POST",
      headers: clientIpHeaders(request),
      body: outgoing,
      cache: "no-store",
    });
  } catch (error) {
    console.error("Perwalian issue proxy failed:", error);
    return NextResponse.json({ message: "Tidak bisa menghubungi server." }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
