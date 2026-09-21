import { msg } from "@/i18n/translate";
export class AdminApiError extends Error {
  status: number;
  code?: string;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, code?: string, retryAfterSeconds?: number) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function isStepUpRequired(error: unknown): boolean {
  return error instanceof AdminApiError && error.code === "STEP_UP_REQUIRED";
}

export function errorMessage(
  error: unknown,
  fallback = msg("Something went wrong. Try again."),
): string {
  if (error instanceof AdminApiError) return error.message;
  // Cancelling the browser's own passkey prompt isn't worth shouting about.
  if (error instanceof Error && error.name === "NotAllowedError") {
    return msg("Verification was cancelled or timed out. Try again.");
  }
  if (error instanceof Error && error.name === "InvalidStateError") {
    return msg("This device is already registered as a passkey.");
  }
  return fallback;
}

/** JSON call to one of our own /api/admin routes; throws AdminApiError on failure. */
export async function adminFetch<T = unknown>(
  url: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new AdminApiError(msg("Could not reach the server."), 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AdminApiError(
      typeof data?.message === "string" ? data.message : msg("Request failed."),
      response.status,
      typeof data?.code === "string" ? data.code : undefined,
      typeof data?.retryAfterSeconds === "number" ? data.retryAfterSeconds : undefined,
    );
  }
  return data as T;
}
