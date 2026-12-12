import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return proxyAdminRequest(request, `/plagiarism-checks/${encodeURIComponent(id)}/review`);
}
