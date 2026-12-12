import { proxyAdminRequest } from "@/lib/adminProxy";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  return proxyAdminRequest(request, "/perwalian-chatbot/settings");
}

export async function PUT(request: NextRequest) {
  return proxyAdminRequest(request, "/perwalian-chatbot/settings");
}
