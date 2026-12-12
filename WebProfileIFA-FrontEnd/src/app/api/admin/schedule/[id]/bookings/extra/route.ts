import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return proxyAdminRequest(request, `/schedule-activities/${encodeURIComponent(id)}/bookings/extra`);
}
