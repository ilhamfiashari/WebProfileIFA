"use client";

import { useEffect } from "react";

import ErrorScreen from "./ErrorScreen";

export default function ServerErrorScreen({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorScreen kind="serverError" onRetry={reset} reference={error.digest} />
  );
}
