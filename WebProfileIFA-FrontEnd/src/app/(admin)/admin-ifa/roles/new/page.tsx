import { getT } from "@/i18n/server";
import { ShieldCheck } from "lucide-react";
import { AdminFormHeader } from "../../_shared/AdminFormHeader";
import { RoleForm } from "../RoleForm";

export default async function NewRolePage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <AdminFormHeader
        icon={ShieldCheck}
        title={t("Role baru")}
        description={t("Tambahkan role baru beserta kategorinya.")}
      />
      <RoleForm />
    </div>
  );
}
