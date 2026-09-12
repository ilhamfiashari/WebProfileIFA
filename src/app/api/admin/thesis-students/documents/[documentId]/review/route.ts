import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

type Params = { params: Promise<{ documentId: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const { documentId } = await params;
  return proxyAdminRequest(request, `/thesis-students/documents/${encodeURIComponent(documentId)}/review`);
}
