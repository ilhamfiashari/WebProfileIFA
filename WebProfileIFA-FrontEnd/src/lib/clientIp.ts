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

/**
 * Headers to attach to every backend call made on a visitor's behalf.
 *
 * Without this the backend sees 127.0.0.1 for everyone — this Next.js server
 * is its only client — so its per-IP throttles (login attempts, self-booking,
 * bug reports, progress writes) collapse into a single bucket shared by the
 * whole internet. That is both a weaker brute-force defence and a trivial
 * denial of service: one visitor burning the limit locks out everybody else.
 * Forwarding the real IP is what makes those limits per-visitor, which is how
 * they were written. The backend runs with `trust proxy: 1`, so it reads the
 * last entry here as the client address.
 */
export function clientIpHeaders(request: NextRequest): Record<string, string> {
  const ip = getClientIp(request);
  return ip ? { "X-Forwarded-For": ip } : {};
}

/**
 * The browser's own User-Agent, for the backend's "Active Sessions" labels.
 * Sent in a dedicated header because this server's own fetch UA describes
 * Node, not the device.
 */
export function clientUserAgentHeader(request: NextRequest): Record<string, string> {
  const userAgent = request.headers.get("user-agent")?.trim();
  return userAgent ? { "X-Client-User-Agent": userAgent.slice(0, 300) } : {};
}
