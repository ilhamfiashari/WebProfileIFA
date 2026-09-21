import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

export async function GET(request: NextRequest) {
  return proxyAdminRequest(request, "/site-settings/featured-courses");
}

export async function PATCH(request: NextRequest) {
  return proxyAdminRequest(request, "/site-settings/featured-courses");
}
