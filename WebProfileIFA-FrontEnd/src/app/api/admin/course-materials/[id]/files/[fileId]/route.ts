import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

type Params = { params: Promise<{ id: string; fileId: string }> };

export async function DELETE(request: NextRequest, { params }: Params) {
  const { id, fileId } = await params;
  return proxyAdminRequest(
    request,
    `/course-materials/${encodeURIComponent(id)}/files/${encodeURIComponent(fileId)}`,
  );
}
