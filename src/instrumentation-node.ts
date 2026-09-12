import { setDefaultResultOrder } from "node:dns";
import { setDefaultAutoSelectFamily } from "node:net";

// The production host advertises IPv6 addresses for external APIs (e.g.
// oauth2.googleapis.com) but has no working IPv6 route. Node's Happy
// Eyeballs (autoSelectFamily) races the IPv4 and IPv6 connection attempts
// in parallel, and on this host that race makes the IPv4 attempt time out
// too instead of failing fast and falling back — verified against
// production: ipv4first alone still hung, disabling autoSelectFamily
// fixed it outright. Force IPv4-only outbound connections for this
// process rather than racing a family with no route.
//
// Scoped to production only: a developer's own network can easily have the
// opposite problem (IPv4 to Google broken, IPv6 fine — confirmed on one
// machine during local testing, `curl -4`/`curl -6` to oauth2.googleapis.com
// showed exactly that split), and forcing IPv4 there would make Google
// login fail locally with no way to fall back. Node's default Happy
// Eyeballs already handles that case correctly on its own.
if (process.env.NODE_ENV === "production") {
  setDefaultResultOrder("ipv4first");
  setDefaultAutoSelectFamily(false);
}
