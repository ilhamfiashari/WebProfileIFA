import { getBlogPosts } from "@/utils/api";
import { softwareSecurityMeetings } from "@/data/software-security-course";
import { routesConfig } from "./(public)/_config/routes";
import { siteConfig } from "./(public)/_config/site";

export default async function sitemap() {
  const blogPosts = await getBlogPosts();

  const blogs = blogPosts.map((post) => ({
    url: `${siteConfig.url}/blogs/${post.slug}`,
    lastModified: post.metadata.publishedAt,
  }));

  const staticRoutes = [
    { url: siteConfig.url, lastModified: new Date().toISOString().split("T")[0] },
    ...[...routesConfig.mainNav, ...routesConfig.moreNav]
      .filter((route) => !("external" in route && route.external))
      .map((route) => ({
      url: `${siteConfig.url}${route.href}`,
      lastModified: new Date().toISOString().split("T")[0],
    })),
  ];

  const softwareSecurityMaterials = [
    {
      url: `${siteConfig.url}/courses/keamanan-dalam-perangkat-lunak`,
      lastModified: new Date().toISOString().split("T")[0],
    },
    ...softwareSecurityMeetings.map((meeting) => ({
      url: `${siteConfig.url}/courses/keamanan-dalam-perangkat-lunak/pertemuan/${meeting.number}`,
      lastModified: new Date().toISOString().split("T")[0],
    })),
  ];

  return [...staticRoutes, ...softwareSecurityMaterials, ...blogs];
}
