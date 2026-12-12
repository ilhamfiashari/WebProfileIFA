import { type NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

export async function GET(request: NextRequest) {
  return proxyAdminRequest(request, `/thesis-students/approval-letters${request.nextUrl.search}`);
}
