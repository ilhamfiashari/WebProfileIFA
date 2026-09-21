import { notFound } from "next/navigation";
import { getAdminToken } from "@/lib/adminAuth";
import { getExperienceAny } from "@/lib/adminApi";
import { ExperienceForm } from "../../ExperienceForm";
import { TranslationEditor } from "../../../_shared/TranslationEditor";

export default async function EditExperiencePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getAdminToken();
  const item = await getExperienceAny(token!, id);

  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Edit experience</h1>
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
