import { LocaleSwitcher } from "@/app/(public)/_components/common/locale-switcher";
import type { Locale } from "@/i18n/config";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Inter } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PortalPreview, type PortalKind } from "./PortalPreview";
import styles from "./PortalEntry.module.css";

const inter = Inter({ subsets: ["latin"], display: "swap" });

export function PortalEntry({
  kind, locale, logoUrl, themeControl, children, footerAction, title: titleOverride, description: descriptionOverride,
}: {
  kind: PortalKind;
  locale: Locale;
  logoUrl?: string | null;
  themeControl: ReactNode;
  children: ReactNode;
  footerAction?: ReactNode;
  title?: string;
  description?: string;
}) {
  const en = locale === "en";
  const copy = {
    supervision: en
      ? ["Thesis supervision", "Sign in to see your supervision schedule, revision notes, and thesis progress."]
      : ["Bimbingan tugas akhir", "Masuk untuk melihat jadwal bimbingan, catatan revisi, dan progres tugas akhir."],
    advising: en
      ? ["Academic advising", "Find guidance on course registration, advising schedules, and course prerequisites."]
      : ["Asisten perwalian", "Cari panduan KRS, jadwal perwalian, dan prasyarat mata kuliah."],
    admin: en
      ? ["Admin sign in", "Manage content and settings for WebProfileIFA."]
      : ["Masuk admin", "Kelola konten dan pengaturan situs WebProfileIFA."],
  };
  const [defaultTitle, defaultDescription] = copy[kind];
  const title = titleOverride ?? defaultTitle;
  const description = descriptionOverride ?? defaultDescription;

  return (
    <main className={`${inter.className} ${styles.frame}`} data-portal={kind} lang={locale}>
      <div className={styles.entry}>
        <header className={styles.header}>
          <Link href="/" className={styles.brand}>
            <Image src={logoUrl || "/images/logo.png"} alt="IFA" width={965} height={400} priority />
            <span>{kind === "admin" ? "WebProfileIFA" : en ? "Student portal" : "Portal Mahasiswa"}</span>
          </Link>
          <div className={styles.preferences}>
            {themeControl}
            <LocaleSwitcher className={styles.locales} />
          </div>
        </header>
        <div className={styles.entryBody}>
          <h1>{title}</h1>
          <p className={styles.intro}>{description}</p>
          <div className={styles.actions}>{children}</div>
        </div>
        <footer className={styles.footer}>
          <Link href="/"><ArrowLeft aria-hidden="true" />{en ? "Back to main site" : "Kembali ke situs utama"}</Link>
          {footerAction}
        </footer>
      </div>
      <PortalPreview kind={kind} locale={locale} />
    </main>
  );
}

export function PortalGoogleLink({ href, locale, secondary = false }: {
  href: string;
  locale: Locale;
  secondary?: boolean;
}) {
  return (
    <a href={href} className={`${styles.action} ${secondary ? styles.secondary : styles.primary}`}>
      <svg aria-hidden="true" viewBox="0 0 48 48" className={styles.google}>
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.2 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.23 5.48-4.75 7.18l7.73 6C44.42 38.04 46.98 31.93 46.98 24.55Z" />
        <path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56l7.98-6.19Z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.92-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.19 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
      </svg>
      <span>{locale === "en" ? "Sign in with Google" : "Masuk dengan Google"}</span>
      <ArrowUpRight aria-hidden="true" />
    </a>
  );
}
