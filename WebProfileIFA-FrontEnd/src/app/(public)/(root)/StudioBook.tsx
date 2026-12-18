"use client";

import { ArrowUpRight, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, lazy, useId, useRef, useState } from "react";
import styles from "./StudioBook.module.css";
import { type Subject, titles } from "./studio-titles";

const Reader = lazy(() => import("./StudioReader"));

type Target = { subject: Subject | "site"; chapter?: number };
type Spine = Target & { position: string; label: string };

export type BookEntry = {
  key: string;
  title: string;
  href: string;
  external?: boolean;
  summary: string;
  count?: number;
};

export function StudioBook({
  entries,
  locale,
  classic = false,
}: { entries: BookEntry[]; locale: "id" | "en"; classic?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const motion = useRef<Animation[]>([]);
  const router = useRouter();
  const id = useId();
  const en = locale === "en";
  const title = en ? "Site contents" : "Daftar isi situs";
  const [target, setTarget] = useState<Target | null>(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const books: Spine[] = classic
    ? [
        { position: styles.classicLeft, subject: "networks", label: "Computer Networks" },
        { position: styles.classicLeft, subject: "python", label: "Cybersecurity" },
        { position: styles.classicLeft, subject: "networks", chapter: 6, label: "IoT Systems" },
        { position: styles.classicRight, subject: "networks", label: "Computer Networks" },
        { position: styles.classicRight, subject: "python", label: "Cybersecurity with Python" },
        { position: styles.classicRight, subject: "learning", label: "Machine Learning" },
      ]
    : [
        { position: styles.notebook, subject: "site", label: title },
        {
          position: styles.leftStack,
          subject: "networks",
          label: en ? "Books by the plant" : "Buku di samping tanaman",
        },
        {
          position: styles.rightStack,
          subject: "learning",
          label: en ? "Books by the lamp" : "Buku di samping lampu",
        },
      ];
  const reading = target && target.subject !== "site";
  const coverTitle =
    target && target.subject !== "site" ? titles[target.subject][en ? 1 : 0] : "IFA";
  const open = (source: HTMLButtonElement, item: Target) => {
    const book = dialog.current;
    const lid = cover.current;
    if (!book || book.open || !lid) return;
    setTarget(item);
    setIndexOpen(item.subject === "site");
    book.showModal();
    if (pages.current) pages.current.scrollTop = 0;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const start = source.getBoundingClientRect();
    const end = book.getBoundingClientRect();
    const single = matchMedia("(max-width: 670px)").matches;
    const dx = start.left + start.width / 2 - end.left - end.width / 2;
    const dy = start.top + start.height / 2 - end.top - end.height / 2;
    const closed = single ? "inset(0 0 0 0)" : "inset(0 0 0 50%)";
    const timing = { duration: 720, easing: "cubic-bezier(.24,.68,.35,1)", fill: "both" } as const;
    // Keep the two timelines so dismissal can reverse a partially opened book.
    motion.current = [
      book.animate(
        [
          {
            transform: `translate(${dx}px, ${dy}px) scale(.12) rotateX(51deg)`,
            clipPath: closed,
            opacity: 0,
          },
          {
            offset: 0.38,
            transform: single ? "scale(.86)" : "translateX(-19%) scale(.78)",
            clipPath: closed,
            opacity: 1,
          },
          { transform: "translateX(0) scale(1)", clipPath: "inset(-18%)", opacity: 1 },
        ],
        timing,
      ),
      lid.animate(
        [
          { transform: "perspective(1350px) rotateY(0deg)", opacity: 1 },
          { offset: 0.38, transform: "perspective(1350px) rotateY(0deg)", opacity: 1 },
          { offset: 0.85, opacity: 1 },
          { transform: "perspective(1350px) rotateY(-179deg)", opacity: 0 },
        ],
        timing,
      ),
    ];
  };

  const close = async (href?: string) => {
    const book = dialog.current;
    if (!book?.open || book.dataset.closing) return;
    book.dataset.closing = "true";
    const animations = motion.current;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const animation of animations) {
        animation.playbackRate = -1.65;
        animation.play();
      }
      await Promise.allSettled(animations.map((animation) => animation.finished));
    }
    for (const animation of animations) animation.cancel();
    motion.current = [];
    delete book.dataset.closing;
    book.close();
    setTarget(null);
    if (href && book.isConnected) router.push(href);
  };

  return (
    <>
      {books.map((item, index) => (
        <button
          key={item.position + item.label}
          type="button"
          className={styles.hit + " " + item.position}
          title={item.label}
          aria-label={(en ? "Open " : "Buka ") + item.label}
          aria-haspopup="dialog"
          aria-controls={id}
          data-studio-book={item.subject}
          data-spine={index % 3}
          data-ui
          onClick={(event) => open(event.currentTarget, item)}
        />
      ))}
      <dialog
        ref={dialog}
        id={id}
        className={styles.book}
        aria-label={en ? "Studio library" : "Perpustakaan studio"}
        data-book-overview
        data-ui
        onCancel={(event) => {
          event.preventDefault();
          void close();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) void close();
        }}
      >
        {target && target.subject !== "site" && (
          <div hidden={indexOpen}>
            <Suspense
              fallback={
                <div role="status" className={styles.loading}>
                  {coverTitle}
                </div>
              }
            >
              <Reader
                initialSubject={target.subject}
                initialChapter={target.chapter}
                locale={locale}
                onIndex={() => setIndexOpen(true)}
                onClose={() => void close()}
              />
            </Suspense>
          </div>
        )}
        <div ref={pages} className={styles.pages} hidden={!indexOpen}>
          <header>
            <h2>{title}</h2>
            {reading && (
              <button
                type="button"
                onClick={() => setIndexOpen(false)}
                aria-label={en ? "Return to book" : "Kembali ke buku"}
              >
                <ChevronRight size={21} />
              </button>
            )}
            <button
              type="button"
              onClick={() => void close()}
              aria-label={en ? "Close book" : "Tutup buku"}
            >
              <X size={21} />
            </button>
          </header>
          {entries.length > 0 ? (
            <nav aria-label={title} className={styles.contents}>
              {entries.map((entry) => {
                const content = (
                  <>
                    <span>
                      <strong>{entry.title}</strong>
                      <small>{entry.summary}</small>
                    </span>
                    {entry.count != null && <span className={styles.count}>{entry.count}</span>}
                    {entry.external ? (
                      <ArrowUpRight size={17} aria-hidden />
                    ) : (
                      <ChevronRight size={17} aria-hidden />
                    )}
                  </>
                );
                return entry.external ? (
                  <a
                    key={entry.key}
                    href={entry.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void close()}
                  >
                    {content}
                  </a>
                ) : (
                  <Link
                    key={entry.key}
                    href={entry.href}
                    prefetch={false}
                    onNavigate={(event) => {
                      event.preventDefault();
                      void close(entry.href);
                    }}
                  >
                    {content}
                  </Link>
                );
              })}
            </nav>
          ) : (
            <p>{en ? "No active menu items." : "Belum ada menu aktif."}</p>
          )}
        </div>
        <div aria-hidden="true" className={styles.cover} ref={cover}>
          <span>{coverTitle}</span>
        </div>
      </dialog>
    </>
  );
}
