"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Pause,
  Play,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import styles from "./blog-directory.module.css";

import type { BlogMeta } from "../../_lib/blogs";
import { useLocale } from "@/i18n/client";
import BlogCard from "./blog-card";

const PER_PAGE = 12;
const SLIDE_INTERVAL = 6000;

type CollectionFilter = "all" | "saved" | "liked";

const copy = {
  id: {
    search: "Cari artikel, topik, atau tag…",
    featured: "Artikel unggulan",
    read: "Baca artikel",
    all: "Semua artikel",
    saved: "Disimpan",
    liked: "Disukai",
    subscribedBadge: "Langganan aktif",
    latest: "Artikel terbaru",
    savedHeading: "Artikel yang Disimpan",
    likedHeading: "Artikel yang Disukai",
    views: "dilihat",
    empty: "Tidak ada artikel yang cocok.",
    emptyHint: "Coba kata kunci atau kategori lain.",
    emptySaved: "Belum ada artikel yang disimpan.",
    emptySavedHint: "Klik ikon simpan di pojok kartu artikel atau di halaman baca untuk menambahkannya ke sini.",
    emptyLiked: "Belum ada artikel yang disukai.",
    emptyLikedHint: "Buka artikel dan klik tombol suka untuk menandainya.",
    loginTitle: "Masuk untuk melihat artikel tersimpan & disukai",
    loginHint: "Masuk dengan akun Google agar daftar artikel yang kamu simpan dan sukai tersinkronisasi.",
    loginButton: "Masuk dengan Google",
    previous: "Halaman sebelumnya",
    next: "Halaman berikutnya",
    page: "Halaman",
  },
  en: {
    search: "Search articles, topics, or tags…",
    featured: "Featured article",
    read: "Read article",
    all: "All articles",
    saved: "Saved",
    liked: "Liked",
    subscribedBadge: "Subscribed",
    latest: "Latest articles",
    savedHeading: "Saved Articles",
    likedHeading: "Liked Articles",
    views: "views",
    empty: "No matching articles.",
    emptyHint: "Try another keyword or category.",
    emptySaved: "No saved articles yet.",
    emptySavedHint: "Click the bookmark icon on any article card or reading page to save it here.",
    emptyLiked: "No liked articles yet.",
    emptyLikedHint: "Open an article and tap the heart button to collect your favorites.",
    loginTitle: "Sign in to view your saved & liked articles",
    loginHint: "Sign in with Google to keep your bookmarked and liked articles synced.",
    loginButton: "Sign in with Google",
    previous: "Previous page",
    next: "Next page",
    page: "Page",
  },
};

function byNewest(a: BlogMeta, b: BlogMeta) {
  return new Date(b.date).getTime() - new Date(a.date).getTime();
}

function byPopularity(a: BlogMeta, b: BlogMeta) {
  return b.viewCount - a.viewCount || byNewest(a, b);
}

function matches(blog: BlogMeta, query: string, category: string) {
  if (category && !blog.categories.includes(category)) return false;
  if (!query) return true;
  const haystack = [blog.title, blog.description, ...blog.tags, ...blog.categories]
    .join(" ")
    .toLocaleLowerCase();
  return haystack.includes(query);
}

