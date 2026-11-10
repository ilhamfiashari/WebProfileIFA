import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { getProjectAny } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound } from "next/navigation";
import { ContentForm } from "../../../_shared/ContentForm";
import { TranslationEditor } from "../../../_shared/TranslationEditor";

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { t } = await getT();
  const { slug } = await params;
  const token = await getAdminToken();
  const project = await getProjectAny(token!, slug);

  if (!project) notFound();

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Edit project")}</>} />
      <ContentForm
        kind="projects"
        originalSlug={project.slug}
        initial={{
          slug: project.slug,
          title: project.title,
          summary: project.summary,
          content: project.content,
          image: project.image || "",
          link: project.link || "",
          category: project.category || "",
          published: project.published,
        }}
      />
      <TranslationEditor entity="project" id={project.id} />
    </div>
  );
}
