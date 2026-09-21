import { notFound } from "next/navigation";
import { getAdminToken } from "@/lib/adminAuth";
import { getEducationAny } from "@/lib/adminApi";
import { EducationForm } from "../../EducationForm";
import { TranslationEditor } from "../../../_shared/TranslationEditor";

export default async function EditEducationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getAdminToken();
  const item = await getEducationAny(token!, id);

  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        Edit education entry
      </h1>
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
