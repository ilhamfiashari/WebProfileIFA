"use client";

import {
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarDays,
  Cpu,
  FileText,
  FolderGit2,
  Layers,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { BookEntry } from "./StudioBook";
import styles from "./StudioDesk.module.css";

export type HomeSummary = {
  contents: BookEntry[];
  articles: number;
  courses: number;
  projects: number;
  certifications: number;
  skills: number;
  events: number;
  latestArticle?: { title: string; slug: string } | null;
};

export type HomeSummaryVisibility = {
  blogs: boolean;
  courses: boolean;
  projects: boolean;
  certifications: boolean;
  skills: boolean;
  calendar: boolean;
};

const copy = {
  id: {
    heading: "RINGKASAN BERANDA",
    aria: "Ringkasan isi beranda dari ponsel studio",
    articles: "Artikel",
    courses: "Matkul",
    projects: "Proyek",
    certifications: "Sertifikasi",
    skills: "Keahlian",
    events: "Agenda",
    latest: "Artikel terbaru",
    switchScreen: "Ganti tampilan layar ponsel",
    close: "Tutup hologram ponsel",
    online: "Beranda Aktif",
  },
  en: {
    heading: "HOME OVERVIEW",
    aria: "Homepage summary projected from the desk phone",
    articles: "Articles",
    courses: "Courses",
    projects: "Projects",
    certifications: "Certs",
    skills: "Skills",
    events: "Events",
    latest: "Latest article",
    switchScreen: "Switch phone screen",
    close: "Close phone hologram",
    online: "Site Online",
  },
} as const;

export function StudioHologram({
  x,
  y,
  locale,
  summary,
  visible,
  onClose,
  onSwitchScreen,
}: {
  x: string;
  y: string;
  locale: "id" | "en";
  summary?: HomeSummary;
  visible?: HomeSummaryVisibility;
  onClose: () => void;
  onSwitchScreen: () => void;
}) {
  const t = copy[locale];
  const number = new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US");
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 768px)").matches,
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const allStats = [
    { key: "blogs" as const, label: t.articles, value: summary?.articles ?? 0, href: "/blogs", icon: FileText },
    { key: "courses" as const, label: t.courses, value: summary?.courses ?? 0, href: "/courses", icon: BookOpen },
    { key: "projects" as const, label: t.projects, value: summary?.projects ?? 0, href: "/projects", icon: FolderGit2 },
    { key: "certifications" as const, label: t.certifications, value: summary?.certifications ?? 0, href: "/certifications", icon: Award },
    { key: "skills" as const, label: t.skills, value: summary?.skills ?? 0, href: "/skills", icon: Cpu },
    { key: "calendar" as const, label: t.events, value: summary?.events ?? 0, href: "/calendar", icon: CalendarDays },
  ];
  const stats = visible ? allStats.filter((item) => visible[item.key]) : allStats;
  const gridCols = stats.length <= 1 ? 1 : stats.length === 2 || stats.length === 4 ? 2 : 3;
  const showLatest = Boolean(summary?.latestArticle) && (visible ? visible.blogs : true);

  const card = (
    <section
      className={isMobile ? `${styles.hologram} ${styles.hologramModal}` : styles.hologram}
      role="dialog"
      aria-modal={isMobile || undefined}
      aria-label={t.aria}
      style={isMobile ? undefined : ({ "--hologram-x": x, "--hologram-y": y } as CSSProperties)}
      data-studio-hologram
      onPointerDown={(event) => event.stopPropagation()}
    >
      <header className={styles.hologramHead}>
        <span className={styles.hologramTitle}>
          <Smartphone aria-hidden="true" />
          <span>{t.heading}</span>
        </span>
        <span className={styles.hologramActions}>
          <button
            type="button"
            className={styles.hologramBtn}
            onClick={onSwitchScreen}
            aria-label={t.switchScreen}
            title={t.switchScreen}
          >
            <Layers aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.hologramBtn}
            onClick={onClose}
            aria-label={t.close}
            title={t.close}
          >
            <X aria-hidden="true" />
          </button>
        </span>
      </header>

      {stats.length > 0 && (
        <div
          className={styles.hologramGrid}
          style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
        >
          {stats.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={styles.hologramTile}
                onClick={onClose}
              >
                <span className={styles.hologramTileLabel}>
                  <Icon aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                <strong>{number.format(item.value)}</strong>
              </Link>
            );
          })}
        </div>
      )}

      {showLatest && summary?.latestArticle && (
        <Link
          href={`/blogs/${summary.latestArticle.slug}`}
          className={styles.hologramLatest}
          title={summary.latestArticle.title}
          onClick={onClose}
        >
          <span className={styles.hologramLatestMeta}>
            <span>{t.latest}</span>
            <ArrowUpRight aria-hidden="true" />
          </span>
          <span className={styles.hologramLatestTitle}>{summary.latestArticle.title}</span>
        </Link>
      )}

      <div className={styles.hologramStatus}>
        <span>
          <ShieldCheck aria-hidden="true" />
          {t.online}
        </span>
        <strong>Status OK</strong>
      </div>
    </section>
  );

  if (isMobile && typeof document !== "undefined") {
    return createPortal(
      <div
        className={styles.hologramBackdrop}
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        {card}
      </div>,
      document.body,
    );
  }

  return card;
}
