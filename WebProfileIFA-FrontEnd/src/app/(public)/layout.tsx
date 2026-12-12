import "./public.css";

import type { Metadata } from "next";
import { Inter as FontSans } from "next/font/google";
import localFont from "next/font/local";

import { LocaleProvider } from "@/i18n/client";
import { getLocale, getT } from "@/i18n/server";
import { ThemeProvider } from "./_components/common/theme-provider";
import { siteConfig } from "./_config/site";
import { cn } from "./_lib/utils";

const fontSans = FontSans({
  subsets: ["latin"],
  variable: "--font-sans",
});

const fontHeading = localFont({
  src: "../../../assets/fonts/CalSans-SemiBold.woff2",
  variable: "--font-heading",
});

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  const name = t(siteConfig.name);
  const description = t(siteConfig.description);
  return {
    metadataBase: new URL(siteConfig.url),
    title: {
      default: name,
      template: `%s | ${name}`,
    },
    description: description,
    keywords: siteConfig.keywords,
    authors: [{ name: siteConfig.authorName, url: siteConfig.url }],
    creator: siteConfig.authorName,
    openGraph: {
      type: "website",
      locale: locale === "id" ? "id_ID" : "en_US",
      url: siteConfig.url,
      title: name,
      description: description,
      siteName: name,
    },
    twitter: {
      card: "summary_large_image",
      title: name,
      description: description,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

export default async function PublicGroupLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <div
      className={cn(
        // min-h-dvh, not min-h-screen (100vh): on mobile, 100vh is measured
        // against the "large" viewport (as if the browser's address bar
        // were collapsed), which is taller than the viewport that's
        // actually visible when it's showing. That gap used to force this
        // wrapper taller than a child page's own `h-dvh` (e.g. the
        // Perwalian login screen), creating phantom scroll space below an
        // otherwise fully on-screen layout.
        "min-h-dvh bg-background font-sans antialiased",
        fontSans.variable,
        fontHeading.variable,
      )}
    >
      <ThemeProvider>
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </ThemeProvider>
    </div>
  );
}
