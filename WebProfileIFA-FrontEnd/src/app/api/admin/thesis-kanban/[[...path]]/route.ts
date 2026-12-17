import { proxyAdminRequest } from "@/lib/adminProxy";
import { type NextRequest, NextResponse } from "next/server";

const SAFE_ID = /^[a-zA-Z0-9_-]{4,64}$/;

/** Strictly validates admin kanban subpaths against an explicit allowlist. */
function resolveAdminBackendPath(segments: string[] | undefined, method: string): string | null {
  const parts = segments ?? [];
  if (parts.length === 1 && parts[0] === "overview" && method === "GET") {
    return "/thesis-kanban/admin/overview";
  }
  if (parts.length === 2 && parts[0] === "students" && SAFE_ID.test(parts[1]) && method === "GET") {
    return `/thesis-kanban/admin/students/${encodeURIComponent(parts[1])}`;
  }
  if (
    parts.length === 3 &&
    parts[0] === "students" &&
    SAFE_ID.test(parts[1]) &&
    parts[2] === "cards" &&
    method === "POST"
  ) {
    return `/thesis-kanban/admin/students/${encodeURIComponent(parts[1])}/cards`;
  }
  if (
    parts.length === 5 &&
    parts[0] === "students" &&
    SAFE_ID.test(parts[1]) &&
    parts[2] === "cards" &&
    SAFE_ID.test(parts[3]) &&
    parts[4] === "move" &&
    method === "PATCH"
  ) {
    return `/thesis-kanban/admin/students/${encodeURIComponent(parts[1])}/cards/${encodeURIComponent(parts[3])}/move`;
  }
  if (
    parts.length === 5 &&
    parts[0] === "students" &&
    SAFE_ID.test(parts[1]) &&
    parts[2] === "cards" &&
    SAFE_ID.test(parts[3]) &&
    parts[4] === "attachments" &&
    method === "POST"
  ) {
    return `/thesis-kanban/admin/students/${encodeURIComponent(parts[1])}/cards/${encodeURIComponent(parts[3])}/attachments`;
  }
  if (
    parts.length === 5 &&
    parts[0] === "students" &&
    SAFE_ID.test(parts[1]) &&
    parts[2] === "cards" &&
    SAFE_ID.test(parts[3]) &&
    parts[4] === "comments" &&
    method === "POST"
  ) {
    return `/thesis-kanban/admin/students/${encodeURIComponent(parts[1])}/cards/${encodeURIComponent(parts[3])}/comments`;
  }
  return null;
}

async function handle(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  const { path } = await context.params;
  const backendPath = resolveAdminBackendPath(path, request.method);
  if (!backendPath) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }
  return proxyAdminRequest(request, backendPath);
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
