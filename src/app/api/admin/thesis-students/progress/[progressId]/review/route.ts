import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

type Params = { params: Promise<{ progressId: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const { progressId } = await params;
  return proxyAdminRequest(request, `/thesis-students/progress/${encodeURIComponent(progressId)}/review`);
}
