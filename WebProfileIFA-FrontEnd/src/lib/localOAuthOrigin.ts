/** Loopback hosts have separate cookie jars. Start OAuth on the configured
 * callback origin so a 127.0.0.1 visit cannot lose its state cookie at localhost.
 * Never rewrite a public host or construct a callback from browser input. */
export function canonicalLocalOAuthLogin(requestUrl: string, callbackUrl: string): URL | null {
  const request = new URL(requestUrl),
    callback = new URL(callbackUrl);
  const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
  if (
    request.origin === callback.origin ||
    !loopback.has(request.hostname) ||
    !loopback.has(callback.hostname)
  )
    return null;
  if (!["http:", "https:"].includes(callback.protocol)) return null;
  const canonical = new URL("/api/auth/google/login", callback.origin);
  canonical.search = request.search;
  return canonical;
}
