import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CustomMDXStatic } from "@/components/mdx-static";
import { intlTag } from "@/i18n/config";
import { getT } from "@/i18n/server";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getCurrentUser } from "@/lib/userSession";
import {
  getBlogNewsletterSettings,
  getCommentsEnabledSetting,
  getMyPostInteractions,
  getPostComments,
} from "@/utils/api";
import { AnimatedSection } from "../../../_components/common/animated-section";
import { AnimatedText } from "../../../_components/common/animated-text";
import { ClientPageWrapper } from "../../../_components/common/client-page-wrapper";
import { Icons } from "../../../_components/common/icons";
import { buttonVariants } from "../../../_components/ui/button";
import { siteConfig } from "../../../_config/site";
import { getBlogPost } from "../../../_lib/blogs";
import { extractTocHeadings } from "../../../_lib/toc";
import { cn } from "../../../_lib/utils";
import { BookmarkButton } from "./_components/BookmarkButton";
import { CommentSection } from "./_components/CommentSection";
import { LikeButton } from "./_components/LikeButton";
import { NewsletterCard } from "./_components/NewsletterCard";
import { RelatedPostsCard } from "./_components/RelatedPostsCard";
import { ShareButton } from "./_components/ShareButton";
import { TableOfContentsCard } from "./_components/TableOfContentsCard";

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  const { t } = await getT();
  if (!post) return { title: t("Blog Post Not Found") };

  const ogImage = post.coverImage ? post.coverImage : siteConfig.ogImage;
  const title = post.seoTitle || post.title;
  const description = post.metaDescription || post.description;

  return {
    title,
    description,
    authors: [{ name: siteConfig.authorName, url: siteConfig.url }],
    keywords: post.tags,
    alternates: {
      canonical: `${siteConfig.url}/blogs/${slug}`,
    },
    openGraph: {
      title,
      description,
      url: `${siteConfig.url}/blogs/${slug}`,
      siteName: siteConfig.name,
      type: "article",
      publishedTime: post.date,
      authors: [siteConfig.authorName],
      tags: post.tags,
      images: [{ url: ogImage, alt: title }],
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { t, locale } = await getT();
  await assertMenuVisible("blogs");
  const { slug } = await params;
  const user = await getCurrentUser();
  const [post, interactions, newsletterSettings] = await Promise.all([
    getBlogPost(slug, user?.email),
    user ? getMyPostInteractions(user.email) : Promise.resolve(null),
    getBlogNewsletterSettings(),
  ]);

  if (!post) {
    notFound();
  }

  const commentsEnabled = post.commentsEnabled && (await getCommentsEnabledSetting());
  const comments = post.postId && commentsEnabled ? await getPostComments(post.postId) : [];
  const tocItems = extractTocHeadings(post.content);

  // Deduplicate tags that already match a category name (case-insensitive)
  const categorySet = new Set(post.categories.map((c) => c.trim().toLowerCase()));
  const uniqueTags = post.tags.filter((tag) => !categorySet.has(tag.trim().toLowerCase()));

  const formattedDate = new Date(post.date).toLocaleDateString(intlTag(locale), {
    timeZone: "Asia/Jakarta",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const isoDate = new Date(post.date).toISOString();
  const canonical = `${siteConfig.url}/blogs/${post.slug}`;
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    mainEntityOfPage: canonical,
    headline: post.title,
    description: post.metaDescription || post.description,
    datePublished: isoDate,
    author: {
      "@type": "Person",
      name: siteConfig.authorName,
      url: `${siteConfig.url}/about`,
    },
    ...(post.coverImage
      ? { image: [new URL(post.coverImage, siteConfig.url).href] }
      : {}),
  };

  return (
    <ClientPageWrapper>
      <script type="application/ld+json">
        {JSON.stringify(articleJsonLd).replace(/</g, "\\u003c")}
      </script>
      <div className="w-full py-8">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_350px] xl:gap-12">
          {/* Main Article Column */}
          <article className="min-w-0">
            <AnimatedText delay={0}>
              <nav aria-label={t("Breadcrumb")} className="mb-5">
                <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <li>
                    <Link href="/" className="transition-colors hover:text-foreground">
                      {t("Home")}
                    </Link>
                  </li>
                  <li aria-hidden="true">
                    <Icons.chevronRight className="h-3.5 w-3.5" />
                  </li>
                  <li>
                    <Link href="/blogs" className="transition-colors hover:text-foreground">
                      {t("Blogs")}
                    </Link>
                  </li>
                  <li aria-hidden="true">
                    <Icons.chevronRight className="h-3.5 w-3.5" />
                  </li>
                  <li
                    className="max-w-50 truncate font-medium text-foreground sm:max-w-80"
                    aria-current="page"
                  >
                    {post.title}
                  </li>
                </ol>
              </nav>
            </AnimatedText>

            <AnimatedSection direction="up">
              <header className="mb-8">
                <div className="mb-4 flex flex-wrap gap-2">
                  {post.categories.map((category) => (
                    <span
                      key={category}
                      className="inline-flex items-center rounded-md border border-border bg-muted/80 px-2.5 py-1 text-xs font-medium text-foreground"
                    >
                      {category}
                    </span>
                  ))}
                  {uniqueTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center rounded-md border border-border/70 bg-muted/50 px-2.5 py-1 text-xs font-medium text-muted-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <h1 className="mb-4 wrap-anywhere text-balance font-heading text-3xl font-extrabold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-[2.65rem]">
                  {post.title}
                </h1>

                <p className="mb-6 text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {post.description}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5 text-sm text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <address className="flex items-center gap-1.5 not-italic">
                      <Icons.user className="h-4 w-4" />
                      <span>{siteConfig.authorName}</span>
                    </address>
                    <time dateTime={isoDate} className="flex items-center gap-1.5">
                      <Icons.calendar className="h-4 w-4" />
                      {formattedDate}
                    </time>
                    {post.readingTime && (
                      <span className="flex items-center gap-1.5">
                        <Icons.clock className="h-4 w-4" />
                        {t("{n} min read", { n: post.readingTime })}
                      </span>
                    )}
                    <span className="flex items-center gap-1.5">
                      <Icons.eye className="h-4 w-4" />
                      {t("{n} views", { n: post.viewCount.toLocaleString(intlTag(locale)) })}
                    </span>
                  </div>

                  <BookmarkButton
                    slug={slug}
                    initialBookmarked={post.bookmarkedByMe}
                    initialCount={post.bookmarkCount}
                    loggedIn={Boolean(user)}
                    variant="compact"
                  />
                </div>
              </header>
            </AnimatedSection>

            {post.coverImage && (
              <AnimatedSection direction="up" delay={0.05}>
                <figure className="mb-10">
                  <Image
                    src={post.coverImage}
                    alt={post.title}
                    width={1200}
                    height={630}
                    className="h-auto w-full rounded-2xl border border-border object-cover shadow-xs"
                    loading="eager"
                    fetchPriority="high"
                  />
                </figure>
              </AnimatedSection>
            )}

            <AnimatedSection direction="up" delay={0.1}>
              <section className="blog-content">
                <CustomMDXStatic source={post.content} />
              </section>
            </AnimatedSection>

            <AnimatedSection
              direction="up"
              delay={0.12}
              className="mt-10 flex flex-wrap items-center gap-3"
            >
              <LikeButton
                slug={slug}
                initialCount={post.likeCount}
                initialLiked={post.likedByMe}
                loggedIn={Boolean(user)}
              />
              <BookmarkButton
                slug={slug}
                initialBookmarked={post.bookmarkedByMe}
                initialCount={post.bookmarkCount}
                loggedIn={Boolean(user)}
                variant="pill"
              />
              <ShareButton url={`${siteConfig.url}/blogs/${slug}`} title={post.title} />
            </AnimatedSection>

            {post.references.length > 0 && (
              <AnimatedSection direction="up" delay={0.13} className="mt-10">
                <section aria-labelledby="post-references">
                  <h2 id="post-references" className="text-lg font-semibold text-foreground">
                    {t("References")}
                  </h2>
                  <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
                    {post.references.map((reference) => (
                      <li key={`${reference.title}-${reference.url ?? ""}`}>
                        {reference.authors ? `${reference.authors}. ` : ""}
                        {reference.url ? (
                          <a
                            href={reference.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-foreground underline underline-offset-2"
                          >
                            {reference.title}
                          </a>
                        ) : (
                          <span className="font-medium text-foreground">{reference.title}</span>
                        )}
                        {reference.year ? ` (${reference.year})` : ""}
                      </li>
                    ))}
                  </ol>
                </section>
              </AnimatedSection>
            )}

            <AnimatedSection
              direction="up"
              delay={0.15}
              className="mt-10 border-t border-border pt-8"
            >
              <footer className="flex flex-wrap items-center justify-between gap-4">
                <Link
                  href="/blogs"
                  className={cn(buttonVariants({ variant: "outline" }), "gap-2 rounded-lg")}
                >
                  <Icons.chevronLeft className="h-4 w-4" />
                  {t("All posts")}
                </Link>
                <div className="text-sm text-muted-foreground">
                  {t("Written by")}{" "}
                  <span className="font-medium text-foreground">{siteConfig.authorName}</span>
                </div>
              </footer>
            </AnimatedSection>

            {commentsEnabled && (
              <AnimatedSection direction="up" delay={0.18}>
                <CommentSection
                  postId={post.postId}
                  initialComments={comments}
                  loggedIn={Boolean(user)}
                />
              </AnimatedSection>
            )}
          </article>

          {/* Right Sidebar matching mockup: Newsletter, Daftar Isi, Artikel Terkait */}
          <aside className="space-y-5 lg:sticky lg:top-24" aria-label="Sidebar artikel">
            {newsletterSettings.enabled && newsletterSettings.showOnArticlePage && (
              <NewsletterCard
                loggedIn={Boolean(user)}
                userEmail={user?.email}
                initialSubscribed={post.subscribedByMe || Boolean(interactions?.subscribed)}
                savedCount={interactions?.bookmarkedSlugs.length ?? 0}
                likedCount={interactions?.likedSlugs.length ?? 0}
              />
            )}
            <TableOfContentsCard items={tocItems} />
            <RelatedPostsCard posts={post.related} locale={locale} />
          </aside>
        </div>
      </div>
    </ClientPageWrapper>
  );
}
