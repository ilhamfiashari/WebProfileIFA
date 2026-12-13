import type { Metadata } from "next";
import { getLocale } from "@/i18n/server";
import { assertMenuVisible } from "@/lib/menuGuard";
import SkillsCard from "../../_components/skills/skills-card";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";
import { getResearchInterests } from "./profile-interests";

export async function generateMetadata(): Promise<Metadata> {
  return getStaticPageMetadata("skills");
}

export default async function SkillsPage() {
  await assertMenuVisible("skills");
  const interests = await getResearchInterests((await getLocale()) === "en");
  return <SkillsCard skills={interests} showFilters />;
}
