export async function register() {
  // A separate file (rather than importing "node:dns"/"node:net" directly
  // here, guarded by an if) so bundlers can dead-code-eliminate the Node-only
  // module from the Edge Runtime variant of this file instead of warning
  // about it — see https://nextjs.org/docs/messages/node-module-in-edge-runtime.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
