import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { getRoleDetail } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound, redirect } from "next/navigation";
import { RoleForm } from "../../RoleForm";

export default async function EditRolePage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const item = await getRoleDetail(token, id);
  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Edit role")}</>} />
      <RoleForm
        id={item.id}
        initial={{
          name: item.name,
          description: item.description || "",
          category: item.category || "",
          isActive: item.isActive,
        }}
        isSystem={item.isSystem}
        memberCount={item.memberCount}
      />
    </div>
  );
}
