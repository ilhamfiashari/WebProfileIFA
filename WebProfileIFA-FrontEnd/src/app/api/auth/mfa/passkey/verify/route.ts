import { USER_SESSION_COOKIE } from "@/lib/userSession";
import { USER_SESSION_MAX_AGE_SECONDS, signUserSessionToken } from "@/lib/userSessionToken";
import { userAccountRoute } from "@/lib/userAccountRoute";
import type { NextRequest } from "next/server";

export function POST(request: NextRequest) {
  return userAccountRoute(request, {
    method: "POST",
    path: "/mfa/passkey/authentication-verify",
    session: "any",
    body: true,
    invalidatesSessions: true,
    // Confirming a login's second factor is what turns its short "pending"
    // cookie into a normal one. (A step-up on an already-active login leaves
    // the cookie as it is.) The backend has already flipped the session row.
    onSuccess: async ({ session }, response) => {
      if (!session?.mfaPending) return;
      response.cookies.set(
        USER_SESSION_COOKIE,
        await signUserSessionToken(session.user, {
          sid: session.sid,
          sessionStart: session.sessionStart,
        }),
        {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: USER_SESSION_MAX_AGE_SECONDS,
        },
      );
    },
  });
}
