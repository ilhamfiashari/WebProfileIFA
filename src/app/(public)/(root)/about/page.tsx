import { aboutCopy } from "@/i18n/dictionary/about";
import { getT } from "@/i18n/server";
import { defaultAboutContent, mergeAboutContent } from "@/lib/about-content";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getAboutPageOverrides, getMenuVisibility } from "@/utils/api";
import {
  ArrowDownRight,
  ArrowRight,
  Binary,
  BookOpen,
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

export async function generateMetadata(): Promise<Metadata> {
  return {
    ...(await getStaticPageMetadata("about")),
    alternates: { canonical: `${siteConfig.url}/about` },
  };
}

export default async function AboutPage() {
  await assertMenuVisible("about");
  const { locale } = await getT();
  const [visibility, overrides] = await Promise.all([getMenuVisibility(), getAboutPageOverrides()]);
  // Built-in copy, with whatever the admin edited in "Tentang Saya" applied on top.
  const c = {
    ...aboutCopy[locale],
    ...mergeAboutContent(defaultAboutContent(locale), overrides[locale]),
  };
  const icons = [ShieldCheck, Cpu, Network, Code2, Binary, BrainCircuit];
  const researchHref = isMenuVisible(visibility, "skills") ? "/skills" : "#research";
  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="about-title">
        <AboutCockpit locale={locale} />
        <div className={styles.intro}>
          <ProfileCircuit />
          <h1 id="about-title" className={styles.profileLogo}>
            <Image
              src="/images/logo.png"
              width={965}
              height={400}
              priority
              alt="IFA — Ilham Firman Ashari"
              sizes="(max-width: 760px) 220px, 280px"
            />
          </h1>
          <span className={styles.brandStroke} aria-hidden="true" />
          <p className={styles.statement}>
            {c.heroLead}
            <br />
            <span>{c.heroAccent}</span>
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
            <h3>{c.education}</h3>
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
                <a key={topic.image} href="#research" className={styles.focus}>
                  <Icon size={19} aria-hidden="true" />
                  <span>{topic.title}</span>
                </a>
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

      <section className={`${styles.card} ${styles.research}`} id="research">
        <div className={styles.sectionHeading}>
          <div className={styles.cardHeading}>
            <Layers3 aria-hidden="true" />
            <h2>{c.developed}</h2>
          </div>
          {isMenuVisible(visibility, "skills") && (
            <Link href={researchHref} className={styles.textLink}>
              {c.all}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
        <div className={styles.researchGrid}>
          {c.topics.map((topic) => (
            <article className={styles.researchItem} key={topic.image}>
              <Image
                src={`/images/courses/${topic.image}.webp`}
                alt={topic.title}
                width={128}
                height={128}
                sizes="(max-width: 600px) 80px, 100px"
              />
              <div>
                <h3>{topic.title}</h3>
                <p>{topic.detail}</p>
                {isMenuVisible(visibility, "skills") && (
                  <Link href={researchHref} aria-label={`${c.details}: ${topic.title}`}>
                    <ArrowDownRight size={17} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={`${styles.card} ${styles.resources}`}>
        <div className={styles.cardHeading}>
          <BookOpen aria-hidden="true" />
          <h2>{c.collaboration}</h2>
        </div>
        <div>
          {[
            { key: "blogs", href: "/blogs", title: c.writing, description: c.writingDetail },
            {
              key: "projects",
              href: "/projects",
              title: c.projects,
              description: c.projectsDetail,
            },
            { key: "skills", href: "/skills", title: c.expertise, description: c.expertiseDetail },
          ]
            .filter((item) => isMenuVisible(visibility, item.key))
            .map((item) => (
              <Link href={item.href} key={item.key}>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.description}</small>
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            ))}
        </div>
      </section>
    </div>
  );
}
