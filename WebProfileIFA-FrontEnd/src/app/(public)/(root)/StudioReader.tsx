"use client";

import {
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  List,
  Map as MapIcon,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { StudioBookDiagram } from "./StudioBookDiagram";
import styles from "./StudioReader.module.css";
import { library } from "./studio-books";
import { type Subject, titles } from "./studio-titles";

type Props = {
  initialSubject: Subject;
  initialChapter?: number;
  locale: "id" | "en";
  onIndex: () => void;
  onClose: () => void;
};

type FlipState = {
  from: number;
  to: number;
  dir: "next" | "prev";
  id: number;
};

const FLIP_DURATION_MS = 580;

function Frontispiece({ subject }: { subject: Subject }) {
  return (
    <svg
      viewBox="0 0 320 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
      className={styles.plate}
    >
      {subject === "networks" ? (
        <>
          <path
            d="M24 51 91 17 156 68 225 21 296 52 222 84 156 68 91 84 24 51M91 17V84M225 21 222 84M91 17 225 21"
            opacity=".45"
          />
          <path d="M24 51 91 17 156 68 225 21 296 52" strokeWidth="3" />
          {[
            [24, 51],
            [91, 17],
            [91, 84],
            [156, 68],
            [225, 21],
            [222, 84],
            [296, 52],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="7" fill="#fffaf0" />
          ))}
        </>
      ) : subject === "python" ? (
        <>
          <path
            d="M153 12H67V87H153M169 12H253V87H169M135 29H87M135 50H87M135 71H87M185 29H233M185 50H233M185 71H233"
            opacity=".48"
          />
          <path
            d="M160 9Q176 21 198 24V47Q198 71 160 92Q122 71 122 47V24Q144 21 160 9Z"
            fill="#fffaf0"
            strokeWidth="2.5"
          />
          <path d="m143 48 12 12 23-25" strokeWidth="4" />
        </>
      ) : (
        <>
          <path d="M25 8V88H303" opacity=".5" />
          <path d="M39 81 288 15" strokeWidth="2.5" />
          {[72, 76, 59, 70, 43, 49, 51, 28, 40, 20, 26, 13].map((y, idx) => (
            <circle key={y} cx={48 + idx * 21} cy={y} r="3.5" fill="currentColor" />
          ))}
        </>
      )}
    </svg>
  );
}

function LeftPage({
  subject,
  chapterIndex,
  en,
}: {
  subject: Subject;
  chapterIndex: number;
  en: boolean;
}) {
  const i = en ? 1 : 0;
  const title = titles[subject][i];
  const volume = library[subject];
  const current = volume.chapters[chapterIndex - 1];
  const page = chapterIndex * 2 + 1;

  return (
    <article className={styles.leaf}>
      {current ? (
        <>
          <div className={styles.eyebrow}>
            <small>
              {en ? "Chapter" : "Bab"} {chapterIndex}
            </small>
            <span className={styles.textbookTag}>{current.textbook[i]}</span>
          </div>
          <h2>{current.title[i]}</h2>
          <p>{current.lesson[i]}</p>
          <figure className={styles.figure}>
            <StudioBookDiagram id={current.diagram} en={en} className={styles.diagramSvg} />
            <figcaption>{current.diagramCaption[i]}</figcaption>
          </figure>
          <p>{current.explanation[i]}</p>
          <pre>
            <code>
              {typeof current.listing === "string" ? current.listing : current.listing[i]}
            </code>
          </pre>
        </>
      ) : (
        <>
          <div className={styles.eyebrow}>
            <small>{en ? "IFA studio library" : "Perpustakaan studio IFA"}</small>
            <span className={styles.textbookTag}>
              <BookOpen size={11} style={{ marginRight: 4 }} />
              {en ? "International Edition" : "Standar Internasional"}
            </span>
          </div>
          <h2 className={styles.title}>{title}</h2>
          <em>{volume.subtitle[i]}</em>
          <p className={styles.refBanner}>{volume.referenceBook[i]}</p>
          <Frontispiece subject={subject} />
          <p>{volume.preface[i]}</p>
        </>
      )}
      <div className={styles.folio}>
        <span>{page}</span>
        {title}
      </div>
    </article>
  );
}

