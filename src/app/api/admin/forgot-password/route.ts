import { proxyPublicAuthRequest } from "@/lib/publicAuthProxy";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  return proxyPublicAuthRequest(request, "/auth/forgot-password");
}
