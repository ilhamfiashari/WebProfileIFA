export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // The production host advertises IPv6 addresses for external APIs (e.g.
  // oauth2.googleapis.com) but has no working IPv6 route. Node's Happy
  // Eyeballs (autoSelectFamily) races the IPv4 and IPv6 connection attempts
  // in parallel, and on this host that race makes the IPv4 attempt time out
  // too instead of failing fast and falling back — verified against
  // production: ipv4first alone still hung, disabling autoSelectFamily
  // fixed it outright. Force IPv4-only outbound connections for this
  // process rather than racing a family with no route.
  const [dns, net] = await Promise.all([import("node:dns"), import("node:net")]);
  dns.setDefaultResultOrder("ipv4first");
  net.setDefaultAutoSelectFamily(false);
}
