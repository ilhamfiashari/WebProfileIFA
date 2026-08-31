import "server-only";

export const RESET_TOKEN_COOKIE = "admin_reset_session";
export const RESET_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function resetTokenCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/api/admin/reset-password",
    maxAge,
  };
}
