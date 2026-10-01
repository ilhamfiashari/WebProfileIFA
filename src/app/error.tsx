"use client";

import ServerErrorScreen from "@/components/error/ServerErrorScreen";

// Any error thrown while rendering a route below the root layout.
export default function RouteError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ServerErrorScreen {...props} />;
}
