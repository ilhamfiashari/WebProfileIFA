import { Metadata } from "next";

import { AnimatedSection } from "../../_components/common/animated-section";
import { Icons } from "../../_components/common/icons";
import PageContainer from "../../_components/common/page-container";
import { pagesConfig } from "../../_config/pages";
import { getCertifications } from "@/utils/api";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return getStaticPageMetadata("certifications");
}

export default async function CertificationsPage() {
  const { t } = await getT();
  await assertMenuVisible("certifications");
  const certifications = await getCertifications();

  return (
    <PageContainer
      title={pagesConfig.certifications.title}
      description={pagesConfig.certifications.description}
    >
      {certifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Icons.certificate className="h-10 w-10 mb-4 text-muted-foreground" />
          <h3 className="text-xl font-semibold text-foreground mb-2">
            {t("No certifications yet")}
          </h3>
          <p className="text-muted-foreground text-sm">{t("Check back soon.")}</p>
        </div>
      ) : (
        <div className="mx-auto grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {certifications.map((cert, index) => (
            <AnimatedSection key={cert.id} delay={0.1 * (index + 1)} direction="up">
              <div className="p-6 h-full bg-background border border-border rounded-lg flex flex-col gap-2">
                <Icons.certificate className="h-6 w-6 text-primary" />
                <h3 className="font-bold text-foreground">{cert.name}</h3>
                <p className="text-sm text-muted-foreground">
                  {cert.issuer} · {cert.issueDate}
                </p>
                {cert.credentialUrl && (
                  <a
                    href={cert.credentialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    {t("View credential")}
                    <Icons.externalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </AnimatedSection>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
