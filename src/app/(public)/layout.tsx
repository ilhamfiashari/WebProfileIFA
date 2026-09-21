import "./public.css";

import { Inter as FontSans } from "next/font/google";
import localFont from "next/font/local";
import type { Metadata } from "next";

import { LocaleProvider } from "@/i18n/client";
import { getLocale, getT } from "@/i18n/server";
import { ThemeProvider } from "./_components/common/theme-provider";
import { cn } from "./_lib/utils";
import { siteConfig } from "./_config/site";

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
        "min-h-screen bg-background font-sans antialiased",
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
