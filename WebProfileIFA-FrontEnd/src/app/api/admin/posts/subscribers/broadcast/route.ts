import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  return proxyAdminRequest(request, "/posts/admin/subscribers/broadcast");
}
