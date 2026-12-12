import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return proxyAdminRequest(request, `/upload-rules/${encodeURIComponent(key)}/roles`);
}
