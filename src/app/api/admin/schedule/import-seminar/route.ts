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

// Re-wraps the incoming multipart body instead of piping it through, same
// approach as the thesis-students import proxy.
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const oversized = rejectOversizedBody(request, UPLOAD_LIMITS.excelImport);
  if (oversized) return oversized;

  const token = await getAdminToken();
  if (!token) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const incoming = await request.formData();
  const file = incoming.get("file");
  if (!(file instanceof Blob)) {
    return NextResponse.json({ message: "No file uploaded" }, { status: 400 });
  }
  if (!isWithinLimit(file, UPLOAD_LIMITS.excelImport)) {
    return tooLargeResponse(UPLOAD_LIMITS.excelImport);
  }
  const initials = incoming.get("initials");

  const outgoing = new FormData();
  outgoing.set("file", file, (file as File).name ?? "jadwal-sidang.xlsx");
  outgoing.set("initials", typeof initials === "string" && initials.trim() ? initials : "IFA");

  let res: Response;
  try {
    res = await fetch(`${API_URL}/schedule-activities/import-seminar`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, ...clientIpHeaders(request) },
      body: outgoing,
      cache: "no-store",
    });
  } catch (error) {
    console.error("Admin seminar schedule import proxy failed:", error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}
