"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";
import styles from "./blog-directory.module.css";

import { Icons } from "../common/icons";
import { BlogMeta } from "../../_lib/blogs";
import { intlTag } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";
import { BookmarkButton } from "../../(root)/blogs/[slug]/_components/BookmarkButton";

interface BlogCardProps {
  blog: BlogMeta;
  loggedIn?: boolean;
  bookmarked?: boolean;
  liked?: boolean;
  onBookmarkChange?: (slug: string, bookmarked: boolean) => void;
}

export default function BlogCard({
  blog,
  loggedIn = false,
  bookmarked = false,
  liked = false,
  onBookmarkChange,
}: BlogCardProps) {
  const t = useT();
  const locale = useLocale();
  const formattedDate = new Date(blog.date).toLocaleDateString(intlTag(locale), {
    timeZone: "Asia/Jakarta",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const isoDate = new Date(blog.date).toISOString();

  return (
    <div className={`${styles.articleCard} group relative flex h-full flex-col overflow-hidden rounded-lg border border-border bg-background hover:border-primary/40 focus-within:border-primary/60`}>
      {/* Floating bookmark button sits outside the Link so there are no nested <a> elements */}
      <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5">
        {liked && (
          <span
            title={locale === "id" ? "Disukai" : "Liked"}
            aria-label={locale === "id" ? "Disukai" : "Liked"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-rose-500/30 bg-background/90 text-rose-500 shadow-xs backdrop-blur-xs"
          >
            <Heart className="h-4 w-4 fill-current" />
          </span>
        )}
        <BookmarkButton
          slug={blog.slug}
          initialBookmarked={bookmarked}
          loggedIn={loggedIn}
          variant="icon"
          showCount={false}
          onChange={(next) => onBookmarkChange?.(blog.slug, next)}
        />
      </div>

      <Link href={`/blogs/${blog.slug}`} className="flex h-full flex-col rounded-lg focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-2">
        <article className="flex h-full flex-col">
          {blog.coverImage && (
            <div className={`${styles.articleCover} relative aspect-video w-full shrink-0 overflow-hidden bg-muted`}>
              <Image
                src={blog.coverImage}
                alt={blog.title}
                fill
                sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 33vw"
                className="object-contain"
              />
            </div>
          )}

          <div className="flex grow flex-col gap-3 p-5">
            <div className="flex flex-wrap gap-1.5 pr-10" aria-label={t("Tags")}>
              {blog.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center rounded-md border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                >
                  {tag}
                </span>
              ))}
            </div>

            <h3 className="wrap-anywhere text-lg font-bold leading-snug text-foreground transition-colors duration-200 group-hover:text-primary group-focus-within:text-primary">
              {blog.title}
            </h3>

            <div className="grow">
              <p className="wrap-anywhere text-sm leading-relaxed text-muted-foreground">
                {blog.description}
              </p>
            </div>

            <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <time dateTime={isoDate} className="flex items-center gap-1">
                  <Icons.calendar className="h-3.5 w-3.5" />
                  {formattedDate}
                </time>
                {blog.readingTime && (
                  <span className="flex items-center gap-1">
                    <Icons.clock className="h-3.5 w-3.5" />
                    {t("{n} min read", { n: blog.readingTime })}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Icons.eye className="h-3.5 w-3.5" />
                  {t("{n} views", { n: blog.viewCount.toLocaleString(intlTag(locale)) })}
                </span>
              </div>
              <span
                className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-muted-foreground transition-colors duration-200 group-hover:text-primary group-focus-within:text-primary"
                aria-hidden="true"
              >
                {t("Read")}
                <Icons.chevronRight className="h-3 w-3 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-focus-within:translate-x-0.5" />
              </span>
            </div>
          </div>
        </article>
      </Link>
    </div>
  );
}
