import { Metadata } from "next";

import BlogCard from "../../_components/blogs/blog-card";
import { AnimatedSection } from "../../_components/common/animated-section";
import PageContainer from "../../_components/common/page-container";
import { pagesConfig } from "../../_config/pages";
import { siteConfig } from "../../_config/site";
import { getAllBlogsMeta } from "../../_lib/blogs";
import { assertMenuVisible } from "@/lib/menuGuard";

export const metadata: Metadata = {
  title: pagesConfig.blogs.metadata.title,
  description: pagesConfig.blogs.metadata.description,
  alternates: {
    canonical: `${siteConfig.url}/blogs`,
  },
  openGraph: {
    title: `${pagesConfig.blogs.metadata.title} | ${siteConfig.name}`,
    description: pagesConfig.blogs.metadata.description,
    url: `${siteConfig.url}/blogs`,
    siteName: siteConfig.name,
    type: "website",
  },
};

export default async function BlogsPage() {
  await assertMenuVisible("blogs");
  const blogs = await getAllBlogsMeta();

  return (
    <PageContainer title={pagesConfig.blogs.title} description={pagesConfig.blogs.description}>
      {blogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-4xl mb-4">✍️</p>
          <h3 className="text-xl font-semibold text-foreground mb-2">No posts yet</h3>
          <p className="text-muted-foreground text-sm">Check back soon — posts are coming.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-2">
          {blogs.map((blog, index) => (
            <AnimatedSection key={blog.slug} delay={0.05 * index} direction="up" className="h-full">
              <BlogCard blog={blog} />
            </AnimatedSection>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
