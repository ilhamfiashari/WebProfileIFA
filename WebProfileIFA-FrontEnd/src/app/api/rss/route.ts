import { getBlogPosts } from "@/utils/api";
import { siteConfig } from "../../(public)/_config/site";
import { NextResponse } from "next/server";

export async function GET() {
  const posts = await getBlogPosts();

  const sortedPosts = posts.sort((a, b) => {
    return new Date(b.metadata.publishedAt).getTime() - new Date(a.metadata.publishedAt).getTime();
  });

  const baseURL = siteConfig.url;

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${siteConfig.name} — Blog</title>
    <link>${baseURL}/blogs</link>
    <description>${siteConfig.description}</description>
    <language>en</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${baseURL}/api/rss" rel="self" type="application/rss+xml" />
    <managingEditor>firman.ashari@if.itera.ac.id (${siteConfig.authorName})</managingEditor>
    <webMaster>firman.ashari@if.itera.ac.id (${siteConfig.authorName})</webMaster>
    <image>
      <url>${baseURL}${siteConfig.ogImage}</url>
      <title>${siteConfig.name} — Blog</title>
      <link>${baseURL}/blogs</link>
    </image>
    ${sortedPosts
      .map(
        (post) => `
    <item>
      <title>${post.metadata.title}</title>
      <link>${baseURL}/blogs/${post.slug}</link>
      <guid>${baseURL}/blogs/${post.slug}</guid>
      <pubDate>${new Date(post.metadata.publishedAt).toUTCString()}</pubDate>
      <description><![CDATA[${post.metadata.summary}]]></description>
      ${post.metadata.image ? `<enclosure url="${baseURL}${post.metadata.image}" type="image/jpeg" />` : ""}
      ${(post.metadata.tags ?? []).map((tag) => `<category>${tag}</category>`).join("")}
      <author>firman.ashari@if.itera.ac.id (${siteConfig.authorName})</author>
    </item>`,
      )
      .join("")}
  </channel>
</rss>`;

  return new NextResponse(rssXml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
