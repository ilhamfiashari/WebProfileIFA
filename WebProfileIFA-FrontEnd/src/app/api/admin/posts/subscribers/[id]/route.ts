import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(request, `/posts/admin/subscribers/${encodeURIComponent(id)}`);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return proxyAdminRequest(request, `/posts/admin/subscribers/${encodeURIComponent(id)}`);
}
