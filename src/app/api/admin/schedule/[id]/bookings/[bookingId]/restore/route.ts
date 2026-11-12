import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

type Params = { params: Promise<{ id: string; bookingId: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id, bookingId } = await params;
  return proxyAdminRequest(
    request,
    `/schedule-activities/${encodeURIComponent(id)}/bookings/${encodeURIComponent(bookingId)}/restore`,
  );
}
