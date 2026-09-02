export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // The production host advertises IPv6 addresses for external APIs (e.g.
  // oauth2.googleapis.com) but has no working IPv6 route, so undici's
  // default dual-stack attempt times out instead of falling back to IPv4.
  // Prefer IPv4 for all outbound fetches in this process.
  const dns = await import("node:dns");
  dns.setDefaultResultOrder("ipv4first");
}
