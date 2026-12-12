import Image from "next/image";
import Link from "next/link";
import { Calendar, FileText, Link2 } from "lucide-react";
import type { RelatedPost } from "@/utils/api";
import { intlTag, type Locale } from "@/i18n/config";

export function RelatedPostsCard({
  posts,
  locale,
}: {
  posts: RelatedPost[];
  locale: Locale;
}) {
  if (posts.length === 0) return null;
  const isId = locale === "id";

  return (
    <section
      aria-labelledby="sidebar-related-heading"
      className="rounded-2xl border border-border bg-card p-5 shadow-xs"
    >
      <div className="mb-3.5 flex items-center gap-2">
        <Link2 className="h-4 w-4 text-foreground" aria-hidden="true" />
        <h2 id="sidebar-related-heading" className="text-sm font-bold text-foreground">
          {isId ? "Artikel Terkait" : "Related Articles"}
        </h2>
      </div>

      <ul className="space-y-3.5">
        {posts.slice(0, 4).map((related) => {
          const formattedDate = related.publishedAt
            ? new Date(related.publishedAt).toLocaleDateString(intlTag(locale), {
                timeZone: "Asia/Jakarta",
                day: "numeric",
                month: "long",
                year: "numeric",
              })
            : null;

          return (
            <li key={related.slug}>
              <Link
                href={`/blogs/${related.slug}`}
                className="group flex items-start gap-3 rounded-xl p-1.5 -m-1.5 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-primary"
              >
                <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                  {related.image ? (
                    <Image
                      src={related.image}
                      alt={related.title}
                      fill
                      sizes="80px"
                      className="object-contain"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      <FileText className="h-4 w-4" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="wrap-anywhere text-xs font-semibold leading-snug text-foreground transition-colors group-hover:text-blue-600 dark:group-hover:text-blue-400">
                    {related.title}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground">
                    {formattedDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {formattedDate}
                      </span>
                    )}
                    {formattedDate && related.readingTime ? (
                      <span aria-hidden="true">·</span>
                    ) : null}
                    {related.readingTime ? (
                      <span>
                        {isId
                          ? `${related.readingTime} menit baca`
                          : `${related.readingTime} min read`}
                      </span>
                    ) : null}
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
