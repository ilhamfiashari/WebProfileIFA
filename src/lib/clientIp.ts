import "server-only";
import type { NextRequest } from "next/server";

/** The real visitor IP as seen by Nginx, forwarded to us via X-Real-IP/X-Forwarded-For. */
export function getClientIp(request: NextRequest): string | undefined {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded
    ?.split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .at(-1);
}
