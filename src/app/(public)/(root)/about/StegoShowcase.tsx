"use client";

import { type AboutStegoProject, stegoFrameCount } from "@/lib/about-content";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, ScanLine, X } from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import styles from "./StegoShowcase.module.css";

export type StegoLabels = {
  heading: string;
  lead: string;
  open: string;
  close: string;
  encoded: string;
  result: string;
  method: string;
  note: string;
  frame: string;
  previous: string;
  next: string;
  pause: string;
  play: string;
  pagination: string;
};

type Mode = "encoded" | "result";

const PAGE_SIZE = 8;

const framesSrc = (image: string) => `/images/stego/${image}-frames.webp`;
const resultSrc = (image: string) => `/images/stego/${image}-result.webp`;

/** The sprite of encode frames; with several frames it steps through them. */
function Frames({
  image,
  running,
  className,
}: {
  image: string;
  running: boolean;
  className?: string;
}) {
  const count = stegoFrameCount(image);
  const style = {
    backgroundImage: `url(${framesSrc(image)})`,
    "--frames": count,
  } as CSSProperties;
  return (
    <div
      aria-hidden="true"
      className={`${styles.frames} ${count > 1 ? styles.stepping : styles.still} ${className ?? ""}`}
      data-running={running}
      style={style}
    />
  );
}

export function StegoShowcase({
  projects,
  labels,
}: {
  projects: AboutStegoProject[];
  labels: StegoLabels;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [mode, setMode] = useState<Mode>("encoded");
  const [playing, setPlaying] = useState(true);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const pages = Math.max(1, Math.ceil(projects.length / PAGE_SIZE));
  const pageStart = Math.min(page, pages - 1) * PAGE_SIZE;

  const open = (index: number, opener: HTMLElement) => {
    openerRef.current = opener;
    setMode("encoded");
    setPlaying(true);
    setActive(index);
  };

  const step = useCallback(
    (delta: number) => {
      setActive((current) => {
        if (current === null) return current;
        const next = (current + delta + projects.length) % projects.length;
        setPage(Math.floor(next / PAGE_SIZE));
        return next;
      });
      setMode("encoded");
      setPlaying(true);
    },
    [projects.length],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (active !== null && !dialog.open) {
      dialog.showModal();
      document.documentElement.style.overflow = "hidden";
    }
    if (active === null && dialog.open) dialog.close();
  }, [active]);

  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
    },
    [],
  );

  const onClose = () => {
    document.documentElement.style.overflow = "";
    setActive(null);
    openerRef.current?.focus();
  };

  const project = active === null ? null : projects[active];

  return (
    <section className={styles.section} aria-labelledby="stego-title" id="stego">
      <div className={styles.heading}>
        <ScanLine aria-hidden="true" />
        <div>
          <h2 id="stego-title">{labels.heading}</h2>
          <p>{labels.lead}</p>
        </div>
      </div>

      <ul className={styles.grid}>
        {projects.slice(pageStart, pageStart + PAGE_SIZE).map((item, offset) => (
          <li key={item.image}>
            <button
              type="button"
              className={styles.card}
              onClick={(event) => open(pageStart + offset, event.currentTarget)}
              aria-label={`${labels.open}: ${item.title}`}
            >
              <span className={styles.media}>
                <Frames image={item.image} running />
                <span className={styles.scan} aria-hidden="true" />
                <span className={styles.corner} aria-hidden="true" />
                <span className={styles.badge}>{item.medium}</span>
              </span>
              <span className={styles.body}>
                <strong>{item.title}</strong>
                <small>{item.summary}</small>
                <span className={styles.cta}>
                  {labels.open}
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <nav className={styles.pagination} aria-label={labels.pagination}>
          <button
            type="button"
            className={styles.pagerButton}
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
            aria-label={labels.previous}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          {Array.from({ length: pages }, (_, i) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: page numbers are positional
              key={i}
              type="button"
              className={styles.pageNumber}
              aria-current={i === page ? "page" : undefined}
              onClick={() => setPage(i)}
            >
              {i + 1}
            </button>
          ))}
          <button
            type="button"
            className={styles.pagerButton}
            disabled={page === pages - 1}
            onClick={() => setPage(page + 1)}
            aria-label={labels.next}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </nav>
      )}

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="stego-dialog-title"
        onClose={onClose}
        onClick={(event) => {
          if (event.target === event.currentTarget) setActive(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") step(1);
          if (event.key === "ArrowLeft") step(-1);
        }}
      >
        {project && (
          <div className={styles.panel}>
            <div className={styles.panelHead}>
              <div>
                <span className={styles.badge}>{project.medium}</span>
                <h3 id="stego-dialog-title">{project.title}</h3>
              </div>
              <button
                type="button"
                className={styles.iconButton}
                onClick={() => setActive(null)}
                aria-label={labels.close}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.modes} role="tablist" aria-label={project.title}>
              {(["encoded", "result"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={mode === key}
                  className={styles.mode}
                  onClick={() => setMode(key)}
                >
                  {key === "encoded" ? labels.encoded : labels.result}
                </button>
              ))}
            </div>

            <div className={styles.stage} key={`${project.image}-${mode}`}>
              {mode === "encoded" ? (
                <>
                  <Frames image={project.image} running={playing} className={styles.stageFrames} />
                  <span className={styles.scan} aria-hidden="true" />
                  {stegoFrameCount(project.image) > 1 && (
                    <button
                      type="button"
                      className={`${styles.iconButton} ${styles.playButton}`}
                      onClick={() => setPlaying((value) => !value)}
                      aria-label={playing ? labels.pause : labels.play}
                    >
                      {playing ? (
                        <Pause size={16} aria-hidden="true" />
                      ) : (
                        <Play size={16} aria-hidden="true" />
                      )}
                    </button>
                  )}
                </>
              ) : (
                <img
                  src={resultSrc(project.image)}
                  alt={`${labels.result}: ${project.title}`}
                  className={styles.result}
                  loading="lazy"
                />
              )}
            </div>

            <div className={styles.info}>
              <h4>{labels.method}</h4>
              <p>{project.summary}</p>
              <p>{project.method}</p>
              <p className={styles.note}>{labels.note}</p>
            </div>

            <div className={styles.pager}>
              <button type="button" className={styles.pagerButton} onClick={() => step(-1)}>
                <ChevronLeft size={16} aria-hidden="true" />
                {labels.previous}
              </button>
              <span aria-live="polite">
                {(active ?? 0) + 1} / {projects.length}
              </span>
              <button type="button" className={styles.pagerButton} onClick={() => step(1)}>
                {labels.next}
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
