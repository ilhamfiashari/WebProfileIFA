import type { Metadata } from "next";

export const metadata: Metadata = {
  icons: {
    icon: [{ url: "/images/ilham.JPG", type: "image/jpeg" }],
    shortcut: "/images/ilham.JPG",
    apple: "/images/ilham.JPG",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