function RightPage({
  subject,
  chapterIndex,
  en,
  onSelectChapter,
}: {
  subject: Subject;
  chapterIndex: number;
  en: boolean;
  onSelectChapter?: (target: number) => void;
}) {
  const i = en ? 1 : 0;
  const volume = library[subject];
  const current = volume.chapters[chapterIndex - 1];
  const contents = en ? "Contents" : "Daftar isi";
  const page = chapterIndex * 2 + 1;

  return (
    <article className={styles.leaf}>
      {current ? (
        <>
          <small>{en ? "Worked example" : "Contoh soal & pembahasan"}</small>
          <h3>{current.example[i]}</h3>
          <div className={styles.exampleBox}>
            <p>{current.worked[i]}</p>
          </div>
          <h4>{en ? "Practice exercise" : "Latihan mandiri"}</h4>
          <p>{current.question[i]}</p>
          <details>
            <summary>{en ? "Show solution" : "Lihat pembahasan"}</summary>
            <p>{current.answer[i]}</p>
          </details>
          <a href={current.source[1]} target="_blank" rel="noreferrer" className={styles.source}>
            {en ? "Standard reference" : "Rujukan standar"} · {current.source[0]}{" "}
            <ArrowUpRight size={14} />
          </a>
        </>
      ) : (
        <>
          <small>{en ? "Table of contents" : "Daftar bab"}</small>
          <h3>{contents}</h3>
          <nav className={styles.toc} aria-label={contents}>
            {volume.chapters.map((entry, n) => (
              <button type="button" key={entry.title[1]} onClick={() => onSelectChapter?.(n + 1)}>
                <span className={styles.tocTitle}>
                  <span>
                    {n + 1}. {entry.title[i]}
                  </span>
                  <span className={styles.tocSub}>{entry.textbook[i]}</span>
                </span>
                <span>{n * 2 + 3}</span>
              </button>
            ))}
          </nav>
        </>
      )}
      <div className={styles.folio}>
        {current?.title[i] ?? contents}
        <span>{page + 1}</span>
      </div>
    </article>
  );
}

