import MaintenanceScreen from "@/components/error/MaintenanceScreen";
import { getLocale } from "@/i18n/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

async function getMaintenanceInfo() {
  try {
    const res = await fetch(`${API_URL}/site-settings/maintenance`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as { message: string; endAt: string | null };
  } catch {
    return null;
  }
}

// Reached via src/proxy.ts rewriting every non-admin request here while
// maintenance mode is on — not meant to be linked to directly. Outside every
// route group (same reasoning as not-found.tsx): no app CSS/provider is
// guaranteed, so the screen is self-contained.
export default async function MaintenancePage() {
  const [locale, info] = await Promise.all([getLocale(), getMaintenanceInfo()]);
  return <MaintenanceScreen locale={locale} message={info?.message} endAt={info?.endAt} />;
}
