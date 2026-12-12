import { getAdminToken } from "@/lib/adminAuth";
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

type Params = { params: Promise<{ id: string }> };

// Re-wraps the incoming multipart body instead of piping it through, since
// every part already passed through this request once — this keeps the
// proxy simple and the per-file cap small enough that double-buffering is a
// non-issue.
export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;

  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const oversized = rejectOversizedBody(request, UPLOAD_LIMITS.courseMaterialBatch);
  if (oversized) return oversized;

  const token = await getAdminToken();
  if (!token) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const incoming = await request.formData();
  const files = incoming.getAll("files").filter((item): item is File => item instanceof File);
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
    if (!isWithinLimit(file, UPLOAD_LIMITS.courseMaterial)) {
      return tooLargeResponse(UPLOAD_LIMITS.courseMaterial);
    }
  }

  const outgoing = new FormData();
  for (const file of files) {
    outgoing.append("files", file, file.name || "material.pdf");
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}/course-materials/${encodeURIComponent(id)}/files`, {
      method: "POST",
      body: outgoing,
      headers: { Authorization: `Bearer ${token}`, ...clientIpHeaders(request) },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Admin course material files proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
