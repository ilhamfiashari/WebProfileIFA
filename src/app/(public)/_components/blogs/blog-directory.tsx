"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Eye, Pause, Play, Search, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import styles from "./blog-directory.module.css";

import type { BlogMeta } from "../../_lib/blogs";
import { useLocale } from "@/i18n/client";
import BlogCard from "./blog-card";

const PER_PAGE = 12;
const SLIDE_INTERVAL = 6000;

const copy = {
  id: {
    search: "Cari artikel, topik, atau tag…",
    featured: "Artikel unggulan",
    read: "Baca artikel",
    all: "Semua artikel",
    latest: "Artikel terbaru",
    views: "dilihat",
    empty: "Tidak ada artikel yang cocok.",
    emptyHint: "Coba kata kunci atau kategori lain.",
    previous: "Halaman sebelumnya",
    next: "Halaman berikutnya",
    page: "Halaman",
  },
  en: {
    search: "Search articles, topics, or tags…",
    featured: "Featured article",
    read: "Read article",
    all: "All articles",
    latest: "Latest articles",
    views: "views",
    empty: "No matching articles.",
    emptyHint: "Try another keyword or category.",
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
  const haystack = [blog.title, blog.description, ...blog.tags, ...blog.categories].join(" ").toLocaleLowerCase();
  return haystack.includes(query);
}

export default function BlogDirectory({ blogs }: { blogs: BlogMeta[] }) {
  const locale = useLocale();
  const reducedMotion = useReducedMotion();
  const directoryRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const seen = useRef(new WeakSet<Element>());
  const text = copy[locale === "id" ? "id" : "en"];
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [slide, setSlide] = useState(0);
  const [autoplayPaused, setAutoplayPaused] = useState(false);
  const [pointerInside, setPointerInside] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [heroVisible, setHeroVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const categories = useMemo(() => [...new Set(blogs.flatMap((blog) => blog.categories))].sort((a, b) => a.localeCompare(b)), [blogs]);
  const featured = useMemo(() => [...blogs].sort(byPopularity).slice(0, 4), [blogs]);
  const filtered = useMemo(() => [...blogs].filter((blog) => matches(blog, query.trim().toLocaleLowerCase(), category)).sort(byNewest), [blogs, category, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const activePage = Math.min(page, pageCount);
  const displayed = filtered.slice((activePage - 1) * PER_PAGE, activePage * PER_PAGE);
  const hero = featured[slide % Math.max(featured.length, 1)];
  const autoplay = reducedMotion === false && !autoplayPaused && !pointerInside && !focusInside && heroVisible && pageVisible && featured.length > 1;

  useEffect(() => {
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    onVisibility();
    const node = heroRef.current;
    if (!node) return () => document.removeEventListener('visibilitychange', onVisibility);
    const observer = new IntersectionObserver(([entry]) => setHeroVisible(entry.isIntersecting), { threshold: .2 });
    observer.observe(node);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', onVisibility); };
  }, [featured.length]);

  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setTimeout(() => setSlide(current => (current + 1) % featured.length), SLIDE_INTERVAL);
    return () => window.clearTimeout(timer);
  }, [autoplay, slide, featured.length]);

  useEffect(() => {
    const root = directoryRef.current;
    if (!root || reducedMotion || !('IntersectionObserver' in window)) return;
    const animations: Animation[] = [];
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting || seen.current.has(target)) return;
        seen.current.add(target);
        observer.unobserve(target);
        const index = Number((target as HTMLElement).dataset.revealIndex ?? 0);
        animations.push(target.animate([
          { opacity: .15, transform: 'translateY(32px) scale(.98)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' },
        ], { duration: 700, delay: (index % 3) * 65, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
        const image = target.querySelector('img');
        if (image) animations.push(image.animate([
          { transform: 'scale(1.06) translateX(0)', offset: 0 },
          { transform: 'scale(1.05) translateX(2px)', offset: .12 },
          { transform: 'scale(1.045) translateX(-1px)', offset: .22 },
          { transform: 'scale(1) translateX(0)', offset: 1 },
        ], { duration: 1100, delay: (index % 3) * 65, easing: 'cubic-bezier(.16,1,.3,1)' }));
        const scanner = target.querySelector('[data-card-scan]');
        if (scanner) animations.push(scanner.animate([
          { opacity: 0, transform: 'translateY(0)' },
          { opacity: .6, transform: 'translateY(45px)', offset: .2 },
          { opacity: 0, transform: 'translateY(180px)' },
        ], { duration: 850, delay: (index % 3) * 65, easing: 'ease-out' }));
      });
    }, { threshold: .08 });
    root.querySelectorAll('[data-blog-reveal]').forEach(node => observer.observe(node));
    return () => { observer.disconnect(); animations.forEach(animation => animation.cancel()); };
  }, [category, query, activePage, blogs, reducedMotion]);

  const updateFilter = (nextCategory: string) => {
    setCategory(nextCategory);
    setPage(1);
  };

  return (
    <div ref={directoryRef} className={`${styles.directory} mt-2 space-y-10 pb-12`}>
      <div className="flex justify-end">
        <label className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(1); }}
            aria-label={text.search}
            placeholder={text.search}
            className="h-11 w-full rounded-xl border border-border bg-background pl-11 pr-4 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
        </label>
      </div>

      {hero && (
        <section ref={heroRef} className={styles.hero} aria-label={text.featured} aria-roledescription="carousel" data-autoplay={autoplay} onMouseEnter={() => setPointerInside(true)} onMouseLeave={() => setPointerInside(false)} onFocusCapture={() => setFocusInside(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocusInside(false); }}>
          <AnimatePresence initial={false}>
            <motion.div key={hero.slug} className={styles.heroImage} initial={{ opacity: 0, scale: reducedMotion ? 1 : 1.035 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ opacity: { duration: .55 }, scale: { duration: 1.3, ease: [.16, 1, .3, 1] } }}>
              {hero.coverImage && <Image src={hero.coverImage} alt="" fill preload sizes="(max-width: 768px) 100vw, 90vw" className="object-cover" />}
            </motion.div>
          </AnimatePresence>
          <div className={styles.heroShade} />
          <div key={`signal-${hero.slug}`} className={styles.cyberSignal} aria-hidden="true"><span className={styles.scanSweep} /><span className={styles.signalBands} /></div>
          <div className={styles.heroBody}>
            <AnimatePresence initial={false} mode="wait">
              <motion.div key={hero.slug} className={styles.heroCopy} initial={{ opacity: 0, x: reducedMotion ? 0 : 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reducedMotion ? 0 : -12 }} transition={{ duration: reducedMotion ? .1 : .4, ease: [.22, 1, .36, 1] }}>
                <span className={styles.heroLabel}><ShieldCheck className="size-3.5" aria-hidden="true" />{text.featured}</span>
                <h2 className="font-heading text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{hero.title}</h2>
                <p className={styles.heroDescription}>{hero.description}</p>
                <div className={styles.heroMeta}>
                  <span>{new Date(hero.date).toLocaleDateString(locale === "id" ? "id-ID" : "en-US", { day: "numeric", month: "long", year: "numeric" })}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5"><Eye className="size-4" aria-hidden="true" />{hero.viewCount.toLocaleString(locale === "id" ? "id-ID" : "en-US")} {text.views}</span>
                </div>
                <Link href={`/blogs/${hero.slug}`} className={styles.readArticle}>{text.read}<ArrowRight className="size-4" aria-hidden="true" /></Link>
              </motion.div>
            </AnimatePresence>
          </div>
          {featured.length > 1 && <div className={styles.sliderControls}>
            <button type="button" className={`${styles.sliderArrow} ${styles.autoplayButton}`} aria-label={locale === 'id' ? autoplayPaused ? 'Putar slider otomatis' : 'Jeda slider otomatis' : autoplayPaused ? 'Play slideshow' : 'Pause slideshow'} aria-pressed={autoplayPaused} onClick={() => setAutoplayPaused(current => !current)}>{autoplayPaused ? <Play className="size-4" /> : <Pause className="size-4" />}</button>
            <button type="button" onClick={() => setSlide((current) => (current - 1 + featured.length) % featured.length)} className={styles.sliderArrow} aria-label={locale === "id" ? "Artikel unggulan sebelumnya" : "Previous featured article"}><ChevronLeft className="size-5" /></button>
            <div className={styles.sliderDots} aria-label={locale === "id" ? "Pilih artikel unggulan" : "Choose featured article"}>{featured.map((item, index) => <button key={item.slug} type="button" onClick={() => setSlide(index)} aria-label={item.title} aria-current={index === slide}><span className={index === slide ? styles.dotActive : undefined} /></button>)}</div>
            <button type="button" onClick={() => setSlide((current) => (current + 1) % featured.length)} className={styles.sliderArrow} aria-label={locale === "id" ? "Artikel unggulan berikutnya" : "Next featured article"}><ChevronRight className="size-5" /></button>
            <span className="sr-only" aria-live={autoplay ? 'off' : 'polite'}>{slide + 1} / {featured.length}</span>
          </div>}
          {autoplay && <div className={styles.slideProgress} aria-hidden="true"><span key={slide} /></div>}
        </section>
      )}

      <nav className="flex gap-2 overflow-x-auto pb-1" aria-label={locale === "id" ? "Kategori artikel" : "Article categories"}>
        <button type="button" onClick={() => updateFilter("")} aria-pressed={!category} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${!category ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/75"}`}>{text.all}</button>
        {categories.map((item) => <button key={item} type="button" onClick={() => updateFilter(item)} aria-pressed={category === item} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${category === item ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/75"}`}>{item}</button>)}
      </nav>

      <div>
        <section aria-labelledby="latest-articles">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div><h2 id="latest-articles" className="font-heading text-2xl font-bold tracking-tight">{text.latest}</h2><p className="mt-1 text-sm text-muted-foreground">{filtered.length} {locale === "id" ? "artikel ditemukan" : "articles found"}</p></div>
          </div>
          {displayed.length ? <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">{displayed.map((blog, index) => <div key={blog.slug} data-blog-reveal data-reveal-index={index} className={styles.card}>{blog.coverImage && <span data-card-scan className={styles.cardScan} aria-hidden="true" />}<BlogCard blog={blog} /></div>)}</div> : <div className="rounded-2xl bg-muted/60 px-6 py-14 text-center"><h3 className="text-lg font-semibold">{text.empty}</h3><p className="mt-2 text-sm text-muted-foreground">{text.emptyHint}</p></div>}
          {pageCount > 1 && <nav className="mt-8 flex flex-wrap items-center justify-center gap-2" aria-label={locale === "id" ? "Paginasi artikel" : "Article pagination"}>
            <button type="button" disabled={activePage === 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="grid size-10 place-items-center rounded-lg bg-muted text-foreground disabled:cursor-not-allowed disabled:opacity-40" aria-label={text.previous}><ArrowLeft className="size-4" /></button>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => <button key={number} type="button" onClick={() => setPage(number)} aria-current={number === activePage ? "page" : undefined} className={`grid size-10 place-items-center rounded-lg text-sm font-semibold transition ${number === activePage ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/75"}`}>{number}</button>)}
            <button type="button" disabled={activePage === pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} className="grid size-10 place-items-center rounded-lg bg-muted text-foreground disabled:cursor-not-allowed disabled:opacity-40" aria-label={text.next}><ArrowRight className="size-4" /></button>
          </nav>}
        </section>


      </div>
    </div>
  );
}
