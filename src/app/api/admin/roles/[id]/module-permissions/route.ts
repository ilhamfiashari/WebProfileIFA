import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyAdminRequest(request, `/roles/${encodeURIComponent(id)}/module-permissions`);
}
