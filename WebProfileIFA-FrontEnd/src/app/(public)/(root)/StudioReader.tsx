"use client";

import { ArrowUpRight, ChevronLeft, ChevronRight, List, Map, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { library } from "./studio-books";
import { titles, type Subject } from "./studio-titles";
import styles from "./StudioReader.module.css";

type Props = {
  initialSubject: Subject;
  initialChapter?: number;
  locale: "id" | "en";
  onIndex: () => void;
  onClose: () => void;
};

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
            <circle key={x + "-" + y} cx={x} cy={y} r="7" fill="#fffaf0" />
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
          {[72, 76, 59, 70, 43, 49, 51, 28, 40, 20, 26, 13].map((y, i) => (
            <circle key={y} cx={48 + i * 21} cy={y} r="3.5" fill="currentColor" />
          ))}
        </>
      )}
    </svg>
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
  const [chapter, turn] = useState(initialChapter);
  const [language, setLanguage] = useState(locale);
  const en = language === "en";
  const i = en ? 1 : 0;
  const title = titles[subject][i];
  const volume = library[subject];
  const current = volume.chapters[chapter - 1];
  const contents = en ? "Contents" : "Daftar isi";
  const site = en ? "Site contents" : "Daftar isi situs";
  const previous = en ? "Previous" : "Sebelumnya";
  const next = en ? "Next" : "Berikutnya";
  const page = chapter * 2 + 1;
  const spread = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Turning a page replaces its links. Keep the keyboard inside the new spread.
    spread.current?.focus({ preventScroll: true });
  }, [chapter, subject]);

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
        if (event.key === "ArrowRight" && chapter < volume.chapters.length) turn(chapter + 1);
        if (event.key === "ArrowLeft" && chapter > 0) turn(chapter - 1);
      }}
    >
      <header className={styles.bar}>
        <select
          aria-label={en ? "Choose a book" : "Pilih buku"}
          value={subject}
          onChange={(event) => {
            setSubject(event.target.value as Subject);
            turn(0);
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
          <Map size={18} />
        </button>
        <button type="button" onClick={onClose} aria-label={en ? "Close book" : "Tutup buku"}>
          <X size={21} />
        </button>
      </header>
      <div
        ref={spread}
        className={styles.spread}
        key={subject + chapter}
        tabIndex={0}
        role="group"
        aria-label={current?.title[i] ?? title}
      >
        <article className={styles.leaf}>
          {current ? (
            <>
              <small>
                {en ? "Chapter" : "Bab"} {chapter}
              </small>
              <h2>{current.title[i]}</h2>
              <p>{current.lesson[i]}</p>
              <p>{current.explanation[i]}</p>
              <pre>
                <code>
                  {typeof current.listing === "string" ? current.listing : current.listing[i]}
                </code>
              </pre>
            </>
          ) : (
            <>
              <small>{en ? "IFA studio library" : "Perpustakaan studio IFA"}</small>
              <h2 className={styles.title}>{title}</h2>
              <em>{volume.subtitle[i]}</em>
              <Frontispiece subject={subject} />
              <p>{volume.preface[i]}</p>
            </>
          )}
          <div className={styles.folio}>
            <span>{page}</span>
            {title}
          </div>
        </article>
        <article className={styles.leaf}>
          {current ? (
            <>
              <small>{en ? "Worked example" : "Contoh kasus"}</small>
              <h3>{current.example[i]}</h3>
              <p>{current.worked[i]}</p>
              <h4>{en ? "Try it" : "Latihan"}</h4>
              <p>{current.question[i]}</p>
              <details>
                <summary>{en ? "Solution" : "Pembahasan"}</summary>
                <p>{current.answer[i]}</p>
              </details>
              <a
                href={current.source[1]}
                target="_blank"
                rel="noreferrer"
                className={styles.source}
              >
                {en ? "Reference" : "Rujukan"} · {current.source[0]} <ArrowUpRight size={14} />
              </a>
            </>
          ) : (
            <>
              <h3>{contents}</h3>
              <nav className={styles.toc} aria-label={contents}>
                {volume.chapters.map((entry, n) => (
                  <button type="button" key={entry.title[1]} onClick={() => turn(n + 1)}>
                    <span>{entry.title[i]}</span>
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
      </div>
      <footer className={styles.bar}>
        <button
          type="button"
          onClick={() => turn(chapter - 1)}
          disabled={!chapter}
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
          onClick={() => turn(chapter + 1)}
          disabled={chapter === volume.chapters.length}
          aria-label={next}
        >
          <span>{next}</span>
          <ChevronRight size={18} />
        </button>
      </footer>
    </div>
  );
}
