import { SignJWT, jwtVerify } from "jose";

// Deliberately free of `server-only` and `next/headers` so the middleware
// (which runs before route handlers and is the only place that sees every
// request) can verify and re-issue sessions too. Cookie-store access lives
// in userSession.ts, which builds on this.

// Separate cookie namespace from ADMIN_COOKIE (adminCookie.ts) — a public/student
// session must never be mistakable for an admin panel session.
export const USER_SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-user_session" : "user_session";

/**
 * Sliding idle window: the token itself expires this long after the last
 * request, and the middleware re-issues it on activity. Stop using the site
 * for longer than this and the next request arrives with an expired token,
 * which is exactly an automatic logout.
 */
export const USER_SESSION_IDLE_SECONDS = 2 * 60 * 60;

/**
 * Hard ceiling on how long one login can be renewed for, no matter how
 * active it is — a stolen cookie can't be slid forward indefinitely.
 */
export const USER_SESSION_ABSOLUTE_SECONDS = 7 * 24 * 60 * 60;

/** Cookie maxAge: the idle window. Kept in sync with the token's own exp. */
export const USER_SESSION_MAX_AGE_SECONDS = USER_SESSION_IDLE_SECONDS;

/**
 * A login that still owes an MFA check gets a short, non-renewable token:
 * the prompt has to be completed within this window or the login starts over.
 * Kept equal to the backend's MFA_PENDING_MS.
 */
export const USER_SESSION_MFA_PENDING_SECONDS = 10 * 60;

export type SessionUser = {
  email: string;
  name?: string;
  picture?: string;
};

export type VerifiedSession = {
  user: SessionUser;
  /** Unix seconds when this login first happened (survives every refresh). */
  sessionStart: number;
  /** Id of the backend UserSession row — what makes this login revocable. */
  sid: string;
  /**
   * True while the login still owes an MFA check. Such a token proves who the
   * visitor is but must never be treated as "logged in"; it lives in the
   * signed token (not only in the database) so it holds even if the backend
   * can't be reached to ask.
   */
  mfaPending: boolean;
};

function getSecretKey(): Uint8Array {
  const secret = process.env.USER_SESSION_SECRET;
  if (!secret) {
    throw new Error("USER_SESSION_SECRET environment variable is not set");
  }
  return new TextEncoder().encode(secret);
}

export async function signUserSessionToken(
  user: SessionUser,
  options: { sid: string; sessionStart?: number; mfaPending?: boolean },
): Promise<string> {
  const start = options.sessionStart ?? Math.floor(Date.now() / 1000);
  return new SignJWT({
    email: user.email,
    name: user.name,
    picture: user.picture,
    sessionStart: start,
    sid: options.sid,
    ...(options.mfaPending ? { mfa: "pending" } : {}),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(
      `${options.mfaPending ? USER_SESSION_MFA_PENDING_SECONDS : USER_SESSION_IDLE_SECONDS}s`,
    )
    .sign(getSecretKey());
}

/**
 * Returns null for anything that isn't a currently-valid session: a bad
 * signature, an expired token (i.e. idle too long), or one whose original
 * login is older than the absolute ceiling.
 */
export async function verifyUserSessionToken(token: string): Promise<VerifiedSession | null> {
  try {
    // jwtVerify enforces `exp`, which is what makes the idle window bite.
    // Pinning the algorithm keeps the accepted set from ever widening past
    // the one we sign with.
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (typeof payload.email !== "string") return null;
    // Tokens minted before sessions were tracked server-side carry no sid and
    // can never be revoked or listed, so they don't count as a login anymore
    // (the visitor just signs in again — the idle window is only 2 hours).
    if (typeof payload.sid !== "string" || !payload.sid) return null;

    const nowSeconds = Math.floor(Date.now() / 1000);
    const sessionStart =
      typeof payload.sessionStart === "number"
        ? payload.sessionStart
        : typeof payload.iat === "number"
          ? payload.iat
          : nowSeconds;

    if (nowSeconds - sessionStart > USER_SESSION_ABSOLUTE_SECONDS) return null;

    return {
      user: {
        email: payload.email,
        name: typeof payload.name === "string" ? payload.name : undefined,
        picture: typeof payload.picture === "string" ? payload.picture : undefined,
      },
      sessionStart,
      sid: payload.sid,
      mfaPending: payload.mfa === "pending",
    };
  } catch {
    return null;
  }
}
