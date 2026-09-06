import { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AnimatedSection } from "../../../_components/common/animated-section";
import { AnimatedText } from "../../../_components/common/animated-text";
import { ClientPageWrapper } from "../../../_components/common/client-page-wrapper";
import { Icons } from "../../../_components/common/icons";
import { buttonVariants } from "../../../_components/ui/button";
import { siteConfig } from "../../../_config/site";
import { getBlogPost } from "../../../_lib/blogs";
import { cn } from "../../../_lib/utils";
import { CustomMDX } from "@/components/mdx";
import { assertMenuVisible } from "@/lib/menuGuard";

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  if (!post) return { title: "Blog Post Not Found" };

  const ogImage = post.coverImage ? post.coverImage : siteConfig.ogImage;

  return {
    title: post.title,
    description: post.description,
    authors: [{ name: siteConfig.authorName, url: siteConfig.url }],
    keywords: post.tags,
    alternates: {
      canonical: `${siteConfig.url}/blogs/${slug}`,
    },
    openGraph: {
      title: post.title,
      description: post.description,
      url: `${siteConfig.url}/blogs/${slug}`,
      siteName: siteConfig.name,
      type: "article",
      publishedTime: post.date,
      authors: [siteConfig.authorName],
      tags: post.tags,
      images: [{ url: ogImage, width: 1200, height: 630, alt: post.title }],
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  await assertMenuVisible("blogs");
  const { slug } = await params;
  const post = await getBlogPost(slug);

  if (!post) {
    notFound();
  }

  const formattedDate = new Date(post.date).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const isoDate = new Date(post.date).toISOString();

  return (
    <ClientPageWrapper>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <AnimatedText delay={0}>
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <li>
                <Link href="/" className="hover:text-foreground transition-colors">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">
                <Icons.chevronRight className="w-3.5 h-3.5" />
              </li>
              <li>
                <Link href="/blogs" className="hover:text-foreground transition-colors">
                  Blogs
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
                  {post.readingTime} min read
                </span>
              )}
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
            <CustomMDX source={post.content} />
          </section>
        </AnimatedSection>

        <AnimatedSection direction="up" delay={0.15} className="mt-16 pt-8 border-t border-border">
          <footer className="flex items-center justify-between">
            <Link href="/blogs" className={cn(buttonVariants({ variant: "outline" }), "rounded-lg gap-2")}>
              <Icons.chevronLeft className="w-4 h-4" />
              All posts
            </Link>
            <div className="text-sm text-muted-foreground">
              Written by <span className="font-medium text-foreground">{siteConfig.authorName}</span>
            </div>
          </footer>
        </AnimatedSection>
      </article>
    </ClientPageWrapper>
  );
}
