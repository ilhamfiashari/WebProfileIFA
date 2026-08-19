import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

export async function POST(request: NextRequest) {
  return proxyAdminRequest(request, "/auth/change-password");
}
