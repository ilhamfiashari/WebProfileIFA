import { Outfit } from "next/font/google";
import "./admin.css";
import { ADMIN_FOCUS_MODE_KEY } from "@/context/focusMode";
import { SidebarProvider } from "@/context/SidebarContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { LocaleProvider } from "@/i18n/client";
import { getLocale } from "@/i18n/server";

const outfit = Outfit({ subsets: ["latin"] });

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminGroupLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <div className={`${outfit.className} contents`}>
      <ThemeProvider>
        <LocaleProvider locale={locale}>
          <SidebarProvider focusModeKey={ADMIN_FOCUS_MODE_KEY}>{children}</SidebarProvider>
        </LocaleProvider>
      </ThemeProvider>
    </div>
  );
}
