import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { getEducationAny } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound } from "next/navigation";
import { TranslationEditor } from "../../../_shared/TranslationEditor";
import { EducationForm } from "../../EducationForm";

export default async function EditEducationPage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  const item = await getEducationAny(token!, id);

  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Edit education entry")}</>} />
      <EducationForm
        id={item.id}
        initial={{
          institution: item.institution,
          degree: item.degree,
          field: item.field,
          location: item.location || "",
          description: item.description || "",
          order: String(item.order),
          published: item.published,
        }}
      />
      <TranslationEditor entity="education" id={item.id} />
    </div>
  );
}
