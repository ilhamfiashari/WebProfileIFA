import { proxyAdminRequest } from "@/lib/adminProxy";
import { type NextRequest, NextResponse } from "next/server";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Bimbingan sessions in [from, to) for the "add a student to a session"
// picker. The backend validates the dates again and caps the window.
export async function GET(request: NextRequest) {
  const from = request.nextUrl.searchParams.get("from") ?? "";
  const to = request.nextUrl.searchParams.get("to") ?? "";
  if (!DATE_PATTERN.test(from) || !DATE_PATTERN.test(to)) {
    return NextResponse.json({ message: "Tanggal tidak valid." }, { status: 400 });
  }
  return proxyAdminRequest(
    request,
    `/schedule-activities/admin/sessions?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
  );
}
