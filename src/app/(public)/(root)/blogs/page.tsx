import { Metadata } from "next";

import BlogDirectory from "../../_components/blogs/blog-directory";
import PageContainer from "../../_components/common/page-container";
import { pagesConfig } from "../../_config/pages";
import { siteConfig } from "../../_config/site";
import { getAllBlogsMeta } from "../../_lib/blogs";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getStaticPageMetadata("blogs");
  return {
    ...seo,
    alternates: {
      canonical: `${siteConfig.url}/blogs`,
    },
    openGraph: {
      title: `${seo.title} | ${siteConfig.name}`,
      description: seo.description,
      url: `${siteConfig.url}/blogs`,
      siteName: siteConfig.name,
      type: "website",
    },
  };
}

export default async function BlogsPage() {
  const { t } = await getT();
  await assertMenuVisible("blogs");
  const blogs = await getAllBlogsMeta();

  return (
    <PageContainer title={pagesConfig.blogs.title} description={pagesConfig.blogs.description}>
      {blogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-4xl mb-4">✍️</p>
          <h3 className="text-xl font-semibold text-foreground mb-2">{t("No posts yet")}</h3>
          <p className="text-muted-foreground text-sm">
            {t("Check back soon — posts are coming.")}
          </p>
        </div>
      ) : <BlogDirectory blogs={blogs} />}
    </PageContainer>
  );
}
