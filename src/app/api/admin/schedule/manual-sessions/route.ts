import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

// "Catat bimbingan manual": a one-off session on any date with one or more
// students added as extra seats. The backend validates everything and decides
// the deadlines.
export async function POST(request: NextRequest) {
  return proxyAdminRequest(request, "/schedule-activities/manual-sessions");
}
