import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return proxyAdminRequest(request, `/thesis-students/revisions/${encodeURIComponent(id)}/decide`);
}
