import type { Metadata } from "next";

import NavigationTracker from "@/components/error/NavigationTracker";
import { getLocale } from "@/i18n/server";

export const metadata: Metadata = {
  icons: {
    icon: [{ url: "/images/logo-square.png", type: "image/png" }],
    shortcut: "/images/logo-square.png",
    apple: "/images/logo-square.png",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} suppressHydrationWarning>
      <body>
        <NavigationTracker />
        {children}
      </body>
    </html>
  );
}
