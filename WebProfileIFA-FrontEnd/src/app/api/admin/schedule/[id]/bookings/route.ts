import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const date = request.nextUrl.searchParams.get("date") ?? "";
  return proxyAdminRequest(
    request,
    `/schedule-activities/${encodeURIComponent(id)}/bookings?date=${encodeURIComponent(date)}`,
  );
}

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return proxyAdminRequest(request, `/schedule-activities/${encodeURIComponent(id)}/bookings`);
}
