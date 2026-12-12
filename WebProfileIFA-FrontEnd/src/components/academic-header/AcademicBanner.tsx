"use client";
import { gsap } from "gsap";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Home } from "lucide-react";
import { useLocale } from "@/i18n/client";
import { AcademicIllustration } from "./AcademicIllustration";
import styles from "./academic-banner.module.css";

// Module lifetime avoids replaying an entrance on a return visit in this session.
const assembled = new Set<string>();

export function AcademicBanner({
  title,
  description,
  icon,
  breadcrumb,
  dashboardHref,
  tone = "violet",
  kind = "admin",
}: {
  title: ReactNode;
  description: ReactNode;
  icon: ReactNode;
  breadcrumb: ReactNode;
  dashboardHref: string;
  tone?: "violet" | "blue";
  kind?: "admin" | "student";
}) {
  const pathname = usePathname();
  const lang = useLocale() === "en" ? 1 : 0;
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    element.dataset.motionReady = "true";
    if (assembled.has(pathname)) {
      element.dataset.assembled = "true";
      return;
    }
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      if (assembled.has(pathname)) return;
      const query = gsap.utils.selector(element);
      const timeline = gsap.timeline({
        defaults: { ease: "power3.out" },
        onComplete: () => {
          assembled.add(pathname);
          element.dataset.assembled = "true";
        },
      });
      timeline
        .from(element, { opacity: 0, duration: 0.3 }, 0)
        .from(query("[data-header-copy]"), { opacity: 0, y: 9, duration: 0.4 }, 0.2)
        .fromTo(
          query('[data-object="book-bottom"]'),
          { opacity: 0, y: 22 },
          { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.38 },
          0.4,
        )
        .fromTo(
          query('[data-object="book-top"]'),
          { opacity: 0, y: 18 },
          { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.38 },
          0.5,
        )
        .fromTo(
          query('[data-object="plant"]'),
          { opacity: 0, y: 16 },
          { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.4 },
          0.6,
        )
        .fromTo(
          query('[data-object="leaves"]'),
          { opacity: 0, scale: 0.92 },
          { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.4 },
          0.7,
        )
        .fromTo(
          query('[data-object="laptop"]'),
          { opacity: 0, y: 18, scale: 0.96 },
          { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.45 },
          0.8,
        )
        .from(query('[data-screen="backlight"]'), { opacity: 0.25, duration: 0.25 }, 0.95)
        .from(query("[data-course-row]"), { opacity: 0, y: 3, stagger: 0.06, duration: 0.22 }, 1)
        .fromTo(
          query('[data-object="calendar"]'),
          { opacity: 0, x: 20 },
          { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.4 },
          1.2,
        )
        .fromTo(
          query('[data-object="pencils"]'),
          { opacity: 0, y: 16 },
          { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.4 },
          1.4,
        );
      return () => timeline.revert();
    });
    return () => media.revert();
  }, [pathname]);
  return (
    <header
      ref={root}
      className={styles.banner}
      data-admin-page-header={kind === "admin" ? "" : undefined}
      data-student-page-header={kind === "student" ? "" : undefined}
      data-academic-page-header=""
      data-tone={tone}
      aria-label={typeof title === "string" ? title : undefined}
    >
      {tone === "blue" && (
        <svg
          className={styles.waves}
          viewBox="0 0 1200 200"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 110C135 260 260 65 440 115S650 5 835 45S1100 130 1200 0V200H0Z"
            fill="#cde5ff"
          />
          <path
            d="M0 123C160 245 265 90 450 125S670 45 835 75S1100 160 1200 25V200H0Z"
            fill="#e4f2ff"
          />
        </svg>
      )}
      <div className={styles.copy} data-header-copy="">
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
        <div className={styles.text}>
          <nav className={styles.breadcrumb} aria-label={lang ? "Breadcrumb" : "Jejak halaman"}>
            <Link href={dashboardHref} aria-label="Dashboard">
              <Home aria-hidden="true" />
            </Link>
            {breadcrumb}
          </nav>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.description}>{description}</p>
        </div>
      </div>
      <div className={styles.art}>
        <AcademicIllustration tone={tone} />
      </div>
    </header>
  );
}
