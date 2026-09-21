import "server-only";
import { signServiceToken } from "./serviceToken";

/**
 * `fetch` for the backend's visitor endpoints ("me" routes, comments, likes,
 * bookings, …). Each call carries a 30-second signed token naming the
 * verified visitor; the backend takes the identity from it and ignores any
 * email in the query or body. Never pass an email that came from the client —
 * it must be the one from the verified session.
 */
export async function serviceFetch(
  identity: string | { email: string; sid?: string },
  input: string | URL,
  init: RequestInit = {},
): Promise<Response> {
  const token = await signServiceToken(
    typeof identity === "string" ? { email: identity } : identity,
  );
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}
