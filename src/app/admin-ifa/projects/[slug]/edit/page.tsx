import { notFound } from "next/navigation";
import { Column, Heading } from "@once-ui-system/core";
import { getAdminToken } from "@/lib/adminAuth";
import { getProjectAny } from "@/lib/adminApi";
import { ContentForm } from "../../../_shared/ContentForm";

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const token = await getAdminToken();
  const project = await getProjectAny(token!, slug);

  if (!project) notFound();

  return (
    <Column fillWidth gap="24">
      <Heading variant="heading-strong-xl">Edit project</Heading>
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
          published: project.published,
        }}
      />
    </Column>
  );
}
