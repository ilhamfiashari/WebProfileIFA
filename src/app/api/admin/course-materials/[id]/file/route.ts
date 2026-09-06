import { clientIpHeaders } from "@/lib/clientIp";
import {
  UPLOAD_LIMITS,
  isWithinLimit,
  rejectOversizedBody,
  tooLargeResponse,
} from "@/lib/requestLimits";
import { getAdminToken } from "@/lib/adminAuth";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type Params = { params: Promise<{ id: string }> };

async function forward(request: NextRequest, id: string, init: RequestInit) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const oversized = rejectOversizedBody(request, UPLOAD_LIMITS.courseMaterial);
  if (oversized) return oversized;

  const token = await getAdminToken();
  if (!token) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}/course-materials/${encodeURIComponent(id)}/file`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}`, ...clientIpHeaders(request) },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Admin course material file proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}

// Re-wraps the incoming multipart body instead of piping it through, since
// the file already passed through this request once — this keeps the proxy
// simple and the 3MB cap small enough that double-buffering is a non-issue.
export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const incoming = await request.formData();
  const file = incoming.get("file");
  if (!(file instanceof Blob)) {
    return NextResponse.json({ message: "No file uploaded" }, { status: 400 });
  }
  if (!isWithinLimit(file, UPLOAD_LIMITS.courseMaterial)) {
    return tooLargeResponse(UPLOAD_LIMITS.courseMaterial);
  }

  const outgoing = new FormData();
  outgoing.set("file", file, (file as File).name ?? "material.pdf");

  return forward(request, id, { method: "POST", body: outgoing });
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return forward(request, id, { method: "DELETE" });
}
