import { getBlogPosts, getWorkProjects } from "@/utils/api";
import { routesConfig } from "./(public)/_config/routes";
import { siteConfig } from "./(public)/_config/site";

export default async function sitemap() {
  const [blogPosts, workProjects] = await Promise.all([getBlogPosts(), getWorkProjects()]);

  const blogs = blogPosts.map((post) => ({
    url: `${siteConfig.url}/blogs/${post.slug}`,
    lastModified: post.metadata.publishedAt,
  }));

  const works = workProjects.map((post) => ({
    url: `${siteConfig.url}/projects/${post.slug}`,
    lastModified: post.metadata.publishedAt,
  }));

  const staticRoutes = [
    { url: siteConfig.url, lastModified: new Date().toISOString().split("T")[0] },
    ...routesConfig.mainNav.map((route) => ({
      url: `${siteConfig.url}${route.href}`,
      lastModified: new Date().toISOString().split("T")[0],
    })),
  ];

  return [...staticRoutes, ...blogs, ...works];
}
