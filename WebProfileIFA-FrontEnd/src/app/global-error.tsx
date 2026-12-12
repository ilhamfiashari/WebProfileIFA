"use client";

import ServerErrorScreen from "@/components/error/ServerErrorScreen";

// Last resort: the root layout itself failed, so there is no <html>, no
// server-resolved locale and no provider — the screen detects the language
// (cookie, then browser) and theme on its own.
export default function GlobalError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body>
        <ServerErrorScreen {...props} />
      </body>
    </html>
  );
}
