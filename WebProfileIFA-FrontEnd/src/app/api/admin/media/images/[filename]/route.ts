import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

type Params = { params: Promise<{ filename: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const { filename } = await params;
  return proxyAdminRequest(request, `/media/images/${encodeURIComponent(filename)}`);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const { filename } = await params;
  return proxyAdminRequest(request, `/media/images/${encodeURIComponent(filename)}`);
}
