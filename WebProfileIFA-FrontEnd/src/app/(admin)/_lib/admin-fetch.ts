import { msg } from "@/i18n/translate";
export class AdminApiError extends Error {
  status: number;
  code?: string;
  retryAfterSeconds?: number;
  /** On STEP_UP_REQUIRED: the verification parts still missing, in order. */
  need?: string[];

  constructor(
    message: string,
    status: number,
    code?: string,
    retryAfterSeconds?: number,
    need?: string[],
  ) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
    this.need = need;
  }
}

export function isStepUpRequired(error: unknown): boolean {
  return error instanceof AdminApiError && error.code === "STEP_UP_REQUIRED";
}

/**
 * The backend revoked this session (too many wrong passwords). The cookie is
 * still on the browser, and the login page bounces signed-in visitors back
 * into the panel, so clear it through the logout route (which wipes the admin
 * cookies even when the backend call fails) before going to the login page.
 */
export async function signOutAndGoToLogin(): Promise<void> {
  await fetch("/api/admin/logout", { method: "POST" }).catch(() => undefined);
  // Full navigation on purpose: drops every bit of client state.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/login-admin-ifa");
}

/** The verification parts a STEP_UP_REQUIRED answer asks for, in order. */
export function stepUpNeeds(error: unknown): string[] {
  return error instanceof AdminApiError && error.code === "STEP_UP_REQUIRED"
    ? (error.need ?? [])
    : [];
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
      Array.isArray(data?.need)
        ? data.need.filter((part: unknown): part is string => typeof part === "string")
        : undefined,
    );
  }
  return data as T;
}
