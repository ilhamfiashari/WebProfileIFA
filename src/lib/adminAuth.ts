import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE } from "./adminCookie";

export { ADMIN_COOKIE };
const API_URL = process.env.API_URL || "http://localhost:3000/api";

export type AdminUser = { id: string; username: string };

export async function getAdminToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(ADMIN_COOKIE)?.value ?? null;
}

export async function getAdminUser(): Promise<AdminUser | null> {
  const token = await getAdminToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as AdminUser;
  } catch (error) {
    console.error("Failed to verify admin session:", error);
    return null;
  }
}

/** Use in server components under /admin-ifa. Redirects to the login page if not authenticated. */
export async function requireAdminUser(): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!user) redirect("/login-admin-ifa");
  return user;
}
