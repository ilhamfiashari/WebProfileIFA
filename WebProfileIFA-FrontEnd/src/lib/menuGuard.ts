import "server-only";
import { notFound } from "next/navigation";
import { getMenuVisibility } from "@/utils/api";

/**
 * Server-side gate for a page whose nav entry can be hidden from the admin
 * Site Settings panel. Hiding a menu item only removes it from the nav, so
 * every page it points at (including nested/dynamic routes under it) calls
 * this first — that's what actually keeps the URL unreachable, not just
 * unlinked.
 */
export async function assertMenuVisible(key: string) {
  const visibility = await getMenuVisibility();
  if (visibility[key] === false) {
    notFound();
  }
}
