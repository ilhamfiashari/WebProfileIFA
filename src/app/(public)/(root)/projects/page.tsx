import { Metadata } from "next";

import PageContainer from "../../_components/common/page-container";
import ProjectCard from "../../_components/projects/project-card";
import { ResponsiveTabs } from "../../_components/ui/responsive-tabs";
import { pagesConfig } from "../../_config/pages";
import { getWorkProjects } from "@/utils/api";
import type { Entry } from "@/utils/api";

export const metadata: Metadata = {
  title: pagesConfig.projects.metadata.title,
  description: pagesConfig.projects.metadata.description,
};

function ProjectGrid({ projects }: { projects: Entry[] }) {
  return (
    <div className="mx-auto my-4 grid justify-center gap-4 sm:grid-cols-2 lg:grid-cols-3 static items-stretch">
      {projects.map((project) => (
        <ProjectCard project={project} key={project.slug} />
      ))}
    </div>
  );
}

export default async function ProjectsPage() {
  const projects = await getWorkProjects();
  const categories = Array.from(
    new Set(projects.map((p) => p.metadata.category).filter((c): c is string => Boolean(c))),
  );

  return (
    <PageContainer title={pagesConfig.projects.title} description={pagesConfig.projects.description}>
      {categories.length > 0 ? (
        <ResponsiveTabs
          defaultValue="all"
          items={[
            { value: "all", label: "All", content: <ProjectGrid projects={projects} /> },
            ...categories.map((category) => ({
              value: category,
              label: category,
              content: (
                <ProjectGrid projects={projects.filter((p) => p.metadata.category === category)} />
              ),
            })),
          ]}
        />
      ) : (
        <ProjectGrid projects={projects} />
      )}
    </PageContainer>
  );
}
