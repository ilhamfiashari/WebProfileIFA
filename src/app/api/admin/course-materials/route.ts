import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const courseId = request.nextUrl.searchParams.get("courseId") || "";
  return proxyAdminRequest(
    request,
    `/course-materials/admin/all?courseId=${encodeURIComponent(courseId)}`,
  );
}

export async function POST(request: NextRequest) {
  return proxyAdminRequest(request, "/course-materials");
}
