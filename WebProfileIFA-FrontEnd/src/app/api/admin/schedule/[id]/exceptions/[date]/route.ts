import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

type Params = { params: Promise<{ id: string; date: string }> };

export async function DELETE(request: NextRequest, { params }: Params) {
  const { id, date } = await params;
  return proxyAdminRequest(
    request,
    `/schedule-activities/${encodeURIComponent(id)}/exceptions/${encodeURIComponent(date)}`,
  );
}
