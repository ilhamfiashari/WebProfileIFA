import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { getSkillAny } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound, redirect } from "next/navigation";
import { TranslationEditor } from "../../../_shared/TranslationEditor";
import { SkillForm } from "../../SkillForm";

export default async function EditSkillPage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const item = await getSkillAny(token, id);

  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Edit skill")}</>} />
      <SkillForm
        id={item.id}
        initial={{
          name: item.name,
          description: item.description,
          details: item.details,
          rating: String(item.rating),
          icon: item.icon,
          order: String(item.order),
          published: item.published,
        }}
      />
      <TranslationEditor entity="skill" id={item.id} />
    </div>
  );
}
