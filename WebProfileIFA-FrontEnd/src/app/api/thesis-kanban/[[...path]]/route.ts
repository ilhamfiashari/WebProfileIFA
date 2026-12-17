import { clientIpHeaders, clientUserAgentHeader } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { serviceFetch } from "@/lib/serviceFetch";
import { getCurrentUser } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";
const SAFE_ID = /^[a-zA-Z0-9_-]{4,64}$/;

/** Strictly validates student kanban subpaths against an explicit allowlist. */
function resolveBackendPath(segments: string[] | undefined, method: string): string | null {
  const parts = segments ?? [];
  if (parts.length === 0 && method === "GET") return "/thesis-kanban/me";
  if (parts.length === 1 && parts[0] === "capstone-candidates" && method === "GET") {
    return "/thesis-kanban/me/capstone-candidates";
  }
  if (parts.length === 1 && parts[0] === "team" && method === "POST") {
    return "/thesis-kanban/me/team";
  }
  if (parts.length === 2 && parts[0] === "team" && SAFE_ID.test(parts[1]) && method === "DELETE") {
    return `/thesis-kanban/me/team/${encodeURIComponent(parts[1])}`;
  }
  if (parts.length === 1 && parts[0] === "cards" && method === "POST") {
    return "/thesis-kanban/me/cards";
  }
  if (parts.length === 2 && parts[0] === "cards" && SAFE_ID.test(parts[1])) {
    if (method === "PATCH" || method === "DELETE") {
      return `/thesis-kanban/me/cards/${encodeURIComponent(parts[1])}`;
    }
  }
  if (
    parts.length === 3 &&
    parts[0] === "cards" &&
    SAFE_ID.test(parts[1]) &&
    parts[2] === "move" &&
    method === "PATCH"
  ) {
    return `/thesis-kanban/me/cards/${encodeURIComponent(parts[1])}/move`;
  }
  if (
    parts.length === 3 &&
    parts[0] === "cards" &&
    SAFE_ID.test(parts[1]) &&
    parts[2] === "duplicate" &&
    method === "POST"
  ) {
    return `/thesis-kanban/me/cards/${encodeURIComponent(parts[1])}/duplicate`;
  }
  if (
    parts.length === 3 &&
    parts[0] === "cards" &&
    SAFE_ID.test(parts[1]) &&
    parts[2] === "checklists" &&
    method === "POST"
  ) {
    return `/thesis-kanban/me/cards/${encodeURIComponent(parts[1])}/checklists`;
  }
  if (
    parts.length === 4 &&
    parts[0] === "cards" &&
    SAFE_ID.test(parts[1]) &&
    parts[2] === "checklists" &&
    SAFE_ID.test(parts[3]) &&
    (method === "PATCH" || method === "DELETE")
  ) {
    return `/thesis-kanban/me/cards/${encodeURIComponent(parts[1])}/checklists/${encodeURIComponent(parts[3])}`;
  }
  if (
    parts.length === 3 &&
    parts[0] === "cards" &&
    SAFE_ID.test(parts[1]) &&
    parts[2] === "attachments" &&
    method === "POST"
  ) {
    return `/thesis-kanban/me/cards/${encodeURIComponent(parts[1])}/attachments`;
  }
  if (
    parts.length === 4 &&
    parts[0] === "cards" &&
    SAFE_ID.test(parts[1]) &&
    parts[2] === "attachments" &&
    SAFE_ID.test(parts[3]) &&
    method === "DELETE"
  ) {
    return `/thesis-kanban/me/cards/${encodeURIComponent(parts[1])}/attachments/${encodeURIComponent(parts[3])}`;
  }
  if (
    parts.length === 3 &&
    parts[0] === "cards" &&
    SAFE_ID.test(parts[1]) &&
    parts[2] === "comments" &&
    method === "POST"
  ) {
    return `/thesis-kanban/me/cards/${encodeURIComponent(parts[1])}/comments`;
  }
  return null;
}

function buildSafeQueryString(request: NextRequest): string {
  const out = new URLSearchParams();
  const ownerId = request.nextUrl.searchParams.get("ownerId");
  if (ownerId && SAFE_ID.test(ownerId)) {
    out.set("ownerId", ownerId);
  }
  const q = request.nextUrl.searchParams.get("q");
  if (q && q.length <= 100) {
    out.set("q", q);
  }
  const str = out.toString();
  return str ? `?${str}` : "";
}

async function handle(request: NextRequest, context: { params: Promise<{ path?: string[] }> }) {
  if (request.method !== "GET" && !isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: "Login terlebih dahulu untuk mengakses papan tugas." },
      { status: 401 },
    );
  }

  const { path } = await context.params;
  const backendPath = resolveBackendPath(path, request.method);
  if (!backendPath) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  const qs = buildSafeQueryString(request);
  const hasBody = request.method === "POST" || request.method === "PATCH";
  const body = hasBody ? JSON.stringify(await request.json().catch(() => ({}))) : undefined;

  let res: Response;
  try {
    res = await serviceFetch(user.email, `${API_URL}${backendPath}${qs}`, {
      method: request.method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...clientIpHeaders(request),
        ...clientUserAgentHeader(request),
      },
      body,
      cache: "no-store",
    });
  } catch (error) {
    console.error("Student kanban proxy failed:", backendPath, error);
    return NextResponse.json({ message: "Could not reach the server" }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
  });
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
