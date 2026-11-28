import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  return proxyAdminRequest(request, "/posts/admin/subscribers");
}

export async function POST(request: NextRequest) {
  return proxyAdminRequest(request, "/posts/admin/subscribers");
}
