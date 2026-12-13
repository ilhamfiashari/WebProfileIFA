"use client";

import { ArrowUpRight, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { useId, useRef } from "react";
import { useRouter } from "next/navigation";
import styles from "./StudioBook.module.css";

export type BookEntry = {
  key: string;
  title: string;
  href: string;
  external?: boolean;
  summary: string;
  count?: number;
};

export function StudioBook({ entries, locale, classic = false }: { entries: BookEntry[]; locale: "id" | "en"; classic?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const motion = useRef<Animation[]>([]);
  const router = useRouter();
  const id = useId();
  const en = locale === "en";
  const title = en ? "Site contents" : "Daftar isi situs";
  const books = classic ? [
    [styles.classicLeft, en ? "Books on the left" : "Buku di sebelah kiri"],
    [styles.classicRight, en ? "Books on the right" : "Buku di sebelah kanan"],
  ] : [
    [styles.notebook, en ? "Desk notebook" : "Buku catatan di meja"],
    [styles.leftStack, en ? "Books by the plant" : "Buku di samping tanaman"],
    [styles.rightStack, en ? "Books by the lamp" : "Buku di samping lampu"],
  ];
  const open = (source: HTMLButtonElement) => {
    const book = dialog.current;
    const lid = cover.current;
    if (!book || book.open || !lid) return;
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
      book.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(.12) rotateX(51deg)`, clipPath: closed, opacity: 0 },
        { offset: .38, transform: single ? "scale(.86)" : "translateX(-19%) scale(.78)", clipPath: closed, opacity: 1 },
        { transform: "translateX(0) scale(1)", clipPath: "inset(-18%)", opacity: 1 },
      ], timing),
      lid.animate([
        { transform: "perspective(1350px) rotateY(0deg)", opacity: 1 },
        { offset: .38, transform: "perspective(1350px) rotateY(0deg)", opacity: 1 },
        { offset: .85, opacity: 1 },
        { transform: "perspective(1350px) rotateY(-179deg)", opacity: 0 },
      ], timing),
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
      await Promise.allSettled(animations.map(animation => animation.finished));
    }
    for (const animation of animations) animation.cancel();
    motion.current = [];
    delete book.dataset.closing;
    book.close();
    if (href && book.isConnected) router.push(href);
  };

  return (
    <>
      {books.map(([position, name]) => (
        <button key={position} type="button" className={styles.hit + " " + position}
          title={title} aria-label={name + " · " + title} aria-haspopup="dialog" aria-controls={id}
          data-studio-book data-ui onClick={event => open(event.currentTarget)} />
      ))}
      <dialog ref={dialog} id={id} className={styles.book} aria-labelledby={id + "-heading"}
        data-book-overview data-ui onCancel={event => { event.preventDefault(); void close(); }}
        onClick={event => { if (event.target === event.currentTarget) close(); }}>
        <div ref={pages} className={styles.pages}>
          <header>
            <h2 id={id + "-heading"}>{title}</h2>
            <button type="button" onClick={() => void close()} aria-label={en ? "Close book" : "Tutup buku"}><X size={21} /></button>
          </header>
          {entries.length > 0 ? (
            <nav aria-label={title} className={styles.contents}>
              {entries.map(entry => {
                const content = (
                  <>
                    <span>
                      <strong>{entry.title}</strong>
                      <small>{entry.summary}</small>
                    </span>
                    {entry.count != null && <span className={styles.count}>{entry.count}</span>}
                    {entry.external ? <ArrowUpRight size={17} aria-hidden /> : <ChevronRight size={17} aria-hidden />}
                  </>
                );
                return entry.external ? (
                  <a key={entry.key} href={entry.href} target="_blank" rel="noopener noreferrer" onClick={() => void close()}>{content}</a>
                ) : (
                  <Link key={entry.key} href={entry.href} prefetch={false}
                    onNavigate={event => { event.preventDefault(); void close(entry.href); }}>{content}</Link>
                );
              })}
            </nav>
          ) : <p>{en ? "No active menu items." : "Belum ada menu aktif."}</p>}
        </div>
        <div aria-hidden="true" className={styles.cover} ref={cover}><span>IFA</span></div>
      </dialog>
    </>
  );
}