export default function StudioReader({
  initialSubject,
  initialChapter = 0,
  locale,
  onIndex,
  onClose,
}: Props) {
  const [subject, setSubject] = useState(initialSubject);
  const [chapter, setChapter] = useState(initialChapter);
  const [language, setLanguage] = useState(locale);
  const [flip, setFlip] = useState<FlipState | null>(null);
  const [lastDir, setLastDir] = useState<"next" | "prev">("next");
  const flipTimer = useRef<number | null>(null);
  const flipSeq = useRef(0);
  const spread = useRef<HTMLElement>(null);

  const en = language === "en";
  const i = en ? 1 : 0;
  const title = titles[subject][i];
  const volume = library[subject];
  const activeChapter = flip ? flip.to : chapter;
  const current = volume.chapters[activeChapter - 1];
  const contents = en ? "Contents" : "Daftar isi";
  const site = en ? "Site contents" : "Daftar isi situs";
  const previous = en ? "Previous" : "Sebelumnya";
  const next = en ? "Next" : "Berikutnya";
  const page = activeChapter * 2 + 1;

  const clearFlipTimer = useCallback(() => {
    if (flipTimer.current !== null) {
      window.clearTimeout(flipTimer.current);
      flipTimer.current = null;
    }
  }, []);

  useEffect(() => () => clearFlipTimer(), [clearFlipTimer]);

  const turn = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(target, volume.chapters.length));
      const base = flip ? flip.to : chapter;
      if (clamped === base) return;

      const dir: "next" | "prev" = clamped > base ? "next" : "prev";
      setLastDir(dir);
      clearFlipTimer();

      const reduceMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const singlePage =
        typeof window !== "undefined" && window.matchMedia("(max-width: 670px)").matches;

      if (reduceMotion || singlePage) {
        setFlip(null);
        setChapter(clamped);
        return;
      }

      if (flip) {
        setChapter(flip.to);
      }
      flipSeq.current += 1;
      setFlip({ from: base, to: clamped, dir, id: flipSeq.current });
      flipTimer.current = window.setTimeout(() => {
        setChapter(clamped);
        setFlip(null);
        flipTimer.current = null;
      }, FLIP_DURATION_MS);
    },
    [chapter, clearFlipTimer, flip, volume.chapters.length],
  );

  useEffect(() => {
    void activeChapter;
    void subject;
    spread.current?.focus({ preventScroll: true });
    if (spread.current) spread.current.scrollTop = 0;
  }, [activeChapter, subject]);

  // Base pages rendered underneath during a 3D flip
  const baseLeftChapter = flip ? (flip.dir === "next" ? flip.from : flip.to) : chapter;
  const baseRightChapter = flip ? (flip.dir === "next" ? flip.to : flip.from) : chapter;

  return (
    <div
      className={styles.reader}
      data-volume={subject}
      lang={language}
      onKeyDown={(event) => {
        if (
          event.target instanceof HTMLSelectElement ||
          event.altKey ||
          event.metaKey ||
          event.ctrlKey
        )
          return;
        if (event.key === "ArrowRight" && activeChapter < volume.chapters.length) {
          turn(activeChapter + 1);
        }
        if (event.key === "ArrowLeft" && activeChapter > 0) {
          turn(activeChapter - 1);
        }
      }}
    >
      <header className={styles.bar}>
        <select
          aria-label={en ? "Choose a book" : "Pilih buku"}
          value={subject}
          onChange={(event) => {
            clearFlipTimer();
            setFlip(null);
            setSubject(event.target.value as Subject);
            setChapter(0);
          }}
        >
          {(Object.keys(titles) as Subject[]).map((key) => (
            <option key={key} value={key}>
              {titles[key][i]}
            </option>
          ))}
        </select>
        <div className={styles.languages}>
          {(["id", "en"] as const).map((lang) => (
            <button
              type="button"
              key={lang}
              lang={lang}
              aria-label={lang === "id" ? "Bahasa Indonesia" : "English"}
              aria-pressed={language === lang}
              onClick={() => setLanguage(lang)}
            >
              {lang.toUpperCase()}
            </button>
          ))}
        </div>
        <button type="button" onClick={onIndex} title={site} aria-label={site}>
          <MapIcon size={18} />
        </button>
        <button type="button" onClick={onClose} aria-label={en ? "Close book" : "Tutup buku"}>
          <X size={21} />
        </button>
      </header>

      <div className={styles.stage}>
        <section
          ref={spread}
          className={`${styles.spread} ${lastDir === "next" ? styles.spreadNext : styles.spreadPrev}`}
          key={`${subject}-${activeChapter}`}
          tabIndex={-1}
          aria-label={current?.title[i] ?? title}
        >
          <LeftPage subject={subject} chapterIndex={baseLeftChapter} en={en} />
          <RightPage
            subject={subject}
            chapterIndex={baseRightChapter}
            en={en}
            onSelectChapter={turn}
          />
        </section>

        {/* 3D Turning Paper Leaf + Dynamic Shadow Sweep */}
        {flip && (
          <>
            <div key={`shade-${flip.id}`} className={styles.turnShade} aria-hidden="true" />
            <div
              key={`sheet-${flip.id}`}
              className={`${styles.turningSheet} ${flip.dir === "next" ? styles.turnNext : styles.turnPrev}`}
              aria-hidden="true"
            >
              <div className={styles.sheetFace}>
                {flip.dir === "next" ? (
                  <RightPage subject={subject} chapterIndex={flip.from} en={en} />
                ) : (
                  <LeftPage subject={subject} chapterIndex={flip.from} en={en} />
                )}
              </div>
              <div className={`${styles.sheetFace} ${styles.sheetBack}`}>
                {flip.dir === "next" ? (
                  <LeftPage subject={subject} chapterIndex={flip.to} en={en} />
                ) : (
                  <RightPage subject={subject} chapterIndex={flip.to} en={en} />
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <footer className={styles.bar}>
        <button
          type="button"
          onClick={() => turn(activeChapter - 1)}
          disabled={activeChapter === 0}
          aria-label={previous}
        >
          <ChevronLeft size={18} />
          <span>{previous}</span>
        </button>
        <button type="button" onClick={() => turn(0)} aria-label={contents} title={contents}>
          <List size={17} />
          <span>{contents}</span>
        </button>
        <output aria-live="polite">
          <span className={styles.sr}>{current?.title[i] ?? title} </span>
          {page}–{page + 1} / {2 * volume.chapters.length + 2}
        </output>
        <button
          type="button"
          onClick={() => turn(activeChapter + 1)}
          disabled={activeChapter === volume.chapters.length}
          aria-label={next}
        >
          <span>{next}</span>
          <ChevronRight size={18} />
        </button>
      </footer>
    </div>
  );
}
