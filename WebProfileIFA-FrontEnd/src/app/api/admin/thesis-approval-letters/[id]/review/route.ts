import { type NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

type Params = { params: Promise<{ id: string }> };
export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return proxyAdminRequest(request, `/thesis-students/approval-letters/${encodeURIComponent(id)}/review`);
}
