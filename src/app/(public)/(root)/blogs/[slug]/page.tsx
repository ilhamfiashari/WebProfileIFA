import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CustomMDXStatic } from "@/components/mdx-static";
import { intlTag } from "@/i18n/config";
import { getT } from "@/i18n/server";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getCurrentUser } from "@/lib/userSession";
import { getCommentsEnabledSetting, getPostComments } from "@/utils/api";
import { AnimatedSection } from "../../../_components/common/animated-section";
import { AnimatedText } from "../../../_components/common/animated-text";
import { ClientPageWrapper } from "../../../_components/common/client-page-wrapper";
import { Icons } from "../../../_components/common/icons";
import { buttonVariants } from "../../../_components/ui/button";
import { siteConfig } from "../../../_config/site";
import { getBlogPost } from "../../../_lib/blogs";
import { cn } from "../../../_lib/utils";
import { CommentSection } from "./_components/CommentSection";
import { LikeButton } from "./_components/LikeButton";
import { ShareButton } from "./_components/ShareButton";

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  const { t, locale } = await getT();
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
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { t, locale } = await getT();
  await assertMenuVisible("blogs");
  const { slug } = await params;
  const user = await getCurrentUser();
  const post = await getBlogPost(slug, user?.email);

  if (!post) {
    notFound();
  }

  const commentsEnabled = post.commentsEnabled && (await getCommentsEnabledSetting());
  const comments = post.postId && commentsEnabled ? await getPostComments(post.postId) : [];

  const formattedDate = new Date(post.date).toLocaleDateString(intlTag(locale), {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const isoDate = new Date(post.date).toISOString();

  return (
    <ClientPageWrapper>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <AnimatedText delay={0}>
          <nav aria-label={t("Breadcrumb")} className="mb-6">
            <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <li>
                <Link href="/" className="hover:text-foreground transition-colors">
                  {t("Home")}
                </Link>
              </li>
              <li aria-hidden="true">
                <Icons.chevronRight className="w-3.5 h-3.5" />
              </li>
              <li>
                <Link href="/blogs" className="hover:text-foreground transition-colors">
                  {t("Blogs")}
                </Link>
              </li>
              <li aria-hidden="true">
                <Icons.chevronRight className="w-3.5 h-3.5" />
              </li>
              <li
                className="text-foreground font-medium truncate max-w-50 sm:max-w-75"
                aria-current="page"
              >
                {post.title}
              </li>
            </ol>
          </nav>
        </AnimatedText>

        <AnimatedSection direction="up">
          <header className="mb-8">
            <div className="flex flex-wrap gap-2 mb-4">
              {post.categories.map((category) => (
                <span
                  key={category}
                  className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-foreground/10 text-foreground border border-foreground/20"
                >
                  {category}
                </span>
              ))}
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-primary/10 text-primary border border-primary/20"
                >
                  {tag}
                </span>
              ))}
            </div>

            <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl leading-tight text-foreground mb-4">
              {post.title}
            </h1>

            <p className="text-lg text-muted-foreground leading-relaxed mb-6">{post.description}</p>

            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground pb-6 border-b border-border">
              <address className="flex items-center gap-1.5 not-italic">
                <Icons.user className="w-4 h-4" />
                <span>{siteConfig.authorName}</span>
              </address>
              <time dateTime={isoDate} className="flex items-center gap-1.5">
                <Icons.calendar className="w-4 h-4" />
                {formattedDate}
              </time>
              {post.readingTime && (
                <span className="flex items-center gap-1.5">
                  <Icons.clock className="w-4 h-4" />
                  {t("{n} min read", { n: post.readingTime })}
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Icons.eye className="w-4 h-4" />
                {t("{n} views", { n: post.viewCount.toLocaleString(intlTag(locale)) })}
              </span>
            </div>
          </header>
        </AnimatedSection>

        {post.coverImage && (
          <AnimatedSection direction="up" delay={0.05}>
            <figure className="mb-10">
              <Image
                src={post.coverImage}
                alt={post.title}
                width={768}
                height={400}
                className="w-full h-auto rounded-lg border border-border object-cover"
                priority
              />
            </figure>
          </AnimatedSection>
        )}

        <AnimatedSection direction="up" delay={0.1}>
          <section className="blog-content">
            <CustomMDXStatic source={post.content} />
          </section>
        </AnimatedSection>

        <AnimatedSection direction="up" delay={0.12} className="mt-10 flex items-center gap-3">
          <LikeButton
            slug={slug}
            initialCount={post.likeCount}
            initialLiked={post.likedByMe}
            loggedIn={Boolean(user)}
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

        {post.related.length > 0 && (
          <AnimatedSection direction="up" delay={0.14} className="mt-10">
            <section aria-labelledby="post-related">
              <h2 id="post-related" className="text-lg font-semibold text-foreground">
                {t("Related posts")}
              </h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {post.related.map((related) => (
                  <li key={related.slug}>
                    <Link
                      href={`/blogs/${related.slug}`}
                      className="block h-full rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
                    >
                      <span className="block text-sm font-semibold text-foreground">
                        {related.title}
                      </span>
                      {related.summary && (
                        <span className="mt-1 line-clamp-2 block text-xs text-muted-foreground">
                          {related.summary}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </AnimatedSection>
        )}

        <AnimatedSection direction="up" delay={0.15} className="mt-10 pt-8 border-t border-border">
          <footer className="flex items-center justify-between">
            <Link
              href="/blogs"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-lg gap-2")}
            >
              <Icons.chevronLeft className="w-4 h-4" />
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
    </ClientPageWrapper>
  );
}
