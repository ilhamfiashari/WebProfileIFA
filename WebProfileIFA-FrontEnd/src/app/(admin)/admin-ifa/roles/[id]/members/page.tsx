import { getT } from "@/i18n/server";
import { getRoleDetail, listAdminUsersSummary } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound, redirect } from "next/navigation";
import { AdminFormHeader } from "../../../_shared/AdminFormHeader";
import { Users } from "lucide-react";
import { MemberAssignForm } from "./MemberAssignForm";

export default async function RoleMembersPage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const [role, adminUsers] = await Promise.all([
    getRoleDetail(token, id),
    listAdminUsersSummary(token),
  ]);
  if (!role) notFound();

  return (
    <div className="flex flex-col gap-6">
      <AdminFormHeader
        icon={Users}
        title={t("Kelola Anggota — {name}", { name: role.name })}
        description={t("Pilih akun admin mana saja yang memakai role ini.")}
      />
      <MemberAssignForm role={role} adminUsers={adminUsers} />
    </div>
  );
}
