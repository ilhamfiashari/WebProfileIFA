import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

type Params = { params: Promise<{ slug: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { slug } = await params;
  return proxyAdminRequest(request, `/projects/admin/${encodeURIComponent(slug)}`);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const { slug } = await params;
  return proxyAdminRequest(request, `/projects/${encodeURIComponent(slug)}`);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const { slug } = await params;
  return proxyAdminRequest(request, `/projects/${encodeURIComponent(slug)}`);
}
