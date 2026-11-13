import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

type Params = { params: Promise<{ slug: string; revisionId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { slug, revisionId } = await params;
  return proxyAdminRequest(
    request,
    `/posts/admin/${encodeURIComponent(slug)}/revisions/${encodeURIComponent(revisionId)}`,
  );
}
