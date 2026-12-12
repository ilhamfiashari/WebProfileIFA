import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/adminProxy";

type Params = { params: Promise<{ entity: string; id: string }> };

// Only the language is forwarded, validated here so nothing else rides along.
const path = (request: NextRequest, entity: string, id: string) => {
  const locale = request.nextUrl.searchParams.get("locale");
  const query = locale === "en" || locale === "id" ? `?locale=${locale}` : "";
  return `/translations/admin/${encodeURIComponent(entity)}/${encodeURIComponent(id)}${query}`;
};

export async function GET(request: NextRequest, { params }: Params) {
  const { entity, id } = await params;
  return proxyAdminRequest(request, path(request, entity, id));
}

export async function PUT(request: NextRequest, { params }: Params) {
  const { entity, id } = await params;
  return proxyAdminRequest(request, path(request, entity, id));
}
