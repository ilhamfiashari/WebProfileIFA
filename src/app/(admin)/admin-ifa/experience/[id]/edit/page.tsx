import { getT } from "@/i18n/server";
import { getExperienceAny } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound } from "next/navigation";
import { TranslationEditor } from "../../../_shared/TranslationEditor";
import { ExperienceForm } from "../../ExperienceForm";

export default async function EditExperiencePage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  const item = await getExperienceAny(token!, id);

  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        {t("Edit experience")}
      </h1>
      <ExperienceForm
        id={item.id}
        initial={{
          position: item.position,
          company: item.company,
          location: item.location,
          startDate: item.startDate.slice(0, 10),
          endDate: item.endDate ? item.endDate.slice(0, 10) : "",
          isPresent: !item.endDate,
          description: item.description,
          achievements: item.achievements,
          skills: item.skills,
          companyUrl: item.companyUrl || "",
          logo: item.logo || "",
          order: String(item.order),
          published: item.published,
        }}
      />
      <TranslationEditor entity="experience" id={item.id} />
    </div>
  );
}
