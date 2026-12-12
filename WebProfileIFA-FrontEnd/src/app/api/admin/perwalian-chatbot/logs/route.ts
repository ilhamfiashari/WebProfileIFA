import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const take = request.nextUrl.searchParams.get("take");
  const query = take ? `?take=${encodeURIComponent(take)}` : "";
  return proxyAdminRequest(request, `/perwalian-chatbot/logs${query}`);
}
