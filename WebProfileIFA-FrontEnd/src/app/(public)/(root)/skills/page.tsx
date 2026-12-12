import { Metadata } from "next";

import PageContainer from "../../_components/common/page-container";
import SkillsCard from "../../_components/skills/skills-card";
import { pagesConfig } from "../../_config/pages";
import { getSkills } from "@/utils/api";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";

export async function generateMetadata(): Promise<Metadata> {
  return getStaticPageMetadata("skills");
}

export default async function SkillsPage() {
  await assertMenuVisible("skills");
  const skills = await getSkills();
  const sorted = skills.slice().sort((a, b) => b.rating - a.rating);

  return (
    <PageContainer title={pagesConfig.skills.title} description={pagesConfig.skills.description}>
      <SkillsCard skills={sorted} showFilters />
    </PageContainer>
  );
}
