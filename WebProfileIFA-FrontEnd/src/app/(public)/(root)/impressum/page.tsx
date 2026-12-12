import { getT } from "@/i18n/server";
import type { Metadata } from "next";
import Link from "next/link";
import PageContainer from "../../_components/common/page-container";
import { siteConfig } from "../../_config/site";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t("Impressum"),
    description: t("Site ownership, academic affiliation, and contact details."),
  };
}

export default async function ImpressumPage() {
  const { t } = await getT();

  return (
    <PageContainer
      title={t("Impressum")}
      description={t("Site ownership, academic affiliation, and contact details.")}
    >
      <div className="mx-auto max-w-3xl space-y-6 pb-12 text-sm leading-relaxed text-muted-foreground">
        <section className="rounded-2xl border border-border bg-card p-6 text-card-foreground">
          <h2 className="font-heading text-lg font-semibold text-foreground">
            {t("Site Maintainer")}
          </h2>
          <dl className="mt-3 space-y-2 text-muted-foreground">
            <div>
              <dt className="font-medium text-foreground">{t("Name")}</dt>
              <dd>{siteConfig.authorName}</dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">{t("Role & Affiliation")}</dt>
              <dd>
                {t("Informatics Lecturer, Institut Teknologi Sumatera (ITERA), Lampung, Indonesia")}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">{t("Contact")}</dt>
              <dd>
                <Link href="/contact" className="text-primary underline underline-offset-2">
                  {t("Contact form")}
                </Link>
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-border bg-card p-6 text-card-foreground">
          <h2 className="font-heading text-lg font-semibold text-foreground">
            {t("Purpose of This Website")}
          </h2>
          <p className="mt-2 text-muted-foreground">
            {t(
              "This website serves as an academic portfolio, technical blog, interactive cybersecurity & networking lab, and student supervision portal.",
            )}
          </p>
        </section>
      </div>
    </PageContainer>
  );
}
