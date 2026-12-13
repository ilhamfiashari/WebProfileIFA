import { aboutCopy } from "@/i18n/dictionary/about";
import { getT } from "@/i18n/server";
import { defaultAboutContent, mergeAboutContent } from "@/lib/about-content";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getAboutPageOverrides, getMenuVisibility, getPageThemes, getSocialLinks } from "@/utils/api";
import {
  ArrowRight,
  Binary,
  BrainCircuit,
  Code2,
  Cpu,
  GraduationCap,
  Layers3,
  Network,
  ShieldCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { isMenuVisible } from "../../_config/routes";
import { siteConfig } from "../../_config/site";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";
import styles from "./About.module.css";
import { AboutCockpit } from "./AboutCockpit";
import { ProfileCircuit } from "./ProfileCircuit";
import { StegoShowcase } from "./StegoShowcase";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getStaticPageMetadata("about");
  const canonical = `${siteConfig.url}/about`;
  return {
    ...seo,
    keywords: [
      ...siteConfig.keywords,
      "Dosen Teknik Informatika ITERA",
      "Keamanan Siber",
      "Jaringan Komputer",
      "Cryptography",
      "Steganography",
    ],
    alternates: { canonical },
    openGraph: {
      type: "profile",
      url: canonical,
      title: seo.title,
      description: seo.description,
      firstName: "Ilham Firman",
      lastName: "Ashari",
      username: siteConfig.username,
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
    },
  };
}

export default async function AboutPage() {
  await assertMenuVisible("about");
  const { locale } = await getT();
  const [visibility, overrides, pageThemes, socialLinks] = await Promise.all([
    getMenuVisibility(),
    getAboutPageOverrides(),
    getPageThemes(),
    getSocialLinks(),
  ]);
  const aboutThemes = pageThemes.about;
  // Built-in copy, with whatever the admin edited in "Tentang Saya" applied on top.
  const c = {
    ...aboutCopy[locale],
    ...mergeAboutContent(defaultAboutContent(locale), overrides[locale]),
  };
  // Unreleased projects stay in the admin list but never reach the public page.
  const stegoProjects =
    overrides.stegoEnabled === false ? [] : c.stegoProjects.filter((project) => project.published);
  const icons = [ShieldCheck, Cpu, Network, Binary, BrainCircuit, Code2];
  const researchHref = "/skills";
  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${siteConfig.url}/about`,
    mainEntity: {
      "@type": "Person",
      name: siteConfig.authorName,
      alternateName: "IFA",
      url: `${siteConfig.url}/about`,
      image: `${siteConfig.url}${siteConfig.ogImage}`,
      jobTitle: locale === "id" ? "Dosen Teknik Informatika" : "Informatics Lecturer",
      description: `${c.heroLead} ${c.heroAccent}`,
      worksFor: {
        "@type": "CollegeOrUniversity",
        name: "Institut Teknologi Sumatera (ITERA)",
      },
      alumniOf: c.educationHistory.map((item) => ({
        "@type": "CollegeOrUniversity",
        name: item.institution,
      })),
      knowsAbout: c.topics.map((topic) => topic.title),
      sameAs: socialLinks
        .filter((s) => s.enabled && /^https?:\/\//i.test(s.url))
        .map((s) => s.url),
    },
  };
  return (
    <div className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(personJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <section className={styles.hero} aria-labelledby="about-title">
        <AboutCockpit
          locale={locale}
          environments={aboutThemes.enabled as ("city" | "ocean")[]}
          defaultEnvironment={aboutThemes.default as "city" | "ocean"}
        />
        <div className={styles.intro}>
          <ProfileCircuit />
          <div className={styles.profileLogo}>
            <Image
              src="/images/logo.png"
              width={965}
              height={400}
              loading="eager"
              fetchPriority="high"
              alt="IFA — Ilham Firman Ashari"
              sizes="(max-width: 760px) 190px, 230px"
            />
          </div>
          <h1 id="about-title" className={styles.profileName}>
            {siteConfig.authorName}
          </h1>
          <span className={styles.brandStroke} aria-hidden="true" />
          <p className={styles.statement}>
            {c.heroLead} <span>{c.heroAccent}</span>
          </p>
          <div className={styles.actions}>
            <a href="#profile" className={styles.primary}>
              <ArrowRight size={17} aria-hidden="true" />
              {c.profile}
            </a>
          </div>
        </div>
      </section>

      <div className={styles.overview} id="profile">
        <section className={`${styles.card} ${styles.aboutCard}`}>
          <div className={styles.educationHeading}>
            <GraduationCap aria-hidden="true" />
            <h2>{c.education}</h2>
          </div>
          <ol className={styles.education}>
            {c.educationHistory.map((item) => (
              <li key={item.degree}>
                <span className={styles.degreeBadge}>{item.degree}</span>
                <div className={styles.educationDetails}>
                  <strong>{item.institution}</strong>
                  <span>{item.field}</span>
                </div>
                <span className={styles.educationYears}>{item.years}</span>
              </li>
            ))}
          </ol>
          {isMenuVisible(visibility, "contact") && (
            <Link href="/contact" className={styles.textLink}>
              {c.contact}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </section>
        <section className={`${styles.card} ${styles.focusCard}`}>
          <div className={styles.cardHeading}>
            <Layers3 aria-hidden="true" />
            <h2>{c.research}</h2>
          </div>
          <div className={styles.focusGrid}>
            {c.topics.map((topic, i) => {
              const Icon = icons[i % icons.length];
              return (
                <div key={topic.title} className={styles.focus}>
                  <Icon size={19} aria-hidden="true" />
                  <span>{topic.title}</span>
                </div>
              );
            })}
          </div>
          {isMenuVisible(visibility, "skills") && (
            <Link href={researchHref} className={styles.textLink}>
              {c.all}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </section>
      </div>

      {stegoProjects.length > 0 && (
        <StegoShowcase
          projects={stegoProjects}
          labels={{
            heading: c.stego,
            lead: c.stegoLead,
            open: c.stegoOpen,
            close: c.stegoClose,
            encoded: c.stegoEncoded,
            result: c.stegoResult,
            method: c.stegoMethod,
            note: c.stegoNote,
            frame: c.stegoFrame,
            previous: c.previous,
            next: c.next,
            pause: c.pause,
            play: c.play,
            pagination: c.stegoPagination,
          }}
        />
      )}

    </div>
  );
}
