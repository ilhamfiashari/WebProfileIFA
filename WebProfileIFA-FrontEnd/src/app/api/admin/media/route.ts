import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

const FORWARDED = ["type", "q", "ext", "period", "sort", "page", "pageSize"];

export async function GET(request: NextRequest) {
  const params = new URLSearchParams();
  for (const key of FORWARDED) {
    const value = request.nextUrl.searchParams.get(key);
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return proxyAdminRequest(request, `/media${query ? `?${query}` : ""}`);
}
