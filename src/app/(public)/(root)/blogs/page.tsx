import { Metadata } from "next";

import BlogDirectory from "../../_components/blogs/blog-directory";
import PageContainer from "../../_components/common/page-container";
import { pagesConfig } from "../../_config/pages";
import { siteConfig } from "../../_config/site";
import { getAllBlogsMeta } from "../../_lib/blogs";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/userSession";
import { getBlogNewsletterSettings, getMyPostInteractions } from "@/utils/api";
import { NewsletterCard } from "./[slug]/_components/NewsletterCard";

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

export default async function BlogsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const { t } = await getT();
  await assertMenuVisible("blogs");
  const [{ filter }, blogs, user, newsletterSettings] = await Promise.all([
    searchParams,
    getAllBlogsMeta(),
    getCurrentUser(),
    getBlogNewsletterSettings(),
  ]);
  const interactions = user ? await getMyPostInteractions(user.email) : null;
  const initialCollection =
    filter === "saved" || filter === "liked" ? filter : "all";

  return (
    <PageContainer title={pagesConfig.blogs.title} description={pagesConfig.blogs.description}>
      {blogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="mb-4 text-4xl">✍️</p>
          <h3 className="mb-2 text-xl font-semibold text-foreground">{t("No posts yet")}</h3>
          <p className="text-sm text-muted-foreground">
            {t("Check back soon — posts are coming.")}
          </p>
        </div>
      ) : (
        <>
          <BlogDirectory
            blogs={blogs}
            loggedIn={Boolean(user)}
            initialBookmarkedSlugs={interactions?.bookmarkedSlugs ?? []}
            initialLikedSlugs={interactions?.likedSlugs ?? []}
            initialSubscribed={Boolean(interactions?.subscribed)}
            initialCollection={initialCollection}
          />
          {newsletterSettings.enabled && newsletterSettings.showOnBlogList && (
            <div className="mx-auto mt-10 max-w-xl">
              <NewsletterCard
                loggedIn={Boolean(user)}
                userEmail={user?.email}
                initialSubscribed={Boolean(interactions?.subscribed)}
                savedCount={interactions?.bookmarkedSlugs.length ?? 0}
                likedCount={interactions?.likedSlugs.length ?? 0}
              />
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
}