export default function BlogDirectory({
  blogs,
  loggedIn = false,
  initialBookmarkedSlugs = [],
  initialLikedSlugs = [],
  initialSubscribed = false,
  initialCollection = "all",
}: {
  blogs: BlogMeta[];
  loggedIn?: boolean;
  initialBookmarkedSlugs?: string[];
  initialLikedSlugs?: string[];
  initialSubscribed?: boolean;
  initialCollection?: CollectionFilter;
}) {
  const locale = useLocale();
  const reducedMotion = useReducedMotion();
  const directoryRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const seen = useRef(new WeakSet<Element>());
  const text = copy[locale === "id" ? "id" : "en"];
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [collection, setCollection] = useState<CollectionFilter>(initialCollection);
  const [bookmarkedSlugs, setBookmarkedSlugs] = useState<string[]>(initialBookmarkedSlugs);
  const [likedSlugs] = useState<string[]>(initialLikedSlugs);
  const [page, setPage] = useState(1);
  const [slide, setSlide] = useState(0);
  const [autoplayPaused, setAutoplayPaused] = useState(false);
  const [pointerInside, setPointerInside] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [heroVisible, setHeroVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);

  const bookmarkedSet = useMemo(() => new Set(bookmarkedSlugs), [bookmarkedSlugs]);
  const likedSet = useMemo(() => new Set(likedSlugs), [likedSlugs]);

  const categories = useMemo(
    () =>
      [...new Set(blogs.flatMap((blog) => blog.categories))].sort((a, b) => a.localeCompare(b)),
    [blogs],
  );
  const featured = useMemo(() => [...blogs].sort(byPopularity).slice(0, 4), [blogs]);
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return [...blogs]
      .filter((blog) => {
        if (collection === "saved" && !bookmarkedSet.has(blog.slug)) return false;
        if (collection === "liked" && !likedSet.has(blog.slug)) return false;
        return matches(blog, q, category);
      })
      .sort(byNewest);
  }, [blogs, bookmarkedSet, category, collection, likedSet, query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const activePage = Math.min(page, pageCount);
  const displayed = filtered.slice((activePage - 1) * PER_PAGE, activePage * PER_PAGE);
  const hero = featured[slide % Math.max(featured.length, 1)];
  const autoplay =
    reducedMotion === false &&
    !autoplayPaused &&
    !pointerInside &&
    !focusInside &&
    heroVisible &&
    pageVisible &&
    featured.length > 1;

  useEffect(() => {
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    onVisibility();
    const node = heroRef.current;
    if (!node) return () => document.removeEventListener("visibilitychange", onVisibility);
    const observer = new IntersectionObserver(([entry]) => setHeroVisible(entry.isIntersecting), {
      threshold: 0.2,
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [featured.length]);

  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setTimeout(
      () => setSlide((current) => (current + 1) % featured.length),
      SLIDE_INTERVAL,
    );
    return () => window.clearTimeout(timer);
  }, [autoplay, slide, featured.length]);

  useEffect(() => {
    const root = directoryRef.current;
    if (!root || reducedMotion || !("IntersectionObserver" in window)) return;
    const animations: Animation[] = [];
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(({ target, isIntersecting }) => {
          if (!isIntersecting || seen.current.has(target)) return;
          seen.current.add(target);
          observer.unobserve(target);
          const index = Number((target as HTMLElement).dataset.revealIndex ?? 0);
          animations.push(
            target.animate(
              [
                { opacity: 0.15, transform: "translateY(32px) scale(.98)" },
                { opacity: 1, transform: "translateY(0) scale(1)" },
              ],
              {
                duration: 700,
                delay: (index % 3) * 65,
                easing: "cubic-bezier(.16,1,.3,1)",
                fill: "backwards",
              },
            ),
          );
          const image = target.querySelector("img");
          if (image)
            animations.push(
              image.animate(
                [
                  { transform: "scale(1.06) translateX(0)", offset: 0 },
                  { transform: "scale(1.05) translateX(2px)", offset: 0.12 },
                  { transform: "scale(1.045) translateX(-1px)", offset: 0.22 },
                  { transform: "scale(1) translateX(0)", offset: 1 },
                ],
                { duration: 1100, delay: (index % 3) * 65, easing: "cubic-bezier(.16,1,.3,1)" },
              ),
            );
          const scanner = target.querySelector("[data-card-scan]");
          if (scanner)
            animations.push(
              scanner.animate(
                [
                  { opacity: 0, transform: "translateY(0)" },
                  { opacity: 0.6, transform: "translateY(45px)", offset: 0.2 },
                  { opacity: 0, transform: "translateY(180px)" },
                ],
                { duration: 850, delay: (index % 3) * 65, easing: "ease-out" },
              ),
            );
        });
      },
      { threshold: 0.08 },
    );
    root.querySelectorAll("[data-blog-reveal]").forEach((node) => observer.observe(node));
    return () => {
      observer.disconnect();
      animations.forEach((animation) => animation.cancel());
    };
  }, [category, collection, query, activePage, blogs, reducedMotion]);

  const updateCategory = (nextCategory: string) => {
    setCategory(nextCategory);
    setPage(1);
  };

  const updateCollection = (nextCollection: CollectionFilter) => {
    setCollection(nextCollection);
    setPage(1);
    const url = new URL(window.location.href);
    if (nextCollection === "all") url.searchParams.delete("filter");
    else url.searchParams.set("filter", nextCollection);
    window.history.replaceState(null, "", url.toString());
  };

  const handleBookmarkChange = (slug: string, isBookmarked: boolean) => {
    setBookmarkedSlugs((prev) => {
      if (isBookmarked) return prev.includes(slug) ? prev : [slug, ...prev];
      return prev.filter((item) => item !== slug);
    });
  };

  const sectionHeading =
    collection === "saved"
      ? text.savedHeading
      : collection === "liked"
        ? text.likedHeading
        : text.latest;

  const needsLoginForCollection = !loggedIn && (collection === "saved" || collection === "liked");

  return (
    <div ref={directoryRef} className={`${styles.directory} mt-2 space-y-10 pb-12`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => updateCollection("all")}
            aria-pressed={collection === "all"}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${
              collection === "all"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/75"
            }`}
          >
            {text.all}
          </button>
          <button
            type="button"
            onClick={() => updateCollection("saved")}
            aria-pressed={collection === "saved"}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${
              collection === "saved"
                ? "bg-blue-600 text-white"
                : "bg-muted text-muted-foreground hover:bg-muted/75"
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${collection === "saved" ? "fill-current" : ""}`} />
            <span>{text.saved}</span>
            {loggedIn && (
              <span className="rounded-full bg-background/20 px-1.5 py-0.5 text-xs tabular-nums">
                {bookmarkedSlugs.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => updateCollection("liked")}
            aria-pressed={collection === "liked"}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${
              collection === "liked"
                ? "bg-rose-600 text-white"
                : "bg-muted text-muted-foreground hover:bg-muted/75"
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${collection === "liked" ? "fill-current" : ""}`} />
            <span>{text.liked}</span>
            {loggedIn && (
              <span className="rounded-full bg-background/20 px-1.5 py-0.5 text-xs tabular-nums">
                {likedSlugs.length}
              </span>
            )}
          </button>

          {loggedIn && initialSubscribed && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {text.subscribedBadge}
            </span>
          )}
        </div>

        <label className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            aria-label={text.search}
            placeholder={text.search}
            className="h-11 w-full rounded-xl border border-border bg-background pl-11 pr-4 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
        </label>
      </div>

      {hero && collection === "all" && (
        <section
          ref={heroRef}
          className={styles.hero}
          aria-label={text.featured}
          aria-roledescription="carousel"
          data-autoplay={autoplay}
          onMouseEnter={() => setPointerInside(true)}
          onMouseLeave={() => setPointerInside(false)}
          onFocusCapture={() => setFocusInside(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocusInside(false);
          }}
        >
          <AnimatePresence initial={false}>
            <motion.div
              key={hero.slug}
              className={styles.heroImage}
              initial={{ opacity: 0, scale: reducedMotion ? 1 : 1.035 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{
                opacity: { duration: 0.55 },
                scale: { duration: 1.3, ease: [0.16, 1, 0.3, 1] },
              }}
            >
              {hero.coverImage && (
                <Image
                  src={hero.coverImage}
                  alt=""
                  fill
                  preload
                  sizes="(max-width: 768px) 100vw, 90vw"
                  className="object-cover"
                />
              )}
            </motion.div>
          </AnimatePresence>
          <div className={styles.heroShade} />
          <div key={`signal-${hero.slug}`} className={styles.cyberSignal} aria-hidden="true">
            <span className={styles.scanSweep} />
            <span className={styles.signalBands} />
          </div>
          <div className={styles.heroBody}>
            <AnimatePresence initial={false} mode="wait">
              <motion.div
                key={hero.slug}
                className={styles.heroCopy}
                initial={{ opacity: 0, x: reducedMotion ? 0 : 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: reducedMotion ? 0 : -12 }}
                transition={{ duration: reducedMotion ? 0.1 : 0.4, ease: [0.22, 1, 0.36, 1] }}
              >
                <span className={styles.heroLabel}>
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                  {text.featured}
                </span>
                <h2 className="font-heading text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                  {hero.title}
                </h2>
                <p className={styles.heroDescription}>{hero.description}</p>
                <div className={styles.heroMeta}>
                  <span>
                    {new Date(hero.date).toLocaleDateString(locale === "id" ? "id-ID" : "en-US", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="size-4" aria-hidden="true" />
                    {hero.viewCount.toLocaleString(locale === "id" ? "id-ID" : "en-US")}{" "}
                    {text.views}
                  </span>
                </div>
                <Link href={`/blogs/${hero.slug}`} className={styles.readArticle}>
                  {text.read}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </motion.div>
            </AnimatePresence>
          </div>
          {featured.length > 1 && (
            <div className={styles.sliderControls}>
              <button
                type="button"
                className={`${styles.sliderArrow} ${styles.autoplayButton}`}
                aria-label={
                  locale === "id"
                    ? autoplayPaused
                      ? "Putar slider otomatis"
                      : "Jeda slider otomatis"
                    : autoplayPaused
                      ? "Play slideshow"
                      : "Pause slideshow"
                }
                aria-pressed={autoplayPaused}
                onClick={() => setAutoplayPaused((current) => !current)}
              >
                {autoplayPaused ? <Play className="size-4" /> : <Pause className="size-4" />}
              </button>
              <button
                type="button"
                onClick={() =>
                  setSlide((current) => (current - 1 + featured.length) % featured.length)
                }
                className={styles.sliderArrow}
                aria-label={
                  locale === "id" ? "Artikel unggulan sebelumnya" : "Previous featured article"
                }
              >
                <ChevronLeft className="size-5" />
              </button>
              <div
                className={styles.sliderDots}
                aria-label={locale === "id" ? "Pilih artikel unggulan" : "Choose featured article"}
              >
                {featured.map((item, index) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => setSlide(index)}
                    aria-label={item.title}
                    aria-current={index === slide}
                  >
                    <span className={index === slide ? styles.dotActive : undefined} />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSlide((current) => (current + 1) % featured.length)}
                className={styles.sliderArrow}
                aria-label={
                  locale === "id" ? "Artikel unggulan berikutnya" : "Next featured article"
                }
              >
                <ChevronRight className="size-5" />
              </button>
              <span className="sr-only" aria-live={autoplay ? "off" : "polite"}>
                {slide + 1} / {featured.length}
              </span>
            </div>
          )}
          {autoplay && (
            <div className={styles.slideProgress} aria-hidden="true">
              <span key={slide} />
            </div>
          )}
        </section>
      )}

      {categories.length > 0 && (
        <nav
          className="flex gap-2 overflow-x-auto pb-1"
          aria-label={locale === "id" ? "Kategori artikel" : "Article categories"}
        >
          <button
            type="button"
            onClick={() => updateCategory("")}
            aria-pressed={!category}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${
              !category
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/75"
            }`}
          >
            {locale === "id" ? "Semua kategori" : "All categories"}
          </button>
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => updateCategory(item)}
              aria-pressed={category === item}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${
                category === item
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/75"
              }`}
            >
              {item}
            </button>
          ))}
        </nav>
      )}

      <div>
        <section aria-labelledby="latest-articles">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 id="latest-articles" className="font-heading text-2xl font-bold tracking-tight">
                {sectionHeading}
              </h2>
              {!needsLoginForCollection && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {filtered.length} {locale === "id" ? "artikel ditemukan" : "articles found"}
                </p>
              )}
            </div>
          </div>

          {needsLoginForCollection ? (
            <div className="rounded-2xl border border-border bg-muted/40 px-6 py-14 text-center">
              <h3 className="text-lg font-semibold text-foreground">{text.loginTitle}</h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                {text.loginHint}
              </p>
              <a
                href={`/api/auth/google/login?redirect_to=${encodeURIComponent(`/blogs?filter=${collection}`)}`}
                className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                {text.loginButton}
              </a>
            </div>
          ) : displayed.length ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {displayed.map((blog, index) => (
                <div
                  key={blog.slug}
                  data-blog-reveal
                  data-reveal-index={index}
                  className={styles.card}
                >
                  {blog.coverImage && (
                    <span data-card-scan className={styles.cardScan} aria-hidden="true" />
                  )}
                  <BlogCard
                    blog={blog}
                    loggedIn={loggedIn}
                    bookmarked={bookmarkedSet.has(blog.slug)}
                    liked={likedSet.has(blog.slug)}
                    onBookmarkChange={handleBookmarkChange}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-muted/60 px-6 py-14 text-center">
              <h3 className="text-lg font-semibold">
                {collection === "saved"
                  ? text.emptySaved
                  : collection === "liked"
                    ? text.emptyLiked
                    : text.empty}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {collection === "saved"
                  ? text.emptySavedHint
                  : collection === "liked"
                    ? text.emptyLikedHint
                    : text.emptyHint}
              </p>
            </div>
          )}

          {!needsLoginForCollection && pageCount > 1 && (
            <nav
              className="mt-8 flex flex-wrap items-center justify-center gap-2"
              aria-label={locale === "id" ? "Paginasi artikel" : "Article pagination"}
            >
              <button
                type="button"
                disabled={activePage === 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="grid size-10 place-items-center rounded-lg bg-muted text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                aria-label={text.previous}
              >
                <ArrowLeft className="size-4" />
              </button>
              {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
                <button
                  key={number}
                  type="button"
                  onClick={() => setPage(number)}
                  aria-current={number === activePage ? "page" : undefined}
                  className={`grid size-10 place-items-center rounded-lg text-sm font-semibold transition ${
                    number === activePage
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted hover:bg-muted/75"
                  }`}
                >
                  {number}
                </button>
              ))}
              <button
                type="button"
                disabled={activePage === pageCount}
                onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                className="grid size-10 place-items-center rounded-lg bg-muted text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                aria-label={text.next}
              >
                <ArrowRight className="size-4" />
              </button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
