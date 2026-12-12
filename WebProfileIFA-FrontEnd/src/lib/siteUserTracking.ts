import "server-only";
import { serviceFetch } from "./serviceFetch";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

/**
 * Fire-and-forget: records a public Google login/logout for the admin's
 * site-users list. Never awaited by callers and never throws — this is
 * best-effort analytics, not part of the auth flow itself, so a slow or
 * failed geo lookup on the backend must never delay or break a real login.
 */
export function trackSiteUserLogin(idToken: string, clientIp?: string): void {
  fetch(`${API_URL}/site-users/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
    },
    body: JSON.stringify({ idToken }),
  }).catch((error) => {
    console.error("Failed to record site user login:", error);
  });
}

export function trackSiteUserLogout(email: string): void {
  serviceFetch(email, `${API_URL}/site-users/logout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  }).catch((error) => {
    console.error("Failed to record site user logout:", error);
  });
}
