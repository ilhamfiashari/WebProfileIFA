import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const take = request.nextUrl.searchParams.get("take");
  return proxyAdminRequest(
    request,
    `/quality-chatbot/logs${take ? `?take=${encodeURIComponent(take)}` : ""}`,
  );
}
