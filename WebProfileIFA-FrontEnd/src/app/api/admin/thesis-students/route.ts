import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

export async function GET(request: NextRequest) {
  return proxyAdminRequest(request, "/thesis-students");
}

export async function POST(request: NextRequest) {
  return proxyAdminRequest(request, "/thesis-students");
}
