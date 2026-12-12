import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return proxyAdminRequest(request, `/courses/admin/${encodeURIComponent(id)}`);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return proxyAdminRequest(request, `/courses/${encodeURIComponent(id)}`);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const { id } = await params;
  return proxyAdminRequest(request, `/courses/${encodeURIComponent(id)}`);
}
