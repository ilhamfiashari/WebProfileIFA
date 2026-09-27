import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyAdminRequest(
    request,
    `/perwalian-chatbot/documents/${encodeURIComponent(id)}/reindex`,
  );
}
