import { getAdminToken } from "@/lib/adminAuth";
import { proxyAdminRequest } from "@/lib/adminProxy";
import { clientIpHeaders } from "@/lib/clientIp";
import {
  UPLOAD_LIMITS,
  isWithinLimit,
  rejectOversizedBody,
  tooLargeResponse,
} from "@/lib/requestLimits";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";
const MAX_FILES_PER_UPLOAD = 10;

export async function GET(request: NextRequest) {
  return proxyAdminRequest(request, "/perwalian-chatbot/documents");
}

// Multipart upload, one or several files in the same request — re-wrapped
// (not piped) like the course-materials files route, since the per-file cap
// keeps the whole batch small enough that double-buffering is a non-issue.
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const oversized = rejectOversizedBody(request, UPLOAD_LIMITS.perwalianDocumentBatch);
  if (oversized) return oversized;

  const token = await getAdminToken();
  if (!token) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const incoming = await request.formData();
  const files = incoming.getAll("files").filter((item): item is File => item instanceof File);
  const title = incoming.get("title");
  if (files.length === 0) {
    return NextResponse.json({ message: "No file uploaded" }, { status: 400 });
  }
  if (files.length > MAX_FILES_PER_UPLOAD) {
    return NextResponse.json(
      { message: `Maksimal ${MAX_FILES_PER_UPLOAD} file per unggahan.` },
      { status: 400 },
    );
  }
  for (const file of files) {
    if (!isWithinLimit(file, UPLOAD_LIMITS.perwalianDocument)) {
      return tooLargeResponse(UPLOAD_LIMITS.perwalianDocument);
    }
  }

  const outgoing = new FormData();
  for (const file of files) {
    outgoing.append("files", file, file.name || "document.pdf");
  }
  if (typeof title === "string") outgoing.append("title", title);

  let res: Response;
  try {
    res = await fetch(`${API_URL}/perwalian-chatbot/documents`, {
      method: "POST",
      body: outgoing,
      headers: { Authorization: `Bearer ${token}`, ...clientIpHeaders(request) },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Admin perwalian document upload proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
