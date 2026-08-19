import { notFound } from "next/navigation";
import { getAdminToken } from "@/lib/adminAuth";
import { getSkillAny } from "@/lib/adminApi";
import { SkillForm } from "../../SkillForm";

export default async function EditSkillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getAdminToken();
  const item = await getSkillAny(token!, id);

  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Edit skill</h1>
      <SkillForm
        id={item.id}
        initial={{
          name: item.name,
          description: item.description,
          rating: String(item.rating),
          icon: item.icon,
          order: String(item.order),
          published: item.published,
        }}
      />
    </div>
  );
}
