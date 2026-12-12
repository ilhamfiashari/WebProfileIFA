import { proxyAdminRequest } from "@/lib/adminProxy";
import { type NextRequest, NextResponse } from "next/server";

type Params = { params: Promise<{ progressId: string }> };

// Interpolated into a backend URL path, so it must look like one of our own ids.
const ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

// "Buka edit 24 jam": no body is forwarded on purpose — the 24-hour deadline
// is computed by the backend, never taken from the client.
export async function POST(request: NextRequest, { params }: Params) {
  const { progressId } = await params;
  if (!ID_PATTERN.test(progressId)) {
    return NextResponse.json({ message: "Riwayat bimbingan tidak ditemukan." }, { status: 404 });
  }
  return proxyAdminRequest(
    request,
    `/thesis-students/progress/${encodeURIComponent(progressId)}/reopen-edit`,
  );
}
