import "server-only";
import type { NextRequest } from "next/server";
import { callUserAccount } from "./userAccountApi";

/**
 * Records a new login in the backend and returns its id (and whether the
 * account owes an MFA check before it counts). Every path that mints a
 * `user_session` cookie goes through this, so no cookie is ever issued for a
 * login the backend doesn't know about — such a cookie could not be listed or
 * revoked from "Sesi Login Aktif".
 *
 * Returns null when the backend can't record it; callers must then not issue
 * the cookie.
 */
export async function openBackendSession(
  request: NextRequest,
  email: string,
): Promise<{ sid: string; mfaRequired: boolean } | null> {
  const created = await callUserAccount<{ sessionId?: string; mfaRequired?: boolean }>(
    "/sessions",
    {
      method: "POST",
      identity: { email },
      body: { userAgent: request.headers.get("user-agent")?.slice(0, 300) || undefined },
      request,
    },
  );
  const sid = created.data?.sessionId;
  if (!created.ok || !sid) {
    console.error("Could not record a user session; not issuing a cookie.", {
      status: created.status,
    });
    return null;
  }
  return { sid, mfaRequired: created.data?.mfaRequired === true };
}
