import { requireAdminUser } from "@/lib/adminAuth";
import { getGeneralSiteSettings } from "@/utils/api";
import type { ReactNode } from "react";
import { AdminShell } from "./AdminShell";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAdminUser();
  const { logoUrl } = await getGeneralSiteSettings();

  return (
    <AdminShell username={user.username} logoUrl={logoUrl}>
      {children}
    </AdminShell>
  );
}
