import "server-only";
import type { NextRequest } from "next/server";

const FORWARDED = ["from", "to", "category", "action", "actor", "q", "sort", "page", "pageSize"];

/** The query string for the backend, with only the filters it understands. */
export function activityLogQuery(request: NextRequest): string {
  const params = new URLSearchParams();
  for (const key of FORWARDED) {
    const value = request.nextUrl.searchParams.get(key);
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}
