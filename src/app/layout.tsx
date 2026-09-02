import type { Metadata } from "next";

export const metadata: Metadata = {
  icons: {
    icon: [{ url: "/images/logo-square.png", type: "image/png" }],
    shortcut: "/images/logo-square.png",
    apple: "/images/logo-square.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
