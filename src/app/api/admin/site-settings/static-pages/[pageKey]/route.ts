import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

type Params = { params: Promise<{ pageKey: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const { pageKey } = await params;
  return proxyAdminRequest(request, `/site-settings/static-pages/${encodeURIComponent(pageKey)}`);
}
