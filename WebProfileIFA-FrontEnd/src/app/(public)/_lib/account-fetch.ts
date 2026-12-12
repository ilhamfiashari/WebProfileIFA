export class AccountApiError extends Error {
  status: number;
  code?: string;
  retryAfterSeconds?: number;
  /** For STEP_UP_REQUIRED: the verification parts still missing, in order. */
  need?: string[];

  constructor(
    message: string,
    status: number,
    code?: string,
    retryAfterSeconds?: number,
    need?: string[],
  ) {
    super(message);
    this.name = "AccountApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
    this.need = need;
  }
}

/** The backend's marker for "prove it's you again before changing this". */
export const STEP_UP_REQUIRED = "STEP_UP_REQUIRED";

export function isStepUpRequired(error: unknown): boolean {
  return error instanceof AccountApiError && error.code === STEP_UP_REQUIRED;
}

/** The verification parts a STEP_UP_REQUIRED answer asks for, in order. */
export function stepUpNeeds(error: unknown): string[] {
  return isStepUpRequired(error) ? ((error as AccountApiError).need ?? []) : [];
}

/** 401 on a signed-in call: the session is gone (e.g. revoked after too many wrong passphrases). */
export function isSessionEnded(error: unknown): boolean {
  return error instanceof AccountApiError && error.status === 401;
}

/**
 * Ends what is left of the login and goes back to the sign-in screen. The
 * logout call is best-effort: the session is already dead server-side, and
 * even if it fails the next page load shows the login gate.
 */
export async function signOutAndGoToLogin(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
  // Full navigation on purpose: drops every bit of client state. Reload the
  // page the student is on: the settings component is shared by the dashboard
  // (/dashboard-mahasiswa) and perwalian (/perwalian-mhs-ifa), and each renders
  // its own Google login gate for a signed-out visitor.
  window.location.replace(window.location.pathname + window.location.search);
}

export function errorMessage(error: unknown, fallback = "Terjadi kesalahan. Coba lagi."): string {
  if (error instanceof AccountApiError) return error.message;
  // The browser's own WebAuthn errors: cancelling the prompt is not a failure
  // worth shouting about.
  if (error instanceof Error && error.name === "NotAllowedError") {
    return "Verifikasi dibatalkan atau kedaluwarsa. Coba lagi.";
  }
  if (error instanceof Error && error.name === "InvalidStateError") {
    return "Perangkat ini sudah terdaftar sebagai passkey.";
  }
  return fallback;
}

/** JSON call to one of our own /api routes; throws AccountApiError on failure. */
export async function accountFetch<T = unknown>(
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
    throw new AccountApiError("Tidak bisa terhubung ke server.", 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AccountApiError(
      typeof data?.message === "string" ? data.message : "Permintaan gagal.",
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
