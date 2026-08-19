import { Metadata } from "next";

import PageContainer from "../../_components/common/page-container";
import Timeline from "../../_components/experience/timeline";
import { pagesConfig } from "../../_config/pages";
import { siteConfig } from "../../_config/site";
import { getExperiences } from "@/utils/api";

export const metadata: Metadata = {
  title: `${pagesConfig.experience.metadata.title} | Professional Experience Timeline`,
  description: pagesConfig.experience.metadata.description,
  alternates: {
    canonical: `${siteConfig.url}/experience`,
  },
};

export default async function ExperiencePage() {
  const experiences = await getExperiences();

  return (
    <PageContainer title={pagesConfig.experience.title} description={pagesConfig.experience.description}>
      <Timeline experiences={experiences} />
    </PageContainer>
  );
}
