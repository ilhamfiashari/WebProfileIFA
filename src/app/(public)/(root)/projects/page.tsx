import type { Metadata } from "next";

import { Icons } from "../../_components/common/icons";
import PageContainer from "../../_components/common/page-container";
import { pagesConfig } from "../../_config/pages";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return getStaticPageMetadata("projects");
}

export default async function ProjectsPage() {
  const { t } = await getT();
  await assertMenuVisible("projects");
  return (
    <PageContainer
      title={pagesConfig.projects.title}
      description={pagesConfig.projects.description}
    >
      <div className="mx-auto my-12 flex max-w-xl flex-col items-center gap-4 rounded-2xl border border-border bg-muted/40 px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icons.work className="h-7 w-7" />
        </div>
        <h2 className="text-3xl font-bold text-foreground">{t("Coming Soon")}</h2>
        <p className="max-w-md leading-relaxed text-muted-foreground">
          {t("Project details are being prepared and will be available soon.")}
        </p>
      </div>
    </PageContainer>
  );
}
