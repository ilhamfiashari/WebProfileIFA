import { requireAdminUser } from "@/lib/adminAuth";
import type { ReactNode } from "react";
import { AdminShell } from "./AdminShell";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAdminUser();

  return <AdminShell username={user.username}>{children}</AdminShell>;
}
