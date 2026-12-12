import "server-only";
import { headers } from "next/headers";
import type { NextRequest } from "next/server";
import { clientIpHeaders, clientUserAgentHeader } from "./clientIp";
import { signServiceToken } from "./serviceToken";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export type UserAccountIdentity = { email: string; sid?: string };

export type UserAccountResult<T = unknown> = {
  ok: boolean;
  status: number;
  data: T;
  /** True when the backend could not be reached or answered with a 5xx. */
  unavailable: boolean;
};

/**
 * Route handlers hand us the request; Server Components don't, but can still
 * read the incoming headers. Either way the visitor's real IP has to reach
 * the backend, or its per-IP throttles collapse into one bucket for everyone
 * (see clientIp.ts). A route handler's request also carries the browser's own
 * User-Agent, which the "Riwayat Keamanan" / "Sesi Login Aktif" screens need
 * for their device labels — this server's own fetch would otherwise describe
 * Node, not the visitor's device.
 */
async function visitorIpHeaders(
  request?: NextRequest,
): Promise<Record<string, string>> {
  if (request)
    return { ...clientIpHeaders(request), ...clientUserAgentHeader(request) };
  try {
    const incoming = await headers();
    const ip =
      incoming.get("x-real-ip")?.trim() ||
      incoming
        .get("x-forwarded-for")
        ?.split(",")
        .map((value) => value.trim())
        .filter(Boolean)
        .at(-1);
    return ip ? { "X-Forwarded-For": ip } : {};
  } catch {
    // Not inside a request scope (build time, a background task): no visitor.
    return {};
  }
}

/**
 * Calls the backend's /user-account/* API as the given visitor. The visitor's
 * identity always comes from the verified session cookie (never from a request
 * body or query), and the backend re-checks it via the signed token.
 */
export async function callUserAccount<T = unknown>(
  path: string,
  options: {
    identity: UserAccountIdentity;
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    request?: NextRequest;
    userAgent?: string;
  },
): Promise<UserAccountResult<T>> {
  try {
    const response = await fetch(`${API_URL}/user-account${path}`, {
      method: options.method ?? "GET",
      headers: {
        Authorization: `Bearer ${await signServiceToken(options.identity)}`,
        ...(options.body !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
        ...(await visitorIpHeaders(options.request)),
      },
      body:
        options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await response.json().catch(() => null)) as T;
    return {
      ok: response.ok,
      status: response.status,
      data,
      unavailable: response.status >= 500,
    };
  } catch (error) {
    console.error(`user-account ${path} request failed:`, error);
    return {
      ok: false,
      status: 502,
      data: { message: "Tidak bisa terhubung ke server." } as T,
      unavailable: true,
    };
  }
}
