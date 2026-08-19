import { Metadata } from "next";

import PageContainer from "../../_components/common/page-container";
import SkillsCard from "../../_components/skills/skills-card";
import { pagesConfig } from "../../_config/pages";
import { skills } from "../../_config/skills";

export const metadata: Metadata = {
  title: pagesConfig.skills.metadata.title,
  description: pagesConfig.skills.metadata.description,
};

export default function SkillsPage() {
  return (
    <PageContainer title={pagesConfig.skills.title} description={pagesConfig.skills.description}>
      <SkillsCard skills={skills} />
    </PageContainer>
  );
}
