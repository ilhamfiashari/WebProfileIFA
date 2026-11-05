"use client";

import Image from "next/image";
import Link from "next/link";

import { Icons } from "../common/icons";
import { BlogMeta } from "../../_lib/blogs";
import { intlTag } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";

interface BlogCardProps {
  blog: BlogMeta;
}

export default function BlogCard({ blog }: BlogCardProps) {
  const t = useT();
  const locale = useLocale();
  const formattedDate = new Date(blog.date).toLocaleDateString(intlTag(locale), {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const isoDate = new Date(blog.date).toISOString();

  return (
    <Link
      href={`/blogs/${blog.slug}`}
      className="group relative flex flex-col bg-background border border-border rounded-lg overflow-hidden h-full transition-all duration-300 hover:shadow-lg hover:border-primary/40 hover:-translate-y-0.5"
    >
      <article className="flex flex-col h-full">
        {blog.coverImage && (
          <div className="relative w-full h-45 shrink-0 overflow-hidden bg-muted">
            <Image
              src={blog.coverImage}
              alt={blog.title}
              fill
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background/60 to-transparent" />
          </div>
        )}

        <div className="p-5 flex flex-col grow gap-3">
          <div className="flex flex-wrap gap-1.5" aria-label={t("Tags")}>
            {blog.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-primary/10 text-primary border border-primary/20"
              >
                {tag}
              </span>
            ))}
          </div>

          <h3 className="text-lg font-bold text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors duration-200">
            {blog.title}
          </h3>

          {/* grow sits on a wrapper: on the clamped <p> itself, a card stretched by a
              taller neighbour revealed a 4th/5th line under the ellipsis. */}
          <div className="grow">
            <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed">
              {blog.description}
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-border mt-auto">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <time dateTime={isoDate} className="flex items-center gap-1">
                <Icons.calendar className="w-3.5 h-3.5" />
                {formattedDate}
              </time>
              {blog.readingTime && (
                <span className="flex items-center gap-1">
                  <Icons.clock className="w-3.5 h-3.5" />
                  {t("{n} min read", { n: blog.readingTime })}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Icons.eye className="w-3.5 h-3.5" />
                {t("{n} views", { n: blog.viewCount.toLocaleString(intlTag(locale)) })}
              </span>
            </div>
            <span
              className="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground group-hover:text-primary transition-colors duration-200"
              aria-hidden="true"
            >
              {t("Read")}
              <Icons.chevronRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </article>
    </Link>
  );
}
