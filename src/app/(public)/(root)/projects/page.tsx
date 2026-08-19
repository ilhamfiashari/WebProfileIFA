import { Metadata } from "next";

import PageContainer from "../../_components/common/page-container";
import ProjectCard from "../../_components/projects/project-card";
import { pagesConfig } from "../../_config/pages";
import { getWorkProjects } from "@/utils/api";

export const metadata: Metadata = {
  title: pagesConfig.projects.metadata.title,
  description: pagesConfig.projects.metadata.description,
};

export default async function ProjectsPage() {
  const projects = await getWorkProjects();

  return (
    <PageContainer title={pagesConfig.projects.title} description={pagesConfig.projects.description}>
      <div className="mx-auto my-4 grid justify-center gap-4 sm:grid-cols-2 lg:grid-cols-3 static items-stretch">
        {projects.map((project) => (
          <ProjectCard project={project} key={project.slug} />
        ))}
      </div>
    </PageContainer>
  );
}
