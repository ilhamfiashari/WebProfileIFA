import { siteConfig } from "./(public)/_config/site";

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        disallow: ["/admin-ifa", "/login-admin-ifa"],
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
