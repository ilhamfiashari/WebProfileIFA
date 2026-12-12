import { Metadata } from "next";

import { AnimatedSection } from "../../_components/common/animated-section";
import { Icons } from "../../_components/common/icons";
import PageContainer from "../../_components/common/page-container";
import { pagesConfig } from "../../_config/pages";
import { getEducation } from "@/utils/api";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";

export async function generateMetadata(): Promise<Metadata> {
  return getStaticPageMetadata("education");
}

export default async function EducationPage() {
  await assertMenuVisible("education");
  const education = await getEducation();

  return (
    <PageContainer title={pagesConfig.education.title} description={pagesConfig.education.description}>
      <div className="mx-auto max-w-2xl space-y-4">
        {education.map((item, index) => (
          <AnimatedSection key={item.id} delay={0.1 * (index + 1)} direction="up">
            <div className="flex items-start gap-4 p-4 sm:p-6 bg-background border border-border rounded-lg">
              <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-primary/10 text-primary">
                <Icons.education className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base sm:text-lg font-bold text-foreground">{item.institution}</h3>
                <p className="text-sm font-medium text-muted-foreground">
                  {item.degree} — {item.field}
                </p>
                <p className="text-sm text-muted-foreground">{item.location}</p>
                {item.description && (
                  <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
                )}
              </div>
            </div>
          </AnimatedSection>
        ))}
      </div>
    </PageContainer>
  );
}
